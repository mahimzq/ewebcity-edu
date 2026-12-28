/**
 * Privacy-Preserving Public Transfer Certificate (TC) Verification Portal.
 * Accessible without login via HashRouter: /#/verify/tc and /#/verify/tc/:token
 *
 * Strictly exposes ONLY minimum institution-approved validity metadata:
 * - Validity status (valid / revoked / superseded / not found)
 * - Issuing institution name & Reg. No.
 * - TC Number & Issue Date
 * - Student Name (Bn), Class & Session
 *
 * NEVER exposes date of birth, private address, parent mobile, financials, NID, signatures, or notes.
 */

import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ShieldCheck,
  ShieldX,
  ShieldAlert,
  Search,
  School,
  ArrowLeft,
  Info,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { PublicTcVerificationRecord } from '../types/withdrawal';
import { verifyTransferCertificatePublic } from '../services/withdrawalService';
import { formatDateLongBn } from '../services/withdrawalResolvers';

export const TransferCertificateVerificationPage: React.FC = () => {
  const { token: routeToken } = useParams<{ token?: string }>();
  const [searchParams] = useSearchParams();
  const initialToken = routeToken || searchParams.get('token') || '';

  const { institution } = useAppStore();
  const [inputToken, setInputToken] = useState(initialToken);
  const [activeToken, setActiveToken] = useState(initialToken);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [source, setSource] = useState<'online_server' | 'local_offline' | 'unavailable'>(
    'unavailable'
  );
  const [record, setRecord] = useState<PublicTcVerificationRecord | null>(null);

  useEffect(() => {
    let mounted = true;
    const clean = activeToken.trim();
    if (!clean) {
      setRecord(null);
      setSearched(false);
      return;
    }

    setLoading(true);
    setSearched(true);

    verifyTransferCertificatePublic(clean)
      .then((res) => {
        if (!mounted) return;
        setSource(res.source);
        setRecord(res.found && res.record ? res.record : null);
      })
      .catch(() => {
        if (!mounted) return;
        setSource('unavailable');
        setRecord(null);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [activeToken]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveToken(inputToken.trim());
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between text-slate-800">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-3xl mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-700 text-white flex items-center justify-center">
              <School className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-bold text-slate-900 text-base leading-tight">
                {institution?.nameBn || institution?.name || 'eWebCity Edu Digital Certificate Verification'}
              </h1>
              <p className="text-xs text-slate-500">
                Transfer Certificate (Transfer Certificate) Verification 
              </p>
            </div>
          </div>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Main that
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-8 space-y-5">
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
        >
          <label className="block text-sm font-bold text-slate-900">
            Certificate Verification  (Verification Token) Base Done
          </label>
          <p className="text-xs text-slate-500">
            Transfer Certificate'Scan the QR code or enter the secret verification code printed on the certificate.'s
            Verify the authenticity of a certificate. Only limited information is displayed.
          </p>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={inputToken}
                onChange={(e) => setInputToken(e.target.value)}
                placeholder="Such As: BDLK-2026-..."
                className="ewc-input w-full pl-9 font-mono"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !inputToken.trim()}
              className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
            >
              {loading ? 'Verification ...' : 'Verify'}
            </button>
          </div>
        </form>

        {searched && !loading && (
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            {!record ? (
              <div className="flex items-start gap-3 text-rose-800">
                <ShieldX className="w-6 h-6 shrink-0 text-rose-600 mt-0.5" />
                <div>
                  <div className="text-sm font-bold">No valid certificate found</div>
                  <p className="text-xs text-slate-600 mt-1">
                     No certificate was found with these details. The document may be invalid.
                    {source === 'local_offline' &&
                      ' (Current Position Offline Database From Verification Done ; Online s Attached No call Only This vice Done Certificate Verificationeligible.)'}
                  </p>
                </div>
              </div>
            ) : (
              <>
                <div
                  className={`flex items-start gap-3 p-3.5 rounded-lg border ${
                    record.status === 'valid'

                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : record.status === 'revoked'
                        ? 'bg-rose-50 border-rose-200 text-rose-900'
                        : 'bg-amber-50 border-amber-200 text-amber-900'
                  }`}
                >
                  {record.status === 'valid' ? (
                    <ShieldCheck className="w-6 h-6 shrink-0 text-emerald-700" />
                  ) : record.status === 'revoked' ? (
                    <ShieldX className="w-6 h-6 shrink-0 text-rose-700" />
                  ) : (
                    <ShieldAlert className="w-6 h-6 shrink-0 text-amber-700" />
                  )}
                  <div>
                    <div className="text-sm font-bold">
                      {record.status === 'valid'
                        ? 'Valid Transfer Certificate (Verified Transfer Certificate)'
                        : record.status === 'revoked'
                          ? 'This Certificate Institution by Cancel (REVOKED) Done '
                          : 'This Certificate Amended New Version By Each '}
                    </div>
                    <div className="text-xs opacity-85 mt-0.5">
                      {record.institutionNameBn}
                      {record.institutionRegistrationNo
                        ? ` •  (Reg. No.): ${String(record.institutionRegistrationNo)}`
                        : ''}
                    </div>
                  </div>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                    <dt className="text-slate-500"> Number (TC Number)</dt>
                    <dd className="font-mono font-bold text-slate-900 mt-0.5">{record.tcNumber}</dd>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                    <dt className="text-slate-500">'s Date</dt>
                    <dd className="font-semibold text-slate-900 mt-0.5">
                      {formatDateLongBn(record.issueDate)}
                    </dd>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                    <dt className="text-slate-500">Student name</dt>
                    <dd className="font-semibold text-slate-900 mt-0.5">{record.studentNameBn}</dd>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                    <dt className="text-slate-500">Class and Session</dt>
                    <dd className="font-semibold text-slate-900 mt-0.5">
                      {record.classNameBn} ({String(record.sessionName)})
                    </dd>
                  </div>
                </dl>

                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 pt-1">
                  <Info className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Verification's :{' '}
                    {source === 'online_server' ? 'Institutional ' : 'Position Offline Save/Preserve'}
                  </span>
                </div>
              </>
            )}
          </div>
        )}
      </main>

      <footer className="py-4 text-center text-[11px] text-slate-500 border-t border-slate-200 bg-white">
        Prepared by eWebCity Edu – Education Management System
      </footer>
    </div>
  );
};

export default TransferCertificateVerificationPage;
