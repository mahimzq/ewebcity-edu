import React, { useEffect, useState } from 'react';
import { getActiveCountryProfile } from '../constants/countryProfiles';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Info,
  Loader2,
  Phone,
  Search,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { DEFAULT_WITHDRAWAL_REASONS } from '../services/withdrawalDefaults';
import { TransferApplicantRelation } from '../types/withdrawal';
import { PublicWebsiteBundle } from '../types/website';

interface StatusLookupResult {
  trackingRef: string;
  status: 'pending_verification' | 'imported' | 'rejected';
  linkedApplicationNo?: string;
  publicStatusMessageBn: string;
  submittedAt: string;
  updatedAt: string;
}

const RELATION_OPTIONS: Array<{ value: TransferApplicantRelation; labelBn: string }> = [
  { value: 'father', labelBn: 'Father' },
  { value: 'mother', labelBn: 'Mother' },
  { value: 'guardian', labelBn: 'Guardian' },
  { value: 'self', labelBn: 'Student ' },
  { value: 'authorized_representative', labelBn: 'that EachFund' },
];

/**
 * Channel A — Public Website Transfer Certificate Application & Tracking Portal (#/public/tc-apply).
 *
 * Security & Privacy Guarantees:
 * - Strictly unauthenticated; NEVER queries internal student, guardian, exam, or financial tables.
 * - Submits only sanitized intake requests to POST /api/public/tc-intake when a live eWebCity Edu
 *   backend is reachable.
 * - When deployed purely statically without an active backend, displays official office submission
 *   instructions instead of a non-functional or mocked form.
 */
