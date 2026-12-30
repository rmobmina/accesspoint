/**
 * Bundled icon library. Icons come from Lucide (ISC licence, bundled at build time; nothing is fetched).
 * To add icons, add names to ICONS below (see https://lucide.dev/icons for names).
 */
import { contrastRatio, formatRatio, parseColor } from '@accesspoint/core';
import * as lucide from 'lucide';
import { useMemo, useState } from 'react';
import { useApp } from '../config';
import { sanitizeSvg } from '../sanitize';
import { download } from '../storage';
import { Checkbox, CodeBlock, ColorField, Notice, NumberField, PassFail, TextField, ToolHeader } from '../ui';

type IconNode = [string, Record<string, string | number>][];

const CATEGORIES: Record<string, string[]> = {
  Finance: ['Landmark', 'Banknote', 'Wallet', 'CreditCard', 'PiggyBank', 'Receipt', 'Calculator', 'ChartPie', 'ChartColumn', 'TrendingUp', 'DollarSign', 'Coins'],
  Documents: ['FileText', 'Files', 'FolderOpen', 'ClipboardList', 'ClipboardCheck', 'BookOpen', 'Newspaper', 'FileSpreadsheet', 'Download', 'Upload', 'Printer', 'Archive'],
  People: ['User', 'Users', 'UserPlus', 'Contact', 'Handshake', 'Briefcase', 'GraduationCap', 'Building2', 'IdCard', 'Accessibility'],
  Communication: ['Mail', 'Phone', 'MessageSquare', 'Megaphone', 'Bell', 'Calendar', 'Clock', 'Video', 'Globe', 'MapPin'],
  Status: ['CircleCheck', 'CircleAlert', 'TriangleAlert', 'Info', 'CircleHelp', 'CircleX', 'ShieldCheck', 'Lock', 'Eye', 'Star'],
  Navigation: ['House', 'Search', 'Menu', 'ArrowRight', 'ArrowLeft', 'ExternalLink', 'Link', 'ChevronRight', 'Settings', 'LayoutGrid', 'List', 'Filter'],
  Reporting: ['ChartLine', 'ChartBar', 'Gauge', 'Target', 'Scale', 'Gavel', 'Award', 'Lightbulb', 'Wrench', 'Layers'],
};

const lib = lucide as unknown as Record<string, IconNode | undefined>;

function iconSvg(node: IconNode, o: { size: number; stroke: number; color: string; bg?: string; pad: number; radius: number; decorative: boolean; label: string }): string {
  const inner = node.map(([tag, attrs]) => `<${tag} ${Object.entries(attrs).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`).join('');
  const total = o.size + o.pad * 2;
  const scale = o.size / 24;
  const a11y = o.decorative ? 'aria-hidden="true"' : `role="img" aria-label="${o.label.replace(/"/g, '&quot;')}"`;
  const title = o.decorative ? '' : `<title>${o.label.replace(/</g, '&lt;')}</title>`;
  const bg = o.bg ? `<rect width="${total}" height="${total}" rx="${o.radius}" fill="${o.bg}"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${total}" height="${total}" viewBox="0 0 ${total} ${total}" ${a11y} focusable="false">${title}${bg}<g transform="translate(${o.pad} ${o.pad}) scale(${scale})" fill="none" stroke="${o.color}" stroke-width="${o.stroke}" stroke-linecap="round" stroke-linejoin="round">${inner}</g></svg>`;
}

