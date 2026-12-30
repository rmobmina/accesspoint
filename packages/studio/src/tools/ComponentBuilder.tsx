import {
  buildAlert,
  buildButtonLink,
  buildCard,
  buildCardGrid,
  buildContactCard,
  buildFaq,
  buildHero,
  buildQuickLinks,
  buildStat,
  buildTable,
  tableToMarkdown,
  type BuildResult,
  type CardConfig,
} from '@accesspoint/core';
import { useState } from 'react';
import { useApp } from '../config';
import { Preview } from '../preview';
import { sanitizeHtml } from '../sanitize';
import { download, getLocal, readFileAsText, setLocal } from '../storage';
import { CodeBlock, ColorField, FileInput, Notice, NumberField, PassFail, RadioGroup, Select, TextArea, TextField, ToolHeader } from '../ui';

type Kind = 'card' | 'grid' | 'hero' | 'button' | 'alert' | 'stat' | 'table' | 'faq' | 'quicklinks' | 'contact';
const KINDS: { value: Kind; label: string }[] = [
  { value: 'card', label: 'Navigation card' },
  { value: 'grid', label: 'Responsive card grid' },
  { value: 'hero', label: 'Hero banner' },
  { value: 'button', label: 'Button link' },
  { value: 'alert', label: 'Alert / notice banner' },
  { value: 'stat', label: 'Statistic card' },
  { value: 'table', label: 'Accessible table' },
  { value: 'faq', label: 'FAQ / accordion' },
  { value: 'quicklinks', label: 'Quick links' },
  { value: 'contact', label: 'Contact card' },
];

interface State {
  kind: Kind;
  title: string;
  description: string;
  href: string;
  linkText: string;
  bg: string;
  fg: string;
  linkColor: string;
  focus: string;
  radius: number;
  padding: number;
  titleSize: number;
  bodySize: number;
  align: 'left' | 'center' | 'right';
  headingLevel: 2 | 3 | 4;
  minHeight: number;
  imageSrc: string;
  imageAlt: string;
  ratio: string;
  alertKind: 'info' | 'success' | 'warning' | 'error';
  items: string; // multi-line: "Question | Answer", "Text | URL", table rows, grid cards
  headers: string;
  caption: string;
  value: string;
  email: string;
  phone: string;
  overlay: number;
  mode: 'inline' | 'stylesheet';
}

const DEFAULT: State = {
  kind: 'card',
  title: 'Financial Management',
  description: 'Explore financial policies, tools and resources.',
  href: 'https://example.sharepoint.com/sites/Finance',
  linkText: '',
  bg: '#145B43',
  fg: '#FFFFFF',
  linkColor: '#FFFFFF',
  focus: '#FFFFFF',
  radius: 8,
  padding: 20,
  titleSize: 20,
  bodySize: 16,
  align: 'left',
  headingLevel: 2,
  minHeight: 0,
  imageSrc: '',
  imageAlt: '',
  ratio: '16 / 9',
  alertKind: 'warning',
  items: '',
  headers: 'Year | Budget | Change',
  caption: 'Annual budget, 2023 to 2025',
  value: '94%',
  email: 'team@example.ca',
  phone: '416-555-0100',
  overlay: 0.85,
  mode: 'inline',
};

const ITEMS_DEFAULT: Partial<Record<Kind, string>> = {
  faq: 'Who can use AccessPoint? | Any employee with access to this SharePoint site.\nDoes it upload my content? | No. The design tools run entirely in your browser.',
  quicklinks: 'Budget policies | https://example.sharepoint.com/sites/Finance/policies\nExpense claims | https://example.sharepoint.com/sites/Finance/expenses\nContact the finance team | mailto:finance@example.ca',
  table: '2023 | $1.2M | –\n2024 | $1.4M | +16%\n2025 | $1.5M | +7%',
  grid: 'Banking | Accounts, transfers and statements. | https://example.com/banking\nReporting | Monthly and annual financial reports. | https://example.com/reports\nPolicies | Directives and guidelines. | https://example.com/policies',
};

const pipe = (s: string) => s.split('\n').map((l) => l.split('|').map((x) => x.trim())).filter((r) => r.some(Boolean));

