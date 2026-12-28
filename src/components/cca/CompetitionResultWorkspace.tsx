import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Trophy,
  UserPlus,
  Users,
  Award,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Calculator,
  Search,
  Trash2,
  Gavel,
  X,
  Check,
  FileDown,
  FileText,
  Shirt,
  ClipboardList,
  Eye,
  CheckSquare,
  Square,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useAuthStore } from '../../store/useAuthStore';
import {
  ccaService,
  HydratedCcaParticipant,
  ParticipantScoreDraftInput,
} from '../../services/ccaService';
import {
  CcaCompetitionGroup,
  CcaEventCalendar,
  CcaEventItemConfig,
  CcaItemMaster,
  CcaParticipantAttendance,
  CcaPrizeStatus,
  CcaScoringMethod,
  HydratedCcaJerseyAssignment,
  CcaJerseySize,
  CcaJerseyPreparationStatus,
  CcaJerseyDistributionStatus,
} from '../../types/cca';
import {
  generateEventParticipantCallSheetPdf,
  generateJudgeEvaluationSheetPdf,
  generateFinalResultPrizeRegisterPdf,
  generateCertificatesPdf,
  generateStudentCcaProfilePdf,
  generateSportParticipantListPdf,
  generateJerseyPrintingListPdf,
  generateJerseyDistributionRegisterPdf,
} from '../../utils/ccaPdfGenerator';
import { CcaPdfPreviewModal } from './CcaPdfPreviewModal';

interface CompetitionResultWorkspaceProps {
  selectedSessionId: string;
}

const SCORING_METHOD_LABELS: Record<CcaScoringMethod, string> = {
  JUDGE_AVERAGE: "Judges' marks (by rank)",

  JUDGE_SUM: 'Judges Total Number (Maximum Serial)',

  POINTS: 'Marks received (maximum)',

  TIME_ASC: ' Based — /Swimming (OverallLower  )',

  DISTANCE_DESC: 'Distance/Higherbased — Jump/Throw (Maximum )',

  DIRECT_RANK: 'Direct Position Assignment (1st, 2, 3)',

  PARTICIPATION_ONLY: 'Participation (where applicable)',

};

const ATTENDANCE_LABELS: Record<CcaParticipantAttendance, string> = {
  REGISTERED: 'Registered',

  PRESENT: 'Present',

  ABSENT: 'Absent',

  DISQUALIFIED: 'Cancel (DQ)',

  WITHDRAWN: 'Withdrawal',

};

const PRIZE_STATUS_LABELS: Record<CcaPrizeStatus, string> = {
  NONE: 'Applicable ',

  ELIGIBLE: 'Nominated for awards',

  AWARDED: 'Award Assigned',

  DISTRIBUTED: 'Award Provide Complete',

};

