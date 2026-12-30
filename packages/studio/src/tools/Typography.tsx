import { TYPE_SCALES, TEXT_SPACING_CSS, convertUnit, fluidClamp, plainLanguageCheck, readability, textTransforms, typeScale, typeScaleCss, type CssUnit } from '@accesspoint/core';
import { useState } from 'react';
import { useApp } from '../config';
import { CodeBlock, CopyButton, Notice, NumberField, Select, Tabs, TextArea, ToolHeader } from '../ui';

export default function Typography() {
  return (
    <>
      <ToolHeader
        title="Typography Studio"
        what="Build consistent type scales, convert units, make fluid sizes that still respect zoom, and check how readable your writing is."
        limits="WCAG 2.0 sets no minimum font size. It requires text to resize to 200% without loss of content (SC 1.4.4). Size suggestions here are design recommendations, not WCAG requirements. Readability scores are estimates for English."
      />
      <Tabs
        label="Typography tools"
        tabs={[
          { id: 'scale', label: 'Type scale', content: () => <Scale /> },
          { id: 'units', label: 'Unit converter', content: () => <Units /> },
          { id: 'clamp', label: 'Fluid size (clamp)', content: () => <Clamp /> },
          { id: 'read', label: 'Readability & plain language', content: () => <Readability /> },
          { id: 'case', label: 'Text case & counts', content: () => <CaseTool /> },
          { id: 'spacing', label: 'Text spacing test', content: () => <Spacing /> },
        ]}
      />
    </>
  );
}

