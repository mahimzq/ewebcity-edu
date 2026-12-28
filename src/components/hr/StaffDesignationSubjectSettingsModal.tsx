import React, { useState } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { StaffDesignationItem, StaffSubjectItem, StaffCategoryType, StaffSubjectType } from '../../types';
import { STAFF_CATEGORY_LABELS } from '../../data/defaultStaffMaster';
import { 
  X, Plus, Edit2, Trash2, ShieldCheck, 
  RotateCcw, Search, BookOpen, Award, 
  Briefcase, CheckCircle2, AlertCircle
} from 'lucide-react';
import toast from 'react-hot-toast';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'designations' | 'subjects';
}

export const StaffDesignationSubjectSettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'designations'

}) => {
  const { 
    staff,
    staffDesignations, 
    addStaffDesignation, 
    updateStaffDesignation, 
    deleteStaffDesignation, 
    resetStaffDesignations,
    staffSubjects, 
    addStaffSubject, 
    updateStaffSubject, 
    deleteStaffSubject, 
    resetStaffSubjects 
  } = useAppStore();

  const [activeTab, setActiveTab] = useState<'designations' | 'subjects'>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedSubjectType, setSelectedSubjectType] = useState<string>('all');

  // Designation Add/Edit form state
  const [isDesignationFormOpen, setIsDesignationFormOpen] = useState(false);
  const [editingDesignationId, setEditingDesignationId] = useState<string | null>(null);
  const [desFormData, setDesFormData] = useState<Partial<StaffDesignationItem>>({
    id: '',

    name: '',

    nameBn: '',

    category: 'administrative',

    sanctionedPosts: 1,
    staffType: 'teaching',

    payGrade: 'Grade 10',

    description: ''

  });

  // Subject Add/Edit form state
  const [isSubjectFormOpen, setIsSubjectFormOpen] = useState(false);
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [subFormData, setSubFormData] = useState<Partial<StaffSubjectItem>>({
    id: '',

    name: '',

    nameBn: '',

    code: '',

    type: 'general',

    description: ''

  });

  if (!isOpen) return null;

  const designationsList = staffDesignations || [];
  const subjectsList = staffSubjects || [];
  const staffList = staff || [];

  // Working posts per designation
  const getWorkingCount = (desId: string, desName: string, desNameBn: string) => {
    return staffList.filter(s => 
      s.designationId === desId || 
      (s.designation && s.designation.toLowerCase() === desName.toLowerCase()) ||
      (s.designationBn && s.designationBn === desNameBn)
    ).length;
  };

  // Filtered Designations
  const filteredDesignations = designationsList.filter(d => {
    if (selectedCategory !== 'all' && d.category !== selectedCategory) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        d.name.toLowerCase().includes(q) ||
        d.nameBn.includes(q) ||
        d.id.toLowerCase().includes(q) ||
        (d.payGrade && d.payGrade.toLowerCase().includes(q))
      );
    }
    return true;
  });

  // Filtered Subjects
  const filteredSubjects = subjectsList.filter(s => {
    if (selectedSubjectType !== 'all' && s.type !== selectedSubjectType) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        s.name.toLowerCase().includes(q) ||
        s.nameBn.includes(q) ||
        s.id.toLowerCase().includes(q) ||
        (s.code && s.code.toLowerCase().includes(q))
      );
    }
    return true;
  });

  // Open Designation Form
  const handleOpenAddDesignation = () => {
    const autoId = `des_${Date.now().toString().slice(-6)}`;
    setEditingDesignationId(null);
    setDesFormData({
      id: autoId,
      name: '',

      nameBn: '',

      category: 'subject_based',

      sanctionedPosts: 1,
      staffType: 'teaching',

      payGrade: 'Grade 10',

      description: ''

    });
    setIsDesignationFormOpen(true);
  };

  const handleOpenEditDesignation = (des: StaffDesignationItem) => {
    setEditingDesignationId(des.id);
    setDesFormData({ ...des });
    setIsDesignationFormOpen(true);
  };

  const handleSaveDesignation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!desFormData.name || !desFormData.id) {
      toast.error('Designation ID and name are required.');
      return;
    }

    if (editingDesignationId) {
      updateStaffDesignation(editingDesignationId, desFormData);
      toast.success('Designation successfully Update ');
    } else {
      addStaffDesignation({
        ...(desFormData as StaffDesignationItem),
        originType: desFormData.originType || 'custom',

        isActive: desFormData.isActive ?? true,
        isDiscontinued: false,
      });
      toast.success('New Designation successfully Attached ');
    }
    setIsDesignationFormOpen(false);
  };

  const handleDeleteDesignation = (id: string, nameBn: string) => {
    const assignedCount = staffList.filter(s => s.designationId === id).length;
    if (assignedCount > 0) {
      toast.error(`Warning: ${assignedCount} teacher(s) or staff currently hold this designation. Change their designation before deleting it.`);
      return;
    }

    if (confirm(`Up  manner "${nameBn}" Designation Want to Delete?`)) {
      deleteStaffDesignation(id);
      toast.success(`"${nameBn}" Designation deleteed `);
    }
  };

  // Open Subject Form
  const handleOpenAddSubject = () => {
    const autoId = `sub_${Date.now().toString().slice(-6)}`;
    setEditingSubjectId(null);
    setSubFormData({
      id: autoId,
      name: '',

      nameBn: '',

      code: '',

      type: 'general',

      description: ''

    });
    setIsSubjectFormOpen(true);
  };

  const handleOpenEditSubject = (sub: StaffSubjectItem) => {
    setEditingSubjectId(sub.id);
    setSubFormData({ ...sub });
    setIsSubjectFormOpen(true);
  };

  const handleSaveSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subFormData.name || !subFormData.id) {
      toast.error('Subject ID and name are required.');
      return;
    }

    if (editingSubjectId) {
      updateStaffSubject(editingSubjectId, subFormData);
      toast.success(' successfully Update ');
    } else {
      addStaffSubject(subFormData as StaffSubjectItem);
      toast.success('New subject added');
    }
    setIsSubjectFormOpen(false);
  };

  const handleDeleteSubject = (id: string, nameBn: string) => {
    if (confirm(`Up  manner "${nameBn}"  Want to Delete?`)) {
      deleteStaffSubject(id);
      toast.success(`"${nameBn}"  deleteed `);
    }
  };

  return (
    <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="ewc-modal w-full max-w-5xl my-auto flex flex-col max-h-[92vh] overflow-hidden">
        
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-slate-50 via-white to-slate-50">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-indigo-600 uppercase tracking-wider mb-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Month's config and ID-Based No data</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Designation and  Settings (Designation & Subject Master)
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Approved Position Number, Administration to and VocationNo Category And  s's ID Based .
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                if (confirm('Reset the designation and subject lists to the defaults?')) {
                  if (activeTab === 'designations') {
                    resetStaffDesignations();
                    toast.success('Designations List default Status s Done ');
                  } else {
                    resetStaffSubjects();
                    toast.success('List default Status s Done ');
                  }
                }
              }}
              className="ewc-btn ewc-btn-outline ewc-btn-sm"
              title="Restore default data"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
              <span>Reset default</span>
            </button>
            <button
              onClick={onClose}
              className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab & Controls */}
        <div className="p-4 sm:p-5 border-b border-slate-100 bg-slate-50/50 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
          <div className="flex items-center gap-2 bg-slate-200/70 p-1 rounded-2xl w-full sm:w-auto">
            <button
              onClick={() => { setActiveTab('designations'); setSearchQuery(''); }}
              className={`flex-1 sm:flex-initial px-4 py-2 text-xs font-bold rounded-xl flex items-center justify-center gap-2 transition-all ${
                activeTab === 'designations'

                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Award className="w-4 h-4" />
              <span>Designation Settings ({designationsList.length})</span>
            </button>
            <button
              onClick={() => { setActiveTab('subjects'); setSearchQuery(''); }}
              className={`flex-1 sm:flex-initial px-4 py-2 text-xs font-bold rounded-xl flex items-center justify-center gap-2 transition-all ${
                activeTab === 'subjects'

                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span> Settings ({subjectsList.length})</span>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-2.5">
            <div className="relative w-full sm:w-60">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={activeTab === 'designations' ? 'Search designation or ID...' : 'Search subject or code...'}
                className="ewc-input ewc-input-sm w-full pl-9"
              />
            </div>

            {activeTab === 'designations' ? (
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="ewc-input ewc-input-sm w-full sm:w-auto"
              >
                <option value="all">All Category</option>
                <option value="administrative">Administration</option>
                <option value="subject_based">Based</option>
                <option value="vocational_trade">Vocational</option>
                <option value="science_computer">Science and computer</option>
                <option value="support_staff">Support staff</option>
              </select>
            ) : (
              <select
                value={selectedSubjectType}
                onChange={(e) => setSelectedSubjectType(e.target.value)}
                className="ewc-input ewc-input-sm w-full sm:w-auto"
              >
                <option value="all">All  </option>
                <option value="general">General subjects</option>
                <option value="vocational">Vocational subjects</option>
              </select>
            )}

            <button
              onClick={activeTab === 'designations' ? handleOpenAddDesignation : handleOpenAddSubject}
              className="ewc-btn ewc-btn-primary ewc-btn-sm w-full sm:w-auto shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>{activeTab === 'designations' ? 'Add designation' : 'Add subject'}</span>
            </button>
          </div>
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {activeTab === 'designations' ? (
            /* Designations Table */
            <div className="overflow-x-auto rounded-2xl border border-slate-200/80 shadow-xs">
              <table className="ewc-table w-full text-left">
                <thead>
                  <tr className="bg-slate-50/90 text-[11px] font-bold text-slate-600 uppercase tracking-wider border-b border-slate-200">
                    <th className="py-3 px-4">Designation name </th>
                    <th className="py-3 px-4"> to ID</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4 text-center">Approved Position</th>
                    <th className="py-3 px-4 text-center"></th>
                    <th className="py-3 px-4 text-center">vacantPosition</th>
                    <th className="py-3 px-4">Salary Grade</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                  {filteredDesignations.map((des) => {
                    const working = getWorkingCount(des.id, des.name, des.nameBn);
                    const vacant = Math.max(0, des.sanctionedPosts - working);
                    const catMeta = STAFF_CATEGORY_LABELS[des.category] || STAFF_CATEGORY_LABELS.support_staff;

                    return (
                      <tr key={des.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{des.nameBn}</div>
                          <div className="text-[11px] text-slate-500 font-medium">{des.name}</div>
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] text-indigo-700">
                          {des.id}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${catMeta.badgeColor}`}>
                            {catMeta.bn}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center font-bold text-slate-800">
                          {des.sanctionedPosts}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className="font-bold text-emerald-600">{working}</span>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className={`font-bold ${vacant > 0 ? 'text-rose-600 font-black' : 'text-slate-400'}`}>
                            {vacant}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-600 font-medium">
                          {des.payGrade || '—'}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleOpenEditDesignation(des)}
                              className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
                              title="Edit"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteDesignation(des.id, des.nameBn)}
                              className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
                              title="Delete "
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            /* Subjects Table */
            <div className="overflow-x-auto rounded-2xl border border-slate-200/80 shadow-xs">
              <table className="ewc-table w-full text-left">
                <thead>
                  <tr className="bg-slate-50/90 text-[11px] font-bold text-slate-600 uppercase tracking-wider border-b border-slate-200">
                    <th className="py-3 px-4">'s Name </th>
                    <th className="py-3 px-4"> to ID</th>
                    <th className="py-3 px-4"> </th>
                    <th className="py-3 px-4"></th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                  {filteredSubjects.map((sub) => {
                    const isVoc = sub.type === 'vocational';
                    return (
                      <tr key={sub.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{sub.nameBn}</div>
                          <div className="text-[11px] text-slate-500 font-medium">{sub.name}</div>
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] text-indigo-700">
                          {sub.id}
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-slate-700">
                          {sub.code || '—'}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                            isVoc 
                              ? 'bg-amber-50 text-amber-800 border-amber-200' 
                              : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                          }`}>
                            {isVoc ? 'Vocational' : 'General'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleOpenEditSubject(sub)}
                              className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
                              title="Edit"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteSubject(sub.id, sub.nameBn)}
                              className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
                              title="Delete "
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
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

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between">
          <div className="text-xs text-slate-500">
            {activeTab === 'designations' ? (
              <span>Total Designation: <strong className="text-slate-800">{designationsList.length}</strong>  | Total Approved Position: <strong className="text-slate-800">{designationsList.reduce((a, b) => a + (b.sanctionedPosts || 0), 0)}</strong> </span>
            ) : (
              <span>Total : <strong className="text-slate-800">{subjectsList.length}</strong>  (General: {subjectsList.filter(s => s.type === 'general').length} , VocationNo: {subjectsList.filter(s => s.type === 'vocational').length} )</span>
            )}
          </div>
          <button
            onClick={onClose}
            className="ewc-btn ewc-btn-outline ewc-btn-sm"
          >
            Close
          </button>
        </div>

      </div>

      {/* Designation Add/Edit Sub-Modal */}
      {isDesignationFormOpen && (
        <div className="ewc-modal-overlay fixed inset-0 z-60 flex items-center justify-center p-4">
          <div className="ewc-modal w-full max-w-lg overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h3 className="font-bold text-slate-900 text-sm">
                {editingDesignationId ? 'Edit designation' : 'New designation'}
              </h3>
              <button
                onClick={() => setIsDesignationFormOpen(false)}
                className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveDesignation} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Designation ID (Unique ID) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  disabled={!!editingDesignationId}
                  value={desFormData.id || ''}
                  onChange={(e) => setDesFormData(prev => ({ ...prev, id: e.target.value.toLowerCase().replace(/\s+/g, '_') }))}
                  placeholder="e.g. des_senior_teacher"
                  className="ewc-input ewc-input-sm w-full font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Designation's Name (Alternate) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={desFormData.nameBn || ''}
                    onChange={(e) => setDesFormData(prev => ({ ...prev, nameBn: e.target.value }))}
                    placeholder="e.g. Senior Teacher"
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Designation's Name (English) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={desFormData.name || ''}
                    onChange={(e) => setDesFormData(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="e.g. Senior Teacher"
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Category <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={desFormData.category || 'subject_based'}
                    onChange={(e: any) => setDesFormData(prev => ({ ...prev, category: e.target.value }))}
                    className="ewc-input ewc-input-sm w-full"
                  >
                    <option value="administrative">Administration to (Administrative)</option>
                    <option value="subject_based">SubjectBased (Subject-Based)</option>
                    <option value="vocational_trade">Vocational trade</option>
                    <option value="science_computer">Science and computer (Science & Computer)</option>
                    <option value="support_staff">Support staff</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Approved Position Number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={desFormData.sanctionedPosts || 1}
                    onChange={(e) => setDesFormData(prev => ({ ...prev, sanctionedPosts: parseInt(e.target.value) || 1 }))}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    
                  </label>
                  <select
                    value={desFormData.staffType || 'teaching'}
                    onChange={(e: any) => setDesFormData(prev => ({ ...prev, staffType: e.target.value }))}
                    className="ewc-input ewc-input-sm w-full"
                  >
                    <option value="teaching">Teacher (Teaching)</option>
                    <option value="non_teaching">Staff (Non-Teaching)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Salary scale / grade
                  </label>
                  <input
                    type="text"
                    value={desFormData.payGrade || ''}
                    onChange={(e) => setDesFormData(prev => ({ ...prev, payGrade: e.target.value }))}
                    placeholder="e.g. Grade 9 (22,000)"
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsDesignationFormOpen(false)}
                  className="ewc-btn ewc-btn-ghost ewc-btn-sm"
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

      {/* Subject Add/Edit Sub-Modal */}
      {isSubjectFormOpen && (
        <div className="ewc-modal-overlay fixed inset-0 z-60 flex items-center justify-center p-4">
          <div className="ewc-modal w-full max-w-lg overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h3 className="font-bold text-slate-900 text-sm">
                {editingSubjectId ? 'Edit subject' : 'New subject'}
              </h3>
              <button
                onClick={() => setIsSubjectFormOpen(false)}
                className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSubject} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                   ID (Unique ID) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  disabled={!!editingSubjectId}
                  value={subFormData.id || ''}
                  onChange={(e) => setSubFormData(prev => ({ ...prev, id: e.target.value.toLowerCase().replace(/\s+/g, '_') }))}
                  placeholder="e.g. sub_physics"
                  className="ewc-input ewc-input-sm w-full font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                   s Name (Alternate) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={subFormData.nameBn || ''}
                    onChange={(e) => setSubFormData(prev => ({ ...prev, nameBn: e.target.value }))}
                    placeholder="e.g. PositionScience"
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                   s Name (English) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={subFormData.name || ''}
                    onChange={(e) => setSubFormData(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="e.g. Physics"
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                   s  <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={subFormData.type || 'general'}
                    onChange={(e: any) => setSubFormData(prev => ({ ...prev, type: e.target.value }))}
                    className="ewc-input ewc-input-sm w-full"
                  >
                    <option value="general">General</option>
                    <option value="vocational">Vocational trade</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                      (Subject Code)
                  </label>
                  <input
                    type="text"
                    value={subFormData.code || ''}
                    onChange={(e) => setSubFormData(prev => ({ ...prev, code: e.target.value }))}
                    placeholder="e.g. 136 or VOC-63"
                    className="ewc-input ewc-input-sm w-full font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsSubjectFormOpen(false)}
                  className="ewc-btn ewc-btn-ghost ewc-btn-sm"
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