export const CompetitionResultWorkspace: React.FC<CompetitionResultWorkspaceProps> = ({
  selectedSessionId,
}) => {
  const {
    institution,
    academicSessions,
    students,
    academicClasses: classes,
    academicSections: sections,
    staff,
  } = useAppStore();
  const { currentUser } = useAuthStore();

  const [subView, setSubView] = useState<
    'PARTICIPANT_ROSTER' | 'REGISTRATION' | 'SCORES' | 'JERSEY_MANAGEMENT'
  >('PARTICIPANT_ROSTER');

  // Jersey Management state
  const [jerseySubTab, setJerseySubTab] = useState<'PREPARATION' | 'DISTRIBUTION'>('PREPARATION');
  const [jerseyAssignments, setJerseyAssignments] = useState<HydratedCcaJerseyAssignment[]>([]);
  const [isJerseyLoading, setIsJerseyLoading] = useState<boolean>(false);
  const [jerseyDrafts, setJerseyDrafts] = useState<
    Record<
      string,
      {
        jerseyNo: string;
        jerseyShortName: string;
        jerseySize: string;
        quantity: number;
        color?: string;
        sleeveType?: 'HALF' | 'FULL';
        preparationStatus?: CcaJerseyPreparationStatus;
      }
    >
  >({});
  const [selectedJerseyIds, setSelectedJerseyIds] = useState<string[]>([]);
  const [distDate, setDistDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [distRecipient, setDistRecipient] = useState<string>('');

  // Roster search state & selection
  const [rosterSearch, setRosterSearch] = useState<string>('');
  const [selectedRosterParticipantIds, setSelectedRosterParticipantIds] = useState<string[]>([]);

  // PDF Preview Modal state
  const [pdfModalState, setPdfModalState] = useState<{
    isOpen: boolean;
    title: string;
    filename: string;
    pdfBytes: Uint8Array | null;
  }>({
    isOpen: false,
    title: '',

    filename: '',

    pdfBytes: null,
  });

  const [events, setEvents] = useState<CcaEventCalendar[]>([]);
  const [items, setItems] = useState<CcaItemMaster[]>([]);
  const [groups, setGroups] = useState<CcaCompetitionGroup[]>([]);
  const [eventItems, setEventItems] = useState<CcaEventItemConfig[]>([]);

  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [selectedItemId, setSelectedItemId] = useState<string>('');
  const [selectedGroupId, setSelectedGroupId] = useState<string>('');

  const [participants, setParticipants] = useState<HydratedCcaParticipant[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Registration state
  const [regMode, setRegMode] = useState<'INDIVIDUAL' | 'TEAM'>('INDIVIDUAL');
  const [filterClassId, setFilterClassId] = useState<string>('');
  const [filterSectionId, setFilterSectionId] = useState<string>('');
  const [studentSearch, setStudentSearch] = useState<string>('');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [regRemarks, setRegRemarks] = useState<string>('');

  // Team registration fields
  const [teamNameBn, setTeamNameBn] = useState<string>('');
  const [houseName, setHouseName] = useState<string>('');
  const [captainStudentId, setCaptainStudentId] = useState<string>('');

  // Score workspace state
  const [scoringMethod, setScoringMethod] = useState<CcaScoringMethod>('JUDGE_AVERAGE');
  const [allowTies, setAllowTies] = useState<boolean>(false);
  const [scoreDrafts, setScoreDrafts] = useState<Record<string, ParticipantScoreDraftInput>>({});
  const [tiePositions, setTiePositions] = useState<number[]>([]);

  // Judge modal state
  const [activeJudgeParticipant, setActiveJudgeParticipant] =
    useState<HydratedCcaParticipant | null>(null);
  const [selectedJudgeStaffId, setSelectedJudgeStaffId] = useState<string>('');
  const [judgeTotalScore, setJudgeTotalScore] = useState<string>('');
  const [judgeRemarks, setJudgeRemarks] = useState<string>('');

  const showMessage = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  };

  const loadContextData = useCallback(async () => {
    if (!selectedSessionId) return;
    try {
      const [evList, itemList, grpList] = await Promise.all([
        ccaService.getEventsBySession(selectedSessionId),
        ccaService.getMasterItems({ status: 'active' }),
        ccaService.getCompetitionGroups(selectedSessionId),
      ]);
      setEvents(evList);
      setItems(itemList);
      setGroups(grpList);

      const nextEventId =
        selectedEventId && evList.some((e) => e.id === selectedEventId)
          ? selectedEventId
          : evList[0]?.id || '';
      setSelectedEventId(nextEventId);

      const nextItemId =
        selectedItemId && itemList.some((i) => i.id === selectedItemId)
          ? selectedItemId
          : itemList[0]?.id || '';
      setSelectedItemId(nextItemId);

      const nextGroupId =
        selectedGroupId && grpList.some((g) => g.id === selectedGroupId)
          ? selectedGroupId
          : grpList[0]?.id || '';
      setSelectedGroupId(nextGroupId);
    } catch (err: any) {
      showMessage('error', err?.message || 'Could not load the data.');
    }
  }, [selectedSessionId, selectedEventId, selectedItemId, selectedGroupId]);

  useEffect(() => {
    loadContextData();
  }, [loadContextData]);

  // Load event items & participants when event/item/group changes
  const loadParticipantsAndConfig = useCallback(async () => {
    if (!selectedEventId) {
      setParticipants([]);
      setEventItems([]);
      return;
    }
    try {
      const [evItems, partList] = await Promise.all([
        ccaService.getEventItems(selectedEventId),
        ccaService.getEventParticipantsHydrated(selectedEventId, {
          itemId: selectedItemId || undefined,
          competitionGroupId: selectedGroupId || undefined,
        }),
      ]);
      setEventItems(evItems);
      setParticipants(partList);

      const matchedConfig = evItems.find(
        (cfg) =>
          cfg.itemId === selectedItemId && cfg.competitionGroupId === selectedGroupId
      );
      const selectedMaster = items.find((i) => i.id === selectedItemId);

      if (matchedConfig) {
        setScoringMethod(matchedConfig.scoringMethod);
        setAllowTies(matchedConfig.allowTies);
      } else if (selectedMaster) {
        setScoringMethod(
          selectedMaster.defaultScoringMethod ||
            (selectedMaster.isCompetitive ? 'JUDGE_AVERAGE' : 'PARTICIPATION_ONLY')
        );
      }

      if (selectedMaster) {
        setRegMode(selectedMaster.isTeamEvent ? 'TEAM' : 'INDIVIDUAL');
      }

      // Initialize score drafts from loaded participants
      const drafts: Record<string, ParticipantScoreDraftInput> = {};
      for (const p of partList) {
        drafts[p.id] = {
          participantId: p.id,
          attendance: p.attendance === 'REGISTERED' ? 'PRESENT' : p.attendance,
          finalScore: p.finalScore ?? null,
          performanceMetric: p.performanceMetric ?? '',

          directRank: p.rank ?? p.provisionalRank ?? null,
          remarks: p.remarks ?? '',

        };
      }
      setScoreDrafts(drafts);
    } catch (err: any) {
      showMessage('error', err?.message || 'The participant list could not be loaded.');
    }
  }, [selectedEventId, selectedItemId, selectedGroupId, items]);

  useEffect(() => {
    loadParticipantsAndConfig();
  }, [loadParticipantsAndConfig]);

  const selectedGroup = useMemo(
    () => groups.find((g) => g.id === selectedGroupId),
    [groups, selectedGroupId]
  );

  const selectedMasterItem = useMemo(
    () => items.find((i) => i.id === selectedItemId),
    [items, selectedItemId]
  );

  const activeEventItemConfig = useMemo(
    () =>
      eventItems.find(
        (cfg) =>
          cfg.itemId === selectedItemId && cfg.competitionGroupId === selectedGroupId
      ),
    [eventItems, selectedItemId, selectedGroupId]
  );

  // Eligible classes based on selected competition division
  const eligibleClasses = useMemo(() => {
    if (!selectedGroup || !selectedGroup.allowedClassIds.length) {
      return classes;
    }
    return classes.filter((c) => selectedGroup.allowedClassIds.includes(c.id));
  }, [classes, selectedGroup]);

  useEffect(() => {
    if (
      filterClassId &&
      eligibleClasses.length > 0 &&
      !eligibleClasses.some((c) => c.id === filterClassId)
    ) {
      setFilterClassId('');
    }
  }, [eligibleClasses, filterClassId]);

  const availableSections = useMemo(() => {
    if (!filterClassId) return sections;
    return sections.filter((s) => s.classId === filterClassId);
  }, [sections, filterClassId]);

  const registeredStudentIdsInDivision = useMemo(() => {
    const ids = new Set<string>();
    for (const p of participants) {
      ids.add(p.studentId);
      if (p.team?.memberStudentIds) {
        p.team.memberStudentIds.forEach((mId) => ids.add(mId));
      }
    }
    return ids;
  }, [participants]);

  // Filtered students for registration
  const filteredStudents = useMemo(() => {
    const allowedSet =
      selectedGroup && selectedGroup.allowedClassIds.length > 0
        ? new Set(selectedGroup.allowedClassIds)
        : null;

    const q = studentSearch.trim().toLowerCase();

    return students.filter((st) => {
      if (st.status && st.status !== 'active') return false;
      if (allowedSet && st.classId && !allowedSet.has(st.classId)) return false;
      if (filterClassId && st.classId !== filterClassId) return false;
      if (filterSectionId && st.sectionId !== filterSectionId) return false;
      if (q) {
        const matchName =
          st.name.toLowerCase().includes(q) ||
          (st.nameBn && st.nameBn.toLowerCase().includes(q)) ||
          st.roll.toString().includes(q) ||
          (st.studentId && st.studentId.toLowerCase().includes(q));
        if (!matchName) return false;
      }
      return true;
    });
  }, [students, selectedGroup, filterClassId, filterSectionId, studentSearch]);

  const toggleStudentSelection = (studentId: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(studentId)
        ? prev.filter((id) => id !== studentId)
        : [...prev, studentId]
    );
  };

  const handleBulkIndividualRegister = async () => {
    if (!selectedEventId || !selectedItemId || !selectedGroupId) {
      showMessage('error', 'Select an event, activity and competition category.');

      return;
    }
    if (selectedStudentIds.length === 0) {
      showMessage('error', 'Select at least one student to register.');

      return;
    }

    try {
      const res = await ccaService.registerParticipantsBulk({
        eventId: selectedEventId,
        eventItemId: activeEventItemConfig?.id,
        itemId: selectedItemId,
        competitionGroupId: selectedGroupId,
        studentIds: selectedStudentIds,
        remarks: regRemarks.trim() || undefined,
      });

      setSelectedStudentIds([]);
      setRegRemarks('');
      await loadParticipantsAndConfig();

      if (res.registered.length > 0) {
        showMessage(
          'success',
          `${String(res.registered.length)} Person(s) Competitor  Chest NumberCo- Registered ${
            res.errors.length > 0
              ? ` (${String(res.errors.length)} skipped)`
              : ''
          }.`
        );
      } else {
        showMessage(
          'error',
          res.errors[0]?.message || 'The selected student is already registered in this division.'
        );
      }
    } catch (err: any) {
      showMessage('error', err?.message || 'Competitor registration failed.');
    }
  };

  const handleTeamRegister = async () => {
    if (!selectedEventId || !selectedItemId || !selectedGroupId) {
      showMessage('error', 'Select an event, activity and competition category.');

      return;
    }
    if (!teamNameBn.trim()) {
      showMessage('error', 'teams Alternate Name enter (Such As:  House team).');

      return;
    }
    if (selectedStudentIds.length < 2) {
      showMessage('error', 'For a team event select a captain and at least 2 students.');

      return;
    }

    try {
      const { team, participant } = await ccaService.registerTeamEntry({
        eventId: selectedEventId,
        eventItemId: activeEventItemConfig?.id,
        itemId: selectedItemId,
        competitionGroupId: selectedGroupId,
        teamNameBn: teamNameBn.trim(),
        houseOrSectionId: houseName.trim() || undefined,
        captainStudentId: captainStudentId || selectedStudentIds[0],
        memberStudentIds: selectedStudentIds,
        remarks: regRemarks.trim() || undefined,
      });

      setTeamNameBn('');
      setHouseName('');
      setCaptainStudentId('');
      setSelectedStudentIds([]);
      setRegRemarks('');
      await loadParticipantsAndConfig();
      showMessage(
        'success',
        `Team "${team.teamNameBn}" registered (chest no. ${String(participant.chestNo)}).`
      );
    } catch (err: any) {
      showMessage('error', err?.message || 'Team registration failed.');
    }
  };

  const handleRemoveParticipant = async (participantId: string) => {
    const confirmed = window.confirm('Up Whether This Competitor/teams Registration and Information Want to Delete?');
    if (!confirmed) return;
    try {
      await ccaService.removeParticipant(participantId);
      setSelectedRosterParticipantIds((prev) => prev.filter((id) => id !== participantId));
      await loadParticipantsAndConfig();
      if (subView === 'JERSEY_MANAGEMENT') {
        await loadJerseyAssignments();
      }
      showMessage('success', 'Competitor registration and related information deleted.');

    } catch (err: any) {
      showMessage('error', err?.message || 'Could not delete the registration.');
    }
  };

  const handleBulkRemoveParticipants = async () => {
    if (selectedRosterParticipantIds.length === 0) return;
    const confirmed = window.confirm(
      `Delete the registration of ${String(selectedRosterParticipantIds.length)} selected competitor(s)/team(s)?`
    );
    if (!confirmed) return;
    try {
      const count = await ccaService.removeParticipantsBulk(selectedRosterParticipantIds);
      setSelectedRosterParticipantIds([]);
      await loadParticipantsAndConfig();
      if (subView === 'JERSEY_MANAGEMENT') {
        await loadJerseyAssignments();
      }
      showMessage('success', `${String(count)} registration(s) deleted.`);
    } catch (err: any) {
      showMessage('error', err?.message || 'Failed to delete competitor registration.');
    }
  };

  const handleDeleteJersey = async (assignmentId: string) => {
    const confirmed = window.confirm('Up Whether This Jersey Allocation Want to Delete?');
    if (!confirmed) return;
    try {
      await ccaService.deleteJerseyAssignment(assignmentId);
      setSelectedJerseyIds((prev) => prev.filter((id) => id !== assignmentId));
      await loadJerseyAssignments();
      showMessage('success', 'Jersey Allocation deleteed successfully.');

    } catch (err: any) {
      showMessage('error', err?.message || 'Jersey Allocation could not be deleteed.');
    }
  };

  const handleBulkDeleteJerseys = async () => {
    if (selectedJerseyIds.length === 0) return;
    const confirmed = window.confirm(
      `Delete ${String(selectedJerseyIds.length)} selected jersey allocation(s)?`
    );
    if (!confirmed) return;
    try {
      const count = await ccaService.deleteJerseyAssignmentsBulk(selectedJerseyIds);
      setSelectedJerseyIds([]);
      await loadJerseyAssignments();
      showMessage('success', `${String(count)} Jersey Allocation deleteed successfully.`);
    } catch (err: any) {
      showMessage('error', err?.message || 'Jersey Allocation could not be deleteed.');
    }
  };

  const updateDraftField = (
    participantId: string,
    patch: Partial<ParticipantScoreDraftInput>
  ) => {
    setScoreDrafts((prev) => {
      const current = prev[participantId] || {
        participantId,
        attendance: 'PRESENT',

        finalScore: null,
        performanceMetric: '',

        directRank: null,
        remarks: '',

      };
      return {
        ...prev,
        [participantId]: {
          ...current,
          ...patch,
        },
      };
    });
  };

  const handleSaveScoresAndProvisionalRank = async () => {
    if (!selectedEventId || !selectedItemId || !selectedGroupId) return;
    try {
      const entries = Object.values(scoreDrafts);
      const res = await ccaService.saveScoresAndCalculateProvisionalRanks({
        eventId: selectedEventId,
        itemId: selectedItemId,
        competitionGroupId: selectedGroupId,
        scoringMethod,
        allowTies,
        entries,
      });
      setTiePositions(res.tiePositions);
      await loadParticipantsAndConfig();
      if (res.hasUnresolvedTies) {
        showMessage(
          'error',
          res.warningMessageBn ||
            ` Number Preserved , Whether ${String(
              res.tiePositions.length
            )} Position standard Number (Tie) and .`
        );
      } else {
        showMessage(
          'success',
          'Marks saved and provisional ranks updated.'
        );
      }
    } catch (err: any) {
      showMessage('error', err?.message || 'Could not save marks or update ranks.');
    }
  };

  const handleVerifyResults = async () => {
    if (!selectedEventId || !selectedItemId || !selectedGroupId) return;
    try {
      await handleSaveScoresAndProvisionalRank();
      await ccaService.verifyEventDivisionResults({
        eventId: selectedEventId,
        itemId: selectedItemId,
        competitionGroupId: selectedGroupId,
        verifiedByStaffId: currentUser?.staffId || staff[0]?.id,
      });
      await loadParticipantsAndConfig();
      showMessage('success', 'Results verified.');

    } catch (err: any) {
      showMessage('error', err?.message || 'Could not verify the results.');
    }
  };

  const handleApproveAndPublish = async () => {
    if (!selectedEventId || !selectedItemId || !selectedGroupId) return;
    try {
      await ccaService.approveAndPublishDivisionResults({
        eventId: selectedEventId,
        itemId: selectedItemId,
        competitionGroupId: selectedGroupId,
        approvedByStaffId: currentUser?.staffId || staff[0]?.id,
        publishedByUserId: currentUser?.id,
        publishImmediately: true,
      });
      await loadParticipantsAndConfig();
      showMessage(
        'success',
        'Results approved and published; 1st–3rd places are now eligible for awards.'
      );
    } catch (err: any) {
      showMessage('error', err?.message || 'Approval failed.');
    }
  };

  const handlePrizeStatusChange = async (
    participantId: string,
    prizeStatus: CcaPrizeStatus
  ) => {
    try {
      await ccaService.updateParticipantPrizeStatus(participantId, prizeStatus);
      await loadParticipantsAndConfig();
      showMessage('success', 'Award status updated.');

    } catch (err: any) {
      showMessage('error', err?.message || 'Could not change the award status.');
    }
  };

  const handleSubmitJudgeScore = async () => {
    if (!activeJudgeParticipant) return;
    if (!selectedJudgeStaffId) {
      showMessage('error', 'Select a judge (teacher).');

      return;
    }
    const numeric = Number(judgeTotalScore);
    if (Number.isNaN(numeric) || numeric < 0) {
      showMessage('error', "Enter the judge's marks.");

      return;
    }

    try {
      await ccaService.submitJudgeScore({
        eventId: activeJudgeParticipant.eventId,
        eventItemId: activeJudgeParticipant.eventItemId,
        participantId: activeJudgeParticipant.id,
        judgeStaffId: selectedJudgeStaffId,
        totalScore: numeric,
        remarks: judgeRemarks.trim() || undefined,
      });
      setJudgeTotalScore('');
      setJudgeRemarks('');
      await loadParticipantsAndConfig();
      const refreshed = await ccaService.getEventParticipantsHydrated(
        activeJudgeParticipant.eventId,
        {
          itemId: activeJudgeParticipant.itemId,
          competitionGroupId: activeJudgeParticipant.competitionGroupId,
        }
      );
      const updatedTarget = refreshed.find((p) => p.id === activeJudgeParticipant.id) || null;
      setActiveJudgeParticipant(updatedTarget);
      showMessage('success', "Judge's marks saved and totals updated.");

    } catch (err: any) {
      showMessage('error', err?.message || "Could not save the judge's marks.");
    }
  };

  const getClassNameBn = (classId?: string) => {
    if (!classId) return '';
    const cls = classes.find((c) => c.id === classId);
    return cls?.nameBn || cls?.name || classId;
  };

  const getSectionNameBn = (sectionId?: string) => {
    if (!sectionId) return '';
    const sec = sections.find((s) => s.id === sectionId);
    return sec?.nameBn || sec?.name || '';
  };

  const isDivisionLocked = useMemo(
    () =>
      participants.some(
        (p) => p.resultStatus === 'APPROVED' || p.resultStatus === 'PUBLISHED'
      ),
    [participants]
  );

  const selectedEvent = useMemo(
    () => events.find((e) => e.id === selectedEventId),
    [events, selectedEventId]
  );

  const activeSessionName = useMemo(() => {
    const ses = academicSessions.find((s) => s.id === selectedSessionId);
    return ses?.name || selectedSessionId.replace('session-', '');
  }, [academicSessions, selectedSessionId]);

  const handleDownloadCallSheetPdf = async () => {
    if (!selectedEvent || !selectedMasterItem) {
      showMessage('error', 'Select an event / activity.');

      return;
    }
    try {
      await generateEventParticipantCallSheetPdf({
        institution,
        sessionName: activeSessionName,
        event: selectedEvent,
        item: selectedMasterItem,
        group: selectedGroup,
        participants,
        staff,
      });
      showMessage('success', 'Participant and call sheet PDF downloaded.');

    } catch (err: any) {
      showMessage('error', err?.message || 'The call sheet PDF could not be created.');
    }
  };

  const handleDownloadJudgeSheetPdf = async () => {
    if (!selectedEvent || !selectedMasterItem) {
      showMessage('error', 'Select an event / activity.');

      return;
    }
    try {
      await generateJudgeEvaluationSheetPdf({
        institution,
        sessionName: activeSessionName,
        event: selectedEvent,
        item: selectedMasterItem,
        group: selectedGroup,
        scoringMethod,
        maxScore: activeEventItemConfig?.maxScore || 100,
        participants,
        staff,
      });
      showMessage('success', 'Judging form PDF downloaded.');

    } catch (err: any) {
      showMessage('error', err?.message || 'Could not create the judging form PDF.');
    }
  };

  const handleDownloadFinalResultRegisterPdf = async () => {
    if (!selectedEvent || !selectedMasterItem) {
      showMessage('error', 'Select an event / activity.');

      return;
    }
    try {
      await generateFinalResultPrizeRegisterPdf({
        institution,
        sessionName: activeSessionName,
        event: selectedEvent,
        item: selectedMasterItem,
        group: selectedGroup,
        participants,
        staff,
      });
      showMessage(
        'success',
        ' Results and award distribution register PDF downloaded.'
      );
    } catch (err: any) {
      showMessage('error', err?.message || ' The results PDF could not be created.');
    }
  };

  const handleDownloadBulkCertificatesPdf = async () => {
    if (!selectedEvent || !selectedMasterItem) {
      showMessage('error', 'Select an event / activity.');

      return;
    }
    try {
      await generateCertificatesPdf({
        institution,
        sessionName: activeSessionName,
        event: selectedEvent,
        item: selectedMasterItem,
        group: selectedGroup,
        participants,
        staff,
      });
      showMessage('success', 'Certificates for all eligible competitors downloaded.');

    } catch (err: any) {
      showMessage('error', err?.message || 'Could not create the certificate PDF.');
    }
  };

  const handleDownloadSingleCertificatePdf = async (participant: HydratedCcaParticipant) => {
    if (!selectedEvent || !selectedMasterItem) return;
    try {
      await generateCertificatesPdf({
        institution,
        sessionName: activeSessionName,
        event: selectedEvent,
        item: selectedMasterItem,
        group: selectedGroup,
        participants: [participant],
        staff,
      });
      showMessage('success', 'Certificate PDF downloaded.');

    } catch (err: any) {
      showMessage('error', err?.message || 'Could not create the certificate PDF.');
    }
  };

  const handleDownloadStudentProfilePdf = async (studentId: string) => {
    try {
      const profile = await ccaService.getStudentCcaProfileHydrated(
        studentId,
        selectedSessionId
      );
      await generateStudentCcaProfilePdf({
        institution,
        sessionName: activeSessionName,
        ...profile,
        staff,
      });
      showMessage('success', 'Student co-curricular profile PDF downloaded.');

    } catch (err: any) {
      showMessage('error', err?.message || 'The profile PDF could not be created.');
    }
  };

  // Load jersey assignments when jersey tab is active
  const loadJerseyAssignments = useCallback(async () => {
    if (!selectedEventId || !selectedItemId) {
      setJerseyAssignments([]);
      return;
    }
    setIsJerseyLoading(true);
    try {
      const list = await ccaService.getJerseyAssignments({
        sessionId: selectedSessionId,
        eventId: selectedEventId,
        itemId: selectedItemId,
        competitionGroupId: selectedGroupId || undefined,
      });
      setJerseyAssignments(list);

      const drafts: Record<string, any> = {};
      for (const a of list) {
        drafts[a.participantId] = {
          jerseyNo: a.jerseyNo,
          jerseyShortName: a.jerseyShortName,
          jerseySize: a.jerseySize || 'M',

          quantity: a.quantity || 1,
          color: a.color || '',

          sleeveType: a.sleeveType || 'HALF',

          preparationStatus: a.preparationStatus || 'PREPARING',

        };
      }
      setJerseyDrafts(drafts);
    } catch (err: any) {
      console.error(err);
    } finally {
      setIsJerseyLoading(false);
    }
  }, [selectedSessionId, selectedEventId, selectedItemId, selectedGroupId]);

  useEffect(() => {
    if (subView === 'JERSEY_MANAGEMENT') {
      loadJerseyAssignments();
    }
  }, [subView, loadJerseyAssignments]);

  const handleAutoAssignJerseyNumbers = async () => {
    if (!selectedEventId || !selectedItemId) {
      showMessage('error', 'Select an event / game.');

      return;
    }
    try {
      await ccaService.autoAssignSequentialJerseyNumbers({
        eventId: selectedEventId,
        itemId: selectedItemId,
        sessionId: selectedSessionId,
        competitionGroupId: selectedGroupId || undefined,
        startNo: 1,
        defaultSize: 'M',

      });
      await loadJerseyAssignments();
      showMessage('success', 'Jersey numbers allocated successfully.');
    } catch (err: any) {
      showMessage('error', err?.message || 'Jersey number allocation failed.');
    }
  };

  const handleSaveJerseyAssignments = async () => {
    if (!selectedEventId || !selectedItemId) {
      showMessage('error', 'Select an event / game.');

      return;
    }
    try {
      const assignmentsInput = participants
        .map((p) => {
          const draft = jerseyDrafts[p.id];
          const existing = jerseyAssignments.find((a) => a.participantId === p.id);
          return {
            id: existing?.id,
            participantId: p.id,
            studentId: p.studentId,
            jerseyNo: draft?.jerseyNo || existing?.jerseyNo || '',

            jerseyShortName: draft?.jerseyShortName || existing?.jerseyShortName || '',

            jerseySize: draft?.jerseySize || existing?.jerseySize || 'M',

            quantity: draft?.quantity || existing?.quantity || 1,
            color: draft?.color || existing?.color,
            sleeveType: draft?.sleeveType || existing?.sleeveType || 'HALF',

            preparationStatus: draft?.preparationStatus || existing?.preparationStatus || 'PREPARING',

          };
        })
        .filter((item) => item.jerseyNo.trim() !== '');

      if (assignmentsInput.length === 0) {
        showMessage('error', 'Enter at least one jersey number.');

        return;
      }

      await ccaService.saveJerseyAssignmentsBulk({
        eventId: selectedEventId,
        itemId: selectedItemId,
        sessionId: selectedSessionId,
        competitionGroupId: selectedGroupId || undefined,
        assignments: assignmentsInput,
      });

      await loadJerseyAssignments();
      showMessage('success', 'Jersey list saved.');

    } catch (err: any) {
      showMessage('error', err?.message || 'Could not save the jerseys.');
    }
  };

  const handleBatchUpdateDistribution = async (status: 'DISTRIBUTED' | 'PENDING') => {
    if (selectedJerseyIds.length === 0) {
      showMessage('error', 'Select at least one jersey.');

      return;
    }
    try {
      await ccaService.updateJerseyDistributionBulk({
        assignmentIds: selectedJerseyIds,
        distributionStatus: status,
        distributedAt: status === 'DISTRIBUTED' ? distDate : undefined,
        receivedBy: distRecipient.trim() || undefined,
      });
      setSelectedJerseyIds([]);
      await loadJerseyAssignments();
      showMessage(
        'success',
        status === 'DISTRIBUTED'

          ? 'Selected jerseys marked as handed out.'
          : 'Selected jerseys marked as pending.'
      );
    } catch (err: any) {
      showMessage('error', err?.message || 'The distribution could not be updated.');
    }
  };

  const handleDownloadRosterPdf = async (preview = false) => {
    if (!selectedEvent || !selectedMasterItem) {
      showMessage('error', 'Select an event / activity.');

      return;
    }
    try {
      const result = await generateSportParticipantListPdf({
        institution,
        sessionName: activeSessionName,
        event: selectedEvent,
        item: selectedMasterItem,
        group: selectedGroup,
        participants,
        staff,
        options: { skipDownload: preview },
      });
      if (preview) {
        setPdfModalState({
          isOpen: true,
          title: 'Participant list (roster)',

          filename: result.filename,
          pdfBytes: result.pdfBytes,
        });
      } else {
        showMessage('success', ' Roster PDF downloaded.');

      }
    } catch (err: any) {
      showMessage('error', err?.message || ' The roster PDF could not be created.');
    }
  };

  const handleDownloadJerseyPrintingPdf = async (preview = false) => {
    if (!selectedEvent || !selectedMasterItem) {
      showMessage('error', 'Select an event / activity.');

      return;
    }
    try {
      const result = await generateJerseyPrintingListPdf({
        institution,
        sessionName: activeSessionName,
        event: selectedEvent,
        item: selectedMasterItem,
        assignments: jerseyAssignments,
        staff,
        options: { skipDownload: preview },
      });
      if (preview) {
        setPdfModalState({
          isOpen: true,
          title: 'Jersey Prepared and Print Information List',

          filename: result.filename,
          pdfBytes: result.pdfBytes,
        });
      } else {
        showMessage('success', 'Jersey print list PDF downloaded.');

      }
    } catch (err: any) {
      showMessage('error', err?.message || 'The jersey print PDF could not be created.');
    }
  };

  const handleDownloadJerseyDistributionPdf = async (preview = false) => {
    if (!selectedEvent || !selectedMasterItem) {
      showMessage('error', 'Select an event / activity.');

      return;
    }
    try {
      const result = await generateJerseyDistributionRegisterPdf({
        institution,
        sessionName: activeSessionName,
        event: selectedEvent,
        item: selectedMasterItem,
        assignments: jerseyAssignments,
        staff,
        options: { skipDownload: preview },
      });
      if (preview) {
        setPdfModalState({
          isOpen: true,
          title: 'Jersey Distribution RegistrationStar',

          filename: result.filename,
          pdfBytes: result.pdfBytes,
        });
      } else {
        showMessage('success', 'Jersey distribution register PDF downloaded.');

      }
    } catch (err: any) {
      showMessage('error', err?.message || 'The jersey distribution register PDF could not be created.');
    }
  };

  // Filtered participants for Roster view
  const filteredRosterParticipants = useMemo(() => {
    const q = rosterSearch.trim().toLowerCase();
    if (!q) return participants;
    return participants.filter(
      (p) =>
        p.studentName.toLowerCase().includes(q) ||
        (p.studentNameBn && p.studentNameBn.includes(q)) ||
        p.chestNo.includes(q) ||
        p.historicalRoll.includes(q) ||
        (p.team?.teamNameBn && p.team.teamNameBn.includes(q))
    );
  }, [participants, rosterSearch]);

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-50/70">
      {/* Top Filter & Mode Control Bar */}
      <div className="bg-white border-b border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Event Selector */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-slate-600">Event:</span>
            <select
              value={selectedEventId}
              onChange={(e) => setSelectedEventId(e.target.value)}
              className="ewc-input ewc-input-sm ewc-input-auto"
            >
              {events.length === 0 && <option value="">No events</option>}
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.titleBn} ({String(ev.startDate)})
                </option>
              ))}
            </select>
          </div>

          {/* Activity Selector */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-slate-600">Activities/Event :</span>
            <select
              value={selectedItemId}
              onChange={(e) => setSelectedItemId(e.target.value)}
              className="ewc-input ewc-input-sm max-w-[240px]"
            >
              {items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.nameBn} {item.isTeamEvent ? '(team)' : '(Single)'}
                </option>
              ))}
            </select>
          </div>

          {/* Competition Division Selector */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-slate-600">Competition Division:</span>
            <select
              value={selectedGroupId}
              onChange={(e) => setSelectedGroupId(e.target.value)}
              className="ewc-input ewc-input-sm ewc-input-auto"
            >
              {groups.map((grp) => (
                <option key={grp.id} value={grp.id}>
                  {grp.nameBn}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Sub-view Switcher */}
        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-lg border border-slate-200">
          <button
            type="button"
            onClick={() => setSubView('PARTICIPANT_ROSTER')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-all ${
              subView === 'PARTICIPANT_ROSTER'

                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span>1. Competitor List and Roster ({String(participants.length)})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubView('REGISTRATION')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-all ${
              subView === 'REGISTRATION'

                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>2. Competitor Registration</span>
          </button>
          <button
            type="button"
            onClick={() => setSubView('SCORES')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-all ${
              subView === 'SCORES'

                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>3. Results & judging</span>
          </button>
          <button
            type="button"
            onClick={() => setSubView('JERSEY_MANAGEMENT')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-all ${
              subView === 'JERSEY_MANAGEMENT'

                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Shirt className="w-3.5 h-3.5" />
            <span>4. Jersey Management ({String(jerseyAssignments.length)})</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`mx-4 mt-2 px-3 py-2 rounded-lg text-xs font-medium flex items-center justify-between border shrink-0 ${
            feedback.type === 'success'

              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-slate-400 hover:text-slate-600"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Content Area */}
      {/* 1. Participant Roster View */}
      {subView === 'PARTICIPANT_ROSTER' && (
        <div className="flex-1 flex flex-col p-3 min-h-0 overflow-hidden gap-3">
          {/* Roster Header & Action Bar */}
          <div className="ewc-card p-3.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
                  <ClipboardList className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-800">
                    Competitor's Roster and Attendance List ({String(participants.length)} Person(s))
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Game/Activities: <span className="font-semibold text-emerald-800">{selectedMasterItem?.nameBn || selectedItemId}</span>
                    {selectedGroup ? `  |  Division: ${selectedGroup.nameBn}` : ''}
                  </p>
                </div>
              </div>

              {/* Roster Search Input */}
              <div className="relative min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={rosterSearch}
                  onChange={(e) => setRosterSearch(e.target.value)}
                  placeholder="Search name, chest no. or roll..."
                  className="ewc-input ewc-input-sm w-full pl-8"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              {selectedRosterParticipantIds.length > 0 && (
                <button
                  type="button"
                  onClick={handleBulkRemoveParticipants}
                  className="ewc-btn ewc-btn-danger ewc-btn-sm"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                  <span>Delete ({String(selectedRosterParticipantIds.length)})</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => handleDownloadRosterPdf(true)}
                className="ewc-btn ewc-btn-outline ewc-btn-sm"
                title="PDF Preview View"
              >
                <Eye className="w-3.5 h-3.5 text-slate-500" />
                <span>Preview</span>
              </button>

              <button
                type="button"
                onClick={() => handleDownloadRosterPdf(false)}
                className="ewc-btn ewc-btn-primary ewc-btn-sm"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>Competitor list PDF</span>
              </button>
            </div>
          </div>

          {/* Roster Table Card */}
          <div className="ewc-card flex-1 flex flex-col min-h-0 overflow-hidden">
            <div className="flex-1 overflow-auto">
              <table className="ewc-table w-full text-left">
                <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200 sticky top-0 z-10">
                  <tr>
                    <th className="py-2.5 px-3 w-10 text-center">
                      <input
                        type="checkbox"
                        checked={
                          filteredRosterParticipants.length > 0 &&
                          selectedRosterParticipantIds.length === filteredRosterParticipants.length
                        }
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedRosterParticipantIds(filteredRosterParticipants.map((p) => p.id));
                          } else {
                            setSelectedRosterParticipantIds([]);
                          }
                        }}
                        className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                      />
                    </th>
                    <th className="py-2.5 px-3 w-12 text-center">Serial</th>
                    <th className="py-2.5 px-3 w-20 text-center">Chest No.</th>
                    <th className="py-2.5 px-3">Student</th>
                    <th className="py-2.5 px-3">Class and Roll</th>
                    <th className="py-2.5 px-3">Division</th>
                    <th className="py-2.5 px-3">team / House</th>
                    <th className="py-2.5 px-3 w-24 text-center">Attendance Status</th>
                    <th className="py-2.5 px-3 w-32 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRosterParticipants.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-slate-400">
                        No competitors.
                      </td>
                    </tr>
                  ) : (
                    filteredRosterParticipants.map((p, idx) => (
                      <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-2 px-3 text-center">
                          <input
                            type="checkbox"
                            checked={selectedRosterParticipantIds.includes(p.id)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedRosterParticipantIds((prev) => [...prev, p.id]);
                              } else {
                                setSelectedRosterParticipantIds((prev) =>
                                  prev.filter((id) => id !== p.id)
                                );
                              }
                            }}
                            className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                          />
                        </td>
                        <td className="py-2 px-3 text-center text-slate-500 font-mono">
                          {String(idx + 1)}
                        </td>
                        <td className="py-2 px-3 text-center">
                          <span className="font-mono font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200">
                            #{String(p.chestNo)}
                          </span>
                        </td>
                        <td className="py-2 px-3">
                          {p.team ? (
                            <div>
                              <div className="font-bold text-emerald-800 flex items-center gap-1">
                                <Users className="w-3.5 h-3.5" />
                                <span>{p.team.teamNameBn}</span>
                              </div>
                              <div className="text-[11px] text-slate-500">
                                teamthat: {p.studentNameBn || p.studentName}
                                {p.teamMemberNamesBn && p.teamMemberNamesBn.length > 0
                                  ? ` • Member: ${p.teamMemberNamesBn.join(', ')}`
                                  : ''}
                              </div>
                            </div>
                          ) : (
                            <div>
                              <div className="font-semibold text-slate-800">
                                {p.studentNameBn || p.studentName}
                              </div>
                              {p.studentName && p.studentNameBn && p.studentName !== p.studentNameBn && (
                                <div className="text-[11px] text-slate-400">{p.studentName}</div>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="py-2 px-3 text-slate-600">
                          {p.historicalClassNameBn}
                          {p.historicalSectionNameBn ? ` (${p.historicalSectionNameBn})` : ''} • Roll:{' '}
                          <span className="font-semibold text-slate-800">
                            {String(p.historicalRoll)}
                          </span>
                        </td>
                        <td className="py-2 px-3">
                          <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium">
                            {p.groupNameBn || '-'}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-slate-700">
                          {p.team?.teamNameBn || '-'}
                        </td>
                        <td className="py-2 px-3 text-center">
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                              p.attendance === 'PRESENT' || p.attendance === 'REGISTERED'

                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                            }`}
                          >
                            {ATTENDANCE_LABELS[p.attendance]}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDownloadStudentProfilePdf(p.studentId)}
                              className="ewc-btn ewc-btn-outline ewc-btn-sm"
                              title="Student co-curricular profile PDF"
                            >
                              <FileText className="w-3 h-3 text-slate-500" />
                              <span>Profile</span>
                            </button>
                            {p.rank && p.rank > 0 && (
                              <button
                                type="button"
                                onClick={() => handleDownloadSingleCertificatePdf(p)}
                                className="ewc-btn ewc-btn-secondary ewc-btn-sm"
                                title="Certificate PDF"
                              >
                                <Award className="w-3 h-3" />
                                <span>Certificate</span>
                              </button>
                            )}
                            {p.resultStatus !== 'APPROVED' && p.resultStatus !== 'PUBLISHED' && (
                              <button
                                type="button"
                                onClick={() => handleRemoveParticipant(p.id)}
                                className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
                                title="Registration Cancel / Competitor Delete"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 2. Registration View */}
      {subView === 'REGISTRATION' && (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-3 p-2.5 sm:p-3 min-h-0 lg:overflow-hidden">
          {/* Left Panel: Student/Team Selection & Registration */}
          <div className="ewc-card lg:col-span-5 flex flex-col min-h-0">
            <div className="p-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div>
                <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <UserPlus className="w-4 h-4 text-emerald-600" />
                  <span>Competitor / team Registration</span>
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Approved Class:{' '}
                  {eligibleClasses.map((c) => c.nameBn || c.name).join(', ') || 'All Class'}
                </p>
              </div>

              {/* Individual vs Team Toggle */}
              <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                <button
                  type="button"
                  onClick={() => setRegMode('INDIVIDUAL')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
                    regMode === 'INDIVIDUAL'

                      ? 'bg-white text-emerald-700 shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  Single
                </button>
                <button
                  type="button"
                  onClick={() => setRegMode('TEAM')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
                    regMode === 'TEAM'

                      ? 'bg-white text-emerald-700 shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  team
                </button>
              </div>
            </div>

            {/* Team Details Inputs when in TEAM mode */}
            {regMode === 'TEAM' && (
              <div className="p-3 bg-emerald-50/50 border-b border-emerald-100 space-y-2 shrink-0">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">
                      Team name *
                    </label>
                    <input
                      type="text"
                      value={teamNameBn}
                      onChange={(e) => setTeamNameBn(e.target.value)}
                      placeholder="Such As:  House football team"
                      className="ewc-input ewc-input-sm w-full"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">
                      House / Section (Optional)
                    </label>
                    <input
                      type="text"
                      value={houseName}
                      onChange={(e) => setHouseName(e.target.value)}
                      placeholder="Such As: Position House"
                      className="ewc-input ewc-input-sm w-full"
                    />
                  </div>
                </div>
                {selectedStudentIds.length > 0 && (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">
                      Select captain
                    </label>
                    <select
                      value={captainStudentId || selectedStudentIds[0]}
                      onChange={(e) => setCaptainStudentId(e.target.value)}
                      className="ewc-input ewc-input-sm w-full"
                    >
                      {selectedStudentIds.map((stId) => {
                        const st = students.find((s) => s.id === stId);
                        return (
                          <option key={stId} value={stId}>
                            {st?.nameBn || st?.name} (Roll: {String(st?.roll || '')})
                          </option>
                        );
                      })}
                    </select>
                  </div>
                )}
              </div>
            )}

            {/* Class, Section & Search Filters */}
            <div className="p-2.5 border-b border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-2 shrink-0 bg-slate-50/50">
              <select
                value={filterClassId}
                onChange={(e) => {
                  setFilterClassId(e.target.value);
                  setFilterSectionId('');
                }}
                className="ewc-input ewc-input-sm ewc-input-auto"
              >
                <option value="">All Approved Class</option>
                {eligibleClasses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nameBn || c.name}
                  </option>
                ))}
              </select>

              <select
                value={filterSectionId}
                onChange={(e) => setFilterSectionId(e.target.value)}
                className="ewc-input ewc-input-sm ewc-input-auto"
              >
                <option value="">All Section</option>
                {availableSections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nameBn || s.name}
                  </option>
                ))}
              </select>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                <input
                  type="text"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Search name or roll..."
                  className="ewc-input ewc-input-sm w-full"
                />
              </div>
            </div>

            {/* Student Selection List */}
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 min-h-0">
              {filteredStudents.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  No students in the classes allowed for this category.
                </div>
              ) : (
                filteredStudents.map((st) => {
                  const alreadyInDivision = registeredStudentIdsInDivision.has(st.id);
                  const isChecked = selectedStudentIds.includes(st.id);

                  return (
                    <label
                      key={st.id}
                      className={`flex items-center justify-between px-3 py-2 text-xs transition-colors ${
                        alreadyInDivision
                          ? 'bg-slate-50 text-slate-400 cursor-not-allowed'
                          : isChecked
                          ? 'bg-emerald-50/70 cursor-pointer'
                          : 'hover:bg-slate-50 cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          disabled={alreadyInDivision || isDivisionLocked}
                          checked={isChecked}
                          onChange={() => toggleStudentSelection(st.id)}
                          className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                        />
                        <div className="truncate">
                          <div className="font-semibold text-slate-800 truncate">
                            {st.nameBn || st.name}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Class: {getClassNameBn(st.classId)}
                            {st.sectionId ? ` (${getSectionNameBn(st.sectionId)})` : ''} • Roll:{' '}
                            {String(st.roll)}
                          </div>
                        </div>
                      </div>

                      {alreadyInDivision && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 shrink-0">
                          Registered
                        </span>
                      )}
                    </label>
                  );
                })
              )}
            </div>

            {/* Registration Action Footer */}
            <div className="p-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2 shrink-0">
              <div className="text-xs text-slate-600 font-medium">
                Selected:{' '}
                <strong className="text-emerald-700">
                  {String(selectedStudentIds.length)}
                </strong>{' '}
                selected
              </div>
              {regMode === 'INDIVIDUAL' ? (
                <button
                  type="button"
                  disabled={selectedStudentIds.length === 0 || isDivisionLocked}
                  onClick={handleBulkIndividualRegister}
                  className="ewc-btn ewc-btn-primary ewc-btn-sm"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Register with chest numbers</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={
                    selectedStudentIds.length < 2 || !teamNameBn.trim() || isDivisionLocked
                  }
                  onClick={handleTeamRegister}
                  className="ewc-btn ewc-btn-primary ewc-btn-sm"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Register team and assign chest number</span>
                </button>
              )}
            </div>
          </div>

          {/* Right Panel: Registered Participants & Generated Chest Numbers */}
          <div className="ewc-card lg:col-span-7 flex flex-col min-h-0">
            <div className="p-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div>
                <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-emerald-600" />
                  <span>
                    Registered Competitor and Assigned Chest Number ({String(participants.length)})
                  </span>
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {selectedMasterItem?.nameBn || 'Activities'} — {selectedGroup?.nameBn || 'Division'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleDownloadCallSheetPdf}
                  className="ewc-btn ewc-btn-secondary ewc-btn-sm"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span>Call Sheet PDF</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadJudgeSheetPdf}
                  className="ewc-btn ewc-btn-secondary ewc-btn-sm"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span>Judging form PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSubView('SCORES')}
                  className="ewc-btn ewc-btn-primary ewc-btn-sm"
                >
                  <Calculator className="w-3.5 h-3.5" />
                  <span>Marks entry</span>
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto min-h-0">
              <table className="ewc-table w-full text-left">
                <thead className="bg-slate-50 sticky top-0 z-10 border-b border-slate-200 text-[11px] font-bold text-slate-600">
                  <tr>
                    <th className="py-2 px-3">Chest Number</th>
                    <th className="py-2 px-3">Competitor / team</th>
                    <th className="py-2 px-3">Historical Class and Roll</th>
                    <th className="py-2 px-3">Division</th>
                    <th className="py-2 px-3">Attendance</th>
                    <th className="py-2 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {participants.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-400">
                        No competitors registered for this event and category yet. Register them from the list on the left.
                      </td>
                    </tr>
                  ) : (
                    participants.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/80">
                        <td className="py-2 px-3">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-slate-900 text-white font-mono text-xs font-bold">
                            #{String(p.chestNo)}
                          </span>
                        </td>
                        <td className="py-2 px-3">
                          {p.team ? (
                            <div>
                              <div className="font-bold text-emerald-800 flex items-center gap-1">
                                <Users className="w-3.5 h-3.5" />
                                <span>{p.team.teamNameBn}</span>
                              </div>
                              <div className="text-[11px] text-slate-500">
                                teamthat: {p.studentNameBn} • Member:{' '}
                                {p.teamMemberNamesBn?.join(', ')}
                              </div>
                            </div>
                          ) : (
                            <div className="font-semibold text-slate-800">{p.studentNameBn}</div>
                          )}
                        </td>
                        <td className="py-2 px-3 text-slate-600">
                          {p.historicalClassNameBn}
                          {p.historicalSectionNameBn ? ` (${p.historicalSectionNameBn})` : ''} • Roll:{' '}
                          <span className="font-semibold text-slate-800">
                            {String(p.historicalRoll)}
                          </span>
                        </td>
                        <td className="py-2 px-3">
                          <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium">
                            {p.groupNameBn}
                          </span>
                        </td>
                        <td className="py-2 px-3">
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                              p.attendance === 'PRESENT' || p.attendance === 'REGISTERED'

                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {ATTENDANCE_LABELS[p.attendance]}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDownloadStudentProfilePdf(p.studentId)}
                              className="ewc-btn ewc-btn-outline ewc-btn-sm"
                              title="Student co-curricular profile PDF"
                            >
                              <FileText className="w-3 h-3" />
                              <span>Profile PDF</span>
                            </button>
                            {p.resultStatus !== 'APPROVED' && p.resultStatus !== 'PUBLISHED' && (
                              <button
                                type="button"
                                onClick={() => handleRemoveParticipant(p.id)}
                                className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
                                title="Cancel registration"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 3. Mode 2: Score & Result Workspace */}
      {subView === 'SCORES' && (
        <div className="flex-1 flex flex-col p-3 gap-2.5 min-h-0 overflow-hidden">
          {/* Scoring Rule & Workflow Control Bar */}
          <div className="ewc-card px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-slate-600">Judging & result status:</span>
                <select
                  disabled={isDivisionLocked}
                  value={scoringMethod}
                  onChange={(e) => setScoringMethod(e.target.value as CcaScoringMethod)}
                  className="ewc-input ewc-input-sm ewc-input-auto"
                >
                  {Object.entries(SCORING_METHOD_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  disabled={isDivisionLocked}
                  checked={allowTies}
                  onChange={(e) => setAllowTies(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span>Joint Position (Tie Rank) Approved</span>
              </label>
            </div>

            {/* Multi-stage Workflow & Direct PDF Export Buttons */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={participants.length === 0 || isDivisionLocked}
                onClick={handleSaveScoresAndProvisionalRank}
                className="ewc-btn ewc-btn-primary ewc-btn-sm"
              >
                <Calculator className="w-3.5 h-3.5" />
                <span>Save & update ranks</span>
              </button>

              <button
                type="button"
                disabled={participants.length === 0 || isDivisionLocked}
                onClick={handleVerifyResults}
                className="ewc-btn ewc-btn-secondary ewc-btn-sm"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Verify (Verify)</span>
              </button>

              <button
                type="button"
                disabled={participants.length === 0 || isDivisionLocked}
                onClick={handleApproveAndPublish}
                className="ewc-btn ewc-btn-primary ewc-btn-sm"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span> Approval and Publication</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadJudgeSheetPdf}
                className="ewc-btn ewc-btn-secondary ewc-btn-sm"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>Judging form PDF</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadFinalResultRegisterPdf}
                className="ewc-btn ewc-btn-secondary ewc-btn-sm"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>Results and Award RegistrationStar PDF</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadBulkCertificatesPdf}
                className="ewc-btn ewc-btn-secondary ewc-btn-sm"
              >
                <Award className="w-3.5 h-3.5" />
                <span>All certificates PDF</span>
              </button>
            </div>
          </div>

          {/* Tie Warning Banner */}
          {tiePositions.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2 flex items-center justify-between text-xs text-amber-900 shrink-0">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  <strong>standard Number (Tie) No :</strong>{' '}
                  {tiePositions.map((rk) => `Rank ${String(rk)}`).join(', ')}{' '}
                  {!allowTies &&
                    '— before verifying, break the tie with marks or enable "Allow joint places".'}
                </span>
              </div>
            </div>
          )}

          {/* Focused Score & Result Table */}
          <div className="ewc-card flex-1 flex flex-col min-h-0 overflow-hidden">
            <div className="flex-1 overflow-y-auto min-h-0">
              <table className="ewc-table w-full text-left">
                <thead className="bg-slate-50 sticky top-0 z-10 border-b border-slate-200 text-[11px] font-bold text-slate-600">
                  <tr>
                    <th className="py-2.5 px-3">Chest Number</th>
                    <th className="py-2.5 px-3">Competitor / team</th>
                    <th className="py-2.5 px-3">Class and Division</th>
                    <th className="py-2.5 px-3">Attendance</th>
                    <th className="py-2.5 px-3">
                      {scoringMethod === 'TIME_ASC'
                        ? ' (Second)'
                        : scoringMethod === 'DISTANCE_DESC'
                        ? 'Distance / height'
                        : scoringMethod === 'DIRECT_RANK'
                        ? 'directly Position (1, 2, 3)'
                        : 'Marks / time'}
                    </th>
                    <th className="py-2.5 px-3">Remarks</th>
                    <th className="py-2.5 px-3">Position awarded</th>
                    <th className="py-2.5 px-3">Award, Status and Certificate PDF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {participants.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        Register competitors in this category before entering marks.
                      </td>
                    </tr>
                  ) : (
                    participants.map((p) => {
                      const draft = scoreDrafts[p.id] || {
                        participantId: p.id,
                        attendance: p.attendance,
                        finalScore: p.finalScore ?? null,
                        performanceMetric: p.performanceMetric ?? '',

                        directRank: p.rank ?? p.provisionalRank ?? null,
                        remarks: p.remarks ?? '',

                      };
                      const effectiveRank = p.rank ?? p.provisionalRank;
                      const isLocked =
                        p.resultStatus === 'APPROVED' || p.resultStatus === 'PUBLISHED';

                      return (
                        <tr
                          key={p.id}
                          className={`hover:bg-slate-50/80 ${
                            p.isTie ? 'bg-amber-50/40' : ''

                          }`}
                        >
                          {/* Chest Number */}
                          <td className="py-2 px-3">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-slate-900 text-white font-mono text-xs font-bold">
                              #{String(p.chestNo)}
                            </span>
                          </td>

                          {/* Participant / Team */}
                          <td className="py-2 px-3">
                            {p.team ? (
                              <div>
                                <div className="font-bold text-emerald-800">
                                  {p.team.teamNameBn}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  'Member: {p.teamMemberNamesBn?.join(', ')}

                                </div>
                              </div>
                            ) : (
                              <div className="font-semibold text-slate-800">
                                {p.studentNameBn}
                              </div>
                            )}
                          </td>

                          {/* Class & Group */}
                          <td className="py-2 px-3">
                            <div className="text-slate-700 font-medium">
                              {p.historicalClassNameBn} (Roll: {String(p.historicalRoll)})
                            </div>
                            <div className="text-[11px] text-slate-500">{p.groupNameBn}</div>
                          </td>

                          {/* Attendance */}
                          <td className="py-2 px-3">
                            <select
                              disabled={isLocked}
                              value={draft.attendance || 'PRESENT'}
                              onChange={(e) =>
                                updateDraftField(p.id, {
                                  attendance: e.target.value as CcaParticipantAttendance,
                                })
                              }
                              className="ewc-input ewc-input-sm ewc-input-auto"
                            >
                              {Object.entries(ATTENDANCE_LABELS).map(([k, lbl]) => (
                                <option key={k} value={k}>
                                  {lbl}
                                </option>
                              ))}
                            </select>
                          </td>

                          {/* Score / Direct Rank / Judge Panel */}
                          <td className="py-2 px-3">
                            <div className="flex items-center gap-1.5">
                              {scoringMethod === 'DIRECT_RANK' ? (
                                <input
                                  type="number"
                                  min={1}
                                  disabled={
                                    isLocked ||
                                    (draft.attendance !== 'PRESENT' &&
                                      draft.attendance !== 'REGISTERED')
                                  }
                                  value={draft.directRank ?? ''}
                                  onChange={(e) =>
                                    updateDraftField(p.id, {
                                      directRank:
                                        e.target.value === '' ? null : Number(e.target.value),
                                    })
                                  }
                                  placeholder="Position (1, 2, 3)"
                                  className="ewc-input ewc-input-sm w-24"
                                />
                              ) : scoringMethod === 'PARTICIPATION_ONLY' ? (
                                <span className="text-[11px] text-slate-500 italic">
                                  Participatory
                                </span>
                              ) : (
                                <>
                                  <input
                                    type="number"
                                    step="0.01"
                                    disabled={
                                      isLocked ||
                                      (draft.attendance !== 'PRESENT' &&
                                        draft.attendance !== 'REGISTERED')
                                    }
                                    value={draft.finalScore ?? ''}
                                    onChange={(e) =>
                                      updateDraftField(p.id, {
                                        finalScore:
                                          e.target.value === '' ? null : Number(e.target.value),
                                      })
                                    }
                                    placeholder="0.00"
                                    className="ewc-input ewc-input-sm w-24"
                                  />
                                  {(scoringMethod === 'JUDGE_AVERAGE' ||
                                    scoringMethod === 'JUDGE_SUM') && (
                                    <button
                                      type="button"
                                      onClick={() => setActiveJudgeParticipant(p)}
                                      className="ewc-btn ewc-btn-secondary ewc-btn-sm"
                                      title="Judge's mark sheet"
                                    >
                                      <Gavel className="w-3 h-3" />
                                      <span> to ({String(p.judgeScores.length)})</span>
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          </td>

                          {/* Performance Metric / Remarks */}
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              disabled={isLocked}
                              value={draft.performanceMetric ?? ''}
                              onChange={(e) =>
                                updateDraftField(p.id, { performanceMetric: e.target.value })
                              }
                              placeholder="Such As: 12.40 Second / Remarks"
                              className="ewc-input ewc-input-sm w-36"
                            />
                          </td>

                          {/* Calculated Rank */}
                          <td className="py-2 px-3">
                            {effectiveRank ? (
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                    effectiveRank === 1
                                      ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                      : effectiveRank === 2
                                      ? 'bg-slate-200 text-slate-800 border border-slate-300'
                                      : effectiveRank === 3
                                      ? 'bg-orange-100 text-orange-800 border border-orange-300'
                                      : 'bg-slate-100 text-slate-700'
                                  }`}
                                >
                                  <Trophy className="w-3 h-3" />
                                  <span>{String(effectiveRank)} Position</span>
                                </span>
                                {p.isTie && (
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-200 text-amber-900">
                                    Joint
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-400 text-[11px]">—</span>
                            )}
                          </td>

                          {/* Prize Status, Result Workflow State & Certificate PDF */}
                          <td className="py-2 px-3">
                            <div className="flex items-center gap-1.5">
                              <select
                                value={p.prizeStatus || 'NONE'}
                                onChange={(e) =>
                                  handlePrizeStatusChange(
                                    p.id,
                                    e.target.value as CcaPrizeStatus
                                  )
                                }
                                className="ewc-input ewc-input-sm ewc-input-auto"
                              >
                                {Object.entries(PRIZE_STATUS_LABELS).map(([k, lbl]) => (
                                  <option key={k} value={k}>
                                    {lbl}
                                  </option>
                                ))}
                              </select>

                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                                  p.resultStatus === 'PUBLISHED'

                                    ? 'bg-emerald-100 text-emerald-800'
                                    : p.resultStatus === 'VERIFIED'
                                    ? 'bg-blue-100 text-blue-800'
                                    : p.resultStatus === 'PROVISIONAL'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {p.resultStatus === 'PUBLISHED'
                                  ? 'Published'
                                  : p.resultStatus === 'VERIFIED'
                                  ? 'Verified'
                                  : p.resultStatus === 'PROVISIONAL'
                                  ? ' Position'
                                  : 'Waiting'}
                              </span>

                              {(p.resultStatus === 'VERIFIED' ||
                                p.resultStatus === 'APPROVED' ||
                                p.resultStatus === 'PUBLISHED') &&
                                p.attendance === 'PRESENT' && (
                                  <button
                                    type="button"
                                    onClick={() => handleDownloadSingleCertificatePdf(p)}
                                    className="ewc-btn ewc-btn-secondary ewc-btn-sm shrink-0"
                                    title="Download single certificate PDF"
                                  >
                                    <Award className="w-3 h-3" />
                                    <span>Certificate PDF</span>
                                  </button>
                                )}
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
      )}

      {/* 4. Jersey Management View */}
      {subView === 'JERSEY_MANAGEMENT' && (
        <div className="flex-1 flex flex-col p-3 min-h-0 overflow-hidden gap-3">
          {/* Jersey Workspace Header & Sub-Tabs */}
          <div className="ewc-card p-3.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
                  <Shirt className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-800">
                     Jersey Prepared and Distribution Management
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Game: <span className="font-semibold text-emerald-800">{selectedMasterItem?.nameBn || selectedItemId}</span>
                    {'  •  '}Registered : {String(participants.length)} Person(s)
                  </p>
                </div>
              </div>

              {/* Sub-Tabs: Preparation vs Distribution */}
              <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                <button
                  type="button"
                  onClick={() => setJerseySubTab('PREPARATION')}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-all ${
                    jerseySubTab === 'PREPARATION'

                      ? 'bg-white text-emerald-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  1. Jersey Prepared List
                </button>
                <button
                  type="button"
                  onClick={() => setJerseySubTab('DISTRIBUTION')}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-all ${
                    jerseySubTab === 'DISTRIBUTION'

                      ? 'bg-white text-emerald-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  2. Jersey Distribution RegistrationStar
                </button>
              </div>
            </div>

            {/* Actions for Preparation */}
            {jerseySubTab === 'PREPARATION' ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleAutoAssignJerseyNumbers}
                  className="ewc-btn ewc-btn-outline ewc-btn-sm"
                  title="Assign jersey numbers in order starting from 1"
                >
                  <Calculator className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Assign numbers in order</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDownloadJerseyPrintingPdf(true)}
                  className="ewc-btn ewc-btn-outline ewc-btn-sm"
                  title="Preview View"
                >
                  <Eye className="w-3.5 h-3.5 text-slate-500" />
                  <span>Preview</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDownloadJerseyPrintingPdf(false)}
                  className="ewc-btn ewc-btn-primary ewc-btn-sm"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span>Print List PDF</span>
                </button>

                <button
                  type="button"
                  onClick={handleSaveJerseyAssignments}
                  className="ewc-btn ewc-btn-primary ewc-btn-sm"
                >
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Save</span>
                </button>
              </div>
            ) : (
              /* Actions for Distribution */
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDownloadJerseyDistributionPdf(true)}
                  className="ewc-btn ewc-btn-outline ewc-btn-sm"
                >
                  <Eye className="w-3.5 h-3.5 text-slate-500" />
                  <span>Preview</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDownloadJerseyDistributionPdf(false)}
                  className="ewc-btn ewc-btn-primary ewc-btn-sm"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span>Distribution RegistrationStar PDF</span>
                </button>
              </div>
            )}
          </div>

          {/* Sub-view Content */}
          {jerseySubTab === 'PREPARATION' ? (
            /* Preparation Table */
            <div className="ewc-card flex-1 flex flex-col min-h-0 overflow-hidden">
              <div className="p-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs text-slate-600">
                <span>
                  * Per/Eachs Jersey Number, Jersey printed brief Name and size determination By/Does Save.
                </span>
                <span className="font-semibold text-emerald-700">
                  Total Listed: {String(participants.length)} Person(s)
                </span>
              </div>

              <div className="flex-1 overflow-auto">
                <table className="ewc-table w-full text-left">
                  <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200 sticky top-0 z-10">
                    <tr>
                      <th className="py-2.5 px-3 w-16 text-center">Chest No.</th>
                      <th className="py-2.5 px-3">Student</th>
                      <th className="py-2.5 px-3">Class and Roll</th>
                      <th className="py-2.5 px-3 w-24">Jersey Number</th>
                      <th className="py-2.5 px-3 w-36">Printed name</th>
                      <th className="py-2.5 px-3 w-28">size</th>
                      <th className="py-2.5 px-3 w-20">Amount</th>
                      <th className="py-2.5 px-3 w-28"></th>
                      <th className="py-2.5 px-3 w-32">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {participants.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-12 text-center text-slate-400">
                          No competitors registered for this game/event. Register competitors first.
                        </td>
                      </tr>
                    ) : (
                      participants.map((p) => {
                        const existing = jerseyAssignments.find((a) => a.participantId === p.id);
                        const draft = jerseyDrafts[p.id] || {
                          jerseyNo: existing?.jerseyNo || '',

                          jerseyShortName: existing?.jerseyShortName || '',

                          jerseySize: existing?.jerseySize || 'M',

                          quantity: existing?.quantity || 1,
                          sleeveType: existing?.sleeveType || 'HALF',

                          preparationStatus: existing?.preparationStatus || 'PREPARING',

                        };

                        const updateDraft = (field: string, val: any) => {
                          setJerseyDrafts((prev) => ({
                            ...prev,
                            [p.id]: {
                              ...(prev[p.id] || draft),
                              [field]: val,
                            },
                          }));
                        };

                        return (
                          <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-2 px-3 text-center">
                              <span className="font-mono font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                                #{String(p.chestNo)}
                              </span>
                            </td>
                            <td className="py-2 px-3">
                              <div className="font-semibold text-slate-800">
                                {p.studentNameBn || p.studentName}
                              </div>
                              {p.team && (
                                <div className="text-[11px] text-emerald-700 font-medium">
                                  {p.team.teamNameBn}
                                </div>
                              )}
                            </td>
                            <td className="py-2 px-3 text-slate-600">
                              {p.historicalClassNameBn} • Roll:{' '}
                              <span className="font-semibold text-slate-800">
                                {String(p.historicalRoll)}
                              </span>
                            </td>
                            <td className="py-2 px-3">
                              <input
                                type="text"
                                value={draft.jerseyNo}
                                onChange={(e) => updateDraft('jerseyNo', e.target.value)}
                                placeholder="Such As: 10"
                                className="ewc-input ewc-input-sm w-full font-mono text-center"
                              />
                            </td>
                            <td className="py-2 px-3">
                              <input
                                type="text"
                                value={draft.jerseyShortName}
                                onChange={(e) =>
                                  updateDraft('jerseyShortName', e.target.value.toUpperCase())
                                }
                                placeholder="Such As: RAHIM"
                                className="ewc-input ewc-input-sm w-full font-mono uppercase"
                              />
                            </td>
                            <td className="py-2 px-3">
                              <select
                                value={draft.jerseySize}
                                onChange={(e) => updateDraft('jerseySize', e.target.value)}
                                className="ewc-input ewc-input-sm w-full"
                              >
                                {['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL', 'Custom'].map((sz) => (
                                  <option key={sz} value={sz}>
                                    {sz}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-2 px-3">
                              <input
                                type="number"
                                min={1}
                                max={10}
                                value={draft.quantity}
                                onChange={(e) =>
                                  updateDraft('quantity', Math.max(1, parseInt(e.target.value, 10) || 1))
                                }
                                className="ewc-input ewc-input-sm w-full font-mono text-center"
                              />
                            </td>
                            <td className="py-2 px-3">
                              <select
                                value={draft.sleeveType}
                                onChange={(e) => updateDraft('sleeveType', e.target.value as any)}
                                className="ewc-input ewc-input-sm w-full"
                              >
                                <option value="HALF"> </option>
                                <option value="FULL"> </option>
                              </select>
                            </td>
                            <td className="py-2 px-3">
                              <select
                                value={draft.preparationStatus}
                                onChange={(e) =>
                                  updateDraft('preparationStatus', e.target.value as any)
                                }
                                className="ewc-input ewc-input-sm w-full"
                              >
                                <option value="PREPARING">Prepared </option>
                                <option value="READY">Prepared</option>
                                <option value="DISTRIBUTED"></option>
                              </select>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            /* Distribution Register */
            <div className="ewc-card flex-1 flex flex-col min-h-0 overflow-hidden">
              {/* Distribution Batch Bar & Metrics */}
              <div className="p-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-1.5 text-xs text-slate-600">
                    <span className="font-semibold text-slate-800">Distribution Date:</span>
                    <input
                      type="date"
                      value={distDate}
                      onChange={(e) => setDistDate(e.target.value)}
                      className="ewc-input ewc-input-sm ewc-input-auto"
                    />
                  </div>

                  <div className="flex items-center gap-1.5 text-xs text-slate-600">
                    <span className="font-semibold text-slate-800">Recipient's name:</span>
                    <input
                      type="text"
                      value={distRecipient}
                      onChange={(e) => setDistRecipient(e.target.value)}
                      placeholder="Student or guardian"
                      className="ewc-input ewc-input-sm min-w-[150px]"
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleBatchUpdateDistribution('DISTRIBUTED')}
                      disabled={selectedJerseyIds.length === 0}
                      className="ewc-btn ewc-btn-primary ewc-btn-sm"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Distribution Complete  ({String(selectedJerseyIds.length)})</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleBatchUpdateDistribution('PENDING')}
                      disabled={selectedJerseyIds.length === 0}
                      className="ewc-btn ewc-btn-outline ewc-btn-sm"
                    >
                      Mark pending
                    </button>

                    <button
                      type="button"
                      onClick={handleBulkDeleteJerseys}
                      disabled={selectedJerseyIds.length === 0}
                      className="ewc-btn ewc-btn-danger ewc-btn-sm"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                      <span>Delete ({String(selectedJerseyIds.length)})</span>
                    </button>
                  </div>
                </div>

                {/* Metrics */}
                <div className="flex items-center gap-3 text-xs">
                  <div className="px-2.5 py-1 rounded-md bg-slate-100 font-medium text-slate-700">
                    Total: <span className="font-bold">{String(jerseyAssignments.length)}</span>
                  </div>
                  <div className="px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-800 font-medium border border-emerald-200">
                    Distribution Complete:{' '}
                    <span className="font-bold">
                      {String(
                        jerseyAssignments.filter((a) => a.distributionStatus === 'DISTRIBUTED').length
                      )}
                    </span>
                  </div>
                  <div className="px-2.5 py-1 rounded-md bg-amber-50 text-amber-800 font-medium border border-amber-200">
                    orWhether:{' '}
                    <span className="font-bold">
                      {String(
                        jerseyAssignments.filter((a) => a.distributionStatus !== 'DISTRIBUTED').length
                      )}
                    </span>
                  </div>
                </div>
              </div>

              {/* Distribution Table */}
              <div className="flex-1 overflow-auto">
                <table className="ewc-table w-full text-left">
                  <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200 sticky top-0 z-10">
                    <tr>
                      <th className="py-2.5 px-3 w-10 text-center">
                        <input
                          type="checkbox"
                          checked={
                            jerseyAssignments.length > 0 &&
                            selectedJerseyIds.length === jerseyAssignments.length
                          }
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedJerseyIds(jerseyAssignments.map((a) => a.id));
                            } else {
                              setSelectedJerseyIds([]);
                            }
                          }}
                          className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                        />
                      </th>
                      <th className="py-2.5 px-3 w-14 text-center">Serial</th>
                      <th className="py-2.5 px-3 w-20 text-center">Jersey No.</th>
                      <th className="py-2.5 px-3">Student</th>
                      <th className="py-2.5 px-3">Class and Roll</th>
                      <th className="py-2.5 px-3 w-20 text-center">size</th>
                      <th className="py-2.5 px-3 w-28 text-center">Date handed out</th>
                      <th className="py-2.5 px-3">Received by</th>
                      <th className="py-2.5 px-3 w-28 text-center">Status</th>
                      <th className="py-2.5 px-3 w-16 text-right">Delete</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {jerseyAssignments.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="py-12 text-center text-slate-400">
                          Any Jersey create Done . First &quot;Jersey Prepared List&quot; From Jersey Number and Information Save.
                        </td>
                      </tr>
                    ) : (
                      jerseyAssignments.map((a, idx) => {
                        const isSelected = selectedJerseyIds.includes(a.id);
                        return (
                          <tr
                            key={a.id}
                            className={`hover:bg-slate-50 transition-colors ${
                              isSelected ? 'bg-emerald-50/40' : ''

                            }`}
                          >
                            <td className="py-2 px-3 text-center">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedJerseyIds((prev) => [...prev, a.id]);
                                  } else {
                                    setSelectedJerseyIds((prev) => prev.filter((id) => id !== a.id));
                                  }
                                }}
                                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                              />
                            </td>
                            <td className="py-2 px-3 text-center text-slate-500 font-mono">
                              {String(idx + 1)}
                            </td>
                            <td className="py-2 px-3 text-center">
                              <span className="font-mono font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200">
                                {String(a.jerseyNo)}
                              </span>
                            </td>
                            <td className="py-2 px-3">
                              <div className="font-semibold text-slate-800">
                                {a.studentNameBn || a.studentName}
                              </div>
                              {a.jerseyShortName && (
                                <div className="text-[11px] font-mono text-slate-400">
                                   Name: {a.jerseyShortName}
                                </div>
                              )}
                            </td>
                            <td className="py-2 px-3 text-slate-600">
                              {a.historicalClassNameBn} • Roll:{' '}
                              <span className="font-semibold text-slate-800">
                                {String(a.historicalRoll)}
                              </span>
                            </td>
                            <td className="py-2 px-3 text-center font-semibold text-slate-700">
                              {a.jerseySize || 'M'}
                            </td>
                            <td className="py-2 px-3 text-center text-slate-600">
                              {a.distributedAt ? String(a.distributedAt) : '-'}
                            </td>
                            <td className="py-2 px-3 text-slate-700">
                              {a.receivedBy || a.studentNameBn || a.studentName}
                            </td>
                            <td className="py-2 px-3 text-center">
                              <span
                                className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                                  a.distributionStatus === 'DISTRIBUTED'

                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : 'bg-amber-50 text-amber-700 border border-amber-200'
                                }`}
                              >
                                {a.distributionStatus === 'DISTRIBUTED'
                                  ? 'Distribution Complete'
                                  : 'Pending'}
                              </span>
                            </td>
                            <td className="py-2 px-3 text-right">
                              <button
                                type="button"
                                onClick={() => handleDeleteJersey(a.id)}
                                className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
                                title="Jersey Allocation Delete"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Multi-Judge Individual Evaluation Modal */}
      {activeJudgeParticipant && (
        <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="ewc-modal max-w-lg w-full overflow-hidden">
            <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold flex items-center gap-1.5">
                  <Gavel className="w-4 h-4 text-emerald-400" />
                  <span>
                     to which Number Sheet — Chest #{String(activeJudgeParticipant.chestNo)}
                  </span>
                </h4>
                <p className="text-xs text-slate-300 mt-0.5">
                  Competitor:{' '}
                  {activeJudgeParticipant.team?.teamNameBn ||
                    activeJudgeParticipant.studentNameBn}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveJudgeParticipant(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3">
              {/* Existing Judge Scores */}
              <div>
                <div className="text-xs font-bold text-slate-700 mb-1.5">
                  ProvideDone Judges Number ({String(activeJudgeParticipant.judgeScores.length)}):
                </div>
                {activeJudgeParticipant.judgeScores.length === 0 ? (
                  <div className="text-xs text-slate-400 bg-slate-50 rounded-lg p-3 text-center">
                    No judge's marks recorded yet.
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {activeJudgeParticipant.judgeScores.map((js) => {
                      const judgeObj = staff.find((s) => s.id === js.judgeStaffId);
                      return (
                        <div
                          key={js.id}
                          className="flex items-center justify-between px-3 py-1.5 bg-slate-50 rounded-lg border border-slate-200 text-xs"
                        >
                          <div>
                            <span className="font-semibold text-slate-800">
                              {judgeObj?.nameBn || judgeObj?.name || js.judgeStaffId}
                            </span>
                            {js.remarks && (
                              <span className="text-slate-500 ml-2">({js.remarks})</span>
                            )}
                          </div>
                          <span className="font-bold text-emerald-700">
                            {String(js.totalScore)} Number
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Add / Update Judge Score Form */}
              <div className="border-t border-slate-200 pt-3 space-y-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                     Select judge (teacher) *
                  </label>
                  <select
                    value={selectedJudgeStaffId}
                    onChange={(e) => setSelectedJudgeStaffId(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  >
                    <option value="">— Select teacher —</option>
                    {staff.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.nameBn || st.name} ({st.designationBn || st.designation})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                       Total Number *
                    </label>
                    <input
                      type="number"
                      step="0.25"
                      value={judgeTotalScore}
                      onChange={(e) => setJudgeTotalScore(e.target.value)}
                      placeholder="Such As: 85.5"
                      className="ewc-input ewc-input-sm w-full"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Remarks (Optional)
                    </label>
                    <input
                      type="text"
                      value={judgeRemarks}
                      onChange={(e) => setJudgeRemarks(e.target.value)}
                      placeholder="Higher and PresentNo "
                      className="ewc-input ewc-input-sm w-full"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveJudgeParticipant(null)}
                    className="ewc-btn ewc-btn-outline ewc-btn-sm"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={handleSubmitJudgeScore}
                    className="ewc-btn ewc-btn-primary ewc-btn-sm"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Save judge's marks</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* High-Definition In-App PDF Preview Modal */}
      <CcaPdfPreviewModal
        isOpen={pdfModalState.isOpen}
        onClose={() => setPdfModalState((p) => ({ ...p, isOpen: false }))}
        title={pdfModalState.title}
        filename={pdfModalState.filename}
        pdfBytes={pdfModalState.pdfBytes}
      />
    </div>
  );
};
