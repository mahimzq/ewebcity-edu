import React, { useEffect, useMemo, useState } from 'react';
import { getActiveCountryProfile } from '../../constants/countryProfiles';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  Download,
  Edit3,
  FileSpreadsheet,
  Lock,
  Plus,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { db } from '../../db/database';
import { useAppStore } from '../../store/useAppStore';
import { Account, FiscalPeriod } from '../../types/finance';
import { generateId } from '../../utils/generateId';
import { exportInstitutionalTablePdf } from '../../utils/institutionalPrintPdf';
import { exportSecureSpreadsheet } from '../../utils/secureSpreadsheet';
import { toast } from '../../utils/toast';

export async function ensureDefaultChartOfAccounts(): Promise<void> {
  const count = await db.accounts.count();
  if (count === 0) {
    const defaults: Account[] = [
      { id: 'acc_cash', code: '1010', name: 'Cash in Hand', nameBn: '  Fund', type: 'asset' },
      { id: 'acc_bank', code: '1020', name: 'School Bank Account', nameBn: 'School Bank Account', type: 'asset', isBank: true },
      { id: 'acc_ar', code: '1200', name: 'Accounts Receivable (Students)', nameBn: 'Accounts Receivable (Students)', type: 'asset' },
      { id: 'acc_advance', code: '2100', name: 'Student Advance Deposits', nameBn: 'Student Advance Deposits', type: 'liability' },
      { id: 'acc_equity', code: '3000', name: 'General Institutional Fund', nameBn: 'General Institutional Fund', type: 'equity' },
      { id: 'acc_tuition', code: '4010', name: 'Tuition Fee Income', nameBn: 'Month to Salary ', type: 'income' },
      { id: 'acc_admission', code: '4020', name: 'Admission & Session Fee Income', nameBn: 'Admission and Session  ', type: 'income' },
      { id: 'acc_exam_fee', code: '4030', name: 'Examination Fee Income', nameBn: 'Exams  ', type: 'income' },
      { id: 'acc_hostel_income', code: '4200', name: 'Hostel & Boarding Fee Income', nameBn: ' and or  ', type: 'income' },
      { id: 'acc_payroll_expense', code: '5010', name: 'Staff Salary & Allowances', nameBn: 'Teacher-Staff Salary and Allowance ', type: 'expense' },
      { id: 'acc_general_expense', code: '5020', name: 'General Operational Expense', nameBn: 'General Management and Office ', type: 'expense' },
    ];
    await db.accounts.bulkPut(defaults);
  }

  const yr = new Date().getFullYear();
  const periodId = `fp_${yr}`;
  const existingPeriod = await db.fiscalPeriods.get(periodId);
  if (!existingPeriod) {
    await db.fiscalPeriods.put({
      id: periodId,
      name: `Fiscal Year ${yr}`,
      startDate: `${yr}-01-01`,
      endDate: `${yr}-12-31`,
      isClosed: false,
    });
  }
}