export default function IconLibrary() {
  const { config } = useApp();
  const [q, setQ] = useState('');
  const [sel, setSel] = useState('Landmark');
  const [color, setColor] = useState('#FFFFFF');
  const [useBg, setUseBg] = useState(true);
  const [bg, setBg] = useState(config.designSystem.colors.find((c) => c.role === 'primary')?.hex ?? '#145B43');
  const [pageBg, setPageBg] = useState('#FFFFFF');
  const [size, setSize] = useState(config.designSystem.iconSizesPx[2] ?? 32);
  const [stroke, setStroke] = useState(2);
  const [pad, setPad] = useState(8);
  const [radius, setRadius] = useState(8);
  const [decorative, setDecorative] = useState(true);
  const [label, setLabel] = useState('');
  const available = useMemo(() => Object.entries(CATEGORIES).map(([cat, names]) => [cat, names.filter((n) => lib[n])] as const), []);
  const filtered = available.map(([cat, names]) => [cat, names.filter((n) => !q || n.toLowerCase().includes(q.toLowerCase()) || cat.toLowerCase().includes(q.toLowerCase()))] as const).filter(([, n]) => n.length);
  const node = lib[sel];
  const opts = { size, stroke, color, bg: useBg ? bg : undefined, pad, radius, decorative, label: label || sel.replace(/([a-z])([A-Z])/g, '$1 $2') };
  const svg = node ? iconSvg(node, opts) : '';
  const c1 = parseColor(color),
    c2 = parseColor(useBg ? bg : pageBg),
    c3 = parseColor(bg),
    c4 = parseColor(pageBg);
  const iconRatio = c1 && c2 ? contrastRatio(c1, c2) : 0;
  const tileRatio = useBg && c3 && c4 ? contrastRatio(c3, c4) : null;
  const exportPng = () => {
    const img = new Image();
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    img.onload = () => {
      const scale = 4;
      const c = document.createElement('canvas');
      c.width = img.width * scale;
      c.height = img.height * scale;
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      c.toBlob((b) => b && download(`${sel}.png`, b), 'image/png');
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };
  return (
    <>
      <ToolHeader
        title="Icon Library"
        what="Approved icons, bundled with AccessPoint. Set colour, size, stroke, background and padding, check contrast, then copy or download."
        how="Pick an icon, adjust it, and choose whether it is decorative (next to visible text) or informative (needs an accessible name)."
        limits="Icons are from the Lucide set (ISC licence). Icon-only buttons and links also need an accessible name on the button or link itself."
      />
      <div className="ap-two">
        <div className="ap-stack">
          <TextField label="Search icons" value={q} onChange={setQ} type="search" />
          {filtered.map(([cat, names]) => (
            <section key={cat} aria-label={cat}>
              <h3>{cat}</h3>
              <div className="ap-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(92px, 1fr))', gap: 6 }}>
                {names.map((n) => (
                  <button key={n} type="button" className="ap-iconcell" aria-pressed={sel === n} onClick={() => setSel(n)}>
                    <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: iconSvg(lib[n]!, { size: 24, stroke: 2, color: '#1A1A1A', pad: 0, radius: 0, decorative: true, label: '' }) }} />
                    {n.replace(/([a-z])([A-Z0-9])/g, '$1 $2')}
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
        <div className="ap-stack">
          <h3>{sel.replace(/([a-z])([A-Z0-9])/g, '$1 $2')}</h3>
          <div style={{ background: pageBg, padding: 24, border: '1px solid #D1D1D1', borderRadius: 8 }} dangerouslySetInnerHTML={{ __html: sanitizeSvg(svg).svg }} />
          <div className="ap-row">
            <ColorField label="Icon colour" value={color} onChange={setColor} />
            <Checkbox label="Background tile" checked={useBg} onChange={setUseBg} />
            {useBg && <ColorField label="Tile colour" value={bg} onChange={setBg} />}
            <ColorField label="Page background" value={pageBg} onChange={setPageBg} />
          </div>
          <div className="ap-row">
            <NumberField label="Icon size" unit="px" value={size} onChange={setSize} min={12} max={256} />
            <NumberField label="Stroke width" value={stroke} onChange={setStroke} min={0.5} max={4} step={0.25} slider />
            <NumberField label="Padding" unit="px" value={pad} onChange={setPad} min={0} max={64} />
            <NumberField label="Corner radius" unit="px" value={radius} onChange={setRadius} min={0} max={64} />
          </div>
          <Checkbox label="Decorative (shown next to text that says the same thing)" checked={decorative} onChange={setDecorative} />
          {!decorative && <TextField label="Accessible name" value={label} onChange={setLabel} hint="Describe the meaning, e.g. 'Banking services', not 'bank icon'" />}
          <div>
            <p style={{ margin: 0 }}>
              Icon against {useBg ? 'tile' : 'page'}: <strong>{formatRatio(iconRatio)}</strong> <PassFail passed={iconRatio >= 3} />
            </p>
            {tileRatio !== null && (
              <p style={{ margin: 0 }}>
                Tile against page: <strong>{formatRatio(tileRatio)}</strong>{' '}
                {tileRatio >= 3 ? <PassFail passed /> : <span className="ap-muted">(below 3:1, which is fine as long as the icon itself contrasts with the tile)</span>}
              </p>
            )}
            <p className="ap-muted">
              Informative icons need 3:1 against their background under WCAG 2.1 SC 1.4.11 (not part of WCAG 2.0). Decorative icons have no contrast requirement but 3:1 is still recommended.
            </p>
          </div>
          {config.designSystem.iconSizesPx.length > 0 && !config.designSystem.iconSizesPx.includes(size) && (
            <Notice kind="warn">Your organization's standard icon sizes are {config.designSystem.iconSizesPx.join(', ')}px.</Notice>
          )}
          <div className="ap-row">
            <button type="button" className="ap-btn" onClick={() => download(`${sel}.svg`, svg, 'image/svg+xml')}>
              Download SVG
            </button>
            <button type="button" className="ap-btn ap-secondary" onClick={exportPng}>
              Download PNG (4×)
            </button>
          </div>
          <CodeBlock label="SVG markup" code={svg} />
        </div>
      </div>
    </>
  );
}
