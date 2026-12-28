import React, { useState, useEffect } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { StaffMember, PayrollRecordItem } from '../../types';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/database';
import { createPayrollRun, approveAndAccruePayroll, disburseSalary } from '../../services/payrollService';
import { PayrollRun, PayrollSlip } from '../../types/payroll';
import { VirtualizedTable } from '../common/VirtualizedTable';
import { 
  DollarSign, Calendar, Printer, CheckCircle2, 
  FileSpreadsheet, Plus, Check, RefreshCw, Eye, 
  CreditCard, Search, ArrowRight, ShieldCheck, Download,
  Filter, CheckCircle, Clock, AlertCircle, X, ChevronRight, Zap
} from 'lucide-react';
import { toast } from '../../utils/toast';

export const PayrollManagementTab: React.FC = () => {
  const { staff, institution, whiteLabel, payrollMonthlySheets, addPayrollSheet, updatePayrollSheet } = useAppStore();

  const [selectedMonth, setSelectedMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [activeSheet, setActiveSheet] = useState<any>(null);
  
  // Fetch active run for month using valid compound key array [month, runScope]
  const activeRun = useLiveQuery(async () => {
    const runs = await db.payrollRuns.where('[month+runScope]').equals([selectedMonth, 'all']).toArray();
    return runs.find(r => r.state !== 'reversed') || runs[0] || null;
  }, [selectedMonth]);

  const activeSlips = useLiveQuery(async () => {
    if (!activeRun) return [];
    return await db.payrollSlips.where('runId').equals(activeRun.id).toArray();
  }, [activeRun]);

  useEffect(() => {
    setActiveSheet(null);
  }, [selectedMonth]);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'pending'>('all');

  const [viewingPayslip, setViewingPayslip] = useState<{
    item: PayrollRecordItem;
    sheet: any;
  } | null>(null);

  const appName = whiteLabel?.enabled && whiteLabel.appName ? whiteLabel.appName : (institution?.name || 'eWebCity Edu ERP');

  const formatMonthNameBn = (ym: string) => {
    const [yr, mo] = ym.split('-');
    const names = ['', '', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const idx = Math.max(0, Math.min(11, (parseInt(mo, 10) || 1) - 1));
    return `${names[idx]} ${yr}`;
  };

  // Generate or Refresh Sheet for selected month
  const handleGenerateSheet = async () => {
    try {
      let policy = await db.payPolicies.orderBy('effectiveDate').last();
      if (!policy) {
        policy = {
          id: 'policy_standard_v1',

          effectiveDate: `${selectedMonth}-01`,
          currencyRounding: 'none',

          allowances: [],
          deductions: []
        };
        await db.payPolicies.put(policy);
      }

      const eligibleStaff = (staff || []).filter(
       s => !s.status || s.status === 'active' || s.status === 'on_leave'

      );

      // Auto-provision active employmentTerms for staff missing one so createPayrollRun includes all active staff
      for (const s of eligibleStaff) {
        const terms = await db.employmentTerms.where('staffId').equals(s.id).toArray();
        if (!terms.some(t => t.status === 'active')) {
          await db.employmentTerms.put({
            id: `term_${s.id}`,
            staffId: s.id,
            employmentType: (s.employmentType as any) || 'permanent',

            payScale: s.payCode || 'Grade-10',

            startDate: s.joiningDate || '2020-01-01',

            status: 'active',

          } as any);
        }
      }

      const existingRuns = await db.payrollRuns.where('[month+runScope]').equals([selectedMonth, 'all']).toArray();
      let run = existingRuns.find(r => r.state !== 'reversed');
      if (!run) {
        run = await createPayrollRun(
          selectedMonth,
          'all',
          `fp_${selectedMonth.slice(0, 4)}`,
          policy.id,
          eligibleStaff.map(s => s.id)
        );
      }

      const slips = await db.payrollSlips.where('runId').equals(run.id).toArray();
      const slipByStaff = new Map(slips.map(sl => [sl.staffId, sl]));

      const items: PayrollRecordItem[] = eligibleStaff.map(s => {
        const slip = slipByStaff.get(s.id);
        const basic = s.basicSalary ?? (slip ? Math.round(slip.basicSalaryMinor / 100) : 16000);
        const houseRent = s.houseRent ?? 1000;
        const medical = s.medicalAllowance ?? 500;
        const special = s.specialAllowance ?? 0;
        const gpf = s.gpfDeduction ?? Math.round(basic * 0.1);
        const welfare = s.welfareDeduction ?? Math.round(basic * 0.04);
        const otherDed = s.otherDeductions ?? 0;
        const proration = slip ? slip.prorationFactor : 1;
        const gross = Math.round((basic + houseRent + medical + special) * proration);
        const totalDed = Math.round((gpf + welfare + otherDed) * proration);
        const net = Math.max(0, gross - totalDed);
        const isPaid = slip?.state === 'paid';

        return {
          id: `pri_${selectedMonth}_${s.id}`,
          staffId: s.id,
          customStaffId: s.customStaffId || s.pdsId || s.id,
          name: s.name,
          nameBn: s.nameBn,
          staffName: s.name,
          staffNameBn: s.nameBn,
          designation: s.designation,
          designationBn: s.designationBn,
          employmentType: s.employmentType || 'non_mpo',

          bankName: s.bankName,
          bankAccountNumber: s.bankAccountNumber,
          payCode: s.payCode,
          basicSalary: basic,
          houseRent,
          medicalAllowance: medical,
          specialAllowance: special,
          bonus: 0,
          totalAllowances: houseRent + medical + special,
          grossSalary: gross,
          gpfDeduction: gpf,
          welfareDeduction: welfare,
          otherDeductions: otherDed,
          totalDeductions: totalDed,
          netPayable: net,
          paymentStatus: isPaid ? 'paid' : 'pending',

        };
      });

      const sheetPayload = {
        id: `pay_${selectedMonth}`,
        month: selectedMonth,
        year: selectedMonth.slice(0, 4),
        monthNameBn: formatMonthNameBn(selectedMonth),
        totalStaff: items.length,
        totalBasic: items.reduce((acc, i) => acc + i.basicSalary, 0),
        totalAllowances: items.reduce((acc, i) => acc + (i.totalAllowances || 0), 0),
        totalDeductions: items.reduce((acc, i) => acc + i.totalDeductions, 0),
        totalNetPayable: items.reduce((acc, i) => acc + i.netPayable, 0),
        status: (items.every(i => i.paymentStatus === 'paid') && items.length > 0 ? 'paid' : 'pending') as any,
        generatedDate: new Date().toISOString().split('T')[0],
        items,
      };

      const existingSheet = (payrollMonthlySheets || []).find(sh => sh.month === selectedMonth);
      if (existingSheet) {
        updatePayrollSheet(existingSheet.id, sheetPayload);
      } else {
        addPayrollSheet(sheetPayload as any);
      }
      setActiveSheet(sheetPayload);
      toast.success('Salary sheet created and saved');
    } catch (e: any) {
      toast.error(e.message || 'Failed to generate payroll run');
    }
  };

  const handleApproveRun = async () => {
    if (!activeRun) return;
    try {
      await approveAndAccruePayroll(activeRun.id, 'admin');
      toast.success('Payroll approved and accrued.');
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const handleDisburseAll = async () => {
    try {
      if (activeRun && activeRun.state === 'draft') {
        await approveAndAccruePayroll(activeRun.id, 'admin');
      }
      if (activeRun) {
        const freshSlips = await db.payrollSlips.where('runId').equals(activeRun.id).toArray();
        for (const slip of freshSlips) {
          if (slip.state === 'payment_pending' || slip.state === 'partly_paid') {
            await disburseSalary(
              slip.id,
              slip.netSalaryMinor - slip.paidAmountMinor,
              'cash',
              'acc_cash',
              'BULK',
              'bulk_' + slip.id
            );
          }
        }
      }
      if (currentSheet) {
        const today = new Date().toISOString().split('T')[0];
        const paidItems = (currentSheet.items || []).map((it: PayrollRecordItem) => ({
          ...it,
          paymentStatus: 'paid' as const,
          paymentDate: it.paymentDate || today,
        }));
        updatePayrollSheet(currentSheet.id, {
          status: 'paid',

          items: paidItems,
        });
        setActiveSheet({
          ...currentSheet,
          status: 'paid',

          state: 'paid',
          items: paidItems,
        });
      }
      toast.success('Salaries for all staff marked as paid');
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const handleToggleIndividualPayment = (itemId: string) => {
    if (!currentSheet) return;
    const updatedItems = currentSheet.items.map((item: PayrollRecordItem) => {
      if (item.id === itemId) {
        const isPaid = item.paymentStatus === 'paid';
        return {
          ...item,
          paymentStatus: isPaid ? ('pending' as const) : ('paid' as const),
          paymentDate: isPaid ? undefined : new Date().toISOString().split('T')[0]
        };
      }
      return item;
    });

    const allPaid = updatedItems.every((i: PayrollRecordItem) => i.paymentStatus === 'paid');
    const newStatus = allPaid ? 'paid' : 'pending';

    updatePayrollSheet(currentSheet.id, {
      status: newStatus,
      items: updatedItems
    });

    setActiveSheet({
      ...currentSheet,
      status: newStatus,
      items: updatedItems
    });
  };

  const currentSheet = activeSheet || (payrollMonthlySheets || []).find(s => s.month === selectedMonth) || null;

  // Filtered items
  const filteredItems = (currentSheet?.items || []).filter(item => {
    if (statusFilter !== 'all' && item.paymentStatus !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        item.name.toLowerCase().includes(q) ||
        (item.nameBn && item.nameBn.includes(q)) ||
        item.customStaffId.toLowerCase().includes(q) ||
        (item.designationBn && item.designationBn.toLowerCase().includes(q))
      );
    }
    return true;
  });

  // Export Payroll to CSV
  const handleExportPayrollCSV = () => {
    if (!currentSheet) return;

    const headers = [
      'Staff ID',
      'Name',
      'Designation',
      'Pay Code',
      'Basic Salary',
      'House Rent',
      'Medical Allowance',
      'Gross Salary',
      'GPF (10%)',
      'Welfare (6%)',
      'Net Payable',
      'Bank Account',
      'Status'
    ];

    const rows = currentSheet.items.map(item => [
      `"${item.customStaffId || ''}"`,
      `"${item.nameBn || item.name}"`,
      `"${item.designationBn || item.designation}"`,
      `"${item.payCode || ''}"`,
      item.basicSalary,
      item.houseRent,
      item.medicalAllowance,
      item.grossSalary,
      item.gpfDeduction,
      item.welfareDeduction,
      item.netPayable,
      `"${item.bankAccountNumber || 'N/A'}"`,
      item.paymentStatus === 'paid' ? 'Paid' : 'Pending'

    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `Salary_Sheet_${currentSheet.month}_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-5">
      
      {/* Top Controls & Month Picker */}
      <div className="ewc-card p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-emerald-600" />
            <span>Monthly payroll and salary sheet</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Teacher and Staffs' Basic Salary, House,  Allowance, GPA and Welfare Fund Co- Total  Salary.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
          <div className="flex items-center gap-2 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200 text-xs">
            <Calendar className="w-4 h-4 text-slate-500" />
            <span className="text-slate-500 font-medium">Month:</span>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="bg-transparent font-bold text-slate-800 focus:outline-none cursor-pointer"
            />
          </div>

          <button
            onClick={handleGenerateSheet}
            className="ewc-btn ewc-btn-primary ewc-btn-sm shrink-0"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Create / refresh salary sheet</span>
          </button>

          {activeRun && activeRun.state === 'draft' && (
            <button
              onClick={handleApproveRun}
              className="ewc-btn ewc-btn-primary ewc-btn-sm shrink-0"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Approve (accrue)</span>
            </button>
          )}

          {currentSheet && (
            <>
              <button
                onClick={handleExportPayrollCSV}
                className="ewc-btn ewc-btn-outline ewc-btn-sm shrink-0"
                title="CSV Export"
              >
                <Download className="w-4 h-4 text-slate-600" />
                <span>CSV</span>
              </button>

              <button
                onClick={() => window.print()}
                className="ewc-btn ewc-btn-outline ewc-btn-sm shrink-0"
              >
                <Printer className="w-4 h-4 text-slate-600" />
                <span>Print</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Summary Stat Cards */}
      {currentSheet && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          <div className="ewc-card p-4">
            <span className="text-[11px] font-bold text-slate-500 block">Total </span>
            <div className="text-2xl font-black text-slate-900 mt-1">{currentSheet.totalStaff} person(s)</div>
            <span className="text-[10px] text-indigo-600 font-bold">{currentSheet.monthNameBn}</span>
          </div>

          <div className="ewc-card p-4">
            <span className="text-[11px] font-bold text-slate-500 block">Total Basic Salary (Basic)</span>
            <div className="text-2xl font-black text-slate-900 mt-1">{currentSheet.totalBasic.toLocaleString()}</div>
            <span className="text-[10px] text-slate-400 font-medium">Gross pay</span>
          </div>

          <div className="ewc-card p-4">
            <span className="text-[11px] font-bold text-slate-500 block">Total Allowance (Allowances)</span>
            <div className="text-2xl font-black text-emerald-600 mt-1">{currentSheet.totalAllowances.toLocaleString()}</div>
            <span className="text-[10px] text-slate-400 font-medium">or +  Allowance</span>
          </div>

          <div className="ewc-card p-4">
            <span className="text-[11px] font-bold text-slate-500 block">Total deductions</span>
            <div className="text-2xl font-black text-rose-600 mt-1">{currentSheet.totalDeductions.toLocaleString()}</div>
            <span className="text-[10px] text-slate-400 font-medium">GPA and Welfare Fund</span>
          </div>

          <div className="bg-slate-900 text-white p-4 rounded-2xl shadow-sm border border-slate-800 flex flex-col justify-between">
            <div>
              <span className="text-[11px] font-bold text-slate-400 block">Total net pay</span>
              <div className="text-2xl font-black text-emerald-400 mt-1">{currentSheet.totalNetPayable.toLocaleString()}</div>
            </div>
            <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-800">
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                currentSheet.state === 'paid' ? 'bg-emerald-500 text-white' : 'bg-amber-400 text-slate-950 font-black'

              }`}>
                {currentSheet.state === 'paid' ? '✓ Payment' : 'Waiting'}
              </span>
              {currentSheet.status !== 'paid' && (
                <button
                  onClick={() => handleDisburseAll()}
                  className="text-[11px] text-emerald-400 hover:text-emerald-300 font-bold underline cursor-pointer"
                >
                  Pay all
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Payroll Table */}
      {currentSheet ? (
        <div className="ewc-card overflow-hidden">
          
          <div className="px-5 py-4 border-b border-slate-200/90 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 bg-slate-50/70">
            <div>
              <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <span>Salary Statement List — {currentSheet.monthNameBn}</span>
                <span className="px-2 py-0.5 bg-slate-200/70 text-slate-700 rounded-md text-[10px] font-bold font-mono">
                  {filteredItems.length} person(s)
                </span>
              </h4>
              <p className="text-xs text-slate-500">
                 (EFT) Banner to Accounts and Institution Salary Sheet
              </p>
            </div>

            {/* Filter & Search Bar */}
            <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
              <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200 text-xs">
                <button
                  onClick={() => setStatusFilter('all')}
                  className={`px-3 py-1 rounded-lg font-bold transition-all ${
                    statusFilter === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'

                  }`}
                >
                  All
                </button>
                <button
                  onClick={() => setStatusFilter('paid')}
                  className={`px-3 py-1 rounded-lg font-bold transition-all ${
                    statusFilter === 'paid' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'

                  }`}
                >
                  Payment
                </button>
                <button
                  onClick={() => setStatusFilter('pending')}
                  className={`px-3 py-1 rounded-lg font-bold transition-all ${
                    statusFilter === 'pending' ? 'bg-white text-amber-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'

                  }`}
                >
                  Waiting
                </button>
              </div>

              <div className="relative flex-1 md:w-52">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search name or ID..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="ewc-input ewc-input-sm w-full pl-8"
                />
              </div>
            </div>
          </div>

          {filteredItems.length > 10 && (
            <div className="flex items-center justify-between px-5 py-2 bg-slate-50/80 border-b border-slate-200/60 text-xs">
              <div className="flex items-center gap-2 text-slate-600 font-medium">
                <span>Total -Roll Record: <strong className="text-slate-900">{filteredItems.length}</strong> </span>
              </div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-[11px] font-semibold">
                <Zap className="w-3 h-3 text-emerald-600 fill-emerald-600 animate-pulse" />
                <span> -Roll grid (quick )</span>
              </div>
            </div>
          )}

          <VirtualizedTable<PayrollRecordItem>
            items={filteredItems}
            colSpan={11}
            estimatedRowHeight={62}
            maxHeight="600px"
            virtualizationThreshold={12}
            header={
              <tr className="bg-slate-50/90 text-slate-600 font-bold border-b border-slate-200 uppercase tracking-wider text-[10px]">
                <th className="p-3.5 pl-5">Teacher/Staff</th>
                <th className="p-3.5">Designation and -</th>
                <th className="p-3.5 text-right">Basic Salary</th>
                <th className="p-3.5 text-right">or</th>
                <th className="p-3.5 text-right"></th>
                <th className="p-3.5 text-right font-bold text-slate-800">Total </th>
                <th className="p-3.5 text-right text-rose-600">GPA (10%)</th>
                <th className="p-3.5 text-right text-rose-600">Welfare (6%)</th>
                <th className="p-3.5 text-right font-black text-slate-900"> </th>
                <th className="p-3.5 text-center">which</th>
                <th className="p-3.5 pr-5 text-right">Position</th>
              </tr>
            }
            renderRow={(item, idx) => (
              <tr key={item.id || idx} className="hover:bg-slate-50/80 transition-colors">
                <td className="p-3.5 pl-5">
                  <div>
                    <span className="font-bold text-slate-900 text-xs block">{item.nameBn || item.name}</span>
                    <span className="text-[10px] text-slate-400 font-mono font-medium">ID: {item.customStaffId}</span>
                  </div>
                </td>
                <td className="p-3.5 text-slate-600">
                  <div>
                    <span className="font-medium text-slate-800">{item.designationBn || item.designation}</span>
                    <span className="text-[10px] text-indigo-600 font-bold block">{item.payCode}</span>
                  </div>
                </td>
                <td className="p-3.5 text-right font-mono font-medium text-slate-800">
                  {item.basicSalary.toLocaleString()}
                </td>
                <td className="p-3.5 text-right font-mono text-slate-600">
                  {item.houseRent.toLocaleString()}
                </td>
                <td className="p-3.5 text-right font-mono text-slate-600">
                  {item.medicalAllowance.toLocaleString()}
                </td>
                <td className="p-3.5 text-right font-mono font-bold text-slate-900">
                  {item.grossSalary.toLocaleString()}
                </td>
                <td className="p-3.5 text-right font-mono text-rose-600 font-medium">
                  {item.gpfDeduction.toLocaleString()}
                </td>
                <td className="p-3.5 text-right font-mono text-rose-600 font-medium">
                  {item.welfareDeduction.toLocaleString()}
                </td>
                <td className="p-3.5 text-right font-mono font-black text-emerald-700 text-sm">
                  {item.netPayable.toLocaleString()}
                </td>
                <td className="p-3.5 text-center">
                  <button
                    onClick={() => handleToggleIndividualPayment(item.id)}
                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition-all cursor-pointer ${
                      item.paymentStatus === 'paid'

                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100' 
                        : 'bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100'
                    }`}
                    title="Change payment status"
                  >
                    {item.paymentStatus === 'paid' ? '✓ Payment' : 'Waiting'}
                  </button>
                </td>
                <td className="p-3.5 pr-5 text-right">
                  <button
                    onClick={() => setViewingPayslip({ item, sheet: currentSheet })}
                    className="ewc-btn ewc-btn-secondary ewc-btn-sm ml-auto cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span></span>
                  </button>
                </td>
              </tr>
            )}
            emptyState={
              <div className="p-8 text-center text-slate-400 space-y-2">
                <p className="text-xs font-medium text-slate-500">No payroll data.</p>
              </div>
            }
          />
        </div>
      ) : (
        <div className="ewc-card p-12 text-center text-slate-400 space-y-3">
          <DollarSign className="w-12 h-12 mx-auto text-slate-300 stroke-1" />
          <p className="text-sm font-bold text-slate-700">No salary sheet created for the selected month.</p>
          <button
            onClick={handleGenerateSheet}
            className="ewc-btn ewc-btn-primary ewc-btn-sm inline-block"
          >
            + Create salary sheet for {selectedMonth}
          </button>
        </div>
      )}

      {/* INDIVIDUAL PAYSLIP MODAL */}
      {viewingPayslip && (
        <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4 animate-fadeIn">
          <div className="ewc-modal max-w-lg w-full overflow-hidden">
            
            {/* Header */}
            <div className="p-5 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">Payslip</h3>
                <p className="text-xs text-slate-400">{viewingPayslip.sheet.monthNameBn}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-3 py-1.5 text-xs font-semibold bg-white/10 hover:bg-white/20 text-white rounded-lg flex items-center gap-1.5 transition-colors"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>
                <button
                  onClick={() => setViewingPayslip(null)}
                  className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Payslip Body */}
            <div className="p-6 space-y-4 text-xs">
              
              {/* Institute Branding */}
              <div className="text-center border-b pb-3">
                <h2 className="text-base font-black text-slate-900">{appName}</h2>
                <p className="text-[11px] text-slate-500 font-medium">Salary and   | {viewingPayslip.sheet.monthNameBn}</p>
              </div>

              {/* Staff Details Card */}
              <div className="grid grid-cols-2 gap-2 p-3 bg-slate-50 rounded-xl border border-slate-200">
                <div>
                  <span className="text-slate-400 block text-[10px] font-bold uppercase">Name:</span>
                  <span className="font-bold text-slate-900">{viewingPayslip.item.nameBn || viewingPayslip.item.name}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] font-bold uppercase"> ID:</span>
                  <span className="font-mono font-bold text-slate-900">{viewingPayslip.item.customStaffId}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] font-bold uppercase">Designation:</span>
                  <span className="font-medium text-slate-700">{viewingPayslip.item.designationBn || viewingPayslip.item.designation}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] font-bold uppercase">Bank account:</span>
                  <span className="font-mono text-slate-800 font-medium">{viewingPayslip.item.bankAccountNumber || 'Sonali Bank'}</span>
                </div>
              </div>

              {/* Earnings vs Deductions Table */}
              <div className="grid grid-cols-2 gap-4">
                
                {/* Earnings */}
                <div className="space-y-1.5">
                  <span className="font-bold text-emerald-700 block border-b pb-1">s (Earnings)</span>
                  <div className="flex justify-between py-0.5">
                    <span className="text-slate-600">Basic Salary:</span>
                    <span className="font-mono font-medium">{viewingPayslip.item.basicSalary.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between py-0.5">
                    <span className="text-slate-600">or Allowance:</span>
                    <span className="font-mono font-medium">{viewingPayslip.item.houseRent.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between py-0.5">
                    <span className="text-slate-600"> Allowance:</span>
                    <span className="font-mono font-medium">{viewingPayslip.item.medicalAllowance.toLocaleString()}</span>
                  </div>
                  {viewingPayslip.item.specialAllowance > 0 && (
                    <div className="flex justify-between py-0.5">
                      <span className="text-slate-600">End Allowance:</span>
                      <span className="font-mono font-medium">{viewingPayslip.item.specialAllowance.toLocaleString()}</span>
                    </div>
                  )}
                  <div className="flex justify-between py-1 border-t font-bold text-slate-900">
                    <span>Total :</span>
                    <span className="font-mono">{viewingPayslip.item.grossSalary.toLocaleString()}</span>
                  </div>
                </div>

                {/* Deductions */}
                <div className="space-y-1.5">
                  <span className="font-bold text-rose-700 block border-b pb-1">s (Deductions)</span>
                  <div className="flex justify-between py-0.5">
                    <span className="text-slate-600">GPA (10%):</span>
                    <span className="font-mono text-rose-600 font-medium">{viewingPayslip.item.gpfDeduction.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between py-0.5">
                    <span className="text-slate-600">Welfare and Retirement (6%):</span>
                    <span className="font-mono text-rose-600 font-medium">{viewingPayslip.item.welfareDeduction.toLocaleString()}</span>
                  </div>
                  {viewingPayslip.item.otherDeductions > 0 && (
                    <div className="flex justify-between py-0.5">
                      <span className="text-slate-600">Other :</span>
                      <span className="font-mono text-rose-600 font-medium">{viewingPayslip.item.otherDeductions.toLocaleString()}</span>
                    </div>
                  )}
                  <div className="flex justify-between py-1 border-t font-bold text-rose-700">
                    <span>Total :</span>
                    <span className="font-mono">{viewingPayslip.item.totalDeductions.toLocaleString()}</span>
                  </div>
                </div>

              </div>

              {/* Net Payable Highlight */}
              <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold text-emerald-800 uppercase block">Net pay</span>
                  <span className="text-[11px] text-emerald-600 font-medium">
                    which: {viewingPayslip.item.paymentStatus === 'paid' ? 'Payment' : 'Waiting'}
                  </span>
                </div>
                <div className="text-2xl font-black text-emerald-800 font-mono">
                  {viewingPayslip.item.netPayable.toLocaleString()}
                </div>
              </div>

              {/* Signatures */}
              <div className="grid grid-cols-2 pt-6 text-center text-[10px] text-slate-500">
                <div>
                  <div className="border-t border-slate-300 w-32 mx-auto mb-1"></div>
                  <span className="font-medium">Account</span>
                </div>
                <div>
                  <div className="border-t border-slate-300 w-32 mx-auto mb-1"></div>
                  <span className="font-medium">Head of School / Principal</span>
                </div>
              </div>

            </div>

            {/* Footer */}
            <div className="p-4 bg-slate-50 border-t flex justify-end">
              <button
                onClick={() => setViewingPayslip(null)}
                className="ewc-btn ewc-btn-ghost ewc-btn-sm"
              >
                Close
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
