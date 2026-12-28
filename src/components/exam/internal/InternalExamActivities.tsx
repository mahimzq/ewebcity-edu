import React, { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowLeft,
  Bookmark,
  Calendar,
  Clock,
  Download,
  FileCheck2,
  IdCard,
  LayoutGrid,
  Package,
  Plus,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { db } from '../../../db/database';
import { AdmitCard } from '../../../pages/exam/AdmitCard';
import { ExamRoutine } from '../../../pages/exam/ExamRoutine';
import { SeatPlanning } from '../../../pages/exam/SeatPlanning';
import { useAppStore } from '../../../store/useAppStore';
import { ExamOperationRecord } from '../../../types';
import { generateId } from '../../../utils/generateId';
import { exportInstitutionalTablePdf } from '../../../utils/institutionalPrintPdf';
import { toast } from '../../../utils/toast';
import { InternalExamineeAttendance } from './InternalExamineeAttendance';

interface InternalExamActivitiesProps {
  selectedSession: string;
  selectedExamId: string;
}

type ActivityId =
  | 'none'
  | 'examinee-attendance'
  | 'routine'
  | 'admit-card'
  | 'hall-setup'
  | 'desk-label'
  | 'invigilator'
  | 'attendance-bill'
  | 'script-dispatch'
  | 'logistics';

export const InternalExamActivities: React.FC<InternalExamActivitiesProps> = ({
  selectedSession,
  selectedExamId,
}) => {
  const { language, institution, examTerms, rooms, staff, subjects, curriculumMappings } =
    useAppStore();
  const isBn = language === 'bn';
  const fmt = (v: string | number) => (isBn ? String(v) : String(v));

  const [activeActivity, setActiveActivity] = useState<ActivityId>('none');
  const [opDate, setOpDate] = useState<string>(() => new Date().toISOString().split('T')[0]);

  const currentExam =
    (examTerms || []).find((e) => e.id === selectedExamId) || examTerms?.[0];
  const effectiveExamId = currentExam?.id || selectedExamId || 'exam_default';

  const opRecords =
    useLiveQuery(
      () => db.examOperationRecords.where('examId').equals(effectiveExamId).toArray(),
      [effectiveExamId]
    ) || [];

  const invigilatorDuties = useMemo(
    () =>
      opRecords.filter(
        (r) => r.recordType === 'invigilator_duty' && r.date === opDate
      ),
    [opRecords, opDate]
  );

  const allExamDuties = useMemo(
    () =>
      opRecords
        .filter((r) => r.recordType === 'invigilator_duty')
        .sort((a, b) => a.date.localeCompare(b.date)),
    [opRecords]
  );

  const scriptDispatches = useMemo(
    () =>
      opRecords.filter(
        (r) => r.recordType === 'script_dispatch' && r.date === opDate
      ),
    [opRecords, opDate]
  );

  const supplyItems = useMemo(
    () => opRecords.filter((r) => r.recordType === 'supply_item'),
    [opRecords]
  );

  const staffMap = useMemo(
    () => new Map((staff || []).map((s) => [s.id, s])),
    [staff]
  );

  const subjectOptions = useMemo(() => {
    const names = new Set<string>();
    (curriculumMappings || []).forEach((m) => {
      if (m.isActive === false) return;
      const label = isBn ? m.nameBn || m.name : m.name;
      if (label) names.add(label);
    });
    (subjects || []).forEach((s) => {
      if (s.isActive === false) return;
      const label = isBn ? s.nameBn || s.name : s.name;
      if (label) names.add(label);
    });
    return Array.from(names);
  }, [curriculumMappings, subjects, isBn]);

  // Invigilator Duty Upsert per Room + Date
  const upsertRoomDuty = async (
    roomId: string,
    roomName: string,
    patch: Partial<ExamOperationRecord>
  ) => {
    const existing = invigilatorDuties.find((d) => d.roomId === roomId);
    const now = new Date().toISOString();
    const record: ExamOperationRecord = {
      id: existing?.id || generateId('exop_'),
      examId: effectiveExamId,
      session: selectedSession,
      recordType: 'invigilator_duty',

      date: opDate,
      roomId,
      roomName,
      staffId: existing?.staffId,
      assistantStaffId: existing?.assistantStaffId,
      shift: existing?.shift || ('Morning 10:00 - 1:00'),
      attendanceStatus: existing?.attendanceStatus || 'present',

      honorariumAmount: existing?.honorariumAmount ?? 300,
      honorariumPaid: existing?.honorariumPaid ?? false,
      ...patch,
      updatedAt: now,
    };
    await db.examOperationRecords.put(record);
  };

  // Script Dispatch Upsert per Room + Date
  const upsertScriptDispatch = async (
    roomId: string,
    roomName: string,
    defaultCap: number,
    patch: Partial<ExamOperationRecord>
  ) => {
    const existing = scriptDispatches.find((d) => d.roomId === roomId);
    const duty = invigilatorDuties.find((d) => d.roomId === roomId);
    const now = new Date().toISOString();
    const nextIssued =
      patch.mainScriptsIssued !== undefined
        ? patch.mainScriptsIssued
        : existing?.mainScriptsIssued ?? defaultCap;
    const nextUsed =
      patch.mainScriptsUsed !== undefined
        ? patch.mainScriptsUsed
        : existing?.mainScriptsUsed ?? nextIssued;

    const record: ExamOperationRecord = {
      id: existing?.id || generateId('exsc_'),
      examId: effectiveExamId,
      session: selectedSession,
      recordType: 'script_dispatch',

      date: opDate,
      roomId,
      roomName,
      staffId: patch.staffId !== undefined ? patch.staffId : existing?.staffId || duty?.staffId,
      subjectName:
        patch.subjectName !== undefined
          ? patch.subjectName
          : existing?.subjectName || subjectOptions[0] || '',
      mainScriptsIssued: nextIssued,
      mainScriptsUsed: nextUsed,
      extraSheetsIssued:
        patch.extraSheetsIssued !== undefined
          ? patch.extraSheetsIssued
          : existing?.extraSheetsIssued ?? 0,
      unusedReturned: Math.max(0, nextIssued - nextUsed),
      updatedAt: now,
    };
    await db.examOperationRecords.put(record);
  };

  // Logistics Supply Item State
  const [newItemName, setNewItemName] = useState('');
  const [newItemUnit, setNewItemUnit] = useState('Pcs');
  const [newItemReq, setNewItemReq] = useState<number>(100);
  const [newItemAvail, setNewItemAvail] = useState<number>(100);

  const handleAddSupplyItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemName.trim()) return;
    const req = Math.max(0, Number(newItemReq) || 0);
    const avail = Math.max(0, Number(newItemAvail) || 0);
    await db.examOperationRecords.put({
      id: generateId('exlg_'),
      examId: effectiveExamId,
      session: selectedSession,
      recordType: 'supply_item',

      date: opDate,
      itemName: newItemName.trim(),
      itemNameBn: newItemName.trim(),
      unit: newItemUnit.trim() || 'Pcs',

      requiredQty: req,
      availableQty: avail,
      supplyStatus: avail >= req ? 'ready' : 'low_stock',

      updatedAt: new Date().toISOString(),
    });
    setNewItemName('');
    toast.success('Supply item added');
  };

  const handleExportInvigilatorPdf = async () => {
    const rows = (rooms || []).map((room, idx) => {
      const duty = invigilatorDuties.find((d) => d.roomId === room.id);
      const mainSt = duty?.staffId ? staffMap.get(duty.staffId) : undefined;
      const asstSt = duty?.assistantStaffId ? staffMap.get(duty.assistantStaffId) : undefined;
      return [
        fmt(idx + 1),
        room.nameBn || room.name,
        fmt(room.capacity),
        mainSt ? (isBn ? mainSt.nameBn || mainSt.name : mainSt.name) : '—',

        asstSt ? (isBn ? asstSt.nameBn || asstSt.name : asstSt.name) : '—',

        duty?.shift || ('Morning'),
      ];
    });
    await exportInstitutionalTablePdf({
      institution,
      staff,
      isBn,
      title: `${currentExam?.name || 'Examination'} — Invigilator Duty Roster`,
      subtitle: `${'Date'}: ${fmt(opDate)} • ${
        'Session'
      }: ${fmt(selectedSession)}`,
      columns: [
        { header: 'SL', align: 'center', width: '44px' },
        { header: 'Room', width: '115px' },
        { header: 'Seats', align: 'center', width: '65px' },
        { header: 'Lead Invigilator' },
        { header: 'Co-Invigilator' },
        { header: 'Shift', width: '130px' },
      ],
      rows,
      filename: `Invigilator_Roster_${opDate}.pdf`,
      leftSignLabel: 'Exam Committee Convener',

    });
  };

  const handleExportBillPdf = async () => {
    const totalAmount = allExamDuties
      .filter((d) => d.staffId && d.attendanceStatus !== 'absent')
      .reduce((sum, d) => sum + (Number(d.honorariumAmount) || 0), 0);

    const assignedRows = allExamDuties
      .filter((d) => d.staffId)
      .map((d, idx) => {
        const st = d.staffId ? staffMap.get(d.staffId) : undefined;
        return [
          fmt(idx + 1),
          fmt(d.date),
          st
            ? `${isBn ? st.nameBn || st.name : st.name} (${
                isBn ? st.designationBn || st.designation : st.designation
              })`
            : '—',
          d.roomName || '—',

          d.shift || '—',

          d.attendanceStatus === 'absent'

            ? 'Absent'
            : 'Present',
          `${fmt(d.attendanceStatus === 'absent' ? 0 : d.honorariumAmount || 0)}`,
          '',
        ];
      });

    await exportInstitutionalTablePdf({
      institution,
      staff,
      isBn,
      orientation: 'landscape',

      title: `${currentExam?.name || 'Exam'} — Invigilator Attendance & Honorarium Bill`,
      subtitle: `${'Total Honorarium'}: ${fmt(totalAmount)}`,
      columns: [
        { header: 'SL', align: 'center', width: '44px' },
        { header: 'Date', align: 'center', width: '85px' },
        { header: 'Invigilator' },
        { header: 'Room', width: '100px' },
        { header: 'Shift', width: '115px' },
        { header: 'Status', align: 'center', width: '80px' },
        { header: 'Amount', align: 'right', width: '85px' },
        { header: 'Signature', width: '105px' },
      ],
      rows: assignedRows,
      filename: `Invigilator_Honorarium_${selectedSession}.pdf`,
      leftSignLabel: 'Exam Convener',

    });
  };

  const handleExportScriptPdf = async () => {
    const rows = (rooms || []).map((rm) => {
      const rec = scriptDispatches.find((d) => d.roomId === rm.id);
      const duty = invigilatorDuties.find((d) => d.roomId === rm.id);
      const stId = rec?.staffId || duty?.staffId;
      const st = stId ? staffMap.get(stId) : undefined;
      const issued = rec?.mainScriptsIssued ?? rm.capacity;
      const used = rec?.mainScriptsUsed ?? issued;
      return [
        rm.nameBn || rm.name,
        rec?.subjectName || '—',

        st ? (isBn ? st.nameBn || st.name : st.name) : '—',

        fmt(issued),
        fmt(used),
        fmt(rec?.extraSheetsIssued ?? 0),
        fmt(Math.max(0, issued - used)),
        '',
      ];
    });
    await exportInstitutionalTablePdf({
      institution,
      staff,
      isBn,
      orientation: 'landscape',

      title: `${currentExam?.name || 'Exam'} — Answer Script Dispatch & Collection Register`,
      subtitle: `${'Date'}: ${fmt(opDate)}`,
      columns: [
        { header: 'Room', width: '95px' },
        { header: 'Subject' },
        { header: 'Invigilator' },
        { header: 'Issued', align: 'center', width: '80px' },
        { header: 'Used', align: 'center', width: '75px' },
        { header: 'Extra', align: 'center', width: '80px' },
        { header: 'Returned', align: 'center', width: '90px' },
        { header: 'Sign', width: '100px' },
      ],
      rows,
      filename: `Answer_Script_Register_${opDate}.pdf`,
    });
  };

  const handleExportLogisticsPdf = async () => {
    await exportInstitutionalTablePdf({
      institution,
      staff,
      isBn,
      title: `${currentExam?.name || 'Exam'} — Supplies & Logistics Inventory`,
      columns: [
        { header: 'SL', align: 'center', width: '48px' },
        { header: 'Item Name' },
        { header: 'Unit', align: 'center', width: '70px' },
        { header: 'Required', align: 'center', width: '110px' },
        { header: 'Available', align: 'center', width: '110px' },
        { header: 'Status', align: 'center', width: '100px' },
      ],
      rows: supplyItems.map((it, idx) => [
        fmt(idx + 1),
        isBn ? it.itemNameBn || it.itemName || '' : it.itemName || '',

        it.unit || 'Pcs',

        fmt(it.requiredQty || 0),
        fmt(it.availableQty || 0),
        (it.availableQty || 0) >= (it.requiredQty || 0)
          ? 'Ready'
          : 'Shortage',
      ]),
      filename: `Exam_Logistics_${selectedSession}.pdf`,
    });
  };

  const activities = [
    {
      id: 'examinee-attendance' as ActivityId,
      nameBn: 'Exam Attendance',

      nameEn: 'Examinee Attendance',

      descBn: 'ClassBased Exam Select and Daily Based Attendance',

      icon: UserCheck,
      accent: 'from-purple-600 to-indigo-600',

      badge: 'Attendance',

    },
    {
      id: 'routine' as ActivityId,
      nameBn: 'Exams Routine',

      nameEn: 'Exam Routine',

      descBn: 'Dates, times and rooms for the whole examination',

      icon: Calendar,
      accent: 'from-blue-500 to-indigo-600',

      badge: 'Schedule',

    },
    {
      id: 'admit-card' as ActivityId,
      nameBn: 'BaseDocument/Letter',

      nameEn: 'Admit Card',

      descBn: 'Digital admit cards with photo, subjects and rules',

      icon: IdCard,
      accent: 'from-emerald-500 to-teal-600',

      badge: 'Card',

    },
    {
      id: 'hall-setup' as ActivityId,
      nameBn: '  Up',

      nameEn: 'Hall Setup',

      descBn: 'Exam halls, rooms and seat allocation',

      icon: LayoutGrid,
      accent: 'from-purple-500 to-violet-600',

      badge: `${rooms?.length || 0} Rooms`,
    },
    {
      id: 'desk-label' as ActivityId,
      nameBn: ' to Base',

      nameEn: 'Desk Label',

      descBn: 'Print desk stickers with roll number, name and class',

      icon: Bookmark,
      accent: 'from-amber-500 to-orange-600',

      badge: 'Stickers',

    },
    {
      id: 'invigilator' as ActivityId,
      nameBn: 'Up',

      nameEn: 'Invigilator Setup',

      descBn: 'Invigilator duty roster by room',

      icon: UserCheck,
      accent: 'from-cyan-500 to-blue-600',

      badge: `${allExamDuties.filter((d) => d.staffId).length} Duties`,
    },
    {
      id: 'attendance-bill' as ActivityId,
      nameBn: 'Base to Attendance and Allowance',

      nameEn: 'Attendance & Bill',

      descBn: 'Invigilator attendance sheet and allowances',

      icon: Clock,
      accent: 'from-rose-500 to-pink-600',

      badge: 'Honorarium',

    },
    {
      id: 'script-dispatch' as ActivityId,
      nameBn: 'AnswerDocument/Letter Distribution and accept',

      nameEn: 'Script Dispatch',

      descBn: 'Answer booklets and extra sheets issued per room',

      icon: FileCheck2,
      accent: 'from-indigo-500 to-blue-700',

      badge: 'Scripts',

    },
    {
      id: 'logistics' as ActivityId,
      nameBn: ' to and ',

      nameEn: 'Logistics',

      descBn: 'Answer scripts, question papers and exam logistics',

      icon: Package,
      accent: 'from-slate-600 to-slate-800',

      badge: `${supplyItems.length} Items`,
    },
  ];

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden print:block print:h-auto print:overflow-visible">
      {activeActivity !== 'none' && (
        <div className="ewc-card shrink-0 px-3 py-1.5 flex items-center justify-between gap-2 print:hidden">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setActiveActivity('none')}
              className="ewc-btn ewc-btn-outline ewc-btn-sm shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{'Back to Grid'}</span>
            </button>

            <div className="h-4 w-px bg-slate-200 shrink-0" />

            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              {activities.map((act) => {
                const Icon = act.icon;
                const isSelected = activeActivity === act.id;
                return (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => setActiveActivity(act.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-indigo-600 text-white shadow-2xs'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{isBn ? act.nameBn : act.nameEn}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {activeActivity === 'examinee-attendance' && (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <InternalExamineeAttendance
            selectedSession={selectedSession}
            selectedExamId={selectedExamId}
          />
        </div>
      )}

      {activeActivity === 'routine' && (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <ExamRoutine initialExamId={selectedExamId} hideTopHeader={true} />
        </div>
      )}

      {activeActivity === 'admit-card' && (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <AdmitCard initialExamId={selectedExamId} hideTopHeader={true} />
        </div>
      )}

      {activeActivity === 'hall-setup' && (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <SeatPlanning
            initialExamId={selectedExamId}
            initialViewMode="grid"
            hideTopHeader={true}
          />
        </div>
      )}

      {activeActivity === 'desk-label' && (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <SeatPlanning
            initialExamId={selectedExamId}
            initialViewMode="stickers"
            hideTopHeader={true}
          />
        </div>
      )}

      {activeActivity === 'invigilator' && (
        <div className="ewc-card flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="shrink-0 px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-indigo-600" />
              <span>
                {'Invigilator Room Duty Roster'}
              </span>
            </h4>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={opDate}
                onChange={(e) => setOpDate(e.target.value)}
                className="ewc-input ewc-input-sm ewc-input-auto"
              />
              <button
                type="button"
                onClick={handleExportInvigilatorPdf}
                className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{'Roster PDF'}</span>
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-auto p-4">
            {(rooms || []).length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                {'Add exam rooms in Hall Setup first.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {(rooms || []).map((room) => {
                  const duty = invigilatorDuties.find((d) => d.roomId === room.id);
                  const rLabel = room.nameBn || room.name;
                  return (
                    <div
                      key={room.id}
                      className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900 text-xs sm:text-sm">
                          {rLabel}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-500 bg-white px-2 py-0.5 rounded-md border border-slate-200">
                          {`Seats: ${room.capacity}`}
                        </span>
                      </div>

                      <div>
                        <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                          {'Lead Invigilator'}
                        </label>
                        <select
                          value={duty?.staffId || ''}
                          onChange={(e) =>
                            upsertRoomDuty(room.id, rLabel, {
                              staffId: e.target.value || undefined,
                            })
                          }
                          className="ewc-input ewc-input-sm w-full"
                        >
                          <option value="">
                            {'-- Select Teacher --'}
                          </option>
                          {(staff || []).map((s) => (
                            <option key={s.id} value={s.id}>
                              {isBn ? s.nameBn || s.name : s.name} (
                              {isBn ? s.designationBn || s.designation : s.designation})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                            {'Co-Invigilator'}
                          </label>
                          <select
                            value={duty?.assistantStaffId || ''}
                            onChange={(e) =>
                              upsertRoomDuty(room.id, rLabel, {
                                assistantStaffId: e.target.value || undefined,
                              })
                            }
                            className="ewc-input ewc-input-sm w-full"
                          >
                            <option value="">{'None'}</option>
                            {(staff || []).map((s) => (
                              <option key={s.id} value={s.id}>
                                {isBn ? s.nameBn || s.name : s.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                            {'Shift'}
                          </label>
                          <input
                            type="text"
                            value={
                              duty?.shift ||
                              ('Morning 10:00 - 1:00')
                            }
                            onChange={(e) =>
                              upsertRoomDuty(room.id, rLabel, { shift: e.target.value })
                            }
                            className="ewc-input ewc-input-sm w-full"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {activeActivity === 'attendance-bill' && (
        <div className="ewc-card flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="shrink-0 px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-rose-600" />
              <span>
                {'Invigilator Attendance & Honorarium Bill'}
              </span>
            </h4>
            <button
              type="button"
              disabled={allExamDuties.filter((d) => d.staffId).length === 0}
              onClick={handleExportBillPdf}
              className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{'Bill Sheet PDF'}</span>
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-auto">
            {allExamDuties.filter((d) => d.staffId).length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                {'Assign room invigilators in "Invigilator Setup" first.'}
              </div>
            ) : (
              <table className="ewc-table w-full text-left">
                <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200 sticky top-0">
                  <tr>
                    <th className="p-2.5">{'Date'}</th>
                    <th className="p-2.5">{'Invigilator'}</th>
                    <th className="p-2.5">{'Room & Shift'}</th>
                    <th className="p-2.5 text-center">{'Attendance'}</th>
                    <th className="p-2.5 text-right">{'Honorarium'}</th>
                    <th className="p-2.5 text-center">{'Paid'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {allExamDuties
                    .filter((d) => d.staffId)
                    .map((duty) => {
                      const st = duty.staffId ? staffMap.get(duty.staffId) : undefined;
                      return (
                        <tr key={duty.id} className="hover:bg-slate-50/70">
                          <td className="p-2.5 font-mono">{fmt(duty.date)}</td>
                          <td className="p-2.5 font-semibold text-slate-800">
                            {st ? (isBn ? st.nameBn || st.name : st.name) : '—'}
                            <div className="text-[11px] text-slate-500 font-normal">
                              {st
                                ? isBn
                                  ? st.designationBn || st.designation
                                  : st.designation
                                : ''}
                            </div>
                          </td>
                          <td className="p-2.5 text-slate-700">
                            {duty.roomName} • {duty.shift}
                          </td>
                          <td className="p-2.5 text-center">
                            <select
                              value={duty.attendanceStatus || 'present'}
                              onChange={(e) =>
                                db.examOperationRecords.update(duty.id, {
                                  attendanceStatus: e.target.value as ExamOperationRecord['attendanceStatus'],
                                  updatedAt: new Date().toISOString(),
                                })
                              }
                              className="ewc-input ewc-input-sm ewc-input-auto"
                            >
                              <option value="present">{'Present'}</option>
                              <option value="absent">{'Absent'}</option>
                              <option value="relieved">{'Relieved'}</option>
                            </select>
                          </td>
                          <td className="p-2.5 text-right">
                            <input
                              type="number"
                              min={0}
                              value={duty.honorariumAmount ?? 300}
                              onChange={(e) =>
                                db.examOperationRecords.update(duty.id, {
                                  honorariumAmount: Number(e.target.value) || 0,
                                  updatedAt: new Date().toISOString(),
                                })
                              }
                              className="ewc-input ewc-input-sm w-24 text-right font-mono"
                            />
                          </td>
                          <td className="p-2.5 text-center">
                            <input
                              type="checkbox"
                              checked={Boolean(duty.honorariumPaid)}
                              onChange={(e) =>
                                db.examOperationRecords.update(duty.id, {
                                  honorariumPaid: e.target.checked,
                                  updatedAt: new Date().toISOString(),
                                })
                              }
                              className="w-4 h-4 rounded text-emerald-600"
                            />
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {activeActivity === 'script-dispatch' && (
        <div className="ewc-card flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="shrink-0 px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 text-indigo-600" />
              <span>
                {'Answer Script Distribution & Collection Register'}
              </span>
            </h4>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={opDate}
                onChange={(e) => setOpDate(e.target.value)}
                className="ewc-input ewc-input-sm ewc-input-auto"
              />
              <button
                type="button"
                onClick={handleExportScriptPdf}
                className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{'Register PDF'}</span>
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-auto">
            <table className="ewc-table w-full text-left">
              <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200 sticky top-0">
                <tr>
                  <th className="p-2.5">{'Room'}</th>
                  <th className="p-2.5">{'Subject'}</th>
                  <th className="p-2.5">{'Invigilator'}</th>
                  <th className="p-2.5 text-center">{'Issued'}</th>
                  <th className="p-2.5 text-center">{'Used'}</th>
                  <th className="p-2.5 text-center">{'Extra'}</th>
                  <th className="p-2.5 text-center">{'Returned'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(rooms || []).map((r) => {
                  const rec = scriptDispatches.find((d) => d.roomId === r.id);
                  const duty = invigilatorDuties.find((d) => d.roomId === r.id);
                  const rName = r.nameBn || r.name;
                  const issued = rec?.mainScriptsIssued ?? r.capacity;
                  const used = rec?.mainScriptsUsed ?? issued;
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="p-2.5 font-bold text-slate-800">{rName}</td>
                      <td className="p-2.5">
                        <input
                          type="text"
                          list="script-subject-list"
                          value={rec?.subjectName || ''}
                          onChange={(e) =>
                            upsertScriptDispatch(r.id, rName, r.capacity, {
                              subjectName: e.target.value,
                            })
                          }
                          placeholder={'Subject...'}
                          className="ewc-input ewc-input-sm w-full min-w-[130px]"
                        />
                      </td>
                      <td className="p-2.5">
                        <select
                          value={rec?.staffId || duty?.staffId || ''}
                          onChange={(e) =>
                            upsertScriptDispatch(r.id, rName, r.capacity, {
                              staffId: e.target.value || undefined,
                            })
                          }
                          className="ewc-input ewc-input-sm w-full min-w-[140px]"
                        >
                          <option value="">{'-- Teacher --'}</option>
                          {(staff || []).map((s) => (
                            <option key={s.id} value={s.id}>
                              {isBn ? s.nameBn || s.name : s.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-2.5 text-center">
                        <input
                          type="number"
                          min={0}
                          value={issued}
                          onChange={(e) =>
                            upsertScriptDispatch(r.id, rName, r.capacity, {
                              mainScriptsIssued: Number(e.target.value) || 0,
                            })
                          }
                          className="ewc-input ewc-input-sm w-16 text-center font-mono"
                        />
                      </td>
                      <td className="p-2.5 text-center">
                        <input
                          type="number"
                          min={0}
                          value={used}
                          onChange={(e) =>
                            upsertScriptDispatch(r.id, rName, r.capacity, {
                              mainScriptsUsed: Number(e.target.value) || 0,
                            })
                          }
                          className="ewc-input ewc-input-sm w-16 text-center font-mono"
                        />
                      </td>
                      <td className="p-2.5 text-center">
                        <input
                          type="number"
                          min={0}
                          value={rec?.extraSheetsIssued ?? 0}
                          onChange={(e) =>
                            upsertScriptDispatch(r.id, rName, r.capacity, {
                              extraSheetsIssued: Number(e.target.value) || 0,
                            })
                          }
                          className="ewc-input ewc-input-sm w-16 text-center font-mono"
                        />
                      </td>
                      <td className="p-2.5 text-center font-mono font-bold text-slate-700">
                        {fmt(Math.max(0, issued - used))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <datalist id="script-subject-list">
              {subjectOptions.map((sub) => (
                <option key={sub} value={sub} />
              ))}
            </datalist>
          </div>
        </div>
      )}

      {activeActivity === 'logistics' && (
        <div className="ewc-card flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="shrink-0 px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-2">
              <Package className="w-4 h-4 text-slate-700" />
              <span>
                {'Examination Supplies & Logistics Inventory'}
              </span>
            </h4>
            <button
              type="button"
              disabled={supplyItems.length === 0}
              onClick={handleExportLogisticsPdf}
              className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{'Inventory PDF'}</span>
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-auto p-4 space-y-4">
            <form
              onSubmit={handleAddSupplyItem}
              className="grid grid-cols-1 sm:grid-cols-5 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200"
            >
              <input
                type="text"
                required
                value={newItemName}
                onChange={(e) => setNewItemName(e.target.value)}
                placeholder={
                  'Supply item name...'
                }
                className="ewc-input ewc-input-sm ewc-input-auto sm:col-span-2"
              />
              <input
                type="number"
                min={0}
                value={newItemReq}
                onChange={(e) => setNewItemReq(Number(e.target.value) || 0)}
                placeholder={'Required'}
                className="ewc-input ewc-input-sm ewc-input-auto font-mono"
              />
              <div className="flex gap-1.5">
                <input
                  type="number"
                  min={0}
                  value={newItemAvail}
                  onChange={(e) => setNewItemAvail(Number(e.target.value) || 0)}
                  placeholder={'In Stock'}
                  className="ewc-input ewc-input-sm w-full font-mono"
                />
                <input
                  type="text"
                  value={newItemUnit}
                  onChange={(e) => setNewItemUnit(e.target.value)}
                  className="ewc-input ewc-input-sm w-16 text-center"
                />
              </div>
              <button
                type="submit"
                className="ewc-btn ewc-btn-primary ewc-btn-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{'Add Item'}</span>
              </button>
            </form>

            {supplyItems.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                {'No logistics items added for this exam yet. Add items above.'}
              </div>
            ) : (
              <table className="ewc-table w-full text-left">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="p-2.5">{'Item'}</th>
                    <th className="p-2.5 text-center">{'Required'}</th>
                    <th className="p-2.5 text-center">{'Available'}</th>
                    <th className="p-2.5 text-center">{'Status'}</th>
                    <th className="p-2.5 text-right">{'Action'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {supplyItems.map((it) => {
                    const ready = (it.availableQty || 0) >= (it.requiredQty || 0);
                    return (
                      <tr key={it.id}>
                        <td className="p-2.5 font-semibold text-slate-800">
                          {isBn ? it.itemNameBn || it.itemName : it.itemName} ({it.unit})
                        </td>
                        <td className="p-2.5 text-center">
                          <input
                            type="number"
                            min={0}
                            value={it.requiredQty ?? 0}
                            onChange={(e) => {
                              const req = Number(e.target.value) || 0;
                              db.examOperationRecords.update(it.id, {
                                requiredQty: req,
                                supplyStatus: (it.availableQty || 0) >= req ? 'ready' : 'low_stock',

                                updatedAt: new Date().toISOString(),
                              });
                            }}
                            className="ewc-input ewc-input-sm w-20 text-center font-mono"
                          />
                        </td>
                        <td className="p-2.5 text-center">
                          <input
                            type="number"
                            min={0}
                            value={it.availableQty ?? 0}
                            onChange={(e) => {
                              const av = Number(e.target.value) || 0;
                              db.examOperationRecords.update(it.id, {
                                availableQty: av,
                                supplyStatus: av >= (it.requiredQty || 0) ? 'ready' : 'low_stock',

                                updatedAt: new Date().toISOString(),
                              });
                            }}
                            className="ewc-input ewc-input-sm w-20 text-center font-mono"
                          />
                        </td>
                        <td className="p-2.5 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-full font-semibold ${
                              ready
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-amber-50 text-amber-700 border border-amber-200'
                            }`}
                          >
                            {ready
                              ? 'Ready'
                              : 'Shortage'}
                          </span>
                        </td>
                        <td className="p-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => db.examOperationRecords.delete(it.id)}
                            className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon ewc-btn-ghost-danger"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {activeActivity === 'none' && (
        <div className="flex-1 min-h-0 overflow-y-auto pr-0.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 h-full content-start">
            {activities.map((act) => {
              const Icon = act.icon;
              return (
                <button
                  key={act.id}
                  onClick={() => setActiveActivity(act.id)}
                  type="button"
                  className="group p-4 bg-white hover:bg-indigo-50/30 rounded-xl border border-slate-200 shadow-2xs hover:shadow-sm hover:border-indigo-300 transition-all text-left flex flex-col justify-between cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <div
                        className={`w-9 h-9 rounded-lg bg-linear-to-br ${act.accent} text-white flex items-center justify-center shadow-2xs group-hover:scale-105 transition-transform`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 group-hover:bg-indigo-50 group-hover:text-indigo-700 group-hover:border-indigo-200 transition-colors">
                        {act.badge}
                      </span>
                    </div>

                    <h4 className="font-bold text-xs sm:text-sm text-slate-900 group-hover:text-indigo-700 transition-colors mb-1">
                      {isBn ? act.nameBn : act.nameEn}
                    </h4>
                    <p className="text-[11px] text-slate-500 leading-snug line-clamp-2">
                      {act.descBn}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