export const ChartOfAccountsWorkspace: React.FC = () => {
  const language = useAppStore((s) => s.language);
  const institution = useAppStore((s) => s.institution);
  const staff = useAppStore((s) => s.staff);
  const isBn = language === 'bn';
  const fmt = (v: string | number) => (isBn ? String(v) : String(v));

  useEffect(() => {
    ensureDefaultChartOfAccounts().catch(console.error);
  }, []);

  const accounts =
    useLiveQuery(async () => {
      const list = await db.accounts.toArray();
      return list.sort((a, b) => a.code.localeCompare(b.code));
    }, []) || [];

  const periods =
    useLiveQuery(async () => {
      const list = await db.fiscalPeriods.toArray();
      return list.sort((a, b) => b.startDate.localeCompare(a.startDate));
    }, []) || [];

  const journals = useLiveQuery(() => db.journals.toArray(), []) || [];
  const journalLines = useLiveQuery(() => db.journalLines.toArray(), []) || [];

  const [subView, setSubView] = useState<'trial_balance' | 'accounts' | 'periods'>(
    'trial_balance'
  );

  // Account Modal
  const [isAccModalOpen, setIsAccModalOpen] = useState(false);
  const [editingAccId, setEditingAccId] = useState<string | null>(null);
  const [accCode, setAccCode] = useState('');
  const [accName, setAccName] = useState('');
  const [accNameBn, setAccNameBn] = useState('');
  const [accType, setAccType] = useState<Account['type']>('income');
  const [accIsBank, setAccIsBank] = useState(false);

  // Period Modal
  const [isPeriodModalOpen, setIsPeriodModalOpen] = useState(false);
  const [pName, setPName] = useState('');
  const [pStart, setPStart] = useState(`${new Date().getFullYear()}-01-01`);
  const [pEnd, setPEnd] = useState(`${new Date().getFullYear()}-12-31`);

  const typeLabel = (t: Account['type']) => {
    const map: Record<Account['type'], [string, string]> = {
      asset: ['Position (Asset)', 'Asset'],

      liability: [' (Liability)', 'Liability'],

      equity: ['Capital / Fund (Equity)', 'Equity'],

      income: [' (Income)', 'Income'],

      expense: [' (Expense)', 'Expense'],

    };
    return isBn ? map[t][0] : map[t][1];
  };

  const trialBalance = useMemo(() => {
    const postedIds = new Set(
      journals.filter((j) => j.status === 'posted').map((j) => j.id)
    );
    const sums = new Map<string, { debitMinor: number; creditMinor: number }>();

    journalLines.forEach((line) => {
      if (!postedIds.has(line.journalId)) return;
      const cur = sums.get(line.accountId) || { debitMinor: 0, creditMinor: 0 };
      cur.debitMinor += line.debitMinor || 0;
      cur.creditMinor += line.creditMinor || 0;
      sums.set(line.accountId, cur);
    });

    let totalDebitMinor = 0;
    let totalCreditMinor = 0;

    const rows = accounts.map((acc) => {
      const s = sums.get(acc.id) || { debitMinor: 0, creditMinor: 0 };
      totalDebitMinor += s.debitMinor;
      totalCreditMinor += s.creditMinor;
      return {
        account: acc,
        debitBdt: s.debitMinor / 100,
        creditBdt: s.creditMinor / 100,
        netBdt: (s.debitMinor - s.creditMinor) / 100,
      };
    });

    return {
      rows,
      totalDebitBdt: totalDebitMinor / 100,
      totalCreditBdt: totalCreditMinor / 100,
      isBalanced: totalDebitMinor === totalCreditMinor,
    };
  }, [accounts, journals, journalLines]);

  const openAccModal = (acc?: Account) => {
    if (acc) {
      setEditingAccId(acc.id);
      setAccCode(acc.code);
      setAccName(acc.name);
      setAccNameBn(acc.nameBn || '');
      setAccType(acc.type);
      setAccIsBank(Boolean(acc.isBank));
    } else {
      setEditingAccId(null);
      setAccCode('');
      setAccName('');
      setAccNameBn('');
      setAccType('income');
      setAccIsBank(false);
    }
    setIsAccModalOpen(true);
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accCode.trim() || !accName.trim()) return;
    const dup = accounts.find(
      (a) => a.code === accCode.trim() && a.id !== editingAccId
    );
    if (dup) {
      toast.error('Account code already exists.');
      return;
    }
    await db.accounts.put({
      id: editingAccId || generateId('acc_'),
      code: accCode.trim(),
      name: accName.trim(),
      nameBn: accNameBn.trim() || undefined,
      type: accType,
      isBank: accIsBank,
    });
    toast.success('Account saved.');
    setIsAccModalOpen(false);
  };

  const handleDeleteAccount = async (acc: Account) => {
    const usedInLines = await db.journalLines.where('accountId').equals(acc.id).count();
    const usedInHeads = await db.feeHeads.where('accountId').equals(acc.id).count();
    if (usedInLines > 0 || usedInHeads > 0) {
      toast.error(
        'Cannot delete account with existing journal entries or fee heads.'
      );
      return;
    }
    await db.accounts.delete(acc.id);
    toast.success('Account deleted.');
  };

  const handleSavePeriod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim()) return;
    const period: FiscalPeriod = {
      id: `fp_${pStart.slice(0, 4)}_${Date.now().toString().slice(-4)}`,
      name: pName.trim(),
      startDate: pStart,
      endDate: pEnd,
      isClosed: false,
    };
    await db.fiscalPeriods.put(period);
    toast.success('Fiscal period created.');
    setIsPeriodModalOpen(false);
  };

  const handleExportTrialBalancePdf = async () => {
    await exportInstitutionalTablePdf({
      institution,
      staff,
      isBn,
      title: 'Double-Entry Trial Balance & Chart of Accounts',

      columns: [
        { header: 'Code', align: 'center', width: '75px' },
        { header: 'Account Title' },
        { header: 'Type', width: '125px' },
        { header: `Debit (${getActiveCountryProfile().currency.code})`, align: 'right', width: '115px' },
        { header: `Credit (${getActiveCountryProfile().currency.code})`, align: 'right', width: '115px' },
      ],
      rows: [
        ...trialBalance.rows.map((r) => [
          r.account.code,
          isBn ? r.account.nameBn || r.account.name : r.account.name,
          typeLabel(r.account.type),
          fmt(r.debitBdt.toFixed(2)),
          fmt(r.creditBdt.toFixed(2)),
        ]),
        [
          '',
          'Total',
          '',
          fmt(trialBalance.totalDebitBdt.toFixed(2)),
          fmt(trialBalance.totalCreditBdt.toFixed(2)),
        ],
      ],
      filename: 'Trial_Balance_Report.pdf',

      leftSignLabel: 'Accountant',

    });
  };

  const handleExportTrialBalanceExcel = () => {
    const header = ['Account Code', 'Account Name', 'Account Name (BN)', 'Type', `Debit (${getActiveCountryProfile().currency.code})`, `Credit (${getActiveCountryProfile().currency.code})`];
    const rows = trialBalance.rows.map((r) => [
      r.account.code,
      r.account.name,
      r.account.nameBn || '',

      r.account.type,
      r.debitBdt,
      r.creditBdt,
    ]);
    exportSecureSpreadsheet([header, ...rows], 'TrialBalance', 'Trial_Balance.xlsx');
  };

  return (
    <div className="space-y-4">
      <div className="ewc-card p-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="inline-flex items-center gap-1.5 bg-slate-100 p-1 rounded-lg">
          <button
            type="button"
            onClick={() => setSubView('trial_balance')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              subView === 'trial_balance' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'

            }`}
          >
            {'Trial Balance'}
          </button>
          <button
            type="button"
            onClick={() => setSubView('accounts')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              subView === 'accounts' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'

            }`}
          >
            {`Chart of Accounts (${accounts.length})`}
          </button>
          <button
            type="button"
            onClick={() => setSubView('periods')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              subView === 'periods' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'

            }`}
          >
            {`Fiscal Periods (${periods.length})`}
          </button>
        </div>

        <div className="flex items-center gap-2">
          {subView === 'trial_balance' && (
            <>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border ${
                  trialBalance.isBalanced
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border-rose-200'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {trialBalance.isBalanced
                  ? 'Ledger Balanced'
                  : 'Imbalanced'}
              </span>
              <button
                type="button"
                onClick={handleExportTrialBalancePdf}
                className="ewc-btn ewc-btn-primary ewc-btn-sm"
              >
                <Download className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>
              <button
                type="button"
                onClick={handleExportTrialBalanceExcel}
                className="ewc-btn ewc-btn-secondary ewc-btn-sm"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Excel</span>
              </button>
            </>
          )}

          {subView === 'accounts' && (
            <button
              type="button"
              onClick={() => openAccModal()}
              className="ewc-btn ewc-btn-primary ewc-btn-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{'Add Account'}</span>
            </button>
          )}

          {subView === 'periods' && (
            <button
              type="button"
              onClick={() => {
                const yr = new Date().getFullYear() + 1;
                setPName(`Fiscal Year ${yr}`);
                setPStart(`${yr}-01-01`);
                setPEnd(`${yr}-12-31`);
                setIsPeriodModalOpen(true);
              }}
              className="ewc-btn ewc-btn-primary ewc-btn-sm"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>{'New Fiscal Period'}</span>
            </button>
          )}
        </div>
      </div>

      {subView === 'trial_balance' && (
        <div className="ewc-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="ewc-table w-full text-left">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 w-24">{'Code'}</th>
                  <th className="py-2.5 px-3">{'Account Title'}</th>
                  <th className="py-2.5 px-3">{'Category'}</th>
                  <th className="py-2.5 px-3 text-right">{`Debit (${getActiveCountryProfile().currency.code})`}</th>
                  <th className="py-2.5 px-3 text-right">{`Credit (${getActiveCountryProfile().currency.code})`}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {trialBalance.rows.map((r) => (
                  <tr key={r.account.id} className="hover:bg-slate-50/70">
                    <td className="py-2 px-3 font-mono font-bold text-slate-700">
                      {r.account.code}
                    </td>
                    <td className="py-2 px-3 font-semibold text-slate-800">
                      {isBn ? r.account.nameBn || r.account.name : r.account.name}
                    </td>
                    <td className="py-2 px-3 text-slate-600">{typeLabel(r.account.type)}</td>
                    <td className="py-2 px-3 text-right font-mono">
                      {fmt(r.debitBdt.toLocaleString(undefined, { minimumFractionDigits: 2 }))}
                    </td>
                    <td className="py-2 px-3 text-right font-mono">
                      {fmt(r.creditBdt.toLocaleString(undefined, { minimumFractionDigits: 2 }))}
                    </td>
                  </tr>
                ))}
                <tr className="bg-slate-50 font-bold text-slate-900">
                  <td className="py-2.5 px-3" colSpan={3}>
                    {'Total Trial Balance'}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-indigo-700">
                    
                    {fmt(
                      trialBalance.totalDebitBdt.toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                      })
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-indigo-700">
                    
                    {fmt(
                      trialBalance.totalCreditBdt.toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                      })
                    )}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subView === 'accounts' && (
        <div className="ewc-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="ewc-table w-full text-left">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">{'Code'}</th>
                  <th className="py-2.5 px-3">{'Name (BN)'}</th>
                  <th className="py-2.5 px-3">{'Name (EN)'}</th>
                  <th className="py-2.5 px-3">{'Type'}</th>
                  <th className="py-2.5 px-3 text-right">{'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {accounts.map((acc) => (
                  <tr key={acc.id} className="hover:bg-slate-50/70">
                    <td className="py-2 px-3 font-mono font-bold">{acc.code}</td>
                    <td className="py-2 px-3 font-semibold text-slate-800">
                      {acc.nameBn || '—'}
                    </td>
                    <td className="py-2 px-3 text-slate-700">{acc.name}</td>
                    <td className="py-2 px-3">
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold">
                        {typeLabel(acc.type)}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openAccModal(acc)}
                          className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteAccount(acc)}
                          className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon ewc-btn-ghost-danger"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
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

      {subView === 'periods' && (
        <div className="ewc-card overflow-hidden">
          <table className="ewc-table w-full text-left">
            <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3">{'Fiscal Period'}</th>
                <th className="py-2.5 px-3">{'Start Date'}</th>
                <th className="py-2.5 px-3">{'End Date'}</th>
                <th className="py-2.5 px-3 text-center">{'Status'}</th>
                <th className="py-2.5 px-3 text-right">{'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {periods.map((fp) => (
                <tr key={fp.id}>
                  <td className="py-2.5 px-3 font-bold text-slate-800">{fp.name}</td>
                  <td className="py-2.5 px-3 font-mono">{fmt(fp.startDate)}</td>
                  <td className="py-2.5 px-3 font-mono">{fmt(fp.endDate)}</td>
                  <td className="py-2.5 px-3 text-center">
                    {fp.isClosed ? (
                      <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-semibold">
                        {'Closed'}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                        {'Open'}
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={async () => {
                        await db.fiscalPeriods.update(fp.id, { isClosed: !fp.isClosed });
                        toast.success(
                          'Period status updated'
                        );
                      }}
                      className="ewc-btn ewc-btn-outline ewc-btn-sm"
                    >
                      {fp.isClosed ? (
                        <>
                          <Unlock className="w-3.5 h-3.5 text-emerald-600" />
                          <span>{'Reopen'}</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-3.5 h-3.5 text-amber-600" />
                          <span>{'Close Period'}</span>
                        </>
                      )}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Account Modal */}
      {isAccModalOpen && (
        <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-3">
          <div className="ewc-modal w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-indigo-600" />
                <span>
                  {editingAccId
                    ? 'Edit Account'
                    : 'New Chart Account'}
                </span>
              </h3>
              <button
                type="button"
                onClick={() => setIsAccModalOpen(false)}
                className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveAccount} className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Code *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={accCode}
                    onChange={(e) => setAccCode(e.target.value)}
                    placeholder="4050"
                    className="ewc-input ewc-input-sm w-full font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Type'}
                  </label>
                  <select
                    value={accType}
                    onChange={(e) => setAccType(e.target.value as Account['type'])}
                    className="ewc-input ewc-input-sm w-full"
                  >
                    <option value="asset">{typeLabel('asset')}</option>
                    <option value="liability">{typeLabel('liability')}</option>
                    <option value="equity">{typeLabel('equity')}</option>
                    <option value="income">{typeLabel('income')}</option>
                    <option value="expense">{typeLabel('expense')}</option>
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Account Name (EN) *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={accName}
                    onChange={(e) => setAccName(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Account Name (BN)'}
                  </label>
                  <input
                    type="text"
                    value={accNameBn}
                    onChange={(e) => setAccNameBn(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
              </div>
              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAccModalOpen(false)}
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

      {/* Fiscal Period Modal */}
      {isPeriodModalOpen && (
        <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-3">
          <div className="ewc-modal w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {'Create Fiscal Period'}
              </h3>
              <button
                type="button"
                onClick={() => setIsPeriodModalOpen(false)}
                className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSavePeriod} className="p-5 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {'Period Name *'}
                </label>
                <input
                  type="text"
                  required
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  className="ewc-input ewc-input-sm w-full"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Start Date *'}
                  </label>
                  <input
                    type="date"
                    required
                    value={pStart}
                    onChange={(e) => setPStart(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'End Date *'}
                  </label>
                  <input
                    type="date"
                    required
                    value={pEnd}
                    onChange={(e) => setPEnd(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
              </div>
              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsPeriodModalOpen(false)}
                  className="ewc-btn ewc-btn-outline ewc-btn-sm"
                >
                  {'Cancel'}
                </button>
                <button
                  type="submit"
                  className="ewc-btn ewc-btn-primary ewc-btn-sm"
                >
                  {'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
