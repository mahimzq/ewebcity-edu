import React, { useState, useMemo, useRef } from 'react';
import {
  Upload,
  Trash2,
  Plus,
  Image as ImageIcon,
  CheckCircle2,
  X,
  Building2,
  Edit3,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { AuthorityLogoItem } from '../../types';
import { mergeAuthorityLogoSlots } from '../../constants/authorityLogos';
import { toast } from 'react-hot-toast';

const MAX_LOGO_SIZE_BYTES = 2 * 1024 * 1024; // 2MB

export const AuthorityLogoManager: React.FC = () => {
  const {
    authorityLogos,
    upsertAuthorityLogo,
    updateAuthorityLogoImage,
    deleteAuthorityLogo,
  } = useAppStore();

  const items = useMemo(
    () => mergeAuthorityLogoSlots(authorityLogos),
    [authorityLogos]
  );

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<AuthorityLogoItem | null>(null);
  const [formCode, setFormCode] = useState('');
  const [formNameBn, setFormNameBn] = useState('');
  const [formNameEn, setFormNameEn] = useState('');
  const [formUsageBn, setFormUsageBn] = useState('');
  const [formLogoDataUrl, setFormLogoDataUrl] = useState('');

  const modalFileInputRef = useRef<HTMLInputElement>(null);

  const readImageFile = (file: File, onLoaded: (dataUrl: string) => void) => {
    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file (PNG, JPG, SVG, WebP).');
      return;
    }
    if (file.size > MAX_LOGO_SIZE_BYTES) {
      toast.error('Logo file must be smaller than 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const result = String(ev.target?.result || '');
      if (result) onLoaded(result);
    };
    reader.readAsDataURL(file);
  };

  const handleCardUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    item: AuthorityLogoItem
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    readImageFile(file, (dataUrl) => {
      updateAuthorityLogoImage(item.id, dataUrl);
      toast.success(`‘${item.nameBn}’s Logo Save Done .`);
    });
  };

  const handleClearLogo = (item: AuthorityLogoItem) => {
    if (!item.logoDataUrl) return;
    if (!window.confirm(`Delete the uploaded logo of ${item.nameBn}?`)) return;
    updateAuthorityLogoImage(item.id, '');
    toast.success(`‘${item.nameBn}’s Logo deleted .`);
  };

  const handleDeleteAuthority = (item: AuthorityLogoItem) => {
    if (item.isSystem) return;
    if (!window.confirm(`‘${item.nameBn}’  List From Want to Delete?`)) return;
    deleteAuthorityLogo(item.id);
    toast.success(`‘${item.nameBn}’ deleted .`);
  };

  const openAddModal = () => {
    setEditingItem(null);
    setFormCode('');
    setFormNameBn('');
    setFormNameEn('');
    setFormUsageBn('');
    setFormLogoDataUrl('');
    setIsAddOpen(true);
  };

  const openEditModal = (item: AuthorityLogoItem) => {
    setEditingItem(item);
    setFormCode(item.code);
    setFormNameBn(item.nameBn);
    setFormNameEn(item.name);
    setFormUsageBn(item.usageModulesBn || '');
    setFormLogoDataUrl(item.logoDataUrl || '');
    setIsAddOpen(true);
  };

  const handleSaveAuthority = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanBn = formNameBn.trim();
    const cleanEn = formNameEn.trim();
    const cleanCode = (
      editingItem?.code ||
      formCode.trim().toLowerCase().replace(/[^a-z0-9_]+/g, '_') ||
      `custom_${Date.now().toString(36)}`
    );

    if (!cleanBn) {
      toast.error('Alternate Name .');
      return;
    }

    upsertAuthorityLogo({
      id: editingItem?.id || `auth_${cleanCode}`,
      code: cleanCode,
      name: cleanEn || cleanBn,
      nameBn: cleanBn,
      shortLabelBn: editingItem?.shortLabelBn || cleanBn,
      usageModulesBn: formUsageBn.trim(),
      logoDataUrl: formLogoDataUrl,
      isSystem: editingItem?.isSystem || false,
    });

    toast.success(
      editingItem
        ? `‘${cleanBn}’s Information No .`
        : `New  ‘${cleanBn}’ Attached .`
    );
    setIsAddOpen(false);
  };

  const uploadedCount = items.filter((x) => Boolean(x.logoDataUrl)).length;

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="ewc-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
               tos Logo Management
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Upload each authority's official logo once; it then appears automatically on every certificate, report and register that uses it.
            </p>
            <div className="mt-1.5 text-[11px] font-semibold text-slate-600">
              Total : <span className="text-slate-900">{items.length}</span> • Logo Attached:{' '}
              <span className="text-emerald-700">{uploadedCount}</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="ewc-btn ewc-btn-primary ewc-btn-sm shrink-0 cursor-pointer self-start sm:self-center"
        >
          <Plus className="w-4 h-4" />
          <span>Add authority</span>
        </button>
      </div>

      {/* Authority Logo Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((item) => {
          const hasLogo = Boolean(item.logoDataUrl?.trim());
          return (
            <div
              key={item.id}
              className="ewc-card p-4 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h3 className="text-xs font-bold text-slate-900 leading-snug">
                        {item.nameBn}
                      </h3>
                      {hasLogo && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate mt-0.5">
                      {item.name}
                    </div>
                    <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                      code: {item.code}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      title="Information Edit"
                      className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    {!item.isSystem && (
                      <button
                        type="button"
                        onClick={() => handleDeleteAuthority(item)}
                        title=" Delete"
                        className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon ewc-btn-ghost-danger cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Logo Preview Box */}
                <div className="h-28 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center p-3 overflow-hidden">
                  {hasLogo ? (
                    <img
                      src={item.logoDataUrl}
                      alt={item.nameBn}
                      className="max-h-24 max-w-full object-contain"
                    />
                  ) : (
                    <div className="text-center text-slate-400 space-y-1">
                      <ImageIcon className="w-6 h-6 mx-auto opacity-60" />
                      <div className="text-[11px] font-medium">Upload Logo Done </div>
                    </div>
                  )}
                </div>

                {item.usageModulesBn && (
                  <div className="text-[11px] text-slate-500 leading-relaxed">
                    <span className="font-semibold text-slate-700">:</span> {item.usageModulesBn}
                  </div>
                )}
              </div>

              {/* Card Actions */}
              <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                <label className="flex-1 px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{hasLogo ? 'Logo Change' : 'Upload Logo'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/svg+xml,image/webp"
                    onChange={(e) => handleCardUpload(e, item)}
                    className="hidden"
                  />
                </label>

                {hasLogo && (
                  <button
                    type="button"
                    onClick={() => handleClearLogo(item)}
                    className="ewc-btn ewc-btn-danger ewc-btn-sm cursor-pointer"
                    title="Logo "
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add / Edit Authority Modal */}
      {isAddOpen && (
        <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="ewc-modal w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {editingItem ? 'Edit authority' : 'Add authority'}
              </h3>
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAuthority} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                 s Name (alternate) *
                </label>
                <input
                  type="text"
                  required
                  value={formNameBn}
                  onChange={(e) => setFormNameBn(e.target.value)}
                  placeholder="Such As: Secondary & Higher Secondary Education Board, Dhaka"
                  className="ewc-input w-full"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                 s Name (English)
                </label>
                <input
                  type="text"
                  value={formNameEn}
                  onChange={(e) => setFormNameEn(e.target.value)}
                  placeholder="e.g. Board of Intermediate & Secondary Education"
                  className="ewc-input w-full"
                />
              </div>

              {!editingItem?.isSystem && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    No  (English s )
                  </label>
                  <input
                    type="text"
                    value={formCode}
                    onChange={(e) => setFormCode(e.target.value)}
                    placeholder="e.g. dhaka_board or nu_bd"
                    className="ewc-input w-full font-mono"
                  />
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                    Base (brief Note)
                </label>
                <input
                  type="text"
                  value={formUsageBn}
                  onChange={(e) => setFormUsageBn(e.target.value)}
                  placeholder="Such As: Board Certificate, Scholarship "
                  className="ewc-input w-full"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Office Logo (PNG / SVG / JPG)
                </label>
                <div className="flex items-center gap-3">
                  <div className="w-16 h-16 rounded-xl border border-slate-300 bg-slate-50 flex items-center justify-center p-1 overflow-hidden shrink-0">
                    {formLogoDataUrl ? (
                      <img
                        src={formLogoDataUrl}
                        alt="Preview"
                        className="max-h-14 max-w-14 object-contain"
                      />
                    ) : (
                      <ImageIcon className="w-5 h-5 text-slate-400" />
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <input
                      ref={modalFileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/svg+xml,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (file) readImageFile(file, setFormLogoDataUrl);
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => modalFileInputRef.current?.click()}
                      className="ewc-btn ewc-btn-primary ewc-btn-sm cursor-pointer"
                    >
                      File Select
                    </button>
                    {formLogoDataUrl && (
                      <button
                        type="button"
                        onClick={() => setFormLogoDataUrl('')}
                        className="ewc-btn ewc-btn-outline ewc-btn-sm cursor-pointer"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="ewc-btn ewc-btn-outline cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="ewc-btn ewc-btn-primary cursor-pointer"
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
