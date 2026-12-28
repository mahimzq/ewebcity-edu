import React, { useMemo, useState } from 'react';
import { getActiveCountryProfile } from '../../constants/countryProfiles';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BedDouble,
  Building2,
  DoorOpen,
  Download,
  Edit3,
  FileSpreadsheet,
  LogOut,
  Plus,
  Printer,
  Receipt,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { db } from '../../db/database';
import { useAppStore } from '../../store/useAppStore';
import { useAuthStore } from '../../store/useAuthStore';
import { hasRolePermission } from '../../security/permissions';
import { ModulePageHeader } from '../../components/common/ModulePageHeader';
import { InstitutionSubNav } from '../../components/institution/InstitutionSubNav';
import { KpiStrip } from '../../components/ui/KpiStrip';
import {
  allocateHostelSeat,
  deleteHostelBuilding,
  deleteHostelRoom,
  generateHostelMonthlyInvoices,
  saveHostelBuilding,
  saveHostelRoom,
  vacateHostelSeat,
} from '../../services/institutionalOperationsService';
import {
  HostelAllocation,
  HostelBuilding,
  HostelRoom,
  HostelRoomStatus,
  HostelRoomType,
  HostelStatus,
  HostelType,
} from '../../types';
import { isClassMatch } from '../../utils/academicRelations';
import {
  exportInstitutionalTablePdf,
  exportReactElementToPdf,
  formatInstitutionAddressLine,
  resolveHeadmasterSignatory,
} from '../../utils/institutionalPrintPdf';
import { exportSecureSpreadsheet } from '../../utils/secureSpreadsheet';
import { isActiveStudent } from '../../utils/studentStatus';
import { toast } from '../../utils/toast';

