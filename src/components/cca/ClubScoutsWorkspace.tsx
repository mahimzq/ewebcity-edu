import React, { useState, useEffect, useMemo } from 'react';
import toast from 'react-hot-toast';
import {
  Users,
  UserPlus,
  Plus,
  Search,
  CheckSquare,
  Square,
  Edit3,
  ShieldCheck,
  X,
  FileDown,
  FileText,
  Trash2,
} from 'lucide-react';
import {
  AcademicClass,
  AcademicSection,
  StaffMember,
  Student,
  CcaClub,
} from '../../types';
import { useAppStore } from '../../store/useAppStore';
import { ccaService, HydratedCcaClubMember } from '../../services/ccaService';
import { CONFIGURABLE_CCA_CLUB_TEMPLATES } from '../../data/defaultCcaData';
import {
  generateClubMemberRegisterPdf,
  generateStudentCcaProfilePdf,
} from '../../utils/ccaPdfGenerator';

interface ClubScoutsWorkspaceProps {
  selectedSessionId: string;
  classes: AcademicClass[];
  sections: AcademicSection[];
  students: Student[];
  staff: StaffMember[];
  clubs: CcaClub[];
  onRefresh: () => Promise<void>;
}

const DESIGNATION_OPTIONS = [
  { value: 'president', labelBn: 'Chairman (President)' },
  { value: 'vice_president', labelBn: 'Co--Chairman (Vice President)' },
  { value: 'general_secretary', labelBn: 'General Secretary (General Secretary)' },
  { value: 'patrol_leader', labelBn: 'teamthat / Roll s (Patrol Leader)' },
  { value: 'executive_member', labelBn: 'Executive Member (Executive Member)' },
  { value: 'member', labelBn: 'General Member (General Member)' },
];

