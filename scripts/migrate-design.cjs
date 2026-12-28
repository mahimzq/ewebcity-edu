/**
 * Design migration codemod: moves the older screens onto the shared component classes
 * (ewc-btn, ewc-input, ewc-table, ewc-card, ewc-modal) without touching their logic.
 * Only static className strings are rewritten; dynamic ones are counted as "remaining".
 * Usage: node scripts/migrate-design.cjs [--write]   → writes docs/DESIGN_MIGRATION_INVENTORY.json
 */
const ts = require('typescript'); const fs = require('fs'); const path = require('path');
const WRITE = process.argv.includes('--write');
const ROOTS = ['src/pages', 'src/components'];
const SKIP_FILES = /(components\/ui\/|biddalok-|ewebcity-signin|Layout\.tsx$|MotionPrimitives|DataCharts|QuickCommandPalette)/;
const PRINTISH = /(Print|Pdf|PDF|Sheet|Marksheet|Tabulation|Certificate|Document|IdCard|CardItem|CardPreview|Format\d|Testimonial|Admit|Receipt|Template|PrintKit)/;

const KEEP = /^(w-full|w-auto|w-\d|w-\[|min-w-|max-w-|flex-1|flex-none|shrink-0|grow|hidden|block$|inline-block$|sm:|md:|lg:|xl:|2xl:|print:|m[lrtbxy]?-|-m[lrtbxy]?-|self-|col-span-|row-span-|order-|justify-self-|place-self-|whitespace-nowrap|truncate|absolute|relative|sticky|top-|right-|bottom-|left-|inset-|z-|float-|group$|peer$|sr-only|cursor-|select-none|uppercase|font-mono|tabular-nums|text-left|text-center|text-right|animate-spin)/;
const keep = (toks, extra) => toks.filter((t) => (KEEP.test(t) || (extra && extra.test(t))) && !/^(sm|md|lg|xl|2xl):(px|py|p|text|rounded|bg|border|shadow|gap|h|font)-/.test(t));
const has = (toks, re) => toks.some((t) => re.test(t));

function button(toks) {
  if (has(toks, /^ewc-/)) return null;
  if (has(toks, /^(rounded-full|rounded-none|border-b-2|border-b-4|flex-col|aspect-|grid|h-(1[2-9]|[2-9]\d)|h-full|h-auto|min-h-\[|text-left|group\/|rounded-t|rounded-2xl|rounded-3xl|items-start|justify-between|block|p-3|p-3\.5|p-4|p-5|p-6|py-3|py-3\.5|py-4|py-5|space-y-|divide-)/)) return { skip: 'shape' };
  if (has(toks, /^(bg-white\/\d+|bg-black\/\d+|text-white\/\d+|border-white\/\d+|bg-transparent)$/)) return { skip: 'on-dark' };
  if (has(toks, /^(w-full)$/) && has(toks, /^(justify-between|text-left|items-start)$/)) return { skip: 'row' };
  const bgSolid = toks.find((t) => /^bg-(indigo|blue|emerald|green|teal|sky|violet|purple|cyan|slate|gray|rose|red|amber|orange)-(500|600|700|800|900)$/.test(t)) || toks.find((t) => /^from-(indigo|blue|emerald|slate|violet|teal)-(500|600|700|800|900)$/.test(t));
  const bgSoft = toks.find((t) => /^bg-(indigo|blue|emerald|green|teal|sky|violet|purple|rose|red|amber|orange|slate|gray)-(50|100|200)(\/\d+)?$/.test(t));
  const bordered = has(toks, /^border$/) || has(toks, /^border-(slate|gray|indigo|blue)-\d+/);
  const textCol = toks.find((t) => /^text-(rose|red)-\d+$/.test(t));
  let variant;
  if (bgSolid) variant = /(rose|red)/.test(bgSolid) ? 'danger' : /(amber|orange)/.test(bgSolid) ? 'secondary' : 'primary';
  else if (bgSoft) variant = /(rose|red)/.test(bgSoft) ? 'danger' : /(slate|gray)/.test(bgSoft) ? 'outline' : 'secondary';
  else if (bordered || has(toks, /^bg-white$/)) variant = 'outline';
  else variant = 'ghost';
  const icon = has(toks, /^p-(0\.5|1|1\.5|2|2\.5)$/) && !has(toks, /^(px-|gap-|w-|min-w-|flex-1|border$|text-(xs|sm|base|\[))/);
  if (!icon && has(toks, /^p-(0\.5|1|1\.5|2|2\.5)$/) && !has(toks, /^px-/)) return { skip: 'tile' };
  if (variant === 'ghost' && !icon && !has(toks, /^(px-|py-)/)) return { skip: 'text-link' };
  const sm = icon || has(toks, /^(text-xs|text-\[1[0-2]px\]|py-1|py-1\.5|px-2|px-2\.5|px-3|h-8|h-7|h-9)$/);
  const out = ['ewc-btn', `ewc-btn-${variant}`];
  if (sm) out.push('ewc-btn-sm'); if (icon) out.push('ewc-btn-icon');
  if (variant === 'ghost' && textCol) out.push('ewc-btn-ghost-danger');
  return { cls: [...out, ...keep(toks)].join(' ') };
}
function field(toks, tag, type) {
  if (has(toks, /^ewc-/)) return null;
  if (['checkbox', 'radio', 'file', 'range', 'color', 'hidden', 'submit', 'button', 'image'].includes(type)) return { skip: 'type' };
  if (!has(toks, /^border(-\d)?$/) && !has(toks, /^border-(slate|gray|indigo|blue)-\d+/)) return { skip: 'borderless' };
  if (has(toks, /^(border-0|border-none|bg-transparent|border-b|border-b-2|rounded-none|sr-only|hidden|opacity-0)$/)) return { skip: 'inline-cell' };
  if (has(toks, /^(bg-slate-(700|800|900|950)|bg-white\/\d+|bg-black\/\d+|text-white|border-white\/\d+|border-slate-(600|700|800))$/)) return { skip: 'on-dark' };
  const sm = has(toks, /^(text-xs|text-\[1[0-2]px\]|py-1|py-1\.5|py-0\.5|h-8|h-7|h-9)$/);
  const sized = has(toks, /^(w-|flex-1|min-w-|max-w-|col-span-|sm:w-|md:w-)/);
  const out = ['ewc-input']; if (sm) out.push('ewc-input-sm'); if (!sized) out.push('ewc-input-auto');
  if (tag === 'textarea') out.push(...toks.filter((t) => /^(resize|min-h-|h-\d|h-\[|rows-)/.test(t)));
  return { cls: [...out, ...keep(toks, /^(pl-(8|9|10|11|12)|pr-(8|9|10|11|12))$/)].join(' ') };
}
function table(toks, printish) {
  if (has(toks, /^ewc-/)) return null;
  if (printish || has(toks, /^(border-black|border-slate-(400|500|600|700|800|900)|table-fixed)$/) || (has(toks, /^border-collapse$/) && has(toks, /^border$/))) return { skip: 'print-grid' };
  return { cls: ['ewc-table', ...keep(toks)].join(' ') };
}
function card(toks, printish) {
  if (printish || has(toks, /^ewc-/)) return null;
  if (!(has(toks, /^bg-white$/) && has(toks, /^border$/) && has(toks, /^rounded-(xl|2xl|3xl)$/))) return null;
  if (has(toks, /^(fixed|absolute|sticky|aspect-|w-\[|h-\[|border-dashed|border-2|border-l-4|border-t-4)/)) return { skip: 'special' };
  const drop = /^(bg-white|bg-white\/\d+|rounded-(xl|2xl|3xl)|border|border-(slate|gray|white|indigo)-\d+(\/\d+)?|shadow(-\w+)?|shadow-\[.*|dark:(bg|border|shadow)-.*|backdrop-blur.*|ring-.*)$/;
  return { cls: ['ewc-card', ...toks.filter((t) => !drop.test(t))].join(' ') };
}
function overlay(toks) {
  if (has(toks, /^ewc-/)) return null;
  if (!(has(toks, /^fixed$/) && has(toks, /^inset-0$/) && has(toks, /^bg-(slate|black|gray)-(900|950)?\/?\d*/))) return null;
  const drop = /^(bg-(slate|black|gray)-.*|backdrop-blur.*|animate-in|fade-in|duration-\d+)$/;
  return { cls: ['ewc-modal-overlay', ...toks.filter((t) => !drop.test(t))].join(' ') };
}
function panel(toks) {
  if (has(toks, /^ewc-/) || !(has(toks, /^bg-white$/) && has(toks, /^rounded-/))) return null;
  const drop = /^(bg-white|rounded-(lg|xl|2xl|3xl|\[.*)|shadow(-\w+)?|shadow-\[.*|border|border-(slate|gray|white)-\d+(\/\d+)?|dark:(bg|border)-.*|animate-in|zoom-in-\d+|fade-in|duration-\d+|slide-in-.*)$/;
  return { cls: ['ewc-modal', ...toks.filter((t) => !drop.test(t))].join(' ') };
}

const inventory = []; const totals = {};
const bump = (o, k) => { o[k] = (o[k] || 0) + 1; totals[k] = (totals[k] || 0) + 1; };
function walk(dir, out = []) { for (const f of fs.readdirSync(dir)) { const p = path.join(dir, f); if (fs.statSync(p).isDirectory()) walk(p, out); else if (p.endsWith('.tsx')) out.push(p); } return out; }

for (const file of ROOTS.flatMap((r) => walk(r))) {
  if (SKIP_FILES.test(file)) continue;
  const src = fs.readFileSync(file, 'utf8');
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const printish = PRINTISH.test(path.basename(file));
  const edits = []; const st = {};
  const attr = (el, name) => el.attributes.properties.find((a) => ts.isJsxAttribute(a) && a.name.getText() === name);
  const lit = (a) => { if (!a || !a.initializer) return null; const i = a.initializer; if (ts.isStringLiteral(i)) return i; if (ts.isJsxExpression(i) && i.expression && (ts.isStringLiteral(i.expression) || ts.isNoSubstitutionTemplateLiteral(i.expression))) return i.expression; return null; };
  const apply = (kind, el, fn) => {
    const a = attr(el, 'className');
    const l = lit(a);
    if (!l) { bump(st, `${kind}.dynamic`); return false; }
    const toks = l.text.split(/\s+/).filter(Boolean);
    const r = fn(toks);
    if (r === null) { if (toks.some((t) => t.startsWith('ewc-'))) bump(st, `${kind}.done`); return false; }
    if (r.skip) { bump(st, `${kind}.kept:${r.skip}`); return false; }
    edits.push({ start: a.initializer.getStart(sf), end: a.initializer.getEnd(), text: JSON.stringify(r.cls) });
    bump(st, `${kind}.migrated`); return true;
  };
  const visit = (node) => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText();
      if (tag === 'button') apply('button', node, button);
      else if (tag === 'input' || tag === 'select' || tag === 'textarea') { const t = attr(node, 'type'); const tl = t && t.initializer && ts.isStringLiteral(t.initializer) ? t.initializer.text : (t ? 'dynamic' : ''); if (tl !== 'dynamic') apply('field', node, (toks) => field(toks, tag, tl)); else bump(st, 'field.dynamic'); }
      else if (tag === 'table') apply('table', node, (toks) => table(toks, printish));
      else if (tag === 'div' || tag === 'section' || tag === 'form') {
        const l = lit(attr(node, 'className'));
        if (l) {
          const toks = l.text.split(/\s+/).filter(Boolean);
          if (overlay(toks)) {
            if (apply('dialog', node, overlay) && ts.isJsxOpeningElement(node)) {
              const child = node.parent.children.find((c) => ts.isJsxElement(c) || ts.isJsxSelfClosingElement(c));
              const open = child && (ts.isJsxElement(child) ? child.openingElement : child);
              if (open && ['div', 'form', 'section'].includes(open.tagName.getText())) { const cl = lit(attr(open, 'className')); if (cl && panel(cl.text.split(/\s+/))) { const a = attr(open, 'className'); edits.push({ start: a.initializer.getStart(sf), end: a.initializer.getEnd(), text: JSON.stringify(panel(cl.text.split(/\s+/).filter(Boolean)).cls), panel: true }); bump(st, 'dialog.panel'); } }
            }
          } else if (!edits.some((e) => e.panel && e.start === attr(node, 'className').initializer.getStart(sf))) {
            const c = card(toks, printish); if (c) apply('card', node, () => c);
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  if (Object.keys(st).length) inventory.push({ file: file.replace(/^src\//, ''), ...st });
  if (WRITE && edits.length) {
    const seen = new Set(); let out = src;
    for (const e of edits.sort((a, b) => b.start - a.start)) { if (seen.has(e.start)) continue; seen.add(e.start); out = out.slice(0, e.start) + e.text + out.slice(e.end); }
    fs.writeFileSync(file, out);
  }
}
fs.mkdirSync('docs', { recursive: true });
fs.writeFileSync('docs/DESIGN_MIGRATION_INVENTORY.json', JSON.stringify({ totals, files: inventory }, null, 1));
console.log(JSON.stringify(totals, null, 1)); console.log('files', inventory.length);
