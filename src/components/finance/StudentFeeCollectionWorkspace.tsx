import React, { useEffect, useMemo, useState } from 'react';
import { getActiveCountryProfile } from '../../constants/countryProfiles';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  CheckCircle2,
  CreditCard,
  Download,
  FileSpreadsheet,
  Plus,
  Printer,
  Receipt as ReceiptIcon,
  RotateCcw,
  Search,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { db } from '../../db/database';
import { useAppStore } from '../../store/useAppStore';
import { useAuthStore } from '../../store/useAuthStore';
import { createInvoice, postReceipt, reverseReceipt } from '../../services/financeService';
import { FeeHead, Receipt } from '../../types/finance';
import { isClassMatch } from '../../utils/academicRelations';
import { generateId } from '../../utils/generateId';
import {
  exportInstitutionalTablePdf,
  exportReactElementToPdf,
  formatInstitutionAddressLine,
  resolveHeadmasterSignatory,
} from '../../utils/institutionalPrintPdf';
import { exportSecureSpreadsheet } from '../../utils/secureSpreadsheet';
import { isActiveStudent } from '../../utils/studentStatus';
import { toast } from '../../utils/toast';
import { ensureDefaultChartOfAccounts } from './ChartOfAccountsWorkspace';

async function ensureDefaultFeeHeads(): Promise<void> {
  await ensureDefaultChartOfAccounts();
  const count = await db.feeHeads.count();
  if (count === 0) {
    await db.feeHeads.bulkPut([
      {
        id: 'fh_tuition',

        name: 'Monthly Tuition Fee',

        nameBn: 'Month to Salary',

        defaultAmountMinor: 50000, // 500 BDT
        accountId: 'acc_tuition',

      },
      {
        id: 'fh_admission',

        name: 'Admission & Session Fee',

        nameBn: 'Admission and Session ',

        defaultAmountMinor: 150000, // 1500 BDT
        accountId: 'acc_admission',

      },
      {
        id: 'fh_exam',

        name: 'Term Examination Fee',

        nameBn: ' to Exams',

        defaultAmountMinor: 40000, // 400 BDT
        accountId: 'acc_exam_fee',

      },
    ]);
  }
}

