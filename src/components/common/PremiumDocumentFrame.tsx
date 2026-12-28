import React from 'react';

/**
 * Decorative frame for printable certificates and letters: navy outer rule, gold inner rule,
 * corner ornaments and an optional faint seal in the centre. It is purely visual and sits behind the content.
 */
export function PremiumDocumentFrame({ seal, inset = 12, tone = 'full' }: { seal?: string; inset?: number; tone?: 'full' | 'light' }) {
  const navy = '#0B2E6B';
  const gold = '#C8A24A';
  const corners: Array<[React.CSSProperties, string]> = [
    [{ top: inset - 4, left: inset - 4 }, ''],
    [{ top: inset - 4, right: inset - 4 }, 'scaleX(-1)'],
    [{ bottom: inset - 4, left: inset - 4 }, 'scaleY(-1)'],
    [{ bottom: inset - 4, right: inset - 4 }, 'scale(-1)'],
  ];
  return (
    <div aria-hidden="true" className="absolute inset-0 pointer-events-none select-none z-0" style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' } as React.CSSProperties}>
      <div className="absolute" style={{ inset, border: `${tone === 'full' ? 3 : 2}px solid ${navy}`, borderRadius: 6 }} />
      <div className="absolute" style={{ inset: inset + 6, border: `1px solid ${gold}`, borderRadius: 3 }} />
      {tone === 'full' && corners.map(([pos, flip], i) => (
        <svg key={i} className="absolute" style={{ ...pos, width: 54, height: 54, transform: flip || undefined }} viewBox="0 0 54 54" fill="none">
          <path d="M5 50V16C5 9.9 9.9 5 16 5h34" stroke={gold} strokeWidth="2.6" />
          <path d="M13 50V22c0-5 4-9 9-9h28" stroke={navy} strokeWidth="1.2" />
          <path d="M16 16l7 2-5 5z" fill={gold} />
          <circle cx="16" cy="16" r="3.4" fill={gold} />
        </svg>
      ))}
      {seal && (
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center rounded-full"
          style={{ width: 360, height: 360, border: `10px double ${navy}`, opacity: 0.045, color: navy, fontSize: 132, fontWeight: 800, letterSpacing: 4 }}>
          {seal}
        </div>
      )}
    </div>
  );
}

export const initialsOf = (name?: string | null) => String(name || '').split(/\s+/).filter(Boolean).slice(0, 3).map((w) => w[0]).join('').toUpperCase();
