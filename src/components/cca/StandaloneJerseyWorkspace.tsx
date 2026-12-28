import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Shirt,
  Users,
  Search,
  Plus,
  Trash2,
  FileDown,
  RotateCcw,
  CheckCircle2,
  Calendar,
  Layers,
  Star,
  Trophy,
  Filter,
  Check,
  Package,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { ccaService } from '../../services/ccaService';
import {
  CcaItemMaster,
  AcademicClass,
  AcademicSection,
  Student,
  StaffMember,
  CcaJerseySize,
  HydratedCcaJerseyAssignment,
  CcaEventCalendar,
} from '../../types';
import {
  generateJerseyPrintingListPdf,
  generateJerseyDistributionRegisterPdf,
} from '../../utils/ccaPdfGenerator';
import { CcaStudentSearchSelect } from './CcaStudentSearchSelect';
import { toast } from '../../utils/toast';

interface StandaloneJerseyWorkspaceProps {
  selectedSessionId: string;
  classes: AcademicClass[];
  sections: AcademicSection[];
  students: Student[];
  staff: StaffMember[];
  onRefresh?: () => Promise<void>;
}

export const StandaloneJerseyWorkspace: React.FC<StandaloneJerseyWorkspaceProps> = ({
  selectedSessionId,
  classes,
  sections,
  students,
  staff,
}) => {
  const { institution, academicSessions } = useAppStore();

  const [loading, setLoading] = useState(true);
  const [activeEvent, setActiveEvent] = useState<CcaEventCalendar | null>(null);
  const [sportsItems, setSportsItems] = useState<CcaItemMaster[]>([]);
  const [assignments, setAssignments] = useState<HydratedCcaJerseyAssignment[]>([]);
  const [selectedAssignmentIds, setSelectedAssignmentIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'DISTRIBUTED' | 'RETURNED' | 'PENDING'>('ALL');
  const [sportFilter, setSportFilter] = useState<string>('ALL');

  // Issue Form State
  const [issueSportItemId, setIssueSportItemId] = useState<string>('');
  const [issueClassId, setIssueClassId] = useState<string>('');
  const [issueSectionId, setIssueSectionId] = useState<string>('');
  const [issueStudentIds, setIssueStudentIds] = useState<string[]>([]);
  const [issueJerseyNo, setIssueJerseyNo] = useState<string>('');
  const [issueShortName, setIssueShortName] = useState<string>('');
  const [issueSize, setIssueSize] = useState<CcaJerseySize>('M');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const sessionName = useMemo(() => {
    const s = academicSessions.find((x) => x.id === selectedSessionId);
    return s?.name || selectedSessionId.replace('session-', '');
  }, [academicSessions, selectedSessionId]);

  // Load sports items, jersey assignments, and active sports event
  const loadWorkspaceData = useCallback(async () => {
    if (!selectedSessionId) return;
    setLoading(true);
    try {
      await ccaService.ensureInitialized(selectedSessionId);
      const [allSports, list, ev] = await Promise.all([
        ccaService.getMasterItems({ category: 'SPORTS' }),
        ccaService.getJerseyAssignments({ sessionId: selectedSessionId }),
        ccaService.ensureEventForCategory(selectedSessionId, 'SPORTS'),
      ]);

      setSportsItems(allSports);
      setAssignments(list);
      setActiveEvent(ev);
      setSelectedAssignmentIds([]);

      if (allSports.length > 0 && !issueSportItemId) {
        setIssueSportItemId(allSports[0].id);
      }
    } catch (err: any) {
      toast.error(err?.message || 'Jersey information could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [selectedSessionId, issueSportItemId]);

  useEffect(() => {
    loadWorkspaceData();
  }, [loadWorkspaceData]);

  // Filtered Students for quick issue
  const eligibleStudents = useMemo(() => {
    let pool = students.filter((s) => !s.status || s.status === 'active');
    if (issueClassId) {
      pool = pool.filter((s) => s.classId === issueClassId);
    }
    if (issueSectionId) {
      pool = pool.filter((s) => s.sectionId === issueSectionId);
    }
    return pool;
  }, [students, issueClassId, issueSectionId]);

  // Summary Metrics
  const metrics = useMemo(() => {
    const total = assignments.length;
    const distributed = assignments.filter((a) => a.distributionStatus === 'DISTRIBUTED').length;
    const returned = assignments.filter((a) => a.distributionStatus === 'RETURNED').length;
    const pending = assignments.filter((a) => a.distributionStatus === 'PENDING').length;
    return { total, distributed, returned, pending };
  }, [assignments]);

  // Filtered Assignments List
  const filteredAssignments = useMemo(() => {
    let list = assignments;
    if (statusFilter !== 'ALL') {
      list = list.filter((a) => a.distributionStatus === statusFilter);
    }
    if (sportFilter !== 'ALL') {
      list = list.filter((a) => a.itemId === sportFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (a) =>
          a.jerseyNo.toLowerCase().includes(q) ||
          a.studentNameBn.toLowerCase().includes(q) ||
          a.studentName.toLowerCase().includes(q) ||
          a.historicalRoll.includes(q) ||
          (a.jerseyShortName && a.jerseyShortName.toLowerCase().includes(q))
      );
    }
    return list;
  }, [assignments, statusFilter, sportFilter, searchQuery]);

  // Handle Quick / Batch Issue Jersey
  const handleIssueJersey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!issueSportItemId) {
      toast.error('Select the name of the game.');
      return;
    }
    if (issueStudentIds.length === 0) {
      toast.error('Select at least one student.');
      return;
    }
    if (!issueJerseyNo.trim()) {
      toast.error('Jersey Number must be provided.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (issueStudentIds.length === 1) {
        await ccaService.assignJerseyDirectly({
          sessionId: selectedSessionId,
          itemId: issueSportItemId,
          studentId: issueStudentIds[0],
          jerseyNo: issueJerseyNo.trim(),
          jerseyShortName: issueShortName.trim().toUpperCase() || undefined,
          jerseySize: issueSize,
        });
        toast.success(' Jersey allocated successfully.');
      } else {
        const startNo = parseInt(issueJerseyNo.trim(), 10) || 1;
        const isPadded = issueJerseyNo.trim().startsWith('0') && issueJerseyNo.trim().length > 1;
        const itemsPayload = issueStudentIds.map((stId, idx) => {
          const val = startNo + idx;
          const noStr = isPadded ? String(val).padStart(2, '0') : String(val);
          return {
            studentId: stId,
            jerseyNo: noStr,
            jerseySize: issueSize,
          };
        });

        await ccaService.assignJerseysDirectlyBulk({
          sessionId: selectedSessionId,
          itemId: issueSportItemId,
          items: itemsPayload,
        });
        toast.success(
          `Jerseys allocated to ${String(itemsPayload.length)} student(s) successfully.`
        );
      }

      setIssueJerseyNo('');
      setIssueShortName('');
      setIssueStudentIds([]);
      await loadWorkspaceData();
    } catch (err: any) {
      toast.error(err?.message || 'Jersey allocation failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Single Return Jersey
  const handleMarkReturned = async (assignmentId: string) => {
    try {
      await ccaService.markJerseyReturned(assignmentId);
      toast.success('Jerseys collected. They are available for the next game.');
      await loadWorkspaceData();
    } catch (err: any) {
      toast.error(err?.message || 'The jerseys could not be collected.');
    }
  };

  // Handle Re-Issue
  const handleMarkIssued = async (assignmentId: string) => {
    try {
      await ccaService.markJerseyIssued(assignmentId);
      toast.success('Jerseys marked as distributed on the field.');
      await loadWorkspaceData();
    } catch (err: any) {
      toast.error(err?.message || 'Allocation failed.');
    }
  };

  // Handle Delete Single Assignment
  const handleDeleteAssignment = async (assignmentId: string, jerseyNo: string) => {
    const confirmed = window.confirm(`Delete the record of jersey #${jerseyNo}?`);
    if (!confirmed) return;
    try {
      await ccaService.deleteJerseyAssignment(assignmentId);
      toast.success('Jerseys Allocation Record deleteed successfully.');
      await loadWorkspaceData();
    } catch (err: any) {
      toast.error(err?.message || 'The record could not be deleted.');
    }
  };

  // Handle Bulk Delete
  const handleBulkDelete = async () => {
    if (selectedAssignmentIds.length === 0) return;
    const confirmed = window.confirm(
      `Delete the ${String(selectedAssignmentIds.length)} selected jersey record(s)?`
    );
    if (!confirmed) return;
    try {
      await ccaService.deleteJerseyAssignmentsBulk(selectedAssignmentIds);
      toast.success(`${String(selectedAssignmentIds.length)} record(s) deleted.`);
      await loadWorkspaceData();
    } catch (err: any) {
      toast.error(err?.message || 'Bulk delete failed.');
    }
  };

  // Handle Bulk Return
  const handleBulkReturn = async () => {
    if (selectedAssignmentIds.length === 0) return;
    try {
      await ccaService.updateJerseyDistributionBulk({
        assignmentIds: selectedAssignmentIds,
        distributionStatus: 'RETURNED',

      });
      toast.success(`${String(selectedAssignmentIds.length)} jersey(s) collected together.`);
      await loadWorkspaceData();
    } catch (err: any) {
      toast.error(err?.message || 'Bulk collection failed.');
    }
  };

  // Toggle Select All
  const handleToggleSelectAll = () => {
    if (selectedAssignmentIds.length === filteredAssignments.length) {
      setSelectedAssignmentIds([]);
    } else {
      setSelectedAssignmentIds(filteredAssignments.map((a) => a.id));
    }
  };

  // PDF Report Handlers
  const handleDownloadDistributionPdf = async () => {
    try {
      const selectedItem = sportsItems.find((s) => s.id === sportFilter);
      await generateJerseyDistributionRegisterPdf({
        institution,
        sessionName,
        event: activeEvent || undefined,
        item: selectedItem,
        assignments: filteredAssignments,
        staff,
      });
      toast.success('Jersey distribution and collection register PDF downloaded.');
    } catch (err: any) {
      toast.error(err?.message || 'The PDF could not be created.');
    }
  };

  const handleDownloadPrintingPdf = async () => {
    try {
      const selectedItem = sportsItems.find((s) => s.id === sportFilter);
      await generateJerseyPrintingListPdf({
        institution,
        sessionName,
        event: activeEvent || undefined,
        item: selectedItem,
        assignments: filteredAssignments,
        staff,
      });
      toast.success('Jersey size and print list PDF downloaded.');
    } catch (err: any) {
      toast.error(err?.message || 'The PDF could not be created.');
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-50/70 overflow-hidden">
      {/* Top Banner & Quick Metrics */}
      <div className="bg-white border-b border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
            <Shirt className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900">
               Sports jersey management
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
               s 
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Jersey allocation and return tracking for football, volleyball and other games
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadDistributionPdf}
            className="ewc-btn ewc-btn-secondary ewc-btn-sm"
            title="Distribution ands RegistrationStar PDF"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Distribution ands RegistrationStar PDF</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPrintingPdf}
            className="ewc-btn ewc-btn-secondary ewc-btn-sm"
            title="size and Print List PDF"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>size and Print List PDF</span>
          </button>
        </div>
      </div>

      {/* 4 Summary Metric Cards */}
      <div className="px-3 sm:px-4 py-2 bg-slate-100/70 border-b border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 shrink-0">
        <div className="ewc-card p-2.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-slate-500 truncate">Total Jersey Record</div>
            <div className="text-base font-bold text-slate-900 mt-0.5">{String(metrics.total)} </div>
          </div>
          <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
            <Shirt className="w-4 h-4" />
          </div>
        </div>

        <div className="ewc-card p-2.5 border-amber-200 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-amber-700 truncate">On field (distributed)</div>
            <div className="text-base font-bold text-amber-900 mt-0.5">{String(metrics.distributed)} </div>
          </div>
          <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
            <Users className="w-4 h-4" />
          </div>
        </div>

        <div className="ewc-card p-2.5 border-emerald-200 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-emerald-700 truncate">Size (number)</div>
            <div className="text-base font-bold text-emerald-900 mt-0.5">{String(metrics.returned)} </div>
          </div>
          <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <RotateCcw className="w-4 h-4" />
          </div>
        </div>

        <div className="ewc-card p-2.5 border-blue-200 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-blue-700 truncate">Prepared / Waiting</div>
            <div className="text-base font-bold text-blue-900 mt-0.5">{String(metrics.pending)} </div>
          </div>
          <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
            <Package className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* Main Workspace Body: Left Issue Form + Right Active Table */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-3 min-h-0 lg:overflow-hidden p-2.5 sm:p-3">
        {/* LEFT PANEL: Quick Issue Form ( to Jersey Allocation) */}
        <form
          onSubmit={handleIssueJersey}
          className="ewc-card lg:col-span-4 flex flex-col min-h-0"
        >
          <div className="p-3 border-b border-slate-100 shrink-0">
            <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Shirt className="w-4 h-4 text-indigo-600" />
              <span>Player to Jersey Allocation Day</span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Allocate a jersey number by game and student
            </p>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {/* Sport/Activity Selector */}
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Game's Name <span className="text-rose-500">*</span>
              </label>
              <select
                value={issueSportItemId}
                onChange={(e) => setIssueSportItemId(e.target.value)}
                className="ewc-input ewc-input-sm w-full"
              >
                {sportsItems.map((sp) => (
                  <option key={sp.id} value={sp.id}>
                    {sp.nameBn} {sp.nameEn ? `(${sp.nameEn})` : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Class & Section */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Class</label>
                <select
                  value={issueClassId}
                  onChange={(e) => {
                    setIssueClassId(e.target.value);
                    setIssueStudentIds([]);
                  }}
                  className="ewc-input ewc-input-sm w-full"
                >
                  <option value="">All Class</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameBn || c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Section</label>
                <select
                  value={issueSectionId}
                  onChange={(e) => {
                    setIssueSectionId(e.target.value);
                    setIssueStudentIds([]);
                  }}
                  className="ewc-input ewc-input-sm w-full"
                >
                  <option value="">All Section</option>
                  {sections
                    .filter((s) => !issueClassId || s.classId === issueClassId)
                    .map((sec) => (
                      <option key={sec.id} value={sec.id}>
                        {sec.nameBn || sec.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            {/* Student Search & Select (Single or Multi-select) */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-bold text-slate-700">
                  Student /  <span className="text-rose-500">*</span>
                </label>
                {issueStudentIds.length > 0 && (
                  <span className="text-[10px] font-semibold text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded">
                    {String(issueStudentIds.length)} Person(s) Selected
                  </span>
                )}
              </div>
              <CcaStudentSearchSelect
                students={students}
                classes={classes}
                sections={sections}
                selectedClassId={issueClassId}
                selectedSectionId={issueSectionId}
                selectedStudentIds={issueStudentIds}
                onSelectStudentIds={setIssueStudentIds}
                multiple={true}
                placeholder=" Search or select (name or roll)..."
              />
            </div>

            {/* Jersey Number & Size */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  {issueStudentIds.length > 1 ? 'Starts Jersey Number *' : 'Jersey Number *'}
                </label>
                <input
                  type="text"
                  placeholder={issueStudentIds.length > 1 ? 'e.g. 01 (starting number)' : 'e.g. 01 or 7'}
                  value={issueJerseyNo}
                  onChange={(e) => setIssueJerseyNo(e.target.value)}
                  className="ewc-input ewc-input-sm w-full"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">size</label>
                <select
                  value={issueSize}
                  onChange={(e) => setIssueSize(e.target.value as CcaJerseySize)}
                  className="ewc-input ewc-input-sm w-full"
                >
                  <option value="S">S (Small)</option>
                  <option value="M">M (Medium)</option>
                  <option value="L">L (Large)</option>
                  <option value="XL">XL (Extra Large)</option>
                  <option value="XXL">XXL</option>
                </select>
              </div>
            </div>

            {/* Short Name Printed on Back (Optional) */}
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Jersey's  Name {issueStudentIds.length > 1 ? '(Single s Person(s))' : '(Optional)'}
              </label>
              <input
                type="text"
                disabled={issueStudentIds.length > 1}
                placeholder={issueStudentIds.length > 1 ? 'Applies when one student takes several ' : 'Such As: RAHIM, MAMUN'}
                value={issueShortName}
                onChange={(e) => setIssueShortName(e.target.value.toUpperCase())}
                className="ewc-input ewc-input-sm w-full uppercase"
              />
            </div>
          </div>

          <div className="p-3 border-t border-slate-100 shrink-0 bg-slate-50/50">
            <button
              type="submit"
              disabled={isSubmitting || issueStudentIds.length === 0 || !issueJerseyNo.trim()}
              className="ewc-btn ewc-btn-primary ewc-btn-sm w-full"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>
                {issueStudentIds.length > 1
                  ? `Allocate jerseys to ${String(issueStudentIds.length)} student(s)`
                  : 'Complete jersey allocation'}
              </span>
            </button>
          </div>
        </form>

        {/* RIGHT PANEL: Jersey Tracking Table & Return Action */}
        <div className="ewc-card lg:col-span-8 flex flex-col min-h-0 overflow-hidden">
          {/* Filters & Bulk Action Header */}
          <div className="p-2.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 shrink-0 bg-slate-50/50">
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-1.5 cursor-pointer text-xs font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={
                    filteredAssignments.length > 0 &&
                    selectedAssignmentIds.length === filteredAssignments.length
                  }
                  onChange={handleToggleSelectAll}
                  className="rounded text-indigo-600 focus:ring-indigo-500 w-3.5 h-3.5"
                />
                <span>All ({String(selectedAssignmentIds.length)})</span>
              </label>

              {/* Status Filter */}
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="ewc-input ewc-input-sm ewc-input-auto"
              >
                <option value="ALL">All games</option>
                <option value="DISTRIBUTED">On field (distributed)</option>
                <option value="RETURNED">Size (number)</option>
                <option value="PENDING">Waiting</option>
              </select>

              {/* Sport Filter */}
              <select
                value={sportFilter}
                onChange={(e) => setSportFilter(e.target.value)}
                className="ewc-input ewc-input-sm ewc-input-auto"
              >
                <option value="ALL">All Game</option>
                {sportsItems.map((sp) => (
                  <option key={sp.id} value={sp.id}>
                    {sp.nameBn}
                  </option>
                ))}
              </select>
            </div>

            {/* Bulk Return & Delete Buttons */}
            {selectedAssignmentIds.length > 0 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleBulkReturn}
                  className="ewc-btn ewc-btn-secondary ewc-btn-sm"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>'s accept ({String(selectedAssignmentIds.length)})</span>
                </button>

                <button
                  type="button"
                  onClick={handleBulkDelete}
                  className="ewc-btn ewc-btn-danger ewc-btn-sm"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete ({String(selectedAssignmentIds.length)})</span>
                </button>
              </div>
            )}
          </div>

          {/* Table List */}
          <div className="flex-1 overflow-y-auto min-h-0">
            <table className="ewc-table w-full text-left">
              <thead className="bg-slate-50 sticky top-0 z-10 border-b border-slate-200 text-[11px] font-bold text-slate-600">
                <tr>
                  <th className="py-2.5 px-3 w-10 text-center">#</th>
                  <th className="py-2.5 px-3 w-20">Jersey No.</th>
                  <th className="py-2.5 px-3">Name</th>
                  <th className="py-2.5 px-3">Class and Section</th>
                  <th className="py-2.5 px-3 text-center w-14">Roll</th>
                  <th className="py-2.5 px-3">Name of the game</th>
                  <th className="py-2.5 px-3 text-center w-14">size</th>
                  <th className="py-2.5 px-3 text-center">which</th>
                  <th className="py-2.5 px-3 text-right">Status and actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredAssignments.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-slate-400">
                      No jersey allocation records found. Use the form on the left to issue a jersey.
                    </td>
                  </tr>
                ) : (
                  filteredAssignments.map((a) => {
                    const isChecked = selectedAssignmentIds.includes(a.id);
                    const isDistributed = a.distributionStatus === 'DISTRIBUTED';
                    const isReturned = a.distributionStatus === 'RETURNED';

                    return (
                      <tr
                        key={a.id}
                        className={`hover:bg-slate-50/80 transition-colors ${
                          isChecked ? 'bg-indigo-50/40' : ''

                        }`}
                      >
                        <td className="py-2 px-3 text-center">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => {
                              if (isChecked) {
                                setSelectedAssignmentIds((prev) =>
                                  prev.filter((id) => id !== a.id)
                                );
                              } else {
                                setSelectedAssignmentIds((prev) => [...prev, a.id]);
                              }
                            }}
                            className="rounded text-indigo-600 focus:ring-indigo-500 w-3.5 h-3.5"
                          />
                        </td>
                        <td className="py-2 px-3">
                          <span className="inline-block px-2.5 py-0.5 rounded-md bg-indigo-100 text-indigo-900 font-extrabold text-xs border border-indigo-200">
                            #{String(a.jerseyNo)}
                          </span>
                        </td>
                        <td className="py-2 px-3">
                          <div className="font-bold text-slate-800">
                            {a.studentNameBn || a.studentName}
                          </div>
                          {a.jerseyShortName && (
                            <div className="text-[10px] text-slate-400 font-mono uppercase">
                              Print: {a.jerseyShortName}
                            </div>
                          )}
                        </td>
                        <td className="py-2 px-3 text-slate-600">
                          {a.historicalClassNameBn}
                          {a.historicalSectionNameBn && ` (${a.historicalSectionNameBn})`}
                        </td>
                        <td className="py-2 px-3 text-center font-bold text-slate-700">
                          {String(a.historicalRoll)}
                        </td>
                        <td className="py-2 px-3 font-semibold text-slate-800">
                          {a.itemNameBn}
                        </td>
                        <td className="py-2 px-3 text-center font-bold text-slate-700">
                          {a.jerseySize || 'M'}
                        </td>
                        <td className="py-2 px-3 text-center">
                          {isDistributed ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                              <span>Field </span>
                            </span>
                          ) : isReturned ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                              <Check className="w-3 h-3" />
                              <span>'s </span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600">
                              <span>Waiting</span>
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {isDistributed ? (
                              <button
                                type="button"
                                onClick={() => handleMarkReturned(a.id)}
                                className="ewc-btn ewc-btn-primary ewc-btn-sm"
                                title="Collect jerseys from players"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>'s </span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleMarkIssued(a.id)}
                                className="ewc-btn ewc-btn-outline ewc-btn-sm"
                                title=" Distribute on field"
                              >
                                <span> Provide</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => handleDeleteAssignment(a.id, a.jerseyNo)}
                              className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
                              title="Jersey Allocation Record Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