export const ClubScoutsWorkspace: React.FC<ClubScoutsWorkspaceProps> = ({
  selectedSessionId,
  classes,
  sections,
  students,
  staff,
  clubs,
  onRefresh,
}) => {
  const { institution, academicSessions } = useAppStore();
  const [selectedClubId, setSelectedClubId] = useState<string>(clubs[0]?.id || '');
  const [selectedClassId, setSelectedClassId] = useState<string>('ALL');
  const [selectedSectionId, setSelectedSectionId] = useState<string>('ALL');
  const [studentSearch, setStudentSearch] = useState<string>('');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [selectedDesignation, setSelectedDesignation] = useState<string>('member');
  const [joinDate, setJoinDate] = useState<string>(new Date().toISOString().slice(0, 10));

  const [members, setMembers] = useState<HydratedCcaClubMember[]>([]);
  const [memberSearch, setMemberSearch] = useState<string>('');
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [editingDesignation, setEditingDesignation] = useState<string>('member');
  const [editingStatus, setEditingStatus] = useState<HydratedCcaClubMember['status']>('active');

  // Club Create/Edit Modal
  const [isClubModalOpen, setIsClubModalOpen] = useState(false);
  const [clubForm, setClubForm] = useState<{
    id?: string;
    code: string;
    nameBn: string;
    nameEn: string;
    clubType: CcaClub['clubType'];
    moderatorTeacherId: string;
    assistantTeacherId: string;
    establishedDate: string;
  }>({
    code: '',

    nameBn: '',

    nameEn: '',

    clubType: 'CLUB',

    moderatorTeacherId: staff[0]?.id || '',

    assistantTeacherId: '',

    establishedDate: new Date().toISOString().slice(0, 10),
  });

  const activeClub = useMemo(
    () => clubs.find((c) => c.id === selectedClubId) || clubs[0],
    [clubs, selectedClubId]
  );

  const staffMap = useMemo(() => new Map(staff.map((s) => [s.id, s])), [staff]);

  const loadMembers = async (clubId: string, sessionId: string) => {
    if (!clubId || !sessionId) {
      setMembers([]);
      return;
    }
    try {
      const list = await ccaService.getClubMembersHydrated(clubId, sessionId);
      setMembers(list);
    } catch {
      setMembers([]);
    }
  };

  useEffect(() => {
    if (activeClub?.id) {
      setSelectedClubId(activeClub.id);
      loadMembers(activeClub.id, selectedSessionId);
    } else {
      setMembers([]);
    }
  }, [activeClub?.id, selectedSessionId]);

  const alreadyEnrolledActiveIds = useMemo(
    () => new Set(members.filter((m) => m.status === 'active').map((m) => m.studentId)),
    [members]
  );

  // Filter real students by Class -> Section -> Search
  const filteredCandidateStudents = useMemo(() => {
    return students.filter((st) => {
      if (selectedClassId !== 'ALL') {
        const clsObj = classes.find((c) => c.id === selectedClassId);
        const matchesClass =
          st.classId === selectedClassId ||
          (clsObj && (st.class === clsObj.name || st.class === clsObj.nameBn || st.class === clsObj.code));
        if (!matchesClass) return false;
      }

      if (selectedSectionId !== 'ALL') {
        const secObj = sections.find((s) => s.id === selectedSectionId);
        const matchesSec =
          st.sectionId === selectedSectionId ||
          (secObj && (st.section === secObj.name || st.section === secObj.nameBn));
        if (!matchesSec) return false;
      }

      if (studentSearch.trim()) {
        const q = studentSearch.trim().toLowerCase();
        const match =
          (st.nameBn || '').toLowerCase().includes(q) ||
          (st.name || '').toLowerCase().includes(q) ||
          (st.roll || '').toLowerCase().includes(q) ||
          (st.studentId || '').toLowerCase().includes(q);
        if (!match) return false;
      }

      return true;
    });
  }, [students, classes, sections, selectedClassId, selectedSectionId, studentSearch]);

  const eligibleSelectableIds = useMemo(
    () =>
      filteredCandidateStudents
        .filter((s) => !alreadyEnrolledActiveIds.has(s.id))
        .map((s) => s.id),
    [filteredCandidateStudents, alreadyEnrolledActiveIds]
  );

  const handleToggleSelectStudent = (studentId: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId]
    );
  };

  const handleToggleSelectAllVisible = () => {
    const allSelected =
      eligibleSelectableIds.length > 0 &&
      eligibleSelectableIds.every((id) => selectedStudentIds.includes(id));
    if (allSelected) {
      setSelectedStudentIds((prev) =>
        prev.filter((id) => !eligibleSelectableIds.includes(id))
      );
    } else {
      setSelectedStudentIds((prev) =>
        Array.from(new Set([...prev, ...eligibleSelectableIds]))
      );
    }
  };

  const handleBulkEnrollSave = async () => {
    if (!activeClub) {
      toast.error('Select a club or scout unit first.');
      return;
    }
    if (selectedStudentIds.length === 0) {
      toast.error('Select at least one student to add as a member.');
      return;
    }

    try {
      const desOption = DESIGNATION_OPTIONS.find((d) => d.value === selectedDesignation);
      const res = await ccaService.enrollClubMembersBulk({
        clubId: activeClub.id,
        sessionId: selectedSessionId,
        studentIds: selectedStudentIds,
        designation: selectedDesignation,
        designationBn: desOption?.labelBn.split(' (')[0],
        joinDate,
      });

      setSelectedStudentIds([]);
      await loadMembers(activeClub.id, selectedSessionId);

      if (res.enrolled.length > 0) {
        toast.success(
          `${String(res.enrolled.length)} student(s) added to '${activeClub.nameBn}' successfully.`
        );
      }
      if (res.skippedDuplicateStudentIds.length > 0) {
        toast(
          `${String(res.skippedDuplicateStudentIds.length)} student(s) were already members and were skipped.`
        );
      }
    } catch (err: any) {
      toast.error(err?.message || 'Member registration failed.');
    }
  };

  const handleSaveClub = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const saved = await ccaService.saveClub({
        id: clubForm.id,
        code: clubForm.code,
        nameBn: clubForm.nameBn,
        nameEn: clubForm.nameEn,
        clubType: clubForm.clubType,
        moderatorTeacherId: clubForm.moderatorTeacherId,
        assistantTeacherId: clubForm.assistantTeacherId || undefined,
        establishedDate: clubForm.establishedDate,
      });
      await onRefresh();
      setSelectedClubId(saved.id);
      setIsClubModalOpen(false);
      toast.success('Club / unit saved.');
    } catch (err: any) {
      toast.error(err?.message || 'Club could not be saved.');
    }
  };

  const handleQuickCreateFromTemplate = async (templateCode: string) => {
    if (!staff[0]?.id) {
      toast.error('Add at least one teacher or staff member before forming a club.');
      return;
    }
    try {
      const created = await ccaService.createSuggestedClubFromTemplate(
        templateCode,
        staff[0].id
      );
      await onRefresh();
      setSelectedClubId(created.id);
      toast.success(`'${created.nameBn}' created.`);
    } catch (err: any) {
      toast.error(err?.message || 'The club could not be processed.');
    }
  };

  const filteredMembers = useMemo(() => {
    if (!memberSearch.trim()) return members;
    const q = memberSearch.trim().toLowerCase();
    return members.filter(
      (m) =>
        (m.studentNameBn || '').toLowerCase().includes(q) ||
        (m.studentName || '').toLowerCase().includes(q) ||
        (m.memberRegNo || '').toLowerCase().includes(q) ||
        (m.historicalRoll || '').toLowerCase().includes(q)
    );
  }, [members, memberSearch]);

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-white rounded-lg border border-slate-200 overflow-hidden">
      {/* Top Club Selector Bar */}
      <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50/80 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 overflow-x-auto max-w-full">
          <span className="text-xs font-semibold text-slate-700 shrink-0"> Club/Unit:</span>
          {clubs.map((club) => (
            <button
              key={club.id}
              type="button"
              onClick={() => setSelectedClubId(club.id)}
              className={`px-3 py-1 rounded-md text-xs font-medium border transition-colors shrink-0 ${
                activeClub?.id === club.id
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {club.nameBn}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <select
            aria-label="that Club Template From quick Formation"
            value=""
            onChange={(e) => {
              if (e.target.value) handleQuickCreateFromTemplate(e.target.value);
            }}
            className="ewc-input ewc-input-sm ewc-input-auto"
          >
            <option value="">+ that Club/Scout quick Formation...</option>
            {CONFIGURABLE_CCA_CLUB_TEMPLATES.map((tpl) => (
              <option key={tpl.code} value={tpl.code}>
                {tpl.nameBn}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              setClubForm({
                id: undefined,
                code: '',

                nameBn: '',

                nameEn: '',

                clubType: 'CLUB',

                moderatorTeacherId: staff[0]?.id || '',

                assistantTeacherId: '',

                establishedDate: new Date().toISOString().slice(0, 10),
              });
              setIsClubModalOpen(true);
            }}
            className="ewc-btn ewc-btn-primary ewc-btn-sm"
          >
            <Plus className="w-3.5 h-3.5" /> New Club Formation
          </button>
        </div>
      </div>

      {/* Main Split Workspace: Left Bulk Enrollment Workflow (50%) | Right Club Member Register (50%) */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        {/* Left Panel: Session -> Class -> Section -> Student Selection -> Club -> Designation -> Save */}
        <div className="lg:col-span-6 flex flex-col min-h-0">
          <div className="px-4 py-2.5 bg-slate-50/50 border-b border-slate-200 space-y-2 shrink-0">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <UserPlus className="w-3.5 h-3.5 text-indigo-600" />
                Based quick Member included (Class → Section → Student → Designation → Save/Preserve)
              </span>
              <span className="text-[11px] font-medium text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                Selected: {String(selectedStudentIds.length)} person(s)
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              <select
                aria-label="Class Select"
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="ewc-input ewc-input-sm ewc-input-auto"
              >
                <option value="ALL">All Class</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nameBn || c.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Section Select"
                value={selectedSectionId}
                onChange={(e) => setSelectedSectionId(e.target.value)}
                className="ewc-input ewc-input-sm ewc-input-auto"
              >
                <option value="ALL">All Section</option>
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nameBn || s.name}
                  </option>
                ))}
              </select>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Name, Roll or ID..."
                  className="ewc-input ewc-input-sm w-full"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center pt-1 text-xs">
              <select
                aria-label="Designation Select"
                value={selectedDesignation}
                onChange={(e) => setSelectedDesignation(e.target.value)}
                className="ewc-input ewc-input-sm ewc-input-auto"
              >
                {DESIGNATION_OPTIONS.map((d) => (
                  <option key={d.value} value={d.value}>
                    {d.labelBn}
                  </option>
                ))}
              </select>

              <input
                type="date"
                value={joinDate}
                onChange={(e) => setJoinDate(e.target.value)}
                className="ewc-input ewc-input-sm ewc-input-auto"
              />

              <button
                type="button"
                disabled={!activeClub || selectedStudentIds.length === 0}
                onClick={handleBulkEnrollSave}
                className="ewc-btn ewc-btn-primary ewc-btn-sm"
              >
                Member Base Save/Preserve ({String(selectedStudentIds.length)})
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto">
            <table className="ewc-table w-full text-left">
              <thead className="bg-slate-50 sticky top-0 z-10 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                <tr>
                  <th className="py-2 px-3 w-8">
                    <button
                      type="button"
                      onClick={handleToggleSelectAllVisible}
                      className="text-slate-500 hover:text-indigo-600"
                      title="View All eligible Student Select"
                    >
                      <CheckSquare className="w-3.5 h-3.5" />
                    </button>
                  </th>
                  <th className="py-2 px-2">Roll</th>
                  <th className="py-2 px-3">Student name</th>
                  <th className="py-2 px-2">Class and Section</th>
                  <th className="py-2 px-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCandidateStudents.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400">
                      No student matches the selected filter.
                    </td>
                  </tr>
                ) : (
                  filteredCandidateStudents.map((st) => {
                    const isAlreadyMember = alreadyEnrolledActiveIds.has(st.id);
                    const isChecked = selectedStudentIds.includes(st.id);
                    return (
                      <tr
                        key={st.id}
                        onClick={() => !isAlreadyMember && handleToggleSelectStudent(st.id)}
                        className={`cursor-pointer ${
                          isAlreadyMember
                            ? 'bg-slate-50/70 opacity-60 cursor-not-allowed'
                            : isChecked
                            ? 'bg-indigo-50/60'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-2 px-3">
                          {isAlreadyMember ? (
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                          ) : isChecked ? (
                            <CheckSquare className="w-3.5 h-3.5 text-indigo-600" />
                          ) : (
                            <Square className="w-3.5 h-3.5 text-slate-300" />
                          )}
                        </td>
                        <td className="py-2 px-2 font-semibold text-slate-700">
                          {String(st.roll)}
                        </td>
                        <td className="py-2 px-3 font-medium text-slate-900">
                          {st.nameBn || st.name}
                          <span className="block text-[10px] text-slate-400">
                            ID: {st.studentId}
                          </span>
                        </td>
                        <td className="py-2 px-2 text-slate-600">
                          {st.class} {st.section ? `(${st.section})` : ''}
                        </td>
                        <td className="py-2 px-2">
                          {isAlreadyMember ? (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-medium">
                              included
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-400">Selecteligible</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Panel: Selected Club's Session Member Register */}
        <div className="lg:col-span-6 flex flex-col min-h-0">
          {!activeClub ? (
            <div className="flex-1 flex items-center justify-center p-8 text-xs text-slate-400">
              Select a club from the list, or create a new club.
            </div>
          ) : (
            <>
              <div className="px-4 py-2.5 bg-slate-50/50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {activeClub.nameBn} — Member Register ({String(members.length)} person(s))
                  </h3>
                  <p className="text-[11px] text-slate-500">
                   s Teacher:{' '}
                    {staffMap.get(activeClub.moderatorTeacherId)?.nameBn ||
                      staffMap.get(activeClub.moderatorTeacherId)?.name ||
                      'prescribed '}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={memberSearch}
                      onChange={(e) => setMemberSearch(e.target.value)}
                      placeholder="Member June..."
                      className="ewc-input ewc-input-sm w-36"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const sessionObj = academicSessions.find(
                          (s) => s.id === selectedSessionId
                        );
                        const sessionName =
                          sessionObj?.name ||
                          selectedSessionId.replace('session-', '');

                        await generateClubMemberRegisterPdf({
                          institution,
                          sessionName,
                          club: activeClub,
                          members: filteredMembers,
                          staff,
                        });
                        toast.success('Club member register PDF downloaded.');
                      } catch (err: any) {
                        toast.error(err?.message || 'Register PDF could not be created.');
                      }
                    }}
                    className="ewc-btn ewc-btn-secondary ewc-btn-sm"
                  >
                    <FileDown className="w-3.5 h-3.5" /> Register PDF
                  </button>
                  {(activeClub.isCustom || activeClub.sourceType === 'INSTITUTION') && (
                    <button
                      type="button"
                      onClick={async () => {
                        const confirmed = window.confirm(
                          `Delete the club "${activeClub.nameBn}"? All of its memberships will be removed.`
                        );
                        if (!confirmed) return;
                        try {
                          await ccaService.deleteClub(activeClub.id);
                          setSelectedClubId(null);
                          await onRefresh();
                          toast.success('Club deleteed successfully.');
                        } catch (err: any) {
                          toast.error(err?.message || 'Club could not be deleteed.');
                        }
                      }}
                      className="ewc-btn ewc-btn-danger ewc-btn-sm"
                      title="Club Delete "
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setClubForm({
                        id: activeClub.id,
                        code: activeClub.code || '',

                        nameBn: activeClub.nameBn,
                        nameEn: activeClub.nameEn || '',

                        clubType: activeClub.clubType || 'CLUB',

                        moderatorTeacherId: activeClub.moderatorTeacherId,
                        assistantTeacherId: activeClub.assistantTeacherId || '',

                        establishedDate:
                          activeClub.establishedDate ||
                          new Date().toISOString().slice(0, 10),
                      });
                      setIsClubModalOpen(true);
                    }}
                    className="ewc-btn ewc-btn-outline ewc-btn-sm"
                  >
                    <Edit3 className="w-3 h-3" /> Club Information
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto">
                <table className="ewc-table w-full text-left">
                  <thead className="bg-slate-50 sticky top-0 z-10 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                    <tr>
                      <th className="py-2 px-3">Member No.</th>
                      <th className="py-2 px-3">Student (Roll and Class)</th>
                      <th className="py-2 px-3">Designation</th>
                      <th className="py-2 px-3">Joining</th>
                      <th className="py-2 px-3">Status and Edit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredMembers.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-10 text-center text-slate-400">
                          No members are registered in this club for this session yet.
                        </td>
                      </tr>
                    ) : (
                      filteredMembers.map((m) => {
                        const isEditing = editingMemberId === m.id;
                        const desLabel =
                          m.designationBn ||
                          DESIGNATION_OPTIONS.find((d) => d.value === m.designation)
                            ?.labelBn.split(' (')[0] ||
                          m.designation;
                        return (
                          <tr key={m.id} className="hover:bg-slate-50">
                            <td className="py-2 px-3 font-mono text-[11px] text-slate-600">
                              {m.memberRegNo}
                            </td>
                            <td className="py-2 px-3">
                              <div className="font-medium text-slate-900">
                                {m.studentNameBn || m.studentName}
                              </div>
                              <div className="text-[10px] text-slate-500">
                                Class: {m.historicalClassNameBn} • Roll:{' '}
                                {String(m.historicalRoll)}
                              </div>
                            </td>
                            <td className="py-2 px-3">
                              {isEditing ? (
                                <select
                                  value={editingDesignation}
                                  onChange={(e) => setEditingDesignation(e.target.value)}
                                  className="ewc-input ewc-input-sm ewc-input-auto"
                                >
                                  {DESIGNATION_OPTIONS.map((d) => (
                                    <option key={d.value} value={d.value}>
                                      {d.labelBn}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <span className="font-medium text-indigo-700">
                                  {desLabel}
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-3 text-slate-500">
                              {String(m.joinDate)}
                            </td>
                            <td className="py-2 px-3">
                              {isEditing ? (
                                <div className="flex items-center gap-1.5">
                                  <select
                                    value={editingStatus}
                                    onChange={(e) =>
                                      setEditingStatus(
                                        e.target.value as HydratedCcaClubMember['status']

                                      )
                                    }
                                    className="ewc-input ewc-input-sm ewc-input-auto"
                                  >
                                    <option value="active"></option>
                                    <option value="inactive"></option>
                                    <option value="alumni"></option>
                                  </select>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      try {
                                        const opt = DESIGNATION_OPTIONS.find(
                                          (d) => d.value === editingDesignation
                                        );
                                        await ccaService.updateClubMember(m.id, {
                                          designation: editingDesignation,
                                          designationBn: opt?.labelBn.split(' (')[0],
                                          status: editingStatus,
                                        });
                                        setEditingMemberId(null);
                                        await loadMembers(
                                          activeClub.id,
                                          selectedSessionId
                                        );
                                        toast.success('Member information not found.');
                                      } catch (err: any) {
                                        toast.error(err?.message || 'No Failed.');
                                      }
                                    }}
                                    className="ewc-btn ewc-btn-primary ewc-btn-sm"
                                  >
                                    Save/Preserve
                                  </button>
                                </div>
                              ) : (
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                                      m.status === 'active'

                                        ? 'bg-emerald-50 text-emerald-700'
                                        : 'bg-slate-100 text-slate-600'
                                    }`}
                                  >
                                    {m.status === 'active' ? '' : m.status}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingMemberId(m.id);
                                      setEditingDesignation(m.designation);
                                      setEditingStatus(m.status);
                                    }}
                                    className="text-indigo-600 hover:underline text-[11px]"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      try {
                                        const sessionObj = academicSessions.find(
                                          (s) => s.id === selectedSessionId
                                        );
                                        const sessionName =
                                          sessionObj?.name ||
                                          selectedSessionId.replace('session-', '');

                                        const profile =
                                          await ccaService.getStudentCcaProfileHydrated(
                                            m.studentId,
                                            selectedSessionId
                                          );
                                        await generateStudentCcaProfilePdf({
                                          institution,
                                          sessionName,
                                          ...profile,
                                          staff,
                                        });
                                        toast.success(
                                          'Student co-curricular profile PDF downloaded.'
                                        );
                                      } catch (err: any) {
                                        toast.error(
                                          err?.message || 'Profile PDF could not be created.'

                                        );
                                      }
                                    }}
                                    className="inline-flex items-center gap-0.5 text-emerald-700 hover:underline text-[11px] font-medium"
                                    title="Student co-curricular profile PDF"
                                  >
                                    <FileText className="w-3 h-3" /> Profile PDF
                                  </button>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const confirmed = window.confirm(
                                        `Remove the student "${m.studentNameBn || m.studentName}" from the member list of this club?`
                                      );
                                      if (!confirmed) return;
                                      try {
                                        await ccaService.deleteClubMember(m.id);
                                        await loadMembers(activeClub.id, selectedSessionId);
                                        toast.success('Member Position deleteed successfully.');
                                      } catch (err: any) {
                                        toast.error(err?.message || 'Member could not be deleteed.');
                                      }
                                    }}
                                    className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
                                    title="Member Position Delete "
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Modal: Create / Edit Club */}
      {isClubModalOpen && (
        <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="ewc-modal w-full max-w-md overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h3 className="text-sm font-bold text-slate-900">
                {clubForm.id ? 'Club / Unit Edit' : 'New Club / Scout Unit Formation'}
              </h3>
              <button
                type="button"
                onClick={() => setIsClubModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveClub} className="p-4 space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Club or unit name *
                </label>
                <input
                  type="text"
                  required
                  value={clubForm.nameBn}
                  onChange={(e) => setClubForm({ ...clubForm, nameBn: e.target.value })}
                  placeholder="e.g. Science Club / Scouts"
                  className="ewc-input ewc-input-sm w-full"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">brief </label>
                  <input
                    type="text"
                    value={clubForm.code}
                    onChange={(e) => setClubForm({ ...clubForm, code: e.target.value })}
                    placeholder="Such As: CLUB-SCI"
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Formation date</label>
                  <input
                    type="date"
                    value={clubForm.establishedDate}
                    onChange={(e) =>
                      setClubForm({ ...clubForm, establishedDate: e.target.value })
                    }
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                 Teacher in charge *
                </label>
                <select
                  required
                  value={clubForm.moderatorTeacherId}
                  onChange={(e) =>
                    setClubForm({ ...clubForm, moderatorTeacherId: e.target.value })
                  }
                  className="ewc-input ewc-input-sm w-full"
                >
                  <option value="">Select a teacher</option>
                  {staff.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.nameBn || st.name} ({st.designationBn || st.designation})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Assistants Teacher (Optional)
                </label>
                <select
                  value={clubForm.assistantTeacherId}
                  onChange={(e) =>
                    setClubForm({ ...clubForm, assistantTeacherId: e.target.value })
                  }
                  className="ewc-input ewc-input-sm w-full"
                >
                  <option value="">prescribed </option>
                  {staff.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.nameBn || st.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsClubModalOpen(false)}
                  className="ewc-btn ewc-btn-outline ewc-btn-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="ewc-btn ewc-btn-primary ewc-btn-sm"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
