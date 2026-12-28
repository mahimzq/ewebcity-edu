import { BengaliFontFamily, EnglishFontFamily } from '../types';

/**
 * System fonts.
 *  - primary font  → printed documents, certificates and report cards
 *  - English font  → the application interface
 * All fonts are Latin with full French accent coverage. Inter is bundled for
 * offline use; the others load from Google Fonts when the computer is online
 * and fall back to Inter / system serif otherwise.
 */

interface GoogleFontConfig {
  family: string;
  weights: string;
}

const GOOGLE_FONT_MAP: Record<string, GoogleFontConfig> = {
  Inter: { family: 'Inter', weights: ':wght@400;500;600;700' },
  Roboto: { family: 'Roboto', weights: ':wght@400;500;700' },
  'Plus Jakarta Sans': { family: 'Plus+Jakarta+Sans', weights: ':wght@400;500;600;700' },
  Merriweather: { family: 'Merriweather', weights: ':wght@400;700' },
  'Noto Serif': { family: 'Noto+Serif', weights: ':wght@400;600;700' },
  'Libre Baskerville': { family: 'Libre+Baskerville', weights: ':wght@400;700' },
  'Source Serif 4': { family: 'Source+Serif+4', weights: ':wght@400;600;700' },
  'Playfair Display': { family: 'Playfair+Display', weights: ':wght@400;600;700' },
};

const LOCAL_OFFLINE_FONT_FILES: Record<string, { url: string; weight: string }[]> = {
  Inter: [
    { url: '/fonts/inter-400.woff2', weight: '400' },
    { url: '/fonts/inter-600.woff2', weight: '600' },
    { url: '/fonts/inter-700.woff2', weight: '700' },
  ],
};

export const PRIMARY_FONT_CHOICES: BengaliFontFamily[] = [
  'Merriweather',
  'Noto Serif',
  'Libre Baskerville',
  'Source Serif 4',
  'Playfair Display',
  'Inter',
];

export const ENGLISH_FONT_CHOICES: EnglishFontFamily[] = [
  'Barlow Semi Condensed',
  'Inter',
  'Roboto',
  'Plus Jakarta Sans',
  'Segoe UI',
  'Merriweather',
  'Playfair Display',
];

/** Maps saved settings from older versions (e.g. Bengali fonts) to a supported font. */
export function normalizePrimaryFont(font?: string | null): BengaliFontFamily {
  return (PRIMARY_FONT_CHOICES as string[]).includes(font || '') ? (font as BengaliFontFamily) : 'Merriweather';
}
export function normalizeEnglishFont(font?: string | null): EnglishFontFamily {
  return (ENGLISH_FONT_CHOICES as string[]).includes(font || '') ? (font as EnglishFontFamily) : 'Barlow Semi Condensed';
}

let activePrimaryFont: BengaliFontFamily = 'Merriweather';
let activeEnglishFont: EnglishFontFamily = 'Barlow Semi Condensed';
const pdfFontCssCache = new Map<string, string>();

export function getActiveSystemFontFamilies(): {
  primaryFont: BengaliFontFamily;
  englishFont: EnglishFontFamily;
  cssFontStack: string;
} {
  const fallbackStack = `"${activeEnglishFont}", 'Inter', system-ui, sans-serif`;
  const activeStack =
    typeof document !== 'undefined'
      ? getComputedStyle(document.documentElement).getPropertyValue('--font-active').trim() || fallbackStack
      : fallbackStack;
  return { primaryFont: activePrimaryFont, englishFont: activeEnglishFont, cssFontStack: activeStack };
}

/**
 * Applies the selected fonts to :root CSS variables and loads web fonts when online.
 * `--font-bengali` is kept as the variable name for the document font so
 * existing styles keep working.
 */
export function applySystemFonts(
  primaryFont: BengaliFontFamily | string,
  englishFont: EnglishFontFamily | string,
  enableFontSmooth: boolean = true,
  _activeLanguage: 'bn' | 'en' = 'en'
): void {
  activePrimaryFont = normalizePrimaryFont(primaryFont);
  activeEnglishFont = normalizeEnglishFont(englishFont);
  if (typeof document === 'undefined') return;

  const root = document.documentElement;
  const docStack = `"${activePrimaryFont}", 'Noto Serif', Georgia, 'Times New Roman', serif`;
  const uiStack = `"${activeEnglishFont}", 'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif`;
  root.style.setProperty('--font-bengali', docStack);
  root.style.setProperty('--font-document', docStack);
  root.style.setProperty('--font-english', uiStack);
  root.style.setProperty('--font-active', uiStack);

  if (enableFontSmooth) {
    root.style.setProperty('-webkit-font-smoothing', 'antialiased');
    root.style.setProperty('-moz-osx-font-smoothing', 'grayscale');
  } else {
    root.style.removeProperty('-webkit-font-smoothing');
    root.style.removeProperty('-moz-osx-font-smoothing');
  }

  const families = Array.from(new Set([activePrimaryFont, activeEnglishFont]))
    .map(f => GOOGLE_FONT_MAP[f])
    .filter(Boolean)
    .map(cfg => `family=${cfg.family}${cfg.weights}`);

  const existingLink = document.getElementById('ewebcity-edu-dynamic-google-fonts') as HTMLLinkElement | null;
  if (families.length > 0) {
    const href = `https://fonts.googleapis.com/css2?${families.join('&')}&display=swap`;
    if (existingLink) {
      if (existingLink.href !== href) existingLink.href = href;
    } else {
      const link = document.createElement('link');
      link.id = 'ewebcity-edu-dynamic-google-fonts';
      link.rel = 'stylesheet';
      link.href = href;
      document.head.appendChild(link);
    }
  } else if (existingLink) {
    existingLink.remove();
  }
}

async function fetchFontAsBase64DataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    return `data:font/woff2;base64,${btoa(binary)}`;
  } catch {
    return null;
  }
}

/**
 * Builds an offline-safe `@font-face` bundle for html-to-image PDF capture
 * (bundled fonts only; web fonts are already in the page when online).
 */
export async function buildEmbeddedFontCssForPdf(): Promise<string> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return '';
  const cacheKey = `${activePrimaryFont}::${activeEnglishFont}`;
  const cached = pdfFontCssCache.get(cacheKey);
  if (cached !== undefined) return cached;

  const cssRules: string[] = [];
  for (const fontName of Object.keys(LOCAL_OFFLINE_FONT_FILES)) {
    for (const file of LOCAL_OFFLINE_FONT_FILES[fontName]) {
      const dataUrl = await fetchFontAsBase64DataUrl(file.url);
      if (dataUrl) {
        cssRules.push(
          `@font-face { font-family: '${fontName}'; font-style: normal; font-weight: ${file.weight}; src: url('${dataUrl}') format('woff2'); }`
        );
      }
    }
  }
  const css = cssRules.join('\n');
  pdfFontCssCache.set(cacheKey, css);
  return css;
}
