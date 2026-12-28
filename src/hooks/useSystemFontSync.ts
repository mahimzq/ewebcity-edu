import { useEffect } from 'react';
import { useAppStore } from '../store/useAppStore';
import { applySystemFonts } from '../utils/fontLoader';

/**
 * React hook to synchronize system font settings & active software language
 * from Zustand/IndexedDB to the global DOM and CSS custom properties in real-time.
 */
export function useSystemFontSync(): void {
  const systemFontSettings = useAppStore(state => state.systemFontSettings);
  const language = useAppStore(state => state.language);

  useEffect(() => {
    const bn = systemFontSettings?.defaultBengaliFont || 'Merriweather';
    let en = systemFontSettings?.defaultEnglishFont || 'Barlow Semi Condensed';
    // One-time move to the v2 interface font for workspaces still on the old default.
    try {
      if (en === 'Inter' && localStorage.getItem('ewebcity-edu_font_v2') !== '1') {
        localStorage.setItem('ewebcity-edu_font_v2', '1');
        en = 'Barlow Semi Condensed';
        useAppStore.getState().updateSystemFontSettings({ defaultEnglishFont: 'Barlow Semi Condensed' });
      }
    } catch { /* storage unavailable */ }
    const smooth = systemFontSettings?.enableFontSmooth !== false;

    applySystemFonts(bn, en, smooth, 'en');
  }, [systemFontSettings, language]);
}
