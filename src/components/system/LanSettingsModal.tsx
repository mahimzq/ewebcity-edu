import React, { useState, useEffect } from 'react';
import { Shield, Wifi, AlertTriangle, CheckCircle2, RefreshCw, X, Server, Lock } from 'lucide-react';
import { checkApiHealth, ApiHealthResponse } from '../../utils/apiClient';

interface LanSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const LanSettingsModal: React.FC<LanSettingsModalProps> = ({ isOpen, onClose }) => {
  const [health, setHealth] = useState<ApiHealthResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [lanEnabled, setLanEnabled] = useState(false);
  const [availableIps, setAvailableIps] = useState<{ name: string; ip: string }[]>([]);
  const [isDesktop, setIsDesktop] = useState(false);
  const [toggleWarningVisible, setToggleWarningVisible] = useState(false);

  const fetchStatus = async () => {
    setLoading(true);
    try {
      const isDesk = Boolean((window as any).desktopApi?.isDesktop);
      setIsDesktop(isDesk);

      if (isDesk && (window as any).desktopApi?.server?.getLanStatus) {
        const lanStatus = await (window as any).desktopApi.server.getLanStatus();
        setLanEnabled(lanStatus.enabled);
        setAvailableIps(lanStatus.availableIps || []);
      }

      const h = await checkApiHealth();
      setHealth(h);
      if (!isDesk && h.lanEnabled !== undefined) {
        setLanEnabled(h.lanEnabled);
      }
    } catch (err) {
      setHealth({ status: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchStatus();
    }
  }, [isOpen]);

  const handleToggleLan = async () => {
    if (!lanEnabled && !toggleWarningVisible) {
      setToggleWarningVisible(true);
      return;
    }

    setLoading(true);
    try {
      const nextState = !lanEnabled;
      if (isDesktop && (window as any).desktopApi?.server?.toggleLan) {
        await (window as any).desktopApi.server.toggleLan(nextState);
      }
      setLanEnabled(nextState);
      setToggleWarningVisible(false);
      await fetchStatus();
    } catch (e) {
      console.error('Failed to toggle LAN:', e);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="ewc-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="ewc-modal w-full max-w-lg overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-900/40 text-blue-600 flex items-center justify-center">
              <Server className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-800 dark:text-slate-100">and to and LAN  Settings</h3>
              <p className="text-xs text-slate-500">Local Service &amp; Network Exposure Controls</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5">
          {/* Real Service Health Status */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/30 flex items-center justify-between">
            <div className="flex items-center gap-3">
              {health?.status === 'ok' ? (
                <CheckCircle2 className="w-6 h-6 text-emerald-500" />
              ) : (
                <AlertTriangle className="w-6 h-6 text-rose-500" />
              )}
              <div>
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  {health?.status === 'ok' ? ' Active and Position' : '  Separated or  '}
                </p>
                <p className="text-xs text-slate-500">
                  : <code className="text-blue-600 dark:text-blue-400">{health?.host || '127.0.0.1'}</code> : : 3000
                </p>
              </div>
            </div>
            <button
              onClick={fetchStatus}
              disabled={loading}
              className="ewc-btn ewc-btn-ghost ewc-btn-sm ewc-btn-icon"
              title="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {/* Loopback vs LAN status */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wifi className="w-5 h-5 text-indigo-500" />
                <div>
                  <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100">LAN  </h4>
                  <p className="text-xs text-slate-500">
                    default mode: Only This computer  (127.0.0.1)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleToggleLan}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  lanEnabled
                    ? 'bg-amber-600 hover:bg-amber-700 text-white'
                    : 'bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:text-slate-200'
                }`}
              >
                {lanEnabled ? 'LAN Active (0.0.0.0)' : 'Banner to mode (127.0.0.1)'}
              </button>
            </div>

            {/* Warning if LAN requested */}
            {toggleWarningVisible && (
              <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg space-y-2">
                <div className="flex items-start gap-2 text-amber-800 dark:text-amber-200 text-xs">
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                  <div>
                    <p className="font-semibold">Warning: before opening access to the network, check:</p>
                    <ul className="list-disc list-inside mt-1 space-y-0.5">
                      <li>A password must be set for your account.</li>
                      <li> Wall OnlyOnly Approved   .</li>
                      <li>Public or Position and and to  active Base No.</li>
                    </ul>
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    onClick={() => setToggleWarningVisible(false)}
                    className="ewc-btn ewc-btn-ghost ewc-btn-sm"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleToggleLan}
                    className="ewc-btn ewc-btn-secondary ewc-btn-sm"
                  >
                     Risk   
                  </button>
                </div>
              </div>
            )}

            {/* Available network interfaces */}
            {lanEnabled && availableIps.length > 0 && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Other vice From  :
                </p>
                <div className="space-y-1">
                  {availableIps.map((iface, idx) => (
                    <div
                      key={idx}
                      className="text-xs font-mono bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded text-slate-700 dark:text-slate-300 flex justify-between"
                    >
                      <span>{iface.name}:</span>
                      <span className="text-blue-600 dark:text-blue-400 select-all">http://{iface.ip}:3000</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Security Guarantee */}
          <div className="p-3 bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900 rounded-xl flex items-start gap-2.5">
            <Shield className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
            <div className="text-xs text-blue-800 dark:text-blue-300 space-y-1">
              <p className="font-semibold">   processing Exists</p>
              <p>
                Any File Upload or Information Change's For Session  to and  (CSRF)  Automatically  .
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex justify-end">
          <button
            onClick={onClose}
            className="ewc-btn ewc-btn-primary ewc-btn-sm"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