export default function PublicTransferApplicationPage() {
  const [activeTab, setActiveTab] = useState<'apply' | 'track'>('apply');
  const [backendAvailable, setBackendAvailable] = useState<boolean | null>(null);
  const [publicInst, setPublicInst] = useState<{
    nameBn?: string;
    addressBn?: string;
    phone?: string;
    email?: string;
    logoUrl?: string;
  } | null>(null);

  // Submission form state
  const [studentNameInput, setStudentNameInput] = useState('');
  const [studentIdInput, setStudentIdInput] = useState('');
  const [classInput, setClassInput] = useState('');
  const [rollInput, setRollInput] = useState('');
  const [applicantName, setApplicantName] = useState('');
  const [applicantRelation, setApplicantRelation] = useState<TransferApplicantRelation>('father');
  const [applicantMobile, setApplicantMobile] = useState('');
  const [reasonId, setReasonId] = useState(DEFAULT_WITHDRAWAL_REASONS[0].id);
  const [reasonNote, setReasonNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState<{
    trackingRef: string;
    publicStatusMessageBn: string;
  } | null>(null);

  // Status lookup state
  const [trackRef, setTrackRef] = useState('');
  const [trackMobile, setTrackMobile] = useState('');
  const [tracking, setTracking] = useState(false);
  const [trackError, setTrackError] = useState('');
  const [trackResult, setTrackResult] = useState<StatusLookupResult | null>(null);

  useEffect(() => {
    let active = true;

    const probe = async () => {
      // 1. Check live backend health
      try {
        const res = await fetch('/api/health', { headers: { Accept: 'application/json' } });
        if (active) setBackendAvailable(res.ok);
      } catch {
        if (active) setBackendAvailable(false);
      }

      // 2. Load sanitized institutional identity from public website snapshot if present
      try {
        const res = await fetch('/api/public/website', { headers: { Accept: 'application/json' } });
        if (res.ok) {
          const bundle = (await res.json()) as PublicWebsiteBundle;
          if (active && bundle?.institution) {
            setPublicInst({
              nameBn: bundle.institution.nameBn || bundle.institution.name,
              addressBn: bundle.institution.addressBn || bundle.institution.addressEn,
              phone: bundle.institution.officialPhone,
              email: bundle.institution.officialEmail,
              logoUrl: bundle.institution.logoUrl,
            });
            return;
          }
        }
      } catch {
        // ignore
      }

      try {
        const raw = localStorage.getItem('ewebcity-edu_public_website_snapshot');
        if (raw) {
          const bundle = JSON.parse(raw) as PublicWebsiteBundle;
          if (active && bundle?.institution) {
            setPublicInst({
              nameBn: bundle.institution.nameBn || bundle.institution.name,
              addressBn: bundle.institution.addressBn || bundle.institution.addressEn,
              phone: bundle.institution.officialPhone,
              email: bundle.institution.officialEmail,
              logoUrl: bundle.institution.logoUrl,
            });
          }
        }
      } catch {
        // ignore
      }
    };

    probe();
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    setSubmitSuccess(null);

    if (!studentNameInput.trim() || !classInput.trim() || !applicantName.trim() || !applicantMobile.trim()) {
      setSubmitError('Please fill in all required (*) fields.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/public/tc-intake', {
        method: 'POST',

        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'EWebCityEduApp',
        },
        body: JSON.stringify({
          studentNameInput: studentNameInput.trim(),
          studentIdInput: studentIdInput.trim() || undefined,
          classInput: classInput.trim(),
          rollInput: rollInput.trim() || undefined,
          applicantName: applicantName.trim(),
          applicantRelation,
          applicantMobile: applicantMobile.trim(),
          reasonId,
          reasonNote: reasonNote.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data?.success) {
        setSubmitError(
          data?.trackingRef
            ? `${data.message} (which Number: ${data.trackingRef})`
            : data?.message || 'Application Submitted and  .'
        );
        return;
      }

      setSubmitSuccess({
        trackingRef: data.trackingRef,
        publicStatusMessageBn: data.publicStatusMessageBn,
      });
      setStudentNameInput('');
      setStudentIdInput('');
      setClassInput('');
      setRollInput('');
      setReasonNote('');
    } catch {
      setSubmitError('The application could not be submitted. Please try again later or contact the school office.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackError('');
    setTrackResult(null);

    if (!trackRef.trim() || !trackMobile.trim()) {
      setTrackError('Enter the tracking number and the applicant mobile number.');
      return;
    }

    setTracking(true);
    try {
      const res = await fetch(
        `/api/public/tc-intake/status/${encodeURIComponent(trackRef.trim())}?mobile=${encodeURIComponent(trackMobile.trim())}`,
        { headers: { Accept: 'application/json' } }
      );
      const data = await res.json();
      if (!res.ok || !data?.found) {
        setTrackError(data?.message || ' No application was found with these details.');
        return;
      }
      setTrackResult(data as StatusLookupResult);
    } catch {
      setTrackError('The status could not be checked. Please try again.');
    } finally {
      setTracking(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4">
      <div className="max-w-2xl mx-auto space-y-5">
        {/* Institutional Header */}
        <div className="ewc-card p-6">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3.5">
              {publicInst?.logoUrl ? (
                <img
                  src={publicInst.logoUrl}
                  alt="Institution Logo"
                  className="w-12 h-12 rounded-xl object-contain border border-slate-200 bg-white p-1"
                />
              ) : (
                <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center">
                  <FileText className="w-5 h-5" />
                </div>
              )}
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                  Online or · Transfer Certificate ()
                </p>
                <h1 className="text-lg font-bold text-slate-900">
                  {publicInst?.nameBn || 'Transfer Certificate Application'}
                </h1>
                {publicInst?.addressBn && (
                  <p className="text-xs text-slate-500 mt-0.5">{publicInst.addressBn}</p>
                )}
              </div>
            </div>
            <Link
              to="/verify/tc"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
              Verify a certificate
            </Link>
          </div>
        </div>

        {/* Backend Availability Check */}
        {backendAvailable === null ? (
          <div className="ewc-card p-10 text-center text-slate-500 text-sm flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            Checking online...
          </div>
        ) : !backendAvailable ? (
          <div className="ewc-card border-amber-200 p-6 space-y-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                <Info className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-sm font-bold text-slate-900">
                  Online Application accept Current   (Offline/which to mode)
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  This page shows current information only. For an application about a lost or damaged certificate, contact the school office directly and submit the prescribed form.
                </p>
                {(publicInst?.phone || publicInst?.email) && (
                  <div className="pt-2 flex flex-wrap items-center gap-3 text-xs text-slate-700 font-medium">
                    {publicInst.phone && (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="w-3.5 h-3.5 text-emerald-700" />
                        {publicInst.phone}
                      </span>
                    )}
                    {publicInst.email && <span>Email: {publicInst.email}</span>}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="ewc-card overflow-hidden">
            {/* Tabs */}
            <div className="flex border-b border-slate-200 bg-slate-50/70 px-4 pt-3 gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('apply')}
                className={`px-4 py-2 text-xs font-semibold rounded-t-lg border-b-2 transition-colors cursor-pointer ${
                  activeTab === 'apply'

                    ? 'border-emerald-700 text-emerald-800 bg-white'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                New  Application
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('track')}
                className={`px-4 py-2 text-xs font-semibold rounded-t-lg border-b-2 transition-colors cursor-pointer ${
                  activeTab === 'track'

                    ? 'border-emerald-700 text-emerald-800 bg-white'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                Application status Verification
              </button>
            </div>

            {activeTab === 'apply' ? (
              <form onSubmit={handleSubmit} className="p-6 space-y-4">
                <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 border border-slate-200 rounded-xl p-3">
                  After you submit, you receive a tracking number. The school checks the academic record and fee balance before the next step.
                </p>

                {submitError && (
                  <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{submitError}</span>
                  </div>
                )}

                {submitSuccess && (
                  <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1.5">
                    <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
                      <CheckCircle2 className="w-4 h-4" />
                      Application successfully Accepted 
                    </div>
                    <p className="text-xs text-emerald-900">{submitSuccess.publicStatusMessageBn}</p>
                    <p className="text-xs font-mono font-bold text-emerald-950 bg-white inline-block px-2.5 py-1 rounded border border-emerald-300">
                      which Number: {submitSuccess.trackingRef}
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Student name *
                    </label>
                    <input
                      type="text"
                      required
                      value={studentNameInput}
                      onChange={(e) => setStudentNameInput(e.target.value)}
                      placeholder="Bengali or English Name"
                      className="ewc-input ewc-input-sm w-full"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Student ID (If No remains)
                    </label>
                    <input
                      type="text"
                      value={studentIdInput}
                      onChange={(e) => setStudentIdInput(e.target.value)}
                      placeholder="Such As: STD-2026-001"
                      className="ewc-input ewc-input-sm w-full"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Current Class *
                    </label>
                    <input
                      type="text"
                      required
                      value={classInput}
                      onChange={(e) => setClassInput(e.target.value)}
                      placeholder="Such As:  / Class 7"
                      className="ewc-input ewc-input-sm w-full"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Class Roll Number
                    </label>
                    <input
                      type="text"
                      value={rollInput}
                      onChange={(e) => setRollInput(e.target.value)}
                      placeholder="Such As: 12"
                      className="ewc-input ewc-input-sm w-full"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Applicant name *
                    </label>
                    <input
                      type="text"
                      required
                      value={applicantName}
                      onChange={(e) => setApplicantName(e.target.value)}
                      placeholder="Father / Mother / Guardian name"
                      className="ewc-input ewc-input-sm w-full"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Student's With  to *
                    </label>
                    <select
                      value={applicantRelation}
                      onChange={(e) => setApplicantRelation(e.target.value as TransferApplicantRelation)}
                      className="ewc-input ewc-input-sm w-full"
                    >
                      {RELATION_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.labelBn}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Communication mobile number *
                    </label>
                    <input
                      type="tel"
                      required
                      value={applicantMobile}
                      onChange={(e) => setApplicantMobile(e.target.value)}
                      placeholder={getActiveCountryProfile().phone.placeholder}
                      className="ewc-input ewc-input-sm w-full"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      which abandon's Reason *
                    </label>
                    <select
                      value={reasonId}
                      onChange={(e) => setReasonId(e.target.value)}
                      className="ewc-input ewc-input-sm w-full"
                    >
                      {DEFAULT_WITHDRAWAL_REASONS.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.labelBn}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Additional Description (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={reasonNote}
                    onChange={(e) => setReasonNote(e.target.value)}
                    placeholder="Briefly state the reason, where applicable..."
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
                  >
                    {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                    Submit application
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleTrack} className="p-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      which Number *
                    </label>
                    <input
                      type="text"
                      required
                      value={trackRef}
                      onChange={(e) => setTrackRef(e.target.value)}
                      placeholder="TC-PUB-2026-0001"
                      className="ewc-input ewc-input-sm w-full font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Registered Mobile Number *
                    </label>
                    <input
                      type="tel"
                      required
                      value={trackMobile}
                      onChange={(e) => setTrackMobile(e.target.value)}
                      placeholder={getActiveCountryProfile().phone.placeholder}
                      className="ewc-input ewc-input-sm w-full"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={tracking}
                    className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
                  >
                    {tracking ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                    Check status
                  </button>
                </div>

                {trackError && (
                  <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{trackError}</span>
                  </div>
                )}

                {trackResult && (
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
                    <div className="font-bold text-slate-900">
                      which Number: <span className="font-mono">{trackResult.trackingRef}</span>
                    </div>
                    {trackResult.linkedApplicationNo && (
                      <div className="text-slate-700">
                        Institutional Application No.: <span className="font-mono font-semibold">{trackResult.linkedApplicationNo}</span>
                      </div>
                    )}
                    <div className="text-emerald-800 font-medium">{trackResult.publicStatusMessageBn}</div>
                  </div>
                )}
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