function build(s: State): BuildResult {
  const card: CardConfig = {
    title: s.title,
    description: s.description,
    href: s.href || undefined,
    linkText: s.linkText || undefined,
    background: s.bg,
    foreground: s.fg,
    linkColor: s.linkColor,
    radiusPx: s.radius,
    paddingPx: s.padding,
    titleSizePx: s.titleSize,
    bodySizePx: s.bodySize,
    align: s.align,
    headingLevel: s.headingLevel,
    minHeightPx: s.minHeight || undefined,
    imageSrc: s.imageSrc || undefined,
    imageAlt: s.imageSrc ? s.imageAlt : undefined,
    aspectRatio: s.ratio,
    focusColor: s.focus,
    mode: s.mode,
  };
  switch (s.kind) {
    case 'card':
      return buildCard(card);
    case 'grid':
      return buildCardGrid(pipe(s.items).map(([title, description, href]) => ({ ...card, title, description: description ?? '', href })));
    case 'hero':
      return buildHero({ title: s.title, text: s.description, ctaText: s.linkText || undefined, ctaHref: s.href || undefined, background: s.bg, foreground: s.fg, imageSrc: s.imageSrc || undefined, overlayOpacity: s.overlay, minHeightPx: s.minHeight || undefined });
    case 'button':
      return buildButtonLink({ text: s.title, href: s.href, background: s.bg, foreground: s.fg, sizePx: s.bodySize, radiusPx: s.radius, focusColor: s.focus, pageBackground: '#FFFFFF' });
    case 'alert':
      return buildAlert({ kind: s.alertKind, title: s.title, message: s.description, background: s.bg, foreground: s.fg });
    case 'stat':
      return buildStat({ value: s.value, label: s.title, background: s.bg, foreground: s.fg, valueSizePx: s.titleSize * 1.8 });
    case 'table':
      return buildTable({ caption: s.caption, headers: s.headers.split('|').map((x) => x.trim()), rows: pipe(s.items), firstColumnIsHeader: true });
    case 'faq':
      return buildFaq({ title: s.title, headingLevel: s.headingLevel, items: pipe(s.items).map(([question, answer]) => ({ question, answer: answer ?? '' })) });
    case 'quicklinks':
      return buildQuickLinks({ label: s.title, links: pipe(s.items).map(([text, href]) => ({ text, href: href ?? '' })), color: s.fg, background: s.bg });
    case 'contact':
      return buildContactCard({ name: s.title, role: s.description, email: s.email, phone: s.phone, background: s.bg, foreground: s.fg });
  }
}