export const StudentFeeCollectionWorkspace: React.FC = () => {
  const language = useAppStore((s) => s.language);
  const institution = useAppStore((s) => s.institution);
  const staff = useAppStore((s) => s.staff);
  const students = useAppStore((s) => s.students);
  const academicClasses = useAppStore((s) => s.academicClasses);
  const currentUser = useAuthStore((s) => s.currentUser);

  const isBn = language === 'bn';
  const fmt = (v: string | number) => (isBn ? String(v) : String(v));

  useEffect(() => {
    ensureDefaultFeeHeads().catch(console.error);
  }, []);

  const feeHeads = useLiveQuery(() => db.feeHeads.toArray(), []) || [];
  const accounts = useLiveQuery(() => db.accounts.toArray(), []) || [];
  const invoices = useLiveQuery(() => db.invoices.toArray(), []) || [];
  const receipts =
    useLiveQuery(async () => {
      const list = await db.receipts.toArray();
      return list.sort((a, b) => b.date.localeCompare(a.date));
    }, []) || [];
  const receiptAllocations = useLiveQuery(() => db.receiptAllocations.toArray(), []) || [];

  const [subTab, setSubTab] = useState<'dues' | 'receipts' | 'fee_heads'>('dues');
  const [filterClassId, setFilterClassId] = useState<string>('all');
  const [duesOnly, setDuesOnly] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  const activeStudents = useMemo(
    () => (students || []).filter((s) => isActiveStudent(s)),
    [students]
  );

  const studentMap = useMemo(
    () => new Map((students || []).map((s) => [s.id, s])),
    [students]
  );

  // Compute live double-entry billed, paid, and due per student
  const studentLedgers = useMemo(() => {
    const postedReceipts = new Set(
      receipts.filter((r) => r.status === 'posted').map((r) => r.id)
    );
    const paidPerInvoice = new Map<string, number>();
    receiptAllocations.forEach((al) => {
      if (!postedReceipts.has(al.receiptId)) return;
      paidPerInvoice.set(al.invoiceId, (paidPerInvoice.get(al.invoiceId) || 0) + al.amountMinor);
    });

    const billedByStudent = new Map<string, number>();
    const paidByStudent = new Map<string, number>();

    invoices.forEach((inv) => {
      if (inv.status !== 'posted') return;
      billedByStudent.set(
        inv.studentId,
        (billedByStudent.get(inv.studentId) || 0) + inv.totalAmountMinor
      );
    });

    receipts.forEach((rec) => {
      if (rec.status !== 'posted') return;
      paidByStudent.set(
        rec.studentId,
        (paidByStudent.get(rec.studentId) || 0) + rec.amountMinor
      );
    });

    return activeStudents.map((st) => {
      const billedMinor = billedByStudent.get(st.id) || 0;
      const paidMinor = paidByStudent.get(st.id) || 0;
      const dueMinor = Math.max(0, billedMinor - paidMinor);
      return {
        student: st,
        billedBdt: billedMinor / 100,
        paidBdt: paidMinor / 100,
        dueBdt: dueMinor / 100,
        paidPerInvoice,
      };
    });
  }, [activeStudents, invoices, receipts, receiptAllocations]);

  const filteredLedgers = useMemo(() => {
    return studentLedgers.filter((row) => {
      if (filterClassId !== 'all' && !isClassMatch(row.student, filterClassId, academicClasses)) {
        return false;
      }
      if (duesOnly && row.dueBdt <= 0) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        row.student.name.toLowerCase().includes(q) ||
        (row.student.nameBn && row.student.nameBn.includes(q)) ||
        row.student.studentId.toLowerCase().includes(q) ||
        (row.student.roll && row.student.roll.includes(q))
      );
    });
  }, [studentLedgers, filterClassId, duesOnly, searchQuery, academicClasses]);

  // ==================== INVOICE GENERATOR MODAL ====================
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [invScope, setInvScope] = useState<'class' | 'single'>('class');
  const [invClassId, setInvClassId] = useState<string>('');
  const [invStudentId, setInvStudentId] = useState<string>('');
  const [invDueDate, setInvDueDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [selectedHeads, setSelectedHeads] = useState<Record<string, number>>({});
  const [isGeneratingInv, setIsGeneratingInv] = useState(false);

  const openInvoiceModal = (preselectStudentId?: string) => {
    const initialHeads: Record<string, number> = {};
    if (feeHeads[0]) {
      initialHeads[feeHeads[0].id] = feeHeads[0].defaultAmountMinor / 100;
    }
    setSelectedHeads(initialHeads);
    if (preselectStudentId) {
      setInvScope('single');
      setInvStudentId(preselectStudentId);
    } else {
      setInvScope('class');
      setInvClassId(academicClasses[0]?.id || '');
    }
    setIsInvoiceModalOpen(true);
  };

  const handleGenerateInvoices = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosenLines = Object.entries(selectedHeads)
      .filter(([, amt]) => Number(amt) > 0)
      .map(([fhId, amt]) => {
        const fh = feeHeads.find((h) => h.id === fhId);
        return {
          feeHeadId: fhId,
          amountMinor: Math.round(Number(amt) * 100),
          incomeAccountId: fh?.accountId || 'acc_tuition',

        };
      });

    if (chosenLines.length === 0) {
      toast.error('Select at least one fee head.');
      return;
    }

    const targets =
      invScope === 'single'

        ? activeStudents.filter((s) => s.id === invStudentId)
        : activeStudents.filter((s) => isClassMatch(s, invClassId, academicClasses));

    if (targets.length === 0) {
      toast.error('No target students found.');
      return;
    }

    setIsGeneratingInv(true);
    try {
      const today = new Date().toISOString().split('T')[0];
      const periodId = `fp_${today.slice(0, 4)}`;
      for (const st of targets) {
        await createInvoice(st.id, periodId, chosenLines, 'acc_ar', today, invDueDate || today);
      }
      toast.success(
        `Generated invoices for ${targets.length} student(s)!`
      );
      setIsInvoiceModalOpen(false);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setIsGeneratingInv(false);
    }
  };

  // ==================== COLLECT FEE RECEIPT MODAL ====================
  const [collectingStudentId, setCollectingStudentId] = useState<string | null>(null);
  const [collectAmountBdt, setCollectAmountBdt] = useState<number>(0);
  const [collectMethod, setCollectMethod] = useState<string>('cash');
  const [collectDate, setCollectDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [isPostingReceipt, setIsPostingReceipt] = useState(false);

  const openCollectModal = (studentId: string, defaultDueBdt: number) => {
    setCollectingStudentId(studentId);
    setCollectAmountBdt(defaultDueBdt > 0 ? defaultDueBdt : 500);
    setCollectMethod('cash');
    setCollectDate(new Date().toISOString().split('T')[0]);
  };

  const handleCollectFee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectingStudentId || collectAmountBdt <= 0) return;

    setIsPostingReceipt(true);
    try {
      const amountMinor = Math.round(collectAmountBdt * 100);
      const periodId = `fp_${collectDate.slice(0, 4)}`;

      // Auto-allocate oldest unpaid invoices first (FIFO)
      const stInvoices = invoices
        .filter((i) => i.studentId === collectingStudentId && i.status === 'posted')
        .sort((a, b) => a.date.localeCompare(b.date));

      const postedReceiptIds = new Set(
        receipts.filter((r) => r.status === 'posted').map((r) => r.id)
      );
      let remaining = amountMinor;
      const allocations: {
        invoiceId: string;
        amountMinor: number;
        receivableAccountId: string;
      }[] = [];

      for (const inv of stInvoices) {
        if (remaining <= 0) break;
        const alreadyAllocated = receiptAllocations
          .filter((a) => a.invoiceId === inv.id && postedReceiptIds.has(a.receiptId))
          .reduce((s, a) => s + a.amountMinor, 0);
        const unpaid = Math.max(0, inv.totalAmountMinor - alreadyAllocated);
        if (unpaid > 0) {
          const take = Math.min(remaining, unpaid);
          allocations.push({
            invoiceId: inv.id,
            amountMinor: take,
            receivableAccountId: 'acc_ar',

          });
          remaining -= take;
        }
      }

      const cashAccId = collectMethod === 'bank' ? 'acc_bank' : 'acc_cash';
      const rec = await postReceipt(
        collectingStudentId,
        periodId,
        amountMinor,
        collectMethod,
        cashAccId,
        allocations,
        'acc_advance',
        collectDate
      );
      toast.success(
        `Fee collected! Receipt: ${rec.receiptNo}`
      );
      setCollectingStudentId(null);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setIsPostingReceipt(false);
    }
  };

  // ==================== FEE HEAD MODAL ====================
  const [isHeadModalOpen, setIsHeadModalOpen] = useState(false);
  const [fhName, setFhName] = useState('');
  const [fhNameBn, setFhNameBn] = useState('');
  const [fhAmountBdt, setFhAmountBdt] = useState(500);
  const [fhAccountId, setFhAccountId] = useState('acc_tuition');

  const handleSaveFeeHead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fhName.trim()) return;
    const head: FeeHead = {
      id: generateId('fh_'),
      name: fhName.trim(),
      nameBn: fhNameBn.trim() || undefined,
      defaultAmountMinor: Math.round(Number(fhAmountBdt) * 100),
      accountId: fhAccountId || 'acc_tuition',

    };
    await db.feeHeads.put(head);
    toast.success('Fee head created.');
    setIsHeadModalOpen(false);
  };

  const handlePrintMoneyReceipt = async (rec: Receipt) => {
    const st = studentMap.get(rec.studentId);
    const head = resolveHeadmasterSignatory(institution, staff, isBn);
    const instName = isBn
      ? institution?.nameBn || institution?.name || 'Education Institution'
      : institution?.name || 'Educational Institution';
    const addr = formatInstitutionAddressLine(institution, isBn);

    const doc = (
      <div
        data-pdf-page="true"
        style={{
          width: '794px',

          minHeight: '560px',

          padding: '42px 50px',

          boxSizing: 'border-box',

          backgroundColor: '#ffffff',

          color: '#0f172a',

          fontFamily: "'Inter', 'Inter', system-ui, sans-serif",

        }}
      >
        <div
          style={{
            textAlign: 'center',

            borderBottom: '2px solid #0f172a',

            paddingBottom: '10px',

            marginBottom: '16px',

          }}
        >
          <div style={{ fontSize: '21px', fontWeight: 800 }}>{instName}</div>
          {addr && <div style={{ fontSize: '12px', color: '#334155' }}>{addr}</div>}
          <div style={{ fontSize: '15px', fontWeight: 800, marginTop: '8px' }}>
            {'OFFICIAL FEE MONEY RECEIPT'}
          </div>
        </div>

        <div
          style={{
            display: 'flex',

            justifyContent: 'space-between',

            fontSize: '12.5px',

            fontWeight: 700,
            marginBottom: '14px',

          }}
        >
          <div>
            {'Receipt No: '}
            {rec.receiptNo}
          </div>
          <div>
            {'Date: '}
            {fmt(rec.date)}
          </div>
        </div>

        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
          <tbody>
            {[
              [
                'Student Name & ID',
                `${isBn ? st?.nameBn || st?.name || '-' : st?.name || '-'} (${st?.studentId || '-'})`,
              ],
              [
                'Class & Roll',
                `${st?.class || '-'} • ${'Roll'}: ${fmt(st?.roll || '-')}`,
              ],
              ['Payment Method', rec.paymentMethod.toUpperCase()],
              [
                'Total Paid Amount',
                `${fmt((rec.amountMinor / 100).toFixed(2))}`,
              ],
            ].map(([k, v], i) => (
              <tr key={i}>
                <td
                  style={{
                    border: '1px solid #cbd5e1',

                    padding: '8px 10px',

                    width: '36%',

                    fontWeight: 700,
                    backgroundColor: '#f8fafc',

                  }}
                >
                  {k}
                </td>
                <td style={{ border: '1px solid #cbd5e1', padding: '8px 10px', fontWeight: 600 }}>
                  {v}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div
          style={{
            display: 'flex',

            justifyContent: 'space-between',

            paddingTop: '42px',

            fontSize: '12px',

          }}
        >
          <div style={{ borderTop: '1px solid #475569', paddingTop: '4px', minWidth: '140px', textAlign: 'center' }}>
            {'Depositor'}
          </div>
          <div style={{ borderTop: '1px solid #0f172a', paddingTop: '4px', minWidth: '160px', textAlign: 'center', fontWeight: 700 }}>
            {isBn ? 'cashs / Account' : head.title || 'Accountant'}
          </div>
        </div>
      </div>
    );

    await exportReactElementToPdf(doc, `Money_Receipt_${rec.receiptNo}.pdf`);
  };

  const handleExportDuesPdf = async () => {
    await exportInstitutionalTablePdf({
      institution,
      staff,
      isBn,
      title: 'Student Fee Collection & Dues Statement',

      columns: [
        { header: 'ID', width: '90px' },
        { header: 'Student Name' },
        { header: 'Class & Roll', width: '120px' },
        { header: 'Billed', align: 'right', width: '95px' },
        { header: 'Paid', align: 'right', width: '95px' },
        { header: 'Balance Due', align: 'right', width: '95px' },
      ],
      rows: filteredLedgers.map((r) => [
        r.student.studentId,
        isBn ? r.student.nameBn || r.student.name : r.student.name,
        `${r.student.class} (${fmt(r.student.roll)})`,
        fmt(r.billedBdt.toFixed(0)),
        fmt(r.paidBdt.toFixed(0)),
        fmt(r.dueBdt.toFixed(0)),
      ]),
      filename: 'Student_Fee_Dues_Report.pdf',

      leftSignLabel: 'Accountant',

    });
  };

  const handleExportDuesExcel = () => {
    const header = ['Student ID', 'Student Name', 'Class', 'Roll', `Billed (${getActiveCountryProfile().currency.code})`, `Paid (${getActiveCountryProfile().currency.code})`, `Due (${getActiveCountryProfile().currency.code})`];
    const rows = filteredLedgers.map((r) => [
      r.student.studentId,
      r.student.nameBn || r.student.name,
      r.student.class,
      r.student.roll,
      r.billedBdt,
      r.paidBdt,
      r.dueBdt,
    ]);
    exportSecureSpreadsheet([header, ...rows], 'StudentFees', 'Student_Fee_Dues.xlsx');
  };

  const incomeAccounts = useMemo(
    () => accounts.filter((a) => a.type === 'income'),
    [accounts]
  );

  return (
    <div className="space-y-4">
      {/* Sub-Nav & Primary Actions */}
      <div className="ewc-card p-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="inline-flex items-center gap-1.5 bg-slate-100 p-1 rounded-lg">
          <button
            type="button"
            onClick={() => setSubTab('dues')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              subTab === 'dues' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'

            }`}
          >
            {'Student Dues & Collection'}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('receipts')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              subTab === 'receipts' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'

            }`}
          >
            {`Money Receipts (${receipts.length})`}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('fee_heads')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              subTab === 'fee_heads' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'

            }`}
          >
            {`Fee Heads (${feeHeads.length})`}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openInvoiceModal()}
            className="ewc-btn ewc-btn-primary ewc-btn-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{'Generate Fee Invoices'}</span>
          </button>
        </div>
      </div>

      {subTab === 'dues' && (
        <div className="ewc-card overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={filterClassId}
                onChange={(e) => setFilterClassId(e.target.value)}
                className="ewc-input ewc-input-sm ewc-input-auto"
              >
                <option value="all">{'All Classes'}</option>
                {academicClasses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {isBn ? c.nameBn || c.name : c.name}
                  </option>
                ))}
              </select>

              <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={duesOnly}
                  onChange={(e) => setDuesOnly(e.target.checked)}
                  className="w-3.5 h-3.5 rounded text-rose-600"
                />
                <span>{'Dues Only'}</span>
              </label>

              <div className="relative w-52">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={'Search student...'}
                  className="ewc-input ewc-input-sm w-full pl-8"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={filteredLedgers.length === 0}
                onClick={handleExportDuesPdf}
                className="ewc-btn ewc-btn-primary ewc-btn-sm"
              >
                <Download className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>
              <button
                type="button"
                disabled={filteredLedgers.length === 0}
                onClick={handleExportDuesExcel}
                className="ewc-btn ewc-btn-secondary ewc-btn-sm"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Excel</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto max-h-[520px]">
            <table className="ewc-table w-full text-left">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 sticky top-0">
                <tr>
                  <th className="py-2.5 px-3">{'Student'}</th>
                  <th className="py-2.5 px-3">{'Class & Roll'}</th>
                  <th className="py-2.5 px-3 text-right">{'Billed'}</th>
                  <th className="py-2.5 px-3 text-right">{'Paid'}</th>
                  <th className="py-2.5 px-3 text-right">{'Due'}</th>
                  <th className="py-2.5 px-3 text-right">{'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLedgers.slice(0, 200).map((row) => (
                  <tr key={row.student.id} className="hover:bg-slate-50/70">
                    <td className="py-2 px-3">
                      <div className="font-semibold text-slate-800">
                        {isBn ? row.student.nameBn || row.student.name : row.student.name}
                      </div>
                      <div className="text-[11px] text-slate-500">{row.student.studentId}</div>
                    </td>
                    <td className="py-2 px-3 text-slate-700">
                      {row.student.class} • {'Roll'}: {fmt(row.student.roll)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono">{fmt(row.billedBdt)}</td>
                    <td className="py-2 px-3 text-right font-mono text-emerald-700 font-semibold">
                      {fmt(row.paidBdt)}
                    </td>
                    <td
                      className={`py-2 px-3 text-right font-mono font-bold ${
                        row.dueBdt > 0 ? 'text-rose-600' : 'text-slate-400'

                      }`}
                    >
                      {fmt(row.dueBdt)}
                    </td>
                    <td className="py-2 px-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openInvoiceModal(row.student.id)}
                          className="ewc-btn ewc-btn-outline ewc-btn-sm"
                        >
                          {'+ Bill'}
                        </button>
                        <button
                          type="button"
                          onClick={() => openCollectModal(row.student.id, row.dueBdt)}
                          className="ewc-btn ewc-btn-primary ewc-btn-sm"
                        >
                          <CreditCard className="w-3 h-3" />
                          <span>{'Collect'}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'receipts' && (
        <div className="ewc-card overflow-hidden">
          {receipts.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              {'No money receipts recorded yet.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="ewc-table w-full text-left">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">{'Receipt No'}</th>
                    <th className="py-2.5 px-3">{'Date'}</th>
                    <th className="py-2.5 px-3">{'Student'}</th>
                    <th className="py-2.5 px-3">{'Method'}</th>
                    <th className="py-2.5 px-3 text-right">{'Amount'}</th>
                    <th className="py-2.5 px-3 text-center">{'Status'}</th>
                    <th className="py-2.5 px-3 text-right">{'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {receipts.map((rec) => {
                    const st = studentMap.get(rec.studentId);
                    return (
                      <tr key={rec.id} className="hover:bg-slate-50/70">
                        <td className="py-2 px-3 font-mono font-bold">{rec.receiptNo}</td>
                        <td className="py-2 px-3 font-mono">{fmt(rec.date)}</td>
                        <td className="py-2 px-3 font-semibold text-slate-800">
                          {isBn ? st?.nameBn || st?.name || rec.studentId : st?.name || rec.studentId}
                        </td>
                        <td className="py-2 px-3 uppercase">{rec.paymentMethod}</td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-emerald-700">
                          {fmt((rec.amountMinor / 100).toFixed(0))}
                        </td>
                        <td className="py-2 px-3 text-center">
                          {rec.status === 'posted' ? (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                              {'Posted'}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-semibold">
                              {'Reversed'}
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handlePrintMoneyReceipt(rec)}
                              title={'Money Receipt PDF'}
                              className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                            {rec.status === 'posted' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await reverseReceipt(
                                    rec.id,
                                    `fp_${rec.date.slice(0, 4)}`,
                                    currentUser?.id || 'admin',

                                    'Administrative correction'
                                  );
                                  toast.success(
                                    'Receipt reversed'
                                  );
                                }}
                                title={'Reverse Receipt'}
                                className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon ewc-btn-ghost-danger"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {subTab === 'fee_heads' && (
        <div className="ewc-card overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Settings className="w-3.5 h-3.5 text-indigo-600" />
              <span>{'Configured Fee Heads'}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                setFhName('');
                setFhNameBn('');
                setFhAmountBdt(500);
                setFhAccountId(incomeAccounts[0]?.id || 'acc_tuition');
                setIsHeadModalOpen(true);
              }}
              className="ewc-btn ewc-btn-primary ewc-btn-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{'Add Fee Head'}</span>
            </button>
          </div>
          <table className="ewc-table w-full text-left">
            <thead className="bg-slate-50/70 text-slate-600 font-semibold border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3">{'Fee Head'}</th>
                <th className="py-2.5 px-3 text-right">{'Default Rate'}</th>
                <th className="py-2.5 px-3 text-right">{'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {feeHeads.map((fh) => (
                <tr key={fh.id}>
                  <td className="py-2.5 px-3 font-semibold text-slate-800">
                    {isBn ? fh.nameBn || fh.name : fh.name}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold">
                    {fmt((fh.defaultAmountMinor / 100).toFixed(0))}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={async () => {
                        const used = await db.invoiceLines.where('feeHeadId').equals(fh.id).count();
                        if (used > 0) {
                          toast.error(
                            'Fee head is referenced in invoices.'

                          );
                          return;
                        }
                        await db.feeHeads.delete(fh.id);
                        toast.success('Deleted');
                      }}
                      className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon ewc-btn-ghost-danger"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Invoice Modal */}
      {isInvoiceModalOpen && (
        <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-3">
          <div className="ewc-modal w-full max-w-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <ReceiptIcon className="w-4 h-4 text-indigo-600" />
                <span>{'Generate Student Fee Invoices'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsInvoiceModalOpen(false)}
                className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleGenerateInvoices} className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Scope'}
                  </label>
                  <select
                    value={invScope}
                    onChange={(e) => setInvScope(e.target.value as 'class' | 'single')}
                    className="ewc-input ewc-input-sm w-full"
                  >
                    <option value="class">{'Entire Class'}</option>
                    <option value="single">{'Single Student'}</option>
                  </select>
                </div>

                {invScope === 'class' ? (
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      {'Class *'}
                    </label>
                    <select
                      required
                      value={invClassId}
                      onChange={(e) => setInvClassId(e.target.value)}
                      className="ewc-input ewc-input-sm w-full"
                    >
                      {academicClasses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {isBn ? c.nameBn || c.name : c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      {'Student *'}
                    </label>
                    <select
                      required
                      value={invStudentId}
                      onChange={(e) => setInvStudentId(e.target.value)}
                      className="ewc-input ewc-input-sm w-full"
                    >
                      <option value="">{'-- Choose --'}</option>
                      {activeStudents.map((s) => (
                        <option key={s.id} value={s.id}>
                          {isBn ? s.nameBn || s.name : s.name} ({s.studentId})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Due Date'}
                  </label>
                  <input
                    type="date"
                    value={invDueDate}
                    onChange={(e) => setInvDueDate(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
              </div>

              <div className="space-y-2 border-t border-slate-100 pt-2">
                <div className="text-xs font-bold text-slate-700">
                  {'Select Fee Heads & Amounts'}
                </div>
                {feeHeads.map((fh) => {
                  const checked = selectedHeads[fh.id] !== undefined;
                  return (
                    <div
                      key={fh.id}
                      className="flex items-center justify-between gap-2 p-2 rounded-lg border border-slate-200 text-xs"
                    >
                      <label className="flex items-center gap-2 font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const next = { ...selectedHeads };
                            if (e.target.checked) {
                              next[fh.id] = fh.defaultAmountMinor / 100;
                            } else {
                              delete next[fh.id];
                            }
                            setSelectedHeads(next);
                          }}
                          className="w-4 h-4 rounded text-indigo-600"
                        />
                        <span>{isBn ? fh.nameBn || fh.name : fh.name}</span>
                      </label>
                      {checked && (
                        <input
                          type="number"
                          min={1}
                          value={selectedHeads[fh.id]}
                          onChange={(e) =>
                            setSelectedHeads((p) => ({
                              ...p,
                              [fh.id]: Number(e.target.value) || 0,
                            }))
                          }
                          className="ewc-input ewc-input-sm w-24 text-right font-mono"
                        />
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsInvoiceModalOpen(false)}
                  className="ewc-btn ewc-btn-outline ewc-btn-sm"
                >
                  {'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={isGeneratingInv}
                  className="ewc-btn ewc-btn-primary ewc-btn-sm"
                >
                  {isGeneratingInv
                    ? 'Generating...'
                    : 'Issue Invoices'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Collect Payment Modal */}
      {collectingStudentId && (
        <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-3">
          <div className="ewc-modal w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {'Collect Fee & Issue Receipt'}
              </h3>
              <button
                type="button"
                onClick={() => setCollectingStudentId(null)}
                className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCollectFee} className="p-5 space-y-3">
              <div className="text-xs font-semibold text-slate-700 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                {studentMap.get(collectingStudentId)?.nameBn ||
                  studentMap.get(collectingStudentId)?.name}{' '}
                ({studentMap.get(collectingStudentId)?.studentId})
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {`Amount (${getActiveCountryProfile().currency.code}) *`}
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={collectAmountBdt}
                    onChange={(e) => setCollectAmountBdt(Number(e.target.value) || 0)}
                    className="ewc-input ewc-input-sm w-full font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Method'}
                  </label>
                  <select
                    value={collectMethod}
                    onChange={(e) => setCollectMethod(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  >
                    <option value="cash">{'Cash'}</option>
                    <option value="bank">{'Bank'}</option>
                    <option value="mobile_money">{'Mobile money'}</option>
                    <option value="cheque">{'Cheque'}</option>
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Collection Date'}
                  </label>
                  <input
                    type="date"
                    value={collectDate}
                    onChange={(e) => setCollectDate(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
              </div>
              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCollectingStudentId(null)}
                  className="ewc-btn ewc-btn-outline ewc-btn-sm"
                >
                  {'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={isPostingReceipt}
                  className="ewc-btn ewc-btn-primary ewc-btn-sm"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{'Post Receipt'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Fee Head Modal */}
      {isHeadModalOpen && (
        <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-3">
          <div className="ewc-modal w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {'Create Fee Head'}
              </h3>
              <button
                type="button"
                onClick={() => setIsHeadModalOpen(false)}
                className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveFeeHead} className="p-5 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {'Fee Name (EN) *'}
                </label>
                <input
                  type="text"
                  required
                  value={fhName}
                  onChange={(e) => setFhName(e.target.value)}
                  className="ewc-input ewc-input-sm w-full"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {'Fee Name (BN)'}
                </label>
                <input
                  type="text"
                  value={fhNameBn}
                  onChange={(e) => setFhNameBn(e.target.value)}
                  className="ewc-input ewc-input-sm w-full"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {`Default Rate (${getActiveCountryProfile().currency.code})`}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={fhAmountBdt}
                    onChange={(e) => setFhAmountBdt(Number(e.target.value) || 0)}
                    className="ewc-input ewc-input-sm w-full font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Income Account'}
                  </label>
                  <select
                    value={fhAccountId}
                    onChange={(e) => setFhAccountId(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  >
                    {incomeAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.code} — {isBn ? acc.nameBn || acc.name : acc.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsHeadModalOpen(false)}
                  className="ewc-btn ewc-btn-outline ewc-btn-sm"
                >
                  {'Cancel'}
                </button>
                <button
                  type="submit"
                  className="ewc-btn ewc-btn-primary ewc-btn-sm"
                >
                  {'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
