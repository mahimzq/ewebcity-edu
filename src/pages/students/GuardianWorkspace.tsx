import React, { useEffect, useState } from 'react';
import {
  Download,
  Edit,
  FileSpreadsheet,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { ModulePageHeader } from '../../components/common/ModulePageHeader';
import { useAppStore } from '../../store/useAppStore';
import { Guardian, StudentGuardian, useGuardianStore } from '../../store/useGuardianStore';
import { generateId } from '../../utils/generateId';
import { exportInstitutionalTablePdf } from '../../utils/institutionalPrintPdf';
import { exportSecureSpreadsheet } from '../../utils/secureSpreadsheet';
import { toast } from '../../utils/toast';

export default function GuardianWorkspace() {
  const language = useAppStore((state) => state.language);
  const institution = useAppStore((state) => state.institution);
  const staff = useAppStore((state) => state.staff);
  const students = useAppStore((state) => state.students) || [];
  const isBengali = language === 'bn';
  const fmt = (v: string | number) => (isBengali ? String(v) : String(v));

  const {
    guardians,
    studentGuardians,
    loadGuardians,
    saveGuardian,
    deleteGuardian,
    syncFromStudents,
    loading,
  } = useGuardianStore();

  useEffect(() => {
    loadGuardians();
  }, [loadGuardians]);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingGuardian, setEditingGuardian] = useState<Guardian | null>(null);
  const [linkedStudents, setLinkedStudents] = useState<StudentGuardian[]>([]);
  const [searchTerm, setSearchTerm] = useState('');

  const [formData, setFormData] = useState({
    name: '',

    primaryContact: '',

    relation: '',

    occupation: '',

    address: '',

  });

  const [studentSearch, setStudentSearch] = useState('');
  const [selectedStudentToAdd, setSelectedStudentToAdd] = useState<string>('');
  const [linkRelation, setLinkRelation] = useState('Father');

  const handleOpenModal = (guardian?: Guardian) => {
    if (guardian) {
      setEditingGuardian(guardian);
      setFormData({
        name: guardian.name,
        primaryContact: guardian.primaryContact,
        relation: guardian.relation,
        occupation: guardian.occupation || '',

        address: guardian.address || '',

      });
      setLinkedStudents(studentGuardians.filter((sg) => sg.guardianId === guardian.id));
    } else {
      setEditingGuardian(null);
      setFormData({
        name: '',

        primaryContact: '',

        relation: '',

        occupation: '',

        address: '',

      });
      setLinkedStudents([]);
    }
    setIsModalOpen(true);
  };

  const handleSave = async () => {
    if (!formData.name || !formData.primaryContact) {
      toast.error(
        'Name and Contact are required'
      );
      return;
    }

    const guardian: Guardian = {
      id: editingGuardian?.id || generateId('grd_'),
      name: formData.name,
      primaryContact: formData.primaryContact,
      relation: formData.relation,
      occupation: formData.occupation,
      address: formData.address,
      createdAt: editingGuardian?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const finalLinks = linkedStudents.map((ls) => ({
      ...ls,
      guardianId: guardian.id,
    }));

    await saveGuardian(guardian, finalLinks);
    setIsModalOpen(false);
    toast.success(
      'Guardian saved successfully'
    );
  };

  const handleSync = async () => {
    const res = await syncFromStudents(students);
    toast.success(
      `Synced from Students: ${res.added} guardians added, ${res.linked} links created`
    );
  };

  const handleLinkStudent = () => {
    if (!selectedStudentToAdd) return;
    if (linkedStudents.find((ls) => ls.studentId === selectedStudentToAdd)) return;

    setLinkedStudents([
      ...linkedStudents,
      {
        id: generateId('sg_'),
        studentId: selectedStudentToAdd,
        guardianId: editingGuardian?.id || '',

        relation: linkRelation,
        isEmergencyContact: true,
        isPrimary: true,
      },
    ]);
    setSelectedStudentToAdd('');
  };

  const filteredGuardians = guardians.filter(
    (g) =>
      g.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      g.primaryContact.includes(searchTerm)
  );

  const filteredStudents = students
    .filter(
      (s) =>
        (s.nameBn || s.name).toLowerCase().includes(studentSearch.toLowerCase()) ||
        s.roll?.includes(studentSearch)
    )
    .slice(0, 15);

  const handleExportPdf = async () => {
    await exportInstitutionalTablePdf({
      institution,
      staff,
      isBn: isBengali,
      title: 'Guardian & Emergency Contact Directory',

      columns: [
        { header: 'SL', align: 'center', width: '44px' },
        { header: 'Guardian Name' },
        { header: 'Relation', width: '85px' },
        { header: 'Mobile', align: 'center', width: '105px' },
        { header: 'Linked Students' },
        { header: 'Address' },
      ],
      rows: filteredGuardians.map((g, i) => {
        const links = studentGuardians
          .filter((sg) => sg.guardianId === g.id)
          .map((l) => {
            const st = students.find((s) => s.id === l.studentId);
            return st ? `${isBengali ? st.nameBn || st.name : st.name} (${st.class})` : '';
          })
          .filter(Boolean)
          .join(', ');
        return [
          fmt(i + 1),
          g.name,
          g.relation || '-',

          g.primaryContact,
          links || '-',

          g.address || '-',

        ];
      }),
      filename: 'Guardian_Directory.pdf',

    });
  };

  const handleExportExcel = () => {
    const header = ['Guardian Name', 'Mobile', 'Relation', 'Occupation', 'Linked Students', 'Address'];
    const rows = filteredGuardians.map((g) => {
      const links = studentGuardians
        .filter((sg) => sg.guardianId === g.id)
        .map((l) => {
          const st = students.find((s) => s.id === l.studentId);
          return st ? `${st.nameBn || st.name} (${st.studentId})` : '';
        })
        .filter(Boolean)
        .join('; ');
      return [g.name, g.primaryContact, g.relation || '', g.occupation || '', links, g.address || ''];
    });
    exportSecureSpreadsheet([header, ...rows], 'Guardians', 'Guardian_Directory.xlsx');
  };

  return (
    <div className="space-y-4">
      <ModulePageHeader
        title={'Guardian Directory'}
        subtitle={
          'Manage student guardians, family sibling links, and emergency contacts'
        }
        icon={<Users className="w-4 h-4" />}
        breadcrumbs={[
          { label: 'Students', to: '/students' },
          { label: 'Guardians' },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={handleSync}
              className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{'Sync from Students'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleOpenModal()}
              className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{'Add Guardian'}</span>
            </button>
          </div>
        }
      />

      <div className="ewc-card overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50">
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              placeholder={
                'Search by name or mobile...'
              }
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="ewc-input ewc-input-sm pl-9 w-full"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">
              {`Total: ${filteredGuardians.length}`}
            </span>
            <button
              type="button"
              disabled={filteredGuardians.length === 0}
              onClick={handleExportPdf}
              className="ewc-btn ewc-btn-primary ewc-btn-sm"
            >
              <Download className="w-3.5 h-3.5" />
              <span>PDF</span>
            </button>
            <button
              type="button"
              disabled={filteredGuardians.length === 0}
              onClick={handleExportExcel}
              className="ewc-btn ewc-btn-secondary ewc-btn-sm"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Excel</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="ewc-table min-w-full">
            <thead className="bg-slate-50 text-slate-600 font-semibold">
              <tr>
                <th className="px-4 py-2.5 text-left">{'Name'}</th>
                <th className="px-4 py-2.5 text-left">{'Mobile'}</th>
                <th className="px-4 py-2.5 text-left">{'Relation'}</th>
                <th className="px-4 py-2.5 text-left">{'Linked Students'}</th>
                <th className="px-4 py-2.5 text-right">{'Actions'}</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-slate-100">
              {filteredGuardians.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-10 text-center text-xs text-slate-500">
                    {'No guardians yet. Click "Sync from Students" above to import guardian contacts.'}
                  </td>
                </tr>
              ) : (
                filteredGuardians.map((g) => {
                  const links = studentGuardians.filter((sg) => sg.guardianId === g.id);
                  return (
                    <tr key={g.id} className="hover:bg-slate-50/80">
                      <td className="px-4 py-2.5 whitespace-nowrap font-semibold text-slate-900">
                        {g.name}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap font-mono text-slate-700">
                        {g.primaryContact}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap text-slate-600">
                        {g.relation || '—'}
                        {g.occupation ? ` • ${g.occupation}` : ''}
                      </td>
                      <td className="px-4 py-2.5 text-slate-600">
                        <div className="flex flex-wrap gap-1">
                          {links.map((l) => {
                            const s = students.find((st) => st.id === l.studentId);
                            return s ? (
                              <span
                                key={l.id}
                                className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200/70"
                              >
                                {isBengali ? s.nameBn || s.name : s.name} ({s.class} •{' '}
                                {fmt(s.roll)})
                              </span>
                            ) : null;
                          })}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleOpenModal(g)}
                            className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon cursor-pointer"
                            title={'Edit'}
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteGuardian(g.id);
                              toast.success(
                                'Guardian deleted'
                              );
                            }}
                            className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon ewc-btn-ghost-danger cursor-pointer"
                            title={'Delete'}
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

      {isModalOpen && (
        <div className="ewc-modal-overlay fixed inset-0 flex items-center justify-center p-4 z-50">
          <div className="ewc-modal max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {editingGuardian
                  ? 'Edit Guardian'
                  : 'New Guardian'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {'Name'} *
                  </label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {'Mobile Number'} *
                  </label>
                  <input
                    type="text"
                    value={formData.primaryContact}
                    onChange={(e) =>
                      setFormData({ ...formData, primaryContact: e.target.value })
                    }
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {'Default Relation'}
                  </label>
                  <input
                    type="text"
                    value={formData.relation}
                    onChange={(e) => setFormData({ ...formData, relation: e.target.value })}
                    className="ewc-input ewc-input-sm w-full"
                    placeholder="Father, Mother, Uncle..."
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {'Occupation'}
                  </label>
                  <input
                    type="text"
                    value={formData.occupation}
                    onChange={(e) => setFormData({ ...formData, occupation: e.target.value })}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {'Address'}
                </label>
                <textarea
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  className="ewc-input ewc-input-sm w-full"
                  rows={2}
                />
              </div>

              <div className="pt-3 border-t border-slate-200">
                <h4 className="text-xs font-bold text-slate-900 mb-2">
                  {'Linked Students'}
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-end mb-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      {'Search Student'}
                    </label>
                    <input
                      type="text"
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                      placeholder="Name or roll..."
                      className="ewc-input ewc-input-sm w-full"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      {'Select'}
                    </label>
                    <select
                      value={selectedStudentToAdd}
                      onChange={(e) => setSelectedStudentToAdd(e.target.value)}
                      className="ewc-input ewc-input-sm w-full"
                    >
                      <option value="">--</option>
                      {filteredStudents.map((s) => (
                        <option key={s.id} value={s.id}>
                          {isBengali ? s.nameBn || s.name : s.name} ({s.roll})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      {'Relation'}
                    </label>
                    <input
                      type="text"
                      value={linkRelation}
                      onChange={(e) => setLinkRelation(e.target.value)}
                      className="ewc-input ewc-input-sm w-full"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleLinkStudent}
                    disabled={!selectedStudentToAdd}
                    className="ewc-btn ewc-btn-secondary ewc-btn-sm cursor-pointer"
                  >
                    {'Link'}
                  </button>
                </div>

                {linkedStudents.length > 0 && (
                  <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                    {linkedStudents.map((ls) => {
                      const s = students.find((st) => st.id === ls.studentId);
                      return (
                        <li
                          key={ls.id}
                          className="px-3 py-2 flex justify-between items-center text-xs bg-slate-50/50"
                        >
                          <div>
                            <span className="font-semibold text-slate-900">
                              {s ? (isBengali ? s.nameBn || s.name : s.name) : 'Unknown'}
                            </span>
                            <span className="ml-2 text-slate-500">({ls.relation})</span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setLinkedStudents(linkedStudents.filter((l) => l.id !== ls.id))
                            }
                            className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon ewc-btn-ghost-danger cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 flex justify-end gap-2 bg-slate-50">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
              >
                {'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={loading}
                className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
              >
                {'Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