export default function ComponentBuilder() {
  const { config } = useApp();
  const strict = config.designSystem.strictMode;
  const [s, setS] = useState<State>({ ...DEFAULT, mode: config.renderer.allowStyleTag ? 'stylesheet' : 'inline' });
  const [width, setWidth] = useState<number>(480);
  const [saved, setSaved] = useState<Record<string, State>>(getLocal('builder:saved', {}));
  const [saveName, setSaveName] = useState('');
  const [loadErr, setLoadErr] = useState('');
  const set = <K extends keyof State>(k: K) => (v: State[K]) => setS((x) => ({ ...x, [k]: v }));
  const setKind = (k: Kind) => setS((x) => ({ ...x, kind: k, items: ITEMS_DEFAULT[k] ?? x.items }));
  const r = build(s);
  const usesStyleTag = !!r.css && (s.mode === 'stylesheet' || ['button', 'table', 'faq'].includes(s.kind));
  const previewHtml = sanitizeHtml(r.html, { allowStyleTag: true }).html;
  const fullHtml = usesStyleTag ? `<style>\n${r.css}\n</style>\n${r.html}` : r.html;

  const approved = config.designSystem.colors;
  const Colour = ({ label, k }: { label: string; k: 'bg' | 'fg' | 'linkColor' | 'focus' }) =>
    strict ? (
      <Select label={label} value={s[k]} onChange={set(k)} options={[...approved.map((c) => ({ value: c.hex, label: `${c.name} (${c.hex})` })), ...(approved.some((c) => c.hex === s[k]) ? [] : [{ value: s[k], label: `${s[k]} (not approved)` }])]} />
    ) : (
      <ColorField label={label} value={s[k]} onChange={set(k)} />
    );

  const usesCardFields = ['card', 'grid'].includes(s.kind);
  const usesItems = ['grid', 'table', 'faq', 'quicklinks'].includes(s.kind);
  const itemsHint: Partial<Record<Kind, string>> = {
    grid: 'One card per line: Title | Description | Link',
    table: 'One row per line, cells separated by |. The first cell is the row header.',
    faq: 'One per line: Question | Answer',
    quicklinks: 'One per line: Link text | URL',
  };
  return (
    <>
      <ToolHeader
        title="Component Builder"
        what="Design common SharePoint components visually and copy accessible HTML. Every text and background pair is checked live."
        how="Pick a component type, fill in the fields and preview it at different widths. Copy the code into your Markdown/HTML web part, then rescan the published page."
        limits={`Output mode follows your renderer settings (inline styles${config.renderer.allowStyleTag ? ' or a style block' : ''}). Not every SharePoint renderer keeps every HTML element or CSS property, so always check the published page.`}
      />
      <div className="ap-two">
        <div className="ap-stack">
          <Select label="Component type" value={s.kind} onChange={setKind} options={KINDS} />
          {s.kind !== 'table' && <TextField label={s.kind === 'stat' ? 'Label' : s.kind === 'button' ? 'Button text' : s.kind === 'quicklinks' ? 'Navigation label' : s.kind === 'contact' ? 'Name' : 'Title'} value={s.title} onChange={set('title')} />}
          {['card', 'hero', 'alert', 'contact'].includes(s.kind) && <TextArea label={s.kind === 'contact' ? 'Role' : 'Description'} value={s.description} onChange={set('description')} rows={3} mono={false} spellCheck />}
          {s.kind === 'stat' && <TextField label="Value" value={s.value} onChange={set('value')} />}
          {s.kind === 'contact' && (
            <div className="ap-row">
              <TextField label="Email" value={s.email} onChange={set('email')} type="email" />
              <TextField label="Phone" value={s.phone} onChange={set('phone')} />
            </div>
          )}
          {s.kind === 'table' && (
            <>
              <TextField label="Caption" value={s.caption} onChange={set('caption')} width="100%" />
              <TextField label="Column headers (separated by |)" value={s.headers} onChange={set('headers')} width="100%" />
            </>
          )}
          {usesItems && <TextArea label="Items" hint={itemsHint[s.kind]} value={s.items} onChange={set('items')} rows={5} />}
          {['card', 'hero', 'button'].includes(s.kind) && (
            <div className="ap-row">
              <TextField label="Link URL" value={s.href} onChange={set('href')} type="url" width={300} />
              {s.kind !== 'button' && <TextField label={s.kind === 'hero' ? 'Button text' : 'Separate link text (optional)'} value={s.linkText} onChange={set('linkText')} hint={s.kind === 'card' ? 'Empty = the title is the link' : undefined} />}
            </div>
          )}
          {s.kind === 'alert' && <Select label="Alert type" value={s.alertKind} onChange={set('alertKind')} options={[{ value: 'info', label: 'Information' }, { value: 'success', label: 'Success' }, { value: 'warning', label: 'Warning' }, { value: 'error', label: 'Error' }]} />}
          {s.kind !== 'table' && s.kind !== 'faq' && (
            <div className="ap-row">
              <Colour label="Background colour" k="bg" />
              <Colour label="Text colour" k="fg" />
              {usesCardFields && s.linkText && <Colour label="Link colour" k="linkColor" />}
              {['card', 'button', 'grid'].includes(s.kind) && s.mode === 'stylesheet' && <Colour label="Focus outline" k="focus" />}
            </div>
          )}
          {['card', 'grid', 'button'].includes(s.kind) && (
            <div className="ap-row">
              <NumberField label="Border radius" unit="px" value={s.radius} onChange={set('radius')} min={0} max={48} slider />
              {s.kind !== 'button' && <NumberField label="Padding" unit="px" value={s.padding} onChange={set('padding')} min={0} max={64} slider />}
            </div>
          )}
          {usesCardFields && (
            <>
              <div className="ap-row">
                <NumberField label="Title size" unit="px" value={s.titleSize} onChange={set('titleSize')} min={12} max={48} />
                <NumberField label="Text size" unit="px" value={s.bodySize} onChange={set('bodySize')} min={12} max={32} />
                <Select label="Heading level" value={String(s.headingLevel)} onChange={(v) => set('headingLevel')(Number(v) as 2 | 3 | 4)} options={[{ value: '2', label: 'H2' }, { value: '3', label: 'H3' }, { value: '4', label: 'H4' }]} />
                <NumberField label="Minimum height" unit="px, 0 = auto" value={s.minHeight} onChange={set('minHeight')} min={0} />
              </div>
              <RadioGroup legend="Text alignment" value={s.align} onChange={set('align')} options={[{ value: 'left', label: 'Left' }, { value: 'center', label: 'Centre' }, { value: 'right', label: 'Right' }]} />
              <div className="ap-row">
                <TextField label="Image URL (optional)" value={s.imageSrc} onChange={set('imageSrc')} type="url" />
                {s.imageSrc && <TextField label="Image alt text" value={s.imageAlt} onChange={set('imageAlt')} hint="Empty = decorative" />}
                {s.imageSrc && <TextField label="Image aspect ratio" value={s.ratio} onChange={set('ratio')} width={90} />}
              </div>
            </>
          )}
          {s.kind === 'hero' && (
            <div className="ap-row">
              <TextField label="Background image URL (optional)" value={s.imageSrc} onChange={set('imageSrc')} type="url" />
              <NumberField label="Overlay opacity" value={s.overlay} onChange={set('overlay')} min={0} max={1} step={0.05} slider />
            </div>
          )}
          {config.renderer.allowStyleTag && usesCardFields && <RadioGroup legend="Output" value={s.mode} onChange={set('mode')} options={[{ value: 'inline', label: 'Inline styles' }, { value: 'stylesheet', label: 'Style block (hover/focus styles)' }]} />}
          <fieldset>
            <legend>Save and reuse</legend>
            <div className="ap-row">
              <TextField label="Design name" value={saveName} onChange={setSaveName} />
              <button
                type="button"
                className="ap-btn ap-secondary"
                disabled={!saveName.trim()}
                onClick={() => {
                  const next = { ...saved, [saveName.trim()]: s };
                  setSaved(next);
                  setLocal('builder:saved', next);
                }}
              >
                Save in this browser
              </button>
              <button type="button" className="ap-btn ap-secondary" onClick={() => download(`${s.kind}-component.json`, JSON.stringify({ accesspointComponent: 1, state: s }, null, 2), 'application/json')}>
                Export file
              </button>
            </div>
            {Object.keys(saved).length > 0 && (
              <ul>
                {Object.entries(saved).map(([name, st]) => (
                  <li key={name}>
                    <button type="button" className="ap-btn ap-secondary ap-small" onClick={() => setS({ ...DEFAULT, ...st })}>
                      Load "{name}"
                    </button>{' '}
                    <button
                      type="button"
                      className="ap-btn ap-danger ap-small"
                      aria-label={`Delete saved design ${name}`}
                      onClick={() => {
                        const next = { ...saved };
                        delete next[name];
                        setSaved(next);
                        setLocal('builder:saved', next);
                      }}
                    >
                      Delete
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <FileInput
              label="Import a component file"
              accept="application/json,.json"
              onFiles={async (fs) => {
                setLoadErr('');
                try {
                  const j = JSON.parse(await readFileAsText(fs[0], 200_000));
                  if (!j?.accesspointComponent || typeof j.state !== 'object') throw new Error('Not an AccessPoint component file.');
                  setS({ ...DEFAULT, ...j.state });
                } catch (e) {
                  setLoadErr((e as Error).message);
                }
              }}
            />
            {loadErr && <Notice kind="error">{loadErr}</Notice>}
          </fieldset>
        </div>
        <div className="ap-stack">
          <Select label="Preview width" value={String(width)} onChange={(v) => setWidth(Number(v))} options={[320, 375, 480, 768, 1024].map((w) => ({ value: String(w), label: `${w}px` }))} />
          <Preview title={`Preview of ${s.kind} component`} html={previewHtml} css={usesStyleTag ? r.css : ''} width={width} />
          {r.checks.length > 0 && (
            <div className="ap-table-wrap">
              <table className="ap-data">
                <caption>Contrast checks</caption>
                <thead>
                  <tr>
                    <th scope="col">Element</th>
                    <th scope="col">Colours</th>
                    <th scope="col">Ratio</th>
                    <th scope="col">Needs</th>
                    <th scope="col">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {r.checks.map((c, i) => (
                    <tr key={i}>
                      <td>{c.label}</td>
                      <td>
                        {c.fg} on {c.bg}
                      </td>
                      <td>{c.ratioDisplay}</td>
                      <td>{c.required}:1</td>
                      <td>
                        <PassFail passed={c.passed} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {r.notes.map((n, i) => (
            <Notice key={i} kind={/manual|unsafe|removed|vague|Add/i.test(n) ? 'warn' : 'info'}>
              {n}
            </Notice>
          ))}
          {strict && [s.bg, s.fg].some((c) => !approved.some((a) => a.hex.toUpperCase() === c.toUpperCase())) && <Notice kind="warn">Strict mode: one of the colours is not in your approved palette.</Notice>}
          {usesStyleTag && !config.renderer.allowStyleTag && <Notice kind="warn">This component needs a &lt;style&gt; block, which your renderer setting says is not supported. Ask your SharePoint admin, or use a simpler component.</Notice>}
          <CodeBlock label="HTML" code={fullHtml} filename={`${s.kind}.html`} />
          {s.kind === 'table' && <CodeBlock label="Markdown table" code={tableToMarkdown({ caption: s.caption, headers: s.headers.split('|').map((x) => x.trim()), rows: pipe(s.items) })} />}
          <p className="ap-muted">A passing preview does not prove the published page passes. After publishing, run the Site Auditor on the page.</p>
        </div>
      </div>
    </>
  );
}
