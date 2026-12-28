/**
 * Gate Check-in Module
 * QR-based student attendance scanning at school gate
 * Inspired by eWebCity Education gate check-in system
 */
import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  ScanLine,
  CreditCard,
  Monitor,
  CheckCircle2,
  XCircle,
  Clock,
  Users,
  Camera,
  QrCode,
  Volume2,
  Maximize,
  ArrowLeft,
  Search,
  Download,
  Printer,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { db } from '../db/database';
import toast from 'react-hot-toast';
import { findClass } from '../utils/academicRelations';

type GateTab = 'scan' | 'cards' | 'display';

interface GateArrival {
  studentId: string;
  studentName: string;
  className: string;
  section: string;
  rollNo: string;
  photo?: string;
  arrivalTime: Date;
  admissionNo: string;
}

export default function GateCheckin() {
  const [activeTab, setActiveTab] = useState<GateTab>('scan');
  const [arrivals, setArrivals] = useState<GateArrival[]>([]);
  const [scanResult, setScanResult] = useState<GateArrival | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanInput, setScanInput] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const scanInputRef = useRef<HTMLInputElement>(null);
  const { students: storeStudents, academicClasses, academicSections } = useAppStore();
  const students = storeStudents || [];
  const classes = academicClasses || [];
  const sections = academicSections || [];

  const today = new Date();
  const dateStr = today.toLocaleDateString('en-US', {
    weekday: 'long',

    day: 'numeric',

    month: 'long',

    year: 'numeric',

  });

  // Arrivals are stored as attendance records, so they survive a refresh and appear in the attendance register.
  const pad = (n: number) => String(n).padStart(2, '0');
  const todayIso = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
  useEffect(() => {
    let alive = true;
    db.table('studentAttendance').where('date').equals(todayIso).toArray().then((rows: any[]) => {
      if (!alive) return;
      const list = rows.filter((r) => r.gateTime).map((r) => {
        const st = students.find((x) => x.id === r.studentId);
        return { studentId: r.studentId, studentName: st?.name || '—', className: st?.class || '', section: st?.section || '', rollNo: st?.roll || '', admissionNo: st?.studentId || r.studentId, arrivalTime: new Date(r.gateTime) } as GateArrival;
      }).sort((a, b) => b.arrivalTime.getTime() - a.arrivalTime.getTime());
      setArrivals(list);
    }).catch(() => { /* the list starts empty if records cannot be read */ });
    return () => { alive = false; };
  }, [todayIso, students.length]);

  const recordArrival = async (arrival: GateArrival, classId: string, sectionId: string) => {
    const table = db.table('studentAttendance');
    const now = arrival.arrivalTime.toISOString();
    const time = `${pad(arrival.arrivalTime.getHours())}:${pad(arrival.arrivalTime.getMinutes())}`;
    const existing = (await table.where('date').equals(todayIso).filter((r: any) => r.studentId === arrival.studentId).first()) as any;
    if (existing) {
      // A student already marked absent who then arrives is recorded as late; other statuses are kept.
      await table.put({ ...existing, status: existing.status === 'absent' ? 'late' : existing.status, gateTime: existing.gateTime || now, note: existing.note || `Gate check-in ${time}`, updatedAt: now });
    } else {
      await table.put({ id: `gate_${arrival.studentId}_${todayIso}`, studentId: arrival.studentId, classId, sectionId, date: todayIso, status: 'present', note: `Gate check-in ${time}`, recordedBy: 'gate', gateTime: now, createdAt: now, updatedAt: now });
    }
  };

  // Focus scan input when tab is active
  useEffect(() => {
    if (activeTab === 'scan' && scanInputRef.current) {
      scanInputRef.current.focus();
    }
  }, [activeTab]);

  const handleScan = useCallback((code: string) => {
    if (!code.trim()) return;

    // Check if already scanned today
    const existing = arrivals.find(a => a.admissionNo === code.trim() || a.studentId === code.trim());
    if (existing) {
      setScanResult(existing);
      setScanError('Already scanned today');
      return;
    }

    // Look up student by admission number or ID
    const q = code.trim();
    const student = students.find(s => s.studentId === q || s.id === q || s.roll === q);

    if (student) {
      const cls = findClass(student.classId || student.class, classes);
      const sec = sections.find(s => s.id === student.sectionId || s.name === student.section);
      const arrival: GateArrival = {
        studentId: student.id,
        studentName: student.name || student.nameBn || '—',
        className: cls?.name || student.class || '',
        section: sec?.name || student.section || '',

        rollNo: student.roll || '',

        admissionNo: student.studentId || student.id,
        arrivalTime: new Date(),
      };
      setArrivals(prev => [arrival, ...prev]);
      setScanResult(arrival);
      setScanError(null);
      recordArrival(arrival, cls?.id || (student as any).classId || '', sec?.id || (student as any).sectionId || '').catch(() => {
        setArrivals(prev => prev.filter((a) => a.studentId !== arrival.studentId));
        setScanResult(null);
        setScanError('The arrival could not be saved. Please scan again.');
        toast.error('The arrival could not be saved.');
      });

      // Play success sound
      try {
        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = 800;
        osc.connect(ctx.destination);
        osc.start();
        setTimeout(() => osc.stop(), 150);
      } catch {}
    } else {
      setScanResult(null);
      setScanError(`No student found for code: ${code.trim()}`);

      // Play error sound
      try {
        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const osc = ctx.createOscillator();
        osc.type = 'square';
        osc.frequency.value = 300;
        osc.connect(ctx.destination);
        osc.start();
        setTimeout(() => osc.stop(), 300);
      } catch {}
    }
    setScanInput('');
  }, [arrivals, students, classes, sections]);

  const handleScanKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleScan(scanInput);
    }
  };

  const tabs: { key: GateTab; label: string; icon: React.ReactNode }[] = [
    { key: 'scan', label: 'Scan at Gate', icon: <ScanLine className="w-4 h-4" /> },
    { key: 'cards', label: 'Student ID Cards', icon: <CreditCard className="w-4 h-4" /> },
    { key: 'display', label: 'Gate Display', icon: <Monitor className="w-4 h-4" /> },
  ];

  // ── Gate Display (fullscreen mode for tablet at gate) ──
  if (activeTab === 'display' || isFullscreen) {
    return (
      <div className="ewc-modal-overlay fixed inset-0 flex flex-col items-center justify-center z-50 text-white">
        <button
          onClick={() => { setIsFullscreen(false); setActiveTab('scan'); }}
          className="ewc-btn ewc-btn-primary absolute top-4 right-4"
        >
          <XCircle className="w-4 h-4" /> Close
        </button>

        <div className="flex flex-col items-center gap-6">
          <div className="w-24 h-24 rounded-full border-4 border-white/30 flex items-center justify-center">
            <div className="w-16 h-16 rounded-full border-4 border-white/50 flex items-center justify-center">
              <div className="w-8 h-8 rounded-full bg-white/20" />
            </div>
          </div>

          <h1 className="text-5xl font-bold">Tap your card</h1>
          <p className="text-xl text-slate-400">
            Put this screen at the gate. It shows every card scanned at the gate reader, with a sound.
          </p>

          {!scanResult && (
            <div className="mt-8">
              <input
                ref={scanInputRef}
                type="text"
                value={scanInput}
                onChange={e => setScanInput(e.target.value)}
                onKeyDown={handleScanKeyDown}
                placeholder="Waiting for scan..."
                className="bg-slate-800 border border-slate-600 rounded-lg px-6 py-3 text-lg text-center w-80 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                autoFocus
              />
            </div>
          )}

          {scanResult && (
            <div className="mt-8 bg-emerald-900/50 border border-emerald-500 rounded-2xl p-8 flex items-center gap-6 animate-in fade-in">
              <CheckCircle2 className="w-16 h-16 text-emerald-400" />
              <div>
                <p className="text-3xl font-bold">{scanResult.studentName}</p>
                <p className="text-xl text-slate-300">{scanResult.className} {scanResult.section && `· ${scanResult.section}`}</p>
                <p className="text-sm text-slate-400 mt-1">
                  {scanResult.arrivalTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
            </div>
          )}

          <p className="text-sm text-slate-500 mt-8">
            {arrivals.length} arrival{arrivals.length !== 1 ? 's' : ''} today · {dateStr}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-indigo-600 to-indigo-800 rounded-2xl p-6 text-white">
        <p className="text-xs font-semibold tracking-widest uppercase opacity-80 mb-1">
          eWebCity Edu · Gate
        </p>
        <h1 className="text-2xl font-bold">
          {activeTab === 'scan' ? 'Gate Check-in' : activeTab === 'cards' ? 'Student ID Cards' : 'Gate Display'}
        </h1>
        <p className="text-sm opacity-80 mt-1">
          {activeTab === 'scan'
            ? 'Scan the QR on the student ID card. Attendance is marked automatically.'
            : activeTab === 'cards'
            ? 'One card per student: photo on the front, gate QR on the back.'
            : 'Full-screen display for the gate tablet.'}
        </p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-700">
        {tabs.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
              activeTab === tab.key
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── Scan Tab ── */}
      {activeTab === 'scan' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Today's count */}
          <div className="lg:col-span-2 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-sm text-emerald-700 dark:text-emerald-300 font-medium">Today at the gate</p>
              <p className="text-3xl font-bold text-emerald-800 dark:text-emerald-200">{arrivals.length}</p>
              <p className="text-xs text-emerald-600 dark:text-emerald-400">{dateStr}</p>
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md">
              Keep this page open on the gate tablet. Scanning the same card twice is safe: it only shows the first arrival time.
            </p>
          </div>

          {/* Scanner input */}
          <div className="ewc-card p-6">
            <h3 className="text-lg font-semibold mb-2 flex items-center gap-2">
              <QrCode className="w-5 h-5 text-indigo-600" />
              Scan Student QR
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
              Hold the back of the ID card in front of the camera. With a USB or Bluetooth scanner, just scan: no need to click anywhere first.
            </p>
            <div className="bg-slate-900 rounded-xl p-8 flex items-center justify-center min-h-[200px] relative">
              <div className="absolute inset-4 border-2 border-dashed border-indigo-400/50 rounded-lg" />
              <div className="text-center">
                <Camera className="w-12 h-12 text-slate-500 mx-auto mb-3" />
                <input
                  ref={scanInputRef}
                  type="text"
                  value={scanInput}
                  onChange={e => setScanInput(e.target.value)}
                  onKeyDown={handleScanKeyDown}
                  placeholder="Scan or type admission no. and press Enter"
                  className="bg-slate-800 border border-slate-600 rounded-lg px-4 py-2 text-white text-center w-full max-w-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  autoFocus
                />
              </div>
            </div>
          </div>

          {/* Scan result */}
          <div className="ewc-card p-6">
            <h3 className="text-lg font-semibold mb-4">Scan Result</h3>
            {!scanResult && !scanError && (
              <div className="flex flex-col items-center justify-center min-h-[200px] text-slate-400">
                <div className="w-16 h-16 rounded-full border-4 border-slate-300 dark:border-slate-600 flex items-center justify-center mb-3">
                  <div className="w-8 h-8 rounded-full border-4 border-slate-200 dark:border-slate-500" />
                </div>
                <p className="text-sm">Ready to scan</p>
              </div>
            )}
            {scanResult && !scanError && (
              <div className="bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-200 dark:border-emerald-700 rounded-xl p-4 flex items-start gap-4">
                <CheckCircle2 className="w-10 h-10 text-emerald-500 shrink-0 mt-1" />
                <div>
                  <p className="text-lg font-bold text-emerald-800 dark:text-emerald-200">{scanResult.studentName}</p>
                  <p className="text-sm text-emerald-600 dark:text-emerald-400">
                    {scanResult.className} {scanResult.section && `· ${scanResult.section}`}
                  </p>
                  <p className="text-sm text-emerald-600 dark:text-emerald-400">
                    Admission: {scanResult.admissionNo}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">
                    Arrived at {scanResult.arrivalTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </p>
                </div>
              </div>
            )}
            {scanError && (
              <div className={`border rounded-xl p-4 flex items-start gap-4 ${
                scanError === 'Already scanned today'

                  ? 'bg-amber-50 dark:bg-amber-900/30 border-amber-200 dark:border-amber-700'
                  : 'bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-700'
              }`}>
                {scanError === 'Already scanned today' ? (
                  <Clock className="w-10 h-10 text-amber-500 shrink-0 mt-1" />
                ) : (
                  <XCircle className="w-10 h-10 text-red-500 shrink-0 mt-1" />
                )}
                <div>
                  <p className="text-lg font-bold">{scanError}</p>
                  {scanResult && (
                    <>
                      <p className="text-sm">{scanResult.studentName} · {scanResult.className}</p>
                      <p className="text-xs text-slate-500 mt-1">
                        First arrival: {scanResult.arrivalTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Today's arrivals list */}
          {arrivals.length > 0 && (
            <div className="ewc-card lg:col-span-2 p-6">
              <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <Users className="w-5 h-5" />
                Today's Arrivals ({arrivals.length})
              </h3>
              <div className="overflow-x-auto">
                <table className="ewc-table w-full">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700">
                      <th className="text-left py-2 px-3 font-medium text-slate-500">#</th>
                      <th className="text-left py-2 px-3 font-medium text-slate-500">Student</th>
                      <th className="text-left py-2 px-3 font-medium text-slate-500">Admission No.</th>
                      <th className="text-left py-2 px-3 font-medium text-slate-500">Class</th>
                      <th className="text-left py-2 px-3 font-medium text-slate-500">Arrival Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {arrivals.map((a, i) => (
                      <tr key={a.studentId} className="border-b border-slate-100 dark:border-slate-700/50">
                        <td className="py-2 px-3 text-slate-400">{arrivals.length - i}</td>
                        <td className="py-2 px-3 font-medium">{a.studentName}</td>
                        <td className="py-2 px-3 text-slate-500">{a.admissionNo}</td>
                        <td className="py-2 px-3">{a.className} {a.section && `(${a.section})`}</td>
                        <td className="py-2 px-3 text-slate-500">
                          {a.arrivalTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Fullscreen button */}
          <div className="lg:col-span-2 flex justify-center">
            <button
              onClick={() => setIsFullscreen(true)}
              className="flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-colors"
            >
              <Maximize className="w-5 h-5" />
              Start Gate Display (Full Screen)
            </button>
          </div>
        </div>
      )}

      {/* ── ID Cards Tab ── */}
      {activeTab === 'cards' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="ewc-card lg:col-span-2 p-6">
            <h3 className="text-xl font-bold mb-2">Print a student's ID card</h3>
            <ol className="list-decimal list-inside space-y-2 text-sm text-slate-600 dark:text-slate-400 mb-4">
              <li>Find the student in the list below.</li>
              <li>Press <strong>Print ID card</strong>. The card opens with its front and back.</li>
              <li>Press <strong>Print this card</strong>, cut along the edges, fold or laminate.</li>
            </ol>
            <p className="text-sm text-slate-500">
              Each card is made for one student only. The gate QR is on the back.
            </p>

            <div className="mt-6 p-4 bg-slate-50 dark:bg-slate-700/50 rounded-lg">
              <h4 className="font-medium mb-2">All cards for a class</h4>
              <div className="flex items-center gap-3">
                <select className="ewc-input flex-1">
                  <option value="">Choose a class...</option>
                  {classes.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                <button className="ewc-btn ewc-btn-primary">
                  Make cards
                </button>
              </div>
              <p className="text-xs text-slate-500 mt-2">
                Opens every student's card, one each. Then press <strong>Download PDF</strong> (one file) or <strong>Print all</strong>.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="ewc-card p-4 flex items-center gap-4">
              <div className="w-14 h-14 bg-indigo-100 dark:bg-indigo-900/30 rounded-lg flex items-center justify-center">
                <CreditCard className="w-7 h-7 text-indigo-600" />
              </div>
              <div>
                <p className="font-semibold">Front</p>
                <p className="text-xs text-slate-500">Logo · photo · name · class · admission no.</p>
              </div>
            </div>
            <div className="ewc-card p-4 flex items-center gap-4">
              <div className="w-14 h-14 bg-slate-100 dark:bg-slate-700 rounded-lg flex items-center justify-center">
                <QrCode className="w-7 h-7 text-slate-600 dark:text-slate-300" />
              </div>
              <div>
                <p className="font-semibold">Back</p>
                <p className="text-xs text-slate-500">Gate QR · school phone · signature</p>
              </div>
            </div>
          </div>

          {/* Student list for printing */}
          <div className="ewc-card lg:col-span-3 p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search student..."
                  className="ewc-input w-full pl-9"
                />
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="ewc-table w-full">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700">
                    <th className="text-left py-2 px-3 font-medium text-slate-500">Student</th>
                    <th className="text-left py-2 px-3 font-medium text-slate-500">Admission No.</th>
                    <th className="text-left py-2 px-3 font-medium text-slate-500">Class</th>
                    <th className="text-left py-2 px-3 font-medium text-slate-500">Session</th>
                    <th className="text-right py-2 px-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {students.slice(0, 20).map(s => {
                    const cls = findClass(s.classId || s.class, classes);
                    return (
                      <tr key={s.id} className="border-b border-slate-100 dark:border-slate-700/50 hover:bg-slate-50 dark:hover:bg-slate-700/30">
                        <td className="py-2 px-3 font-medium">{s.name || s.nameBn || '—'}</td>
                        <td className="py-2 px-3 text-slate-500">{s.studentId || s.id}</td>
                        <td className="py-2 px-3">{cls?.name || s.class || '-'}</td>
                        <td className="py-2 px-3 text-slate-500">{s.session || '-'}</td>
                        <td className="py-2 px-3 text-right">
                          <button className="ewc-btn ewc-btn-primary ewc-btn-sm">
                            Print ID card
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