function Scale() {
  const { config } = useApp();
  const ts = config.designSystem.typeScale;
  const [font, setFont] = useState(config.designSystem.fonts[0] ?? 'Arial, sans-serif');
  const [base, setBase] = useState(ts.basePx);
  const [ratio, setRatio] = useState(ts.ratio);
  const [lh, setLh] = useState(ts.lineHeight);
  const steps = typeScale(base, ratio, lh);
  return (
    <div className="ap-stack">
      <div className="ap-row">
        <Select label="Font family" value={font} onChange={setFont} options={[...new Set([...config.designSystem.fonts, 'Arial, Helvetica, sans-serif', 'Verdana, sans-serif', 'Georgia, serif', '"Segoe UI", sans-serif'])].map((f) => ({ value: f, label: f.split(',')[0].replace(/"/g, '') }))} />
        <NumberField label="Base size" unit="px" value={base} onChange={setBase} min={10} max={32} slider />
        <Select label="Scale" value={String(ratio)} onChange={(v) => setRatio(Number(v))} options={Object.entries(TYPE_SCALES).map(([n, r]) => ({ value: String(r), label: `${n} (${r})` }))} />
        <NumberField label="Body line height" value={lh} onChange={setLh} min={1} max={2.5} step={0.05} slider />
      </div>
      {base < 16 && <Notice kind="warn">Body text under 16px is harder to read for many people. This is a recommendation, not a WCAG requirement.</Notice>}
      <div className="ap-card" style={{ fontFamily: font }}>
        {steps.map((s) => (
          <div key={s.name} style={{ fontSize: s.px, lineHeight: s.lineHeight, marginBottom: 8, fontWeight: s.name.startsWith('h') ? 700 : 400 }}>
            <span className="ap-muted" style={{ fontSize: 12, fontFamily: 'Consolas, monospace', display: 'inline-block', width: 150 }}>
              {s.name} · {s.px}px · {s.rem}rem
            </span>
            The quick brown fox
          </div>
        ))}
      </div>
      <CodeBlock label="Type scale CSS" filename="type-scale.css" code={typeScaleCss(steps, font)} />
    </div>
  );
}

const UNITS: CssUnit[] = ['px', 'rem', 'em', 'pt', '%', 'vw', 'vh'];

function Units() {
  const [value, setValue] = useState(16);
  const [from, setFrom] = useState<CssUnit>('px');
  const [root, setRoot] = useState(16);
  const [parent, setParent] = useState(16);
  const [vw, setVw] = useState(1280);
  const [vh, setVh] = useState(800);
  const ctx = { rootPx: root, parentPx: parent, viewportWidth: vw, viewportHeight: vh };
  return (
    <div className="ap-stack">
      <div className="ap-row">
        <NumberField label="Value" value={value} onChange={setValue} step={0.01} />
        <Select label="From unit" value={from} onChange={setFrom} options={UNITS.map((u) => ({ value: u, label: u }))} />
        <NumberField label="Root font size" unit="px" value={root} onChange={setRoot} />
        <NumberField label="Parent font size" unit="px" value={parent} onChange={setParent} hint="For em and %" />
        <NumberField label="Viewport width" unit="px" value={vw} onChange={setVw} />
        <NumberField label="Viewport height" unit="px" value={vh} onChange={setVh} />
      </div>
      <table className="ap-data" style={{ maxWidth: 480 }}>
        <caption className="ap-sr">Conversions</caption>
        <tbody>
          {UNITS.map((u) => {
            const v = Math.round(convertUnit(value, from, u, ctx) * 10000) / 10000;
            return (
              <tr key={u}>
                <th scope="row">{u}</th>
                <td>
                  <code>
                    {v}
                    {u}
                  </code>
                </td>
                <td>
                  <CopyButton text={`${v}${u}`} small label={`Copy ${u}`} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="ap-muted">Use rem for font sizes so text follows the user's browser text-size setting. 1pt = 1.333px; WCAG large text is 18pt (24px) or 14pt (18.67px) bold.</p>
    </div>
  );
}

function Clamp() {
  const [min, setMin] = useState(18);
  const [max, setMax] = useState(28);
  const [minVw, setMinVw] = useState(320);
  const [maxVw, setMaxVw] = useState(1280);
  const [preview, setPreview] = useState(800);
  let r: ReturnType<typeof fluidClamp> | null = null;
  let err = '';
  try {
    r = fluidClamp(min, max, minVw, maxVw);
  } catch (e) {
    err = (e as Error).message;
  }
  const size = Math.min(max, Math.max(min, r ? (r.interceptRem * 16 + (r.slopeVw / 100) * preview) : min));
  return (
    <div className="ap-stack">
      <div className="ap-row">
        <NumberField label="Smallest size" unit="px" value={min} onChange={setMin} />
        <NumberField label="Largest size" unit="px" value={max} onChange={setMax} />
        <NumberField label="At viewport from" unit="px" value={minVw} onChange={setMinVw} />
        <NumberField label="At viewport to" unit="px" value={maxVw} onChange={setMaxVw} />
      </div>
      {err && <Notice kind="error">{err}</Notice>}
      {r && (
        <>
          {r.warning ? <Notice kind="warn">{r.warning}</Notice> : <Notice kind="ok">The range keeps 200% zoom achievable (largest ≤ 2.5× smallest), and the rem term means text follows browser text-size settings.</Notice>}
          <CodeBlock label="font-size" code={`font-size: ${r.css};`} />
          <NumberField label="Preview at viewport width" unit="px" value={preview} onChange={setPreview} min={minVw} max={maxVw} slider />
          <p style={{ fontSize: size, lineHeight: 1.3, margin: 0 }}>Heading at {size.toFixed(1)}px</p>
        </>
      )}
    </div>
  );
}

function Readability() {
  const { config } = useApp();
  const [text, setText] = useState(
    'In order to utilize the new reporting system, staff must commence the onboarding process prior to the end of the quarter. The form is to be completed by the manager. Contact the service desk if you need help.',
  );
  const r = readability(text);
  const issues = plainLanguageCheck(text, { maxSentenceWords: config.plainLanguage.maxSentenceWords, phrases: config.plainLanguage.phrases });
  return (
    <div className="ap-two">
      <TextArea label="Your text" value={text} onChange={setText} rows={12} mono={false} spellCheck />
      <div className="ap-stack">
        <dl className="ap-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', margin: 0 }}>
          {[
            ['Flesch reading ease', r.fleschReadingEase],
            ['Grade level (Flesch-Kincaid)', r.fleschKincaidGrade],
            ['Words', r.words],
            ['Sentences', r.sentences],
            ['Words per sentence', r.avgWordsPerSentence],
            ['Reading time', `${r.readingTimeMinutes} min`],
          ].map(([k, v]) => (
            <div key={k as string} className="ap-card">
              <dt className="ap-muted">{k}</dt>
              <dd style={{ margin: 0, fontWeight: 700, fontSize: '1.25rem' }}>{v}</dd>
            </div>
          ))}
        </dl>
        <p>{r.interpretation} For public content, aim for grade 8 or lower (a common plain-language target; WCAG 3.1.5 is AAA).</p>
        <h3>Plain-language suggestions ({issues.length})</h3>
        {issues.length === 0 ? (
          <Notice kind="ok">No suggestions.</Notice>
        ) : (
          <ul>
            {issues.map((i, k) => (
              <li key={k}>
                <strong>{i.type.replace('-', ' ')}:</strong> "{i.text.length > 80 ? i.text.slice(0, 80) + '…' : i.text}". {i.suggestion}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function CaseTool() {
  const [text, setText] = useState('accessibility for ontarians with disabilities act');
  const r = readability(text);
  return (
    <div className="ap-stack">
      <TextArea label="Text" value={text} onChange={setText} rows={5} mono={false} />
      <p>
        {r.words} words · {r.characters} characters · {r.charactersNoSpaces} without spaces · {r.paragraphs} paragraphs
      </p>
      <table className="ap-data">
        <caption className="ap-sr">Text transformations</caption>
        <tbody>
          {(Object.keys(textTransforms) as (keyof typeof textTransforms)[]).map((k) => {
            const v = textTransforms[k](text);
            return (
              <tr key={k}>
                <th scope="row">{k[0].toUpperCase() + k.slice(1)}</th>
                <td style={{ wordBreak: 'break-word' }}>{v}</td>
                <td>
                  <CopyButton text={v} small />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="ap-muted">Sentence case is easier to read than ALL CAPS or Title Case for long headings.</p>
    </div>
  );
}

function Spacing() {
  return (
    <div className="ap-stack">
      <p>WCAG 2.1 SC 1.4.12 requires that no content or function is lost when users set: line height 1.5, paragraph spacing 2× the font size, letter spacing 0.12×, and word spacing 0.16×. Use this CSS in the Markdown Playground's CSS box, or the Accessibility Simulator, to test your component.</p>
      <CodeBlock label="Text spacing test CSS" code={TEXT_SPACING_CSS} />
      <div className="ap-two">
        <div className="ap-card">
          <h3>Normal</h3>
          <p>Fixed-height cards often clip text when spacing increases. Use min-height instead of height.</p>
        </div>
        <div className="ap-card" style={{ lineHeight: 1.5, letterSpacing: '0.12em', wordSpacing: '0.16em' }}>
          <h3>With WCAG test spacing</h3>
          <p style={{ marginBottom: '2em' }}>Fixed-height cards often clip text when spacing increases. Use min-height instead of height.</p>
        </div>
      </div>
    </div>
  );
}
