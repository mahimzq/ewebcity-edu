import React, { useState, useEffect } from 'react';
import { 
  X, 
  RotateCcw, 
  Sliders, 
  Type, 
  Image as ImageIcon, 
  UserCheck, 
  Layout, 
  Save 
} from 'lucide-react';
import { TestimonialSettings, StaffMember, Institution } from '../../types';
import { DEFAULT_BOARD_TESTIMONIAL_SETTINGS } from '../../types/testimonial';

interface TestimonialLayoutSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: TestimonialSettings;
  onUpdateSettings: (newSettings: Partial<TestimonialSettings>) => void;
  staffList?: StaffMember[];
  institution?: Institution | null;
}

export const TestimonialLayoutSettingsModal: React.FC<TestimonialLayoutSettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  staffList = [],
  institution,
}) => {
  const [localSettings, setLocalSettings] = useState<TestimonialSettings>({
    ...DEFAULT_BOARD_TESTIMONIAL_SETTINGS,
    ...settings,
  });

  useEffect(() => {
    if (isOpen && settings) {
      setLocalSettings({
        ...DEFAULT_BOARD_TESTIMONIAL_SETTINGS,
        ...settings,
      });
    }
  }, [isOpen, settings]);

  const [activeTab, setActiveTab] = useState<'margins' | 'typography' | 'signatory' | 'frame'>('margins');

  if (!isOpen) return null;

  const handleChange = <K extends keyof TestimonialSettings>(key: K, value: TestimonialSettings[K]) => {
    setLocalSettings(prev => ({ ...prev, [key]: value }));
  };

  const handleSave = () => {
    onUpdateSettings(localSettings);
    onClose();
  };

  const handleResetToDefault = () => {
    setLocalSettings({ ...DEFAULT_BOARD_TESTIMONIAL_SETTINGS });
  };

  return (
    <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="ewc-modal w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-emerald-700 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-5 h-5" />
            <div>
              <h3 className="font-bold text-lg leading-tight">Certificate layout & margins</h3>
              <p className="text-emerald-100 text-xs mt-0.5">Layout, typography, frame margins and signatory</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-white/80 hover:text-white hover:bg-white/15 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="px-6 pt-3 bg-slate-50 border-b border-slate-200 flex gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('margins')}
            className={`px-4 py-2 border-b-2 text-xs font-bold transition-colors ${
              activeTab === 'margins'

                ? 'border-emerald-700 text-emerald-800'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Margins
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('typography')}
            className={`px-4 py-2 border-b-2 text-xs font-bold transition-colors ${
              activeTab === 'typography'

                ? 'border-emerald-700 text-emerald-800'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Typography & colour
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('signatory')}
            className={`px-4 py-2 border-b-2 text-xs font-bold transition-colors ${
              activeTab === 'signatory'

                ? 'border-emerald-700 text-emerald-800'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Signature & checking block
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('frame')}
            className={`px-4 py-2 border-b-2 text-xs font-bold transition-colors ${
              activeTab === 'frame'

                ? 'border-emerald-700 text-emerald-800'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Logo, frame & watermark
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 flex-1 overflow-y-auto space-y-4 text-xs">
          {/* TAB 1: MARGINS */}
          {activeTab === 'margins' && (
            <div className="space-y-4">
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 leading-relaxed">
                <strong>Frame margins:</strong> changing the page margins rescales the frame and its content. Preview and print match.
              </div>

              <div>
                <h4 className="font-bold text-slate-800 mb-2">Page margins (paper edge to frame)</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Top margin: {localSettings.pageMarginTop ?? 0.35} in
                    </label>
                    <input
                      type="range"
                      min="0.15"
                      max="0.8"
                      step="0.05"
                      value={localSettings.pageMarginTop ?? 0.35}
                      onChange={(e) => handleChange('pageMarginTop', parseFloat(e.target.value))}
                      className="w-full accent-emerald-700 cursor-pointer"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Bottom margin: {localSettings.pageMarginBottom ?? 0.35} in
                    </label>
                    <input
                      type="range"
                      min="0.15"
                      max="0.8"
                      step="0.05"
                      value={localSettings.pageMarginBottom ?? 0.35}
                      onChange={(e) => handleChange('pageMarginBottom', parseFloat(e.target.value))}
                      className="w-full accent-emerald-700 cursor-pointer"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Left margin: {localSettings.pageMarginLeft ?? 0.35} in
                    </label>
                    <input
                      type="range"
                      min="0.15"
                      max="0.8"
                      step="0.05"
                      value={localSettings.pageMarginLeft ?? 0.35}
                      onChange={(e) => handleChange('pageMarginLeft', parseFloat(e.target.value))}
                      className="w-full accent-emerald-700 cursor-pointer"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Right margin: {localSettings.pageMarginRight ?? 0.35} in
                    </label>
                    <input
                      type="range"
                      min="0.15"
                      max="0.8"
                      step="0.05"
                      value={localSettings.pageMarginRight ?? 0.35}
                      onChange={(e) => handleChange('pageMarginRight', parseFloat(e.target.value))}
                      className="w-full accent-emerald-700 cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200">
                <h4 className="font-bold text-slate-800 mb-2">Inner padding (frame to text)</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Top padding: {localSettings.frameInnerPaddingTop ?? 0.28} in
                    </label>
                    <input
                      type="range"
                      min="0.10"
                      max="0.60"
                      step="0.02"
                      value={localSettings.frameInnerPaddingTop ?? 0.28}
                      onChange={(e) => handleChange('frameInnerPaddingTop', parseFloat(e.target.value))}
                      className="w-full accent-emerald-700 cursor-pointer"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Bottom padding: {localSettings.frameInnerPaddingBottom ?? 0.28} in
                    </label>
                    <input
                      type="range"
                      min="0.10"
                      max="0.60"
                      step="0.02"
                      value={localSettings.frameInnerPaddingBottom ?? 0.28}
                      onChange={(e) => handleChange('frameInnerPaddingBottom', parseFloat(e.target.value))}
                      className="w-full accent-emerald-700 cursor-pointer"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Left padding: {localSettings.frameInnerPaddingLeft ?? 0.35} in
                    </label>
                    <input
                      type="range"
                      min="0.15"
                      max="0.60"
                      step="0.02"
                      value={localSettings.frameInnerPaddingLeft ?? 0.35}
                      onChange={(e) => handleChange('frameInnerPaddingLeft', parseFloat(e.target.value))}
                      className="w-full accent-emerald-700 cursor-pointer"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Right padding: {localSettings.frameInnerPaddingRight ?? 0.35} in
                    </label>
                    <input
                      type="range"
                      min="0.15"
                      max="0.60"
                      step="0.02"
                      value={localSettings.frameInnerPaddingRight ?? 0.35}
                      onChange={(e) => handleChange('frameInnerPaddingRight', parseFloat(e.target.value))}
                      className="w-full accent-emerald-700 cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: TYPOGRAPHY */}
          {activeTab === 'typography' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    School name size: {localSettings.instNameFontSize ?? 28} px
                  </label>
                  <input
                    type="range"
                    min="20"
                    max="36"
                    step="1"
                    value={localSettings.instNameFontSize ?? 28}
                    onChange={(e) => handleChange('instNameFontSize', parseInt(e.target.value))}
                    className="w-full accent-emerald-700 cursor-pointer"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    School name colour
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={localSettings.instNameColor || '#15803d'}
                      onChange={(e) => handleChange('instNameColor', e.target.value)}
                      className="w-8 h-8 rounded-lg cursor-pointer border border-slate-300 p-0.5"
                    />
                    <span className="font-mono font-semibold text-slate-700">
                      {localSettings.instNameColor || '#15803d'}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Title size: {localSettings.titleFontSize ?? 26} px
                  </label>
                  <input
                    type="range"
                    min="18"
                    max="34"
                    step="1"
                    value={localSettings.titleFontSize ?? 26}
                    onChange={(e) => handleChange('titleFontSize', parseInt(e.target.value))}
                    className="w-full accent-emerald-700 cursor-pointer"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Title colour
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={localSettings.titleColor || '#dc2626'}
                      onChange={(e) => handleChange('titleColor', e.target.value)}
                      className="w-8 h-8 rounded-lg cursor-pointer border border-slate-300 p-0.5"
                    />
                    <span className="font-mono font-semibold text-slate-700">
                      {localSettings.titleColor || '#dc2626'}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Body text size: {localSettings.bodyFontSize ?? 15.5} px
                  </label>
                  <input
                    type="range"
                    min="13"
                    max="19"
                    step="0.5"
                    value={localSettings.bodyFontSize ?? 15.5}
                    onChange={(e) => handleChange('bodyFontSize', parseFloat(e.target.value))}
                    className="w-full accent-emerald-700 cursor-pointer"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Line height: {localSettings.bodyLineHeight ?? 2.3}
                  </label>
                  <input
                    type="range"
                    min="1.8"
                    max="2.8"
                    step="0.1"
                    value={localSettings.bodyLineHeight ?? 2.3}
                    onChange={(e) => handleChange('bodyLineHeight', parseFloat(e.target.value))}
                    className="w-full accent-emerald-700 cursor-pointer"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: SIGNATORY */}
          {activeTab === 'signatory' && (
            <div className="space-y-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Signatory (from staff records)
                </label>
                <select
                  value={localSettings.signatoryStaffId || ''}
                  onChange={(e) => {
                    const staffId = e.target.value;
                    const staff = staffList.find(s => s.id === staffId);
                    handleChange('signatoryStaffId', staffId);
                    if (staff) {
                      handleChange('signatoryName', staff.name || '');
                      handleChange('signatoryNameBn', staff.nameBn || staff.name || '');
                      handleChange('signatoryTitle', staff.designation || institution?.headmasterTitle || 'Head Teacher');
                      handleChange('signatoryTitleBn', staff.designationBn || institution?.headmasterTitleBn || 'Head of School');
                    } else if (institution) {
                      handleChange('signatoryName', institution.headmasterName || '');
                      handleChange('signatoryNameBn', institution.headmasterNameBn || '');
                      handleChange('signatoryTitle', institution.headmasterTitle || 'Head Teacher');
                      handleChange('signatoryTitleBn', institution.headmasterTitleBn || 'Head of School');
                    }
                  }}
                  className="ewc-input ewc-input-sm w-full"
                >
                  <option value="">Automatic (head of school)</option>
                  {staffList.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.name} {s.nameBn ? `(${s.nameBn})` : ''} — {s.designation} {s.designationBn ? `[${s.designationBn}]` : ''}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-500 mt-1">
                  Name and title are filled from School Settings or the staff record when left blank.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Signatory name
                  </label>
                  <input
                    type="text"
                    value={localSettings.signatoryName || ''}
                    onChange={(e) => handleChange('signatoryName', e.target.value)}
                    placeholder={institution?.headmasterName || "e.g. Mrs Grace Achu"}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Signatory title
                  </label>
                  <input
                    type="text"
                    value={localSettings.signatoryTitle || ''}
                    onChange={(e) => handleChange('signatoryTitle', e.target.value)}
                    placeholder={institution?.headmasterTitle || "Principal"}
                    className="ewc-input ewc-input-sm w-full"
                  />
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-200">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={localSettings.includeSignature ?? true}
                    onChange={(e) => handleChange('includeSignature', e.target.checked)}
                    className="rounded-sm border-slate-300 text-emerald-700 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
                  />
                  <span className="font-semibold text-slate-800">
                    Show the head's digital signature
                  </span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={localSettings.showCheckingBlock ?? true}
                    onChange={(e) => handleChange('showCheckingBlock', e.target.checked)}
                    className="rounded-sm border-slate-300 text-emerald-700 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
                  />
                  <span className="font-semibold text-slate-800">
                    Show the data-entry / checked-by block
                  </span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={localSettings.showQrCode ?? true}
                    onChange={(e) => handleChange('showQrCode', e.target.checked)}
                    className="rounded-sm border-slate-300 text-emerald-700 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
                  />
                  <span className="font-semibold text-slate-800">
                    Show the verification QR code
                  </span>
                </label>
              </div>
            </div>
          )}

          {/* TAB 4: FRAME & WATERMARK */}
          {activeTab === 'frame' && (
            <div className="space-y-4">
              {/* Institution Database Logo Status */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
                <div className="flex items-center justify-between gap-3 mb-2">
                  <div className="flex items-center gap-3">
                    {institution?.logoUrl || institution?.logo ? (
                      <img
                        src={institution.logoUrl || institution.logo}
                        alt="Institution Logo"
                        className="w-12 h-12 object-contain bg-white rounded-lg p-1 border border-emerald-300 shadow-2xs"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-lg bg-amber-100 border border-amber-300 flex items-center justify-center text-amber-800 font-bold text-lg">
                        🏫
                      </div>
                    )}
                    <div>
                      <div className="font-bold text-slate-800 text-xs flex items-center gap-2">
                        <span>School logo</span>
                        {institution?.logoUrl || institution?.logo ? (
                          <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 font-bold text-[10px] rounded-full border border-emerald-200">
                            Linked
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 bg-amber-100 text-amber-800 font-bold text-[10px] rounded-full border border-amber-200">
                            Not uploaded
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-600 mt-0.5">
                        {institution?.logoUrl || institution?.logo
                          ? 'The logo saved in School Settings is shown on the certificate.'
                          : 'Upload a logo in School Settings and it will appear here.'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Logo Visibility & Size Controls */}
                <div className="pt-2.5 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={localSettings.showLogo ?? true}
                      onChange={(e) => handleChange('showLogo', e.target.checked)}
                      className="rounded-sm border-slate-300 text-emerald-700 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
                    />
                    <span className="font-semibold text-slate-800">
                      Show logo at top
                    </span>
                  </label>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1 text-[11px]">
                      Logo size: {localSettings.logoSize ?? 64} px
                    </label>
                    <input
                      type="range"
                      min="40"
                      max="96"
                      step="4"
                      value={localSettings.logoSize ?? 64}
                      onChange={(e) => handleChange('logoSize', parseInt(e.target.value, 10))}
                      className="w-full accent-emerald-700 cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              {/* Central Watermark Logo Toggle */}
              <label className="flex items-center gap-2 cursor-pointer p-3 bg-slate-50 border border-slate-200 rounded-xl">
                <input
                  type="checkbox"
                  checked={localSettings.showWatermarkLogo ?? true}
                  onChange={(e) => handleChange('showWatermarkLogo', e.target.checked)}
                  className="rounded-sm border-slate-300 text-emerald-700 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
                />
                <div>
                  <span className="font-semibold text-slate-800 block">
                    Show a faint watermark logo in the centre
                  </span>
                  <span className="text-[11px] text-slate-500 block">
                    The logo is printed faintly behind the text
                  </span>
                </div>
              </label>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Custom frame image URL (optional)
                </label>
                <input
                  type="text"
                  value={localSettings.customFrameUrl || ''}
                  onChange={(e) => handleChange('customFrameUrl', e.target.value)}
                  placeholder="https://... or leave blank for the built-in border"
                  className="ewc-input ewc-input-sm w-full"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Leave blank to use the built-in medallion border.
                </p>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Footer credit text
                </label>
                <input
                  type="text"
                  value={localSettings.creditText || ''}
                  onChange={(e) => handleChange('creditText', e.target.value)}
                  className="ewc-input ewc-input-sm w-full font-mono"
                />
              </div>

              <label className="flex items-center gap-2 cursor-pointer pt-2 border-t border-slate-200">
                <input
                  type="checkbox"
                  checked={localSettings.showWatermarkCredit ?? true}
                  onChange={(e) => handleChange('showWatermarkCredit', e.target.checked)}
                  className="rounded-sm border-slate-300 text-emerald-700 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
                />
                <span className="font-semibold text-slate-800">
                  Show footer credit
                </span>
              </label>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={handleResetToDefault}
            className="ewc-btn ewc-btn-ghost ewc-btn-sm"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset to default</span>
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="ewc-btn ewc-btn-ghost ewc-btn-sm"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="ewc-btn ewc-btn-primary ewc-btn-sm"
            >
              <Save className="w-4 h-4" />
              <span>Save</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