export const HostelManagementPage: React.FC = () => {
  const language = useAppStore((s) => s.language);
  const institution = useAppStore((s) => s.institution);
  const staff = useAppStore((s) => s.staff);
  const students = useAppStore((s) => s.students);
  const academicClasses = useAppStore((s) => s.academicClasses);

  const activeRole = useAuthStore((s) => s.activeRole);
  const currentUser = useAuthStore((s) => s.currentUser);
  const canManage = hasRolePermission(
    activeRole,
    'institution:hostel',
    currentUser?.allowedModules
  );

  const isBn = language === 'bn';
  const fmt = (v: string | number) => (isBn ? String(v) : String(v));

  const [tab, setTab] = useState<'allocations' | 'infrastructure'>('allocations');

  const buildings = useLiveQuery(() => db.hostelBuildings.toArray(), []) || [];
  const rooms = useLiveQuery(() => db.hostelRooms.toArray(), []) || [];
  const allocations =
    useLiveQuery(async () => {
      const list = await db.hostelAllocations.toArray();
      return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }, []) || [];

  const buildingMap = useMemo(() => new Map(buildings.map((b) => [b.id, b])), [buildings]);
  const roomMap = useMemo(() => new Map(rooms.map((r) => [r.id, r])), [rooms]);
  const studentMap = useMemo(() => new Map((students || []).map((s) => [s.id, s])), [students]);
  const staffMap = useMemo(() => new Map((staff || []).map((s) => [s.id, s])), [staff]);

  const activeOccupationByRoom = useMemo(() => {
    const map = new Map<string, number>();
    allocations.forEach((a) => {
      if (a.status === 'active') {
        map.set(a.roomId, (map.get(a.roomId) || 0) + 1);
      }
    });
    return map;
  }, [allocations]);

  const totalBeds = useMemo(
    () => rooms.reduce((sum, r) => sum + (r.status !== 'maintenance' ? r.capacity : 0), 0),
    [rooms]
  );
  const occupiedBeds = useMemo(
    () => allocations.filter((a) => a.status === 'active').length,
    [allocations]
  );

  // Filters & Billing
  const [filterBuildingId, setFilterBuildingId] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('active');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [billingMonth, setBillingMonth] = useState<string>(
    new Date().toISOString().slice(0, 7)
  );
  const [isBilling, setIsBilling] = useState<boolean>(false);

  // Building Modal
  const [isBuildingModalOpen, setIsBuildingModalOpen] = useState(false);
  const [editingBuildingId, setEditingBuildingId] = useState<string | null>(null);
  const [bCode, setBCode] = useState('');
  const [bName, setBName] = useState('');
  const [bNameBn, setBNameBn] = useState('');
  const [bType, setBType] = useState<HostelType>('boys');
  const [bWardenId, setBWardenId] = useState('');
  const [bFloors, setBFloors] = useState(3);
  const [bSeatFee, setBSeatFee] = useState(1500);
  const [bMealFee, setBMealFee] = useState(2500);
  const [bStatus, setBStatus] = useState<HostelStatus>('active');

  // Room Modal
  const [isRoomModalOpen, setIsRoomModalOpen] = useState(false);
  const [editingRoomId, setEditingRoomId] = useState<string | null>(null);
  const [rBuildingId, setRBuildingId] = useState('');
  const [rNumber, setRNumber] = useState('');
  const [rFloor, setRFloor] = useState('1st');
  const [rType, setRType] = useState<HostelRoomType>('shared');
  const [rCapacity, setRCapacity] = useState(4);
  const [rFacilities, setRFacilities] = useState('');
  const [rStatus, setRStatus] = useState<HostelRoomStatus>('available');

  // Seat Allocation Modal
  const [isAllocModalOpen, setIsAllocModalOpen] = useState(false);
  const [aBuildingId, setABuildingId] = useState('');
  const [aRoomId, setARoomId] = useState('');
  const [aBedNo, setABedNo] = useState('');
  const [aClassFilter, setAClassFilter] = useState('all');
  const [aStudentId, setAStudentId] = useState('');
  const [aJoinDate, setAJoinDate] = useState(new Date().toISOString().split('T')[0]);
  const [aMealIncluded, setAMealIncluded] = useState(true);
  const [aMonthlyFee, setAMonthlyFee] = useState(0);
  const [aEmergencyPhone, setAEmergencyPhone] = useState('');
  const [aRemarks, setARemarks] = useState('');

  const openBuildingModal = (b?: HostelBuilding) => {
    if (b) {
      setEditingBuildingId(b.id);
      setBCode(b.code);
      setBName(b.name);
      setBNameBn(b.nameBn);
      setBType(b.type);
      setBWardenId(b.wardenStaffId || '');
      setBFloors(b.totalFloors);
      setBSeatFee(b.monthlySeatFee);
      setBMealFee(b.monthlyMealFee);
      setBStatus(b.status);
    } else {
      setEditingBuildingId(null);
      setBCode(`H-${buildings.length + 1}`);
      setBName('');
      setBNameBn('');
      setBType('boys');
      setBWardenId('');
      setBFloors(3);
      setBSeatFee(1500);
      setBMealFee(2500);
      setBStatus('active');
    }
    setIsBuildingModalOpen(true);
  };

  const handleSaveBuilding = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await saveHostelBuilding({
        id: editingBuildingId || undefined,
        code: bCode,
        name: bName,
        nameBn: bNameBn || bName,
        type: bType,
        wardenStaffId: bWardenId || undefined,
        totalFloors: bFloors,
        monthlySeatFee: bSeatFee,
        monthlyMealFee: bMealFee,
        status: bStatus,
      });
      toast.success('Hostel building saved.');
      setIsBuildingModalOpen(false);
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  const openRoomModal = (room?: HostelRoom, defaultBldId?: string) => {
    if (room) {
      setEditingRoomId(room.id);
      setRBuildingId(room.buildingId);
      setRNumber(room.roomNumber);
      setRFloor(room.floor);
      setRType(room.roomType);
      setRCapacity(room.capacity);
      setRFacilities(room.facilities || '');
      setRStatus(room.status);
    } else {
      setEditingRoomId(null);
      setRBuildingId(defaultBldId || buildings[0]?.id || '');
      setRNumber('');
      setRFloor('1st');
      setRType('shared');
      setRCapacity(4);
      setRFacilities('');
      setRStatus('available');
    }
    setIsRoomModalOpen(true);
  };

  const handleSaveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await saveHostelRoom({
        id: editingRoomId || undefined,
        buildingId: rBuildingId,
        roomNumber: rNumber,
        floor: rFloor,
        roomType: rType,
        capacity: rCapacity,
        facilities: rFacilities || undefined,
        status: rStatus,
      });
      toast.success('Room saved.');
      setIsRoomModalOpen(false);
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  const openAllocateModal = () => {
    const activeBuildings = buildings.filter((b) => b.status === 'active');
    if (activeBuildings.length === 0 || rooms.length === 0) {
      toast.error(
        'Create at least one active building and room first.'
      );
      setTab('infrastructure');
      return;
    }
    const firstBld = activeBuildings[0];
    const bldRooms = rooms.filter(
      (r) =>
        r.buildingId === firstBld.id &&
        r.status !== 'maintenance' &&
        (activeOccupationByRoom.get(r.id) || 0) < r.capacity
    );
    setABuildingId(firstBld.id);
    setARoomId(bldRooms[0]?.id || '');
    setABedNo('B-1');
    setAClassFilter('all');
    setAStudentId('');
    setAJoinDate(new Date().toISOString().split('T')[0]);
    setAMealIncluded(true);
    setAMonthlyFee(firstBld.monthlySeatFee + firstBld.monthlyMealFee);
    setAEmergencyPhone('');
    setARemarks('');
    setIsAllocModalOpen(true);
  };

  const handleAllocBuildingChange = (bldId: string, meal = aMealIncluded) => {
    setABuildingId(bldId);
    const bld = buildingMap.get(bldId);
    if (bld) {
      setAMonthlyFee(bld.monthlySeatFee + (meal ? bld.monthlyMealFee : 0));
    }
    const availRooms = rooms.filter(
      (r) =>
        r.buildingId === bldId &&
        r.status !== 'maintenance' &&
        (activeOccupationByRoom.get(r.id) || 0) < r.capacity
    );
    setARoomId(availRooms[0]?.id || '');
  };

  const handleSaveAllocation = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await allocateHostelSeat({
        buildingId: aBuildingId,
        roomId: aRoomId,
        bedNo: aBedNo,
        studentId: aStudentId,
        joinDate: aJoinDate,
        mealIncluded: aMealIncluded,
        monthlyFee: aMonthlyFee,
        guardianEmergencyPhone: aEmergencyPhone,
        remarks: aRemarks,
      });
      toast.success('Hostel seat allocated!');
      setIsAllocModalOpen(false);
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  const handleMonthlyBilling = async () => {
    setIsBilling(true);
    try {
      const res = await generateHostelMonthlyInvoices(billingMonth);
      if (res.billedCount === 0) {
        toast.success(
          `No unbilled residents for ${billingMonth} (${res.skippedCount} already billed).`
        );
      } else {
        toast.success(
          `Generated ${res.billedCount} hostel invoices (${getActiveCountryProfile().currency.code} ${res.totalBilledBdt}) in Finance!`
        );
      }
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setIsBilling(false);
    }
  };

  const filteredAllocations = useMemo(() => {
    return allocations.filter((a) => {
      if (filterBuildingId !== 'all' && a.buildingId !== filterBuildingId) return false;
      if (filterStatus !== 'all' && a.status !== filterStatus) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      const st = studentMap.get(a.studentId);
      const rm = roomMap.get(a.roomId);
      return (
        a.allocationNo.toLowerCase().includes(q) ||
        a.bedNo.toLowerCase().includes(q) ||
        (rm?.roomNumber && rm.roomNumber.toLowerCase().includes(q)) ||
        (st?.name && st.name.toLowerCase().includes(q)) ||
        (st?.nameBn && st.nameBn.includes(q)) ||
        (st?.studentId && st.studentId.toLowerCase().includes(q))
      );
    });
  }, [allocations, filterBuildingId, filterStatus, searchQuery, studentMap, roomMap]);

  const handlePrintAllocationSlip = async (alloc: HostelAllocation) => {
    const st = studentMap.get(alloc.studentId);
    const bld = buildingMap.get(alloc.buildingId);
    const rm = roomMap.get(alloc.roomId);
    const head = resolveHeadmasterSignatory(institution, staff, isBn);
    const warden = bld?.wardenStaffId ? staffMap.get(bld.wardenStaffId) : undefined;
    const instName = isBn
      ? institution?.nameBn || institution?.name || 'Education Institution'
      : institution?.name || 'Educational Institution';
    const addr = formatInstitutionAddressLine(institution, isBn);

    const doc = (
      <div
        data-pdf-page="true"
        style={{
          width: '794px',

          minHeight: '1123px',

          padding: '48px 56px',

          boxSizing: 'border-box',

          backgroundColor: '#ffffff',

          color: '#0f172a',

          display: 'flex',

          flexDirection: 'column',

          justifyContent: 'space-between',

          fontFamily: "'Inter', 'Inter', system-ui, sans-serif",

        }}
      >
        <div>
          <div
            style={{
              textAlign: 'center',

              borderBottom: '2px solid #0f172a',

              paddingBottom: '12px',

              marginBottom: '20px',

            }}
          >
            <div style={{ fontSize: '22px', fontWeight: 800 }}>{instName}</div>
            {addr && <div style={{ fontSize: '12.5px', color: '#334155' }}>{addr}</div>}
          </div>

          <div
            style={{
              textAlign: 'center',

              fontSize: '17px',

              fontWeight: 800,
              marginBottom: '18px',

            }}
          >
            {'Official Hostel Seat Allocation Slip'}
          </div>

          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <tbody>
              {[
                ['Allocation No', alloc.allocationNo],
                [
                  'Student Name & ID',
                  `${isBn ? st?.nameBn || st?.name || '-' : st?.name || '-'} (${st?.studentId || '-'})`,
                ],
                [
                  'Class & Roll',
                  `${st?.class || '-'} • ${'Roll'}: ${fmt(st?.roll || '-')}`,
                ],
                [
                  'Hostel Building',
                  isBn ? bld?.nameBn || bld?.name || '-' : bld?.name || '-',

                ],
                [
                  'Room & Bed No',
                  `${'Room'}: ${rm?.roomNumber || '-'} (${rm?.floor || '-'}) • ${
                    'Bed'
                  }: ${alloc.bedNo}`,
                ],
                ['Join Date', fmt(alloc.joinDate)],
                [
                  'Monthly Fee',
                  `${fmt(alloc.monthlyFee)} (${
                    alloc.mealIncluded
                      ? 'With Dining'
                      : 'Seat Only'
                  })`,
                ],
                [
                  'Guardian Emergency Contact',
                  alloc.guardianEmergencyPhone || st?.guardianMobile || '-',

                ],
                [
                  'Status',
                  alloc.status === 'active'

                    ? 'Active Resident'
                    : `Vacated (${alloc.leaveDate || ''})`,
                ],
              ].map(([k, v], idx) => (
                <tr key={idx}>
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
                  <td style={{ border: '1px solid #cbd5e1', padding: '8px 10px' }}>{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div
          style={{
            display: 'flex',

            justifyContent: 'space-between',

            alignItems: 'flex-end',

            paddingTop: '40px',

            fontSize: '12px',

          }}
        >
          <div style={{ borderTop: '1px solid #475569', paddingTop: '4px', minWidth: '160px', textAlign: 'center' }}>
            {warden
              ? `${warden.name} (Warden)`
              : 'Hostel Superintendent'}
          </div>
          <div style={{ textAlign: 'center', minWidth: '180px' }}>
            {head.signature && (
              <img
                src={head.signature}
                alt="Signature"
                style={{ height: '32px', objectFit: 'contain', margin: '0 auto 3px auto', display: 'block' }}
              />
            )}
            <div style={{ borderTop: '1px solid #0f172a', paddingTop: '4px', fontWeight: 700 }}>
              {head.name || head.title}
            </div>
            {head.name && <div style={{ fontSize: '11px', color: '#475569' }}>{head.title}</div>}
          </div>
        </div>
      </div>
    );

    await exportReactElementToPdf(doc, `Hostel_Slip_${alloc.allocationNo}.pdf`);
  };

  const handleExportRegisterPdf = async () => {
    await exportInstitutionalTablePdf({
      institution,
      staff,
      isBn,
      orientation: 'landscape',

      title: 'Hostel Resident Register',

      columns: [
        { header: 'Alloc No', width: '95px' },
        { header: 'Student & Class' },
        { header: 'Building', width: '130px' },
        { header: 'Room & Bed', align: 'center', width: '105px' },
        { header: 'Join Date', align: 'center', width: '85px' },
        { header: 'Monthly Fee', align: 'right', width: '90px' },
        { header: 'Contact', align: 'center', width: '105px' },
        { header: 'Status', align: 'center', width: '80px' },
      ],
      rows: filteredAllocations.map((a) => {
        const st = studentMap.get(a.studentId);
        const bld = buildingMap.get(a.buildingId);
        const rm = roomMap.get(a.roomId);
        return [
          a.allocationNo,
          `${isBn ? st?.nameBn || st?.name || '-' : st?.name || '-'} (${st?.class || '-'})`,
          isBn ? bld?.nameBn || bld?.name || '-' : bld?.name || '-',

          `${rm?.roomNumber || '-'} / ${a.bedNo}`,
          fmt(a.joinDate),
          `${fmt(a.monthlyFee)}`,
          a.guardianEmergencyPhone || '-',

          a.status === 'active' ? ('Active') : 'Vacated',

        ];
      }),
      filename: 'Hostel_Residents_Register.pdf',

      leftSignLabel: 'Hostel Warden',

    });
  };

  const handleExportExcel = () => {
    const header = [
      'Allocation No',
      'Student ID',
      'Student Name',
      'Class',
      'Building',
      'Room No',
      'Bed No',
      'Join Date',
      'Leave Date',
      `Monthly Fee (${getActiveCountryProfile().currency.code})`,
      'Meal Included',
      'Emergency Phone',
      'Last Billed Month',
      'Status',
    ];
    const rows = filteredAllocations.map((a) => {
      const st = studentMap.get(a.studentId);
      const bld = buildingMap.get(a.buildingId);
      const rm = roomMap.get(a.roomId);
      return [
        a.allocationNo,
        st?.studentId || '',

        st?.nameBn || st?.name || '',

        st?.class || '',

        bld?.name || '',

        rm?.roomNumber || '',

        a.bedNo,
        a.joinDate,
        a.leaveDate || '',

        a.monthlyFee,
        a.mealIncluded ? 'Yes' : 'No',

        a.guardianEmergencyPhone || '',

        a.lastBilledMonth || '',

        a.status,
      ];
    });
    exportSecureSpreadsheet([header, ...rows], 'Hostel', 'Hostel_Residents.xlsx');
  };

  const occupiedStudentIds = useMemo(
    () => new Set(allocations.filter((a) => a.status === 'active').map((a) => a.studentId)),
    [allocations]
  );

  const allocatableStudents = useMemo(() => {
    return (students || []).filter(
      (s) =>
        isActiveStudent(s) &&
        !occupiedStudentIds.has(s.id) &&
        (aClassFilter === 'all' || isClassMatch(s, aClassFilter, academicClasses))
    );
  }, [students, occupiedStudentIds, aClassFilter, academicClasses]);

  const availableRoomsForAlloc = useMemo(() => {
    return rooms.filter(
      (r) =>
        r.buildingId === aBuildingId &&
        r.status !== 'maintenance' &&
        (activeOccupationByRoom.get(r.id) || 0) < r.capacity
    );
  }, [rooms, aBuildingId, activeOccupationByRoom]);

  return (
    <div className="space-y-4">
      <ModulePageHeader
        title={'Hostel & Dormitory Management'}
        subtitle={
          'Manage hostel buildings, room capacities, student bed allocations, and automated Finance billing'
        }
        icon={<Building2 className="w-4 h-4" />}
        breadcrumbs={[
          { label: 'Institution', to: '/institution' },
          { label: 'Hostel' },
        ]}
        tabs={<InstitutionSubNav />}
        actions={
          canManage ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => openBuildingModal()}
                className="ewc-btn ewc-btn-outline ewc-btn-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{'Add Building'}</span>
              </button>
              <button
                type="button"
                onClick={openAllocateModal}
                className="ewc-btn ewc-btn-primary ewc-btn-sm"
              >
                <BedDouble className="w-3.5 h-3.5" />
                <span>{'Allocate Seat'}</span>
              </button>
            </div>
          ) : undefined
        }
      />

      <KpiStrip
        items={[
          {
            id: 'buildings',

            label: 'Buildings & Rooms',

            value: `${fmt(buildings.length)} / ${fmt(rooms.length)}`,
            icon: Building2,
            accentClass: 'bg-slate-100 text-slate-700',

            onClick: () => setTab('infrastructure'),
          },
          {
            id: 'capacity',

            label: 'Total Bed Capacity',

            value: fmt(totalBeds),
            icon: BedDouble,
            accentClass: 'bg-indigo-50 text-indigo-700',

          },
          {
            id: 'occupied',

            label: 'Occupied Beds',

            value: fmt(occupiedBeds),
            icon: Users,
            accentClass: 'bg-emerald-50 text-emerald-700',

            onClick: () => setTab('allocations'),
          },
          {
            id: 'vacant',

            label: 'Available Beds',

            value: fmt(Math.max(0, totalBeds - occupiedBeds)),
            icon: DoorOpen,
            accentClass: 'bg-amber-50 text-amber-700',

          },
        ]}
      />

      {/* Workspace Mode Switcher + Monthly Billing Bar */}
      <div className="ewc-card p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1.5 bg-slate-100 p-1 rounded-lg">
          <button
            type="button"
            onClick={() => setTab('allocations')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              tab === 'allocations' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'

            }`}
          >
            {`Resident Allocations (${occupiedBeds})`}
          </button>
          <button
            type="button"
            onClick={() => setTab('infrastructure')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              tab === 'infrastructure' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'

            }`}
          >
            {`Buildings & Rooms (${buildings.length})`}
          </button>
        </div>

        {canManage && (
          <div className="flex items-center gap-2">
            <input
              type="month"
              value={billingMonth}
              onChange={(e) => setBillingMonth(e.target.value)}
              className="ewc-input ewc-input-sm ewc-input-auto"
            />
            <button
              type="button"
              disabled={isBilling || occupiedBeds === 0}
              onClick={handleMonthlyBilling}
              className="ewc-btn ewc-btn-primary ewc-btn-sm"
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>
                {isBilling
                  ? 'Billing...'
                  : 'Generate Monthly Bills'}
              </span>
            </button>
          </div>
        )}
      </div>

      {tab === 'allocations' && (
        <div className="ewc-card overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={filterBuildingId}
                onChange={(e) => setFilterBuildingId(e.target.value)}
                className="ewc-input ewc-input-sm ewc-input-auto"
              >
                <option value="all">{'All Buildings'}</option>
                {buildings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {isBn ? b.nameBn || b.name : b.name}
                  </option>
                ))}
              </select>

              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="ewc-input ewc-input-sm ewc-input-auto"
              >
                <option value="active">{'Active Residents'}</option>
                <option value="vacated">{'Vacated'}</option>
                <option value="all">{'All Records'}</option>
              </select>

              <div className="relative w-52">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={'Search student or room...'}
                  className="ewc-input ewc-input-sm w-full pl-8"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={filteredAllocations.length === 0}
                onClick={handleExportRegisterPdf}
                className="ewc-btn ewc-btn-primary ewc-btn-sm"
              >
                <Download className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>
              <button
                type="button"
                disabled={filteredAllocations.length === 0}
                onClick={handleExportExcel}
                className="ewc-btn ewc-btn-secondary ewc-btn-sm"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Excel</span>
              </button>
            </div>
          </div>

          {filteredAllocations.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              {'No hostel seat allocations found.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="ewc-table w-full text-left">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">{'Alloc No'}</th>
                    <th className="py-2.5 px-3">{'Resident'}</th>
                    <th className="py-2.5 px-3">{'Building & Room'}</th>
                    <th className="py-2.5 px-3 text-center">{'Fee'}</th>
                    <th className="py-2.5 px-3 text-center">{'Last Billed'}</th>
                    <th className="py-2.5 px-3 text-center">{'Status'}</th>
                    <th className="py-2.5 px-3 text-right">{'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAllocations.map((alloc) => {
                    const st = studentMap.get(alloc.studentId);
                    const bld = buildingMap.get(alloc.buildingId);
                    const rm = roomMap.get(alloc.roomId);
                    return (
                      <tr key={alloc.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3">
                          <div className="font-mono font-bold text-slate-800">
                            {alloc.allocationNo}
                          </div>
                          <div className="text-[11px] text-slate-500">{fmt(alloc.joinDate)}</div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-800">
                            {isBn ? st?.nameBn || st?.name || '-' : st?.name || '-'}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {st?.studentId} • {st?.class}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-medium text-slate-800">
                            {isBn ? bld?.nameBn || bld?.name : bld?.name}
                          </div>
                          <div className="text-[11px] text-indigo-700 font-semibold">
                            {'Room'} {rm?.roomNumber} • {'Bed'}{' '}
                            {alloc.bedNo}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-800">
                          {fmt(alloc.monthlyFee)}
                        </td>
                        <td className="py-2.5 px-3 text-center text-slate-600">
                          {alloc.lastBilledMonth ? fmt(alloc.lastBilledMonth) : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          {alloc.status === 'active' ? (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                              {'Active'}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 font-semibold">
                              {'Vacated'}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handlePrintAllocationSlip(alloc)}
                              title={'Allocation Slip PDF'}
                              className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                            {canManage && alloc.status === 'active' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await vacateHostelSeat(alloc.id);
                                  toast.success(
                                    'Seat vacated.'
                                  );
                                }}
                                title={'Vacate Seat'}
                                className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
                              >
                                <LogOut className="w-3.5 h-3.5" />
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

      {tab === 'infrastructure' && (
        <div className="space-y-4">
          {buildings.length === 0 ? (
            <div className="ewc-card p-10 text-center text-xs text-slate-500">
              {'No hostel buildings created yet. Click "Add Building" above to start.'}
            </div>
          ) : (
            buildings.map((bld) => {
              const bldRooms = rooms
                .filter((r) => r.buildingId === bld.id)
                .sort((a, b) => a.roomNumber.localeCompare(b.roomNumber));
              const warden = bld.wardenStaffId ? staffMap.get(bld.wardenStaffId) : undefined;
              return (
                <div
                  key={bld.id}
                  className="ewc-card overflow-hidden"
                >
                  <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-200 text-slate-800">
                          {bld.code}
                        </span>
                        <h3 className="text-sm font-bold text-slate-900">
                          {isBn ? bld.nameBn || bld.name : bld.name}
                        </h3>
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-semibold capitalize">
                          {bld.type}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {'Seat:'} {fmt(bld.monthlySeatFee)} •{' '}
                        {'Meal:'} {fmt(bld.monthlyMealFee)}
                        {warden
                          ? ` • ${'Warden:'} ${
                              isBn ? warden.nameBn || warden.name : warden.name
                            }`
                          : ''}
                      </div>
                    </div>

                    {canManage && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openRoomModal(undefined, bld.id)}
                          className="ewc-btn ewc-btn-primary ewc-btn-sm"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{'Add Room'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openBuildingModal(bld)}
                          className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await deleteHostelBuilding(bld.id);
                              toast.success('Building deleted');
                            } catch (err) {
                              toast.error((err as Error).message);
                            }
                          }}
                          className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon ewc-btn-ghost-danger"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {bldRooms.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-400">
                      {'No rooms added in this building.'}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-4">
                      {bldRooms.map((rm) => {
                        const occ = activeOccupationByRoom.get(rm.id) || 0;
                        const pct = Math.min(100, Math.round((occ / rm.capacity) * 100));
                        return (
                          <div
                            key={rm.id}
                            className="border border-slate-200 rounded-xl p-3 space-y-2 hover:border-indigo-300 transition-colors"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-xs text-slate-900">
                                {'Room'} {rm.roomNumber} ({rm.floor})
                              </span>
                              {canManage && (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => openRoomModal(rm)}
                                    className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
                                  >
                                    <Edit3 className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      try {
                                        await deleteHostelRoom(rm.id);
                                        toast.success(
                                          'Room deleted'
                                        );
                                      } catch (err) {
                                        toast.error((err as Error).message);
                                      }
                                    }}
                                    className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 flex justify-between">
                              <span className="capitalize">{rm.roomType}</span>
                              <span className="font-semibold text-slate-700">
                                {fmt(occ)} / {fmt(rm.capacity)} {'Beds'}
                              </span>
                            </div>
                            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  pct >= 100 ? 'bg-amber-500' : 'bg-emerald-500'

                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Building Modal */}
      {isBuildingModalOpen && (
        <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-3">
          <div className="ewc-modal w-full max-w-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {editingBuildingId
                  ? 'Edit Hostel Building'
                  : 'Add Hostel Building'}
              </h3>
              <button
                type="button"
                onClick={() => setIsBuildingModalOpen(false)}
                className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveBuilding} className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Code *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={bCode}
                    onChange={(e) => setBCode(e.target.value)}
                    className="ewc-input ewc-input-sm w-full font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Hostel Type'}
                  </label>
                  <select
                    value={bType}
                    onChange={(e) => setBType(e.target.value as HostelType)}
                    className="ewc-input ewc-input-sm w-full"
                  >
                    <option value="boys">{'Boys Hostel'}</option>
                    <option value="girls">{'Girls Hostel'}</option>
                    <option value="staff">{'Staff Dormitory'}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Building Name (EN) *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={bName}
                    onChange={(e) => setBName(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Building Name (BN)'}
                  </label>
                  <input
                    type="text"
                    value={bNameBn}
                    onChange={(e) => setBNameBn(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {`Monthly Seat Fee (${getActiveCountryProfile().currency.code})`}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={bSeatFee}
                    onChange={(e) => setBSeatFee(Number(e.target.value) || 0)}
                    className="ewc-input ewc-input-sm w-full font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {`Monthly Meal Fee (${getActiveCountryProfile().currency.code})`}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={bMealFee}
                    onChange={(e) => setBMealFee(Number(e.target.value) || 0)}
                    className="ewc-input ewc-input-sm w-full font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Warden'}
                  </label>
                  <select
                    value={bWardenId}
                    onChange={(e) => setBWardenId(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  >
                    <option value="">{'-- Optional --'}</option>
                    {staff.map((s) => (
                      <option key={s.id} value={s.id}>
                        {isBn ? s.nameBn || s.name : s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Floors & Status'}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={1}
                      value={bFloors}
                      onChange={(e) => setBFloors(Number(e.target.value) || 1)}
                      className="ewc-input ewc-input-sm w-16 text-center"
                    />
                    <select
                      value={bStatus}
                      onChange={(e) => setBStatus(e.target.value as HostelStatus)}
                      className="ewc-input ewc-input-sm flex-1"
                    >
                      <option value="active">{'Active'}</option>
                      <option value="maintenance">{'Maintenance'}</option>
                      <option value="inactive">{'Inactive'}</option>
                    </select>
                  </div>
                </div>
              </div>
              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsBuildingModalOpen(false)}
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

      {/* Room Modal */}
      {isRoomModalOpen && (
        <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-3">
          <div className="ewc-modal w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {editingRoomId
                  ? 'Edit Room'
                  : 'Add Hostel Room'}
              </h3>
              <button
                type="button"
                onClick={() => setIsRoomModalOpen(false)}
                className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveRoom} className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Building *'}
                  </label>
                  <select
                    required
                    value={rBuildingId}
                    onChange={(e) => setRBuildingId(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  >
                    {buildings.map((b) => (
                      <option key={b.id} value={b.id}>
                        {isBn ? b.nameBn || b.name : b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Room Number *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={rNumber}
                    onChange={(e) => setRNumber(e.target.value)}
                    placeholder="101"
                    className="ewc-input ewc-input-sm w-full font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Floor'}
                  </label>
                  <input
                    type="text"
                    value={rFloor}
                    onChange={(e) => setRFloor(e.target.value)}
                    placeholder="1st Floor"
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Room Type'}
                  </label>
                  <select
                    value={rType}
                    onChange={(e) => setRType(e.target.value as HostelRoomType)}
                    className="ewc-input ewc-input-sm w-full"
                  >
                    <option value="shared">{'Shared'}</option>
                    <option value="dormitory">{'Dormitory'}</option>
                    <option value="single">{'Single'}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Bed Capacity *'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={rCapacity}
                    onChange={(e) => setRCapacity(Number(e.target.value) || 1)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
              </div>
              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsRoomModalOpen(false)}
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

      {/* Seat Allocation Modal */}
      {isAllocModalOpen && (
        <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-3">
          <div className="ewc-modal w-full max-w-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {'Allocate Hostel Seat'}
              </h3>
              <button
                type="button"
                onClick={() => setIsAllocModalOpen(false)}
                className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveAllocation} className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Building *'}
                  </label>
                  <select
                    required
                    value={aBuildingId}
                    onChange={(e) => handleAllocBuildingChange(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  >
                    {buildings
                      .filter((b) => b.status === 'active')
                      .map((b) => (
                        <option key={b.id} value={b.id}>
                          {isBn ? b.nameBn || b.name : b.name}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Available Room *'}
                  </label>
                  <select
                    required
                    value={aRoomId}
                    onChange={(e) => setARoomId(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  >
                    <option value="">{'-- Select Room --'}</option>
                    {availableRoomsForAlloc.map((r) => (
                      <option key={r.id} value={r.id}>
                        Room {r.roomNumber} ({activeOccupationByRoom.get(r.id) || 0}/{r.capacity})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Bed / Seat No *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={aBedNo}
                    onChange={(e) => setABedNo(e.target.value)}
                    placeholder="B-1"
                    className="ewc-input ewc-input-sm w-full font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Join Date *'}
                  </label>
                  <input
                    type="date"
                    required
                    value={aJoinDate}
                    onChange={(e) => setAJoinDate(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Class Filter'}
                  </label>
                  <select
                    value={aClassFilter}
                    onChange={(e) => setAClassFilter(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  >
                    <option value="all">{'All Classes'}</option>
                    {academicClasses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {isBn ? c.nameBn || c.name : c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Student *'}
                  </label>
                  <select
                    required
                    value={aStudentId}
                    onChange={(e) => setAStudentId(e.target.value)}
                    className="ewc-input ewc-input-sm w-full"
                  >
                    <option value="">
                      {'-- Choose Student --'}
                    </option>
                    {allocatableStudents.map((s) => (
                      <option key={s.id} value={s.id}>
                        {isBn ? s.nameBn || s.name : s.name} ({s.studentId})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {`Monthly Fee (${getActiveCountryProfile().currency.code})`}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={aMonthlyFee}
                    onChange={(e) => setAMonthlyFee(Number(e.target.value) || 0)}
                    className="ewc-input ewc-input-sm w-full font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {'Emergency Phone'}
                  </label>
                  <input
                    type="text"
                    value={aEmergencyPhone}
                    onChange={(e) => setAEmergencyPhone(e.target.value)}
                    placeholder={'Auto from profile if blank'}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>

                <div className="col-span-2 flex items-center gap-2">
                  <input
                    id="hostel-meal-chk"
                    type="checkbox"
                    checked={aMealIncluded}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setAMealIncluded(next);
                      const bld = buildingMap.get(aBuildingId);
                      if (bld) {
                        setAMonthlyFee(bld.monthlySeatFee + (next ? bld.monthlyMealFee : 0));
                      }
                    }}
                    className="w-4 h-4 rounded text-indigo-600"
                  />
                  <label htmlFor="hostel-meal-chk" className="text-xs font-semibold text-slate-700">
                    {'Include Dining / Meal Plan'}
                  </label>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAllocModalOpen(false)}
                  className="ewc-btn ewc-btn-outline ewc-btn-sm"
                >
                  {'Cancel'}
                </button>
                <button
                  type="submit"
                  className="ewc-btn ewc-btn-primary ewc-btn-sm"
                >
                  {'Confirm Allocation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default HostelManagementPage;
