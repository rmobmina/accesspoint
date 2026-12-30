import {
  PALETTE_STYLES,
  contrastMatrix,
  cvdFeColorMatrix,
  describeColor,
  evaluateContrast,
  findAccessibleReplacements,
  formatRatio,
  generatePalette,
  generateThemes,
  harmonyColors,
  nearestDistance,
  parseColor,
  randomSeed,
  shadesAndTints,
  simulateCvd,
  toCssVariables,
  toCsv,
  toHex,
  toJsonTokens,
  toSvgSwatches,
  tonalScale,
  type Conformance,
  type ContrastKind,
  type CvdType,
  type Harmony,
  type PaletteResult,
  type WcagVersion,
} from '@accesspoint/core';
import { useMemo, useState } from 'react';
import { useApp } from '../config';
import { Checkbox, CodeBlock, ColorField, CopyButton, DownloadButton, Notice, NumberField, PassFail, Select, Swatch, Tabs, TextField, ToolHeader } from '../ui';

export default function ColourLab() {
  const { params } = useApp();
  return (
    <>
      <ToolHeader
        title="Colour Laboratory"
        what="Check contrast with the full WCAG calculation, generate accessible palettes under your own constraints, and find the closest passing colour."
        how="Type a colour as HEX, rgb() or hsl(), or use the picker. Every result shows the exact numbers behind it."
        limits="Contrast is calculated for solid colours. Text over images or gradients needs a manual check. Colour-vision simulations are approximations for awareness, not a substitute for testing with people."
      />
      <Tabs
        label="Colour tools"
        initial={params.tab}
        tabs={[
          { id: 'contrast', label: 'Contrast checker', content: () => <ContrastChecker /> },
          { id: 'palette', label: 'Palette generator', content: () => <PaletteGenerator /> },
          { id: 'matrix', label: 'Contrast matrix', content: () => <Matrix /> },
          { id: 'replace', label: 'Closest accessible colour', content: () => <Replacement /> },
          { id: 'convert', label: 'Convert, shades & harmony', content: () => <Converter /> },
          { id: 'theme', label: 'Theme generator', content: () => <Themes /> },
          { id: 'cvd', label: 'Colour vision', content: () => <Cvd /> },
        ]}
      />
    </>
  );
}

const fmt = (n: number, d = 5) => n.toFixed(d);

export function ContrastChecker() {
  const { config, params, navigate } = useApp();
  const [fg, setFg] = useState(params.fg ?? '#145B43');
  const [bg, setBg] = useState(params.bg ?? '#FFFFFF');
  const [kind, setKind] = useState<ContrastKind | 'auto'>('auto');
  const [size, setSize] = useState(16);
  const [weight, setWeight] = useState(400);
  const [version, setVersion] = useState<WcagVersion>(config.compliance.wcagVersion);
  const [level, setLevel] = useState<Conformance>(config.compliance.level === 'A' ? 'AA' : config.compliance.level);
  let ev: ReturnType<typeof evaluateContrast> | null = null;
  let err = '';
  try {
    ev = evaluateContrast(fg, bg, { kind: kind === 'auto' ? undefined : kind, fontSizePx: size, fontWeight: weight, version, level });
  } catch (e) {
    err = (e as Error).message;
  }
  return (
    <div className="ap-two">
      <div className="ap-stack">
        <div className="ap-row">
          <ColorField label="Text / foreground" value={fg} onChange={setFg} />
          <ColorField label="Background" value={bg} onChange={setBg} />
          <button type="button" className="ap-btn ap-secondary" onClick={() => (setFg(bg), setBg(fg))}>
            Swap
          </button>
        </div>
        <div className="ap-row">
          <Select
            label="What is being checked"
            value={kind}
            onChange={setKind}
            options={[
              { value: 'auto', label: 'Text (size decides normal/large)' },
              { value: 'normal-text', label: 'Normal text' },
              { value: 'large-text', label: 'Large text' },
              { value: 'non-text', label: 'Icon, border or UI part (non-text)' },
            ]}
          />
          <NumberField label="Font size" unit="px" value={size} onChange={setSize} min={8} max={96} />
          <Select label="Font weight" value={String(weight)} onChange={(v) => setWeight(Number(v))} options={[300, 400, 500, 600, 700, 800, 900].map((w) => ({ value: String(w), label: `${w}${w >= 700 ? ' (bold)' : ''}` }))} />
          <Select label="WCAG version" value={version} onChange={setVersion} options={[{ value: '2.0', label: '2.0 (AODA)' }, { value: '2.1', label: '2.1' }, { value: '2.2', label: '2.2' }]} />
          <Select label="Level" value={level} onChange={setLevel} options={[{ value: 'AA', label: 'AA' }, { value: 'AAA', label: 'AAA' }]} />
        </div>
        <div style={{ background: bg, color: fg, padding: 20, borderRadius: 8, border: '1px solid #D1D1D1' }} aria-label="Preview of the colour pair" role="img">
          <span style={{ fontSize: size, fontWeight: weight }}>Financial Management Resources</span>
        </div>
      </div>
      <div>
        {err && <Notice kind="error">{err}</Notice>}
        {ev && (
          <div className="ap-stack">
            <div className="ap-row" style={{ alignItems: 'center' }}>
              <div>
                <div className="ap-muted">Calculated contrast</div>
                <div className="ap-big">{ev.ratioDisplay}</div>
              </div>
              <div>
                <div className="ap-muted">Required</div>
                <div className="ap-big">{ev.threshold ? `${ev.threshold.ratio}:1` : 'n/a'}</div>
              </div>
              {ev.status === 'not-applicable' ? <span className="ap-badge not-applicable">– Not applicable</span> : <PassFail passed={ev.status === 'passed'} />}
            </div>
            <p>{ev.explanation}</p>
            <p className="ap-muted">
              Text is {ev.kind.replace('-', ' ')}: {size}px = {(size * 0.75).toFixed(2)}pt, weight {weight}. Large text is at least 18pt (24px), or 14pt (18.67px) and bold.
              {ev.foreground.composited && ' The foreground is translucent and was blended over the background first.'}
            </p>
            <details open>
              <summary>Mathematical evidence</summary>
              <div className="ap-math">
                {(['foreground', 'background'] as const).map((side) => {
                  const s = ev!.background && ev![side];
                  return (
                    <div key={side} style={{ marginBottom: 8 }}>
                      <strong>{side === 'foreground' ? 'Foreground' : 'Background'} {s.hex}</strong> = rgb({s.rgb.r}, {s.rgb.g}, {s.rgb.b})<br />
                      Normalised (÷255): R {fmt(s.normalized[0])}, G {fmt(s.normalized[1])}, B {fmt(s.normalized[2])}
                      <br />
                      Linearised (c ≤ 0.04045 ? c/12.92 : ((c+0.055)/1.055)^2.4): R {fmt(s.linear[0])}, G {fmt(s.linear[1])}, B {fmt(s.linear[2])}
                      <br />L = 0.2126×{fmt(s.linear[0])} + 0.7152×{fmt(s.linear[1])} + 0.0722×{fmt(s.linear[2])} = <strong>{fmt(s.luminance)}</strong>
                    </div>
                  );
                })}
                Contrast = (L<sub>lighter</sub> + 0.05) / (L<sub>darker</sub> + 0.05) = {ev.formula}
                <br />
                Displayed ratios are truncated, never rounded up, so a failing result can never appear to pass.
              </div>
            </details>
            {ev.status === 'failed' && (
              <button type="button" className="ap-btn" onClick={() => navigate('colour', { tab: 'replace', fg, bg, target: String(ev!.threshold!.ratio) })}>
                Find the closest passing colours
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function PaletteGenerator() {
  const { config } = useApp();
  const [count, setCount] = useState(5);
  const [backgrounds, setBackgrounds] = useState('#FFFFFF');
  const [target, setTarget] = useState(4.5);
  const [locked, setLocked] = useState(config.designSystem.colors.find((c) => c.role === 'primary')?.hex ?? '');
  const [excluded, setExcluded] = useState('');
  const [style, setStyle] = useState('any');
  const [harmony, setHarmony] = useState<Harmony>('any');
  const [sep, setSep] = useState(10);
  const [brand, setBrand] = useState('');
  const [brandDev, setBrandDev] = useState(25);
  const [hueMin, setHueMin] = useState(0);
  const [hueMax, setHueMax] = useState(360);
  const [temperature, setTemperature] = useState<'any' | 'warm' | 'cool'>('any');
  const [cvd, setCvd] = useState(false);
  const [seed, setSeed] = useState(randomSeed());
  const [result, setResult] = useState<PaletteResult | null>(null);
  const list = (s: string) => s.split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean);
  const run = (s = seed) => {
    const st = PALETTE_STYLES[style];
    setResult(
      generatePalette({
        count,
        backgrounds: list(backgrounds),
        minContrast: target,
        locked: list(locked),
        excluded: list(excluded),
        lightness: st.L,
        chroma: st.C,
        harmony,
        minSeparation: sep,
        brand: brand ? { color: brand, maxDeviation: brandDev } : undefined,
        hue: hueMin === 0 && hueMax === 360 ? undefined : { min: hueMin, max: hueMax },
        temperature,
        cvdSafe: cvd ? ['protanopia', 'deuteranopia', 'tritanopia'] : undefined,
        seed: s,
      }),
    );
  };
  const tokens = result ? Object.fromEntries(result.colors.map((c, i) => [`color-${i + 1}`, c.hex])) : {};
  return (
    <div className="ap-stack">
      <div className="ap-row">
        <NumberField label="Number of colours" value={count} onChange={setCount} min={1} max={16} />
        <TextField label="Must contrast with (backgrounds)" value={backgrounds} onChange={setBackgrounds} hint="One or more, comma-separated" />
        <Select
          label="Contrast restriction"
          value={String(target)}
          onChange={(v) => setTarget(Number(v))}
          options={[
            { value: '0', label: 'None' },
            { value: '3', label: 'AA large text / UI (3:1)' },
            { value: '4.5', label: 'AA normal text (4.5:1)' },
            { value: '7', label: 'AAA normal text (7:1)' },
          ]}
        />
        <TextField label="Locked colours" value={locked} onChange={setLocked} hint="Kept exactly as-is" />
        <TextField label="Colours to avoid" value={excluded} onChange={setExcluded} />
      </div>
      <div className="ap-row">
        <Select label="Style" value={style} onChange={setStyle} options={Object.entries(PALETTE_STYLES).map(([value, s]) => ({ value, label: s.label }))} />
        <Select
          label="Harmony"
          value={harmony}
          onChange={setHarmony}
          options={(['any', 'monochromatic', 'analogous', 'complementary', 'split-complementary', 'triadic', 'tetradic'] as Harmony[]).map((h) => ({ value: h, label: h[0].toUpperCase() + h.slice(1) }))}
        />
        <Select label="Temperature" value={temperature} onChange={setTemperature} options={[{ value: 'any', label: 'Any' }, { value: 'warm', label: 'Warm' }, { value: 'cool', label: 'Cool' }]} />
        <NumberField label="Hue from" unit="°" value={hueMin} onChange={setHueMin} min={0} max={360} />
        <NumberField label="Hue to" unit="°" value={hueMax} onChange={setHueMax} min={0} max={360} />
        <NumberField label="Min. difference between colours" unit="ΔE" value={sep} onChange={setSep} min={0} max={60} hint="~2 is barely visible; 10+ is clearly different" />
      </div>
      <div className="ap-row">
        <TextField label="Stay close to brand colour" value={brand} onChange={setBrand} placeholder="#145B43 (optional)" />
        <NumberField label="Max. distance from brand" unit="ΔE" value={brandDev} onChange={setBrandDev} min={1} max={100} />
        <Checkbox label="Distinguishable for colour-blind users (charts)" checked={cvd} onChange={setCvd} />
        <TextField label="Seed" value={seed} onChange={setSeed} hint="Same seed + settings = same palette" width={120} />
      </div>
      <div className="ap-row">
        <button type="button" className="ap-btn" onClick={() => run()}>
          Generate accessible colours
        </button>
        <button
          type="button"
          className="ap-btn ap-secondary"
          onClick={() => {
            const s = randomSeed();
            setSeed(s);
            run(s);
          }}
        >
          Randomise (new seed)
        </button>
        {result?.ok && (
          <button
            type="button"
            className="ap-btn ap-secondary"
            onClick={() => {
              setLocked(result.colors.map((c) => c.hex).join(', '));
            }}
          >
            Lock all current colours
          </button>
        )}
      </div>
      <div role="status" aria-live="polite">
        {result && (result.ok ? <Notice kind="ok">Generated {result.colors.length} colours. Every required pairing was checked below.</Notice> : null)}
      </div>
      {result?.conflicts.map((c, i) => (
        <Notice key={i} kind="error" title="Constraints conflict:">
          {c}
        </Notice>
      ))}
      {result?.warnings.map((w, i) => (
        <Notice key={i} kind="warn">
          {w}
        </Notice>
      ))}
      {result && result.colors.length > 0 && (
        <>
          <div className="ap-swatches">
            {result.colors.map((c) => (
              <div key={c.hex}>
                <Swatch color={c.hex} text={`${c.hex}${c.locked ? ' 🔒' : ''}`} />
                <CopyButton text={c.hex} label={`Copy ${c.hex}`} small />
              </div>
            ))}
          </div>
          {result.checks.length > 0 && (
            <div className="ap-table-wrap">
              <table className="ap-data">
                <caption className="ap-sr">Contrast of each colour against each background</caption>
                <thead>
                  <tr>
                    <th scope="col">Colour</th>
                    <th scope="col">Background</th>
                    <th scope="col">Sample</th>
                    <th scope="col">Ratio</th>
                    <th scope="col">Required</th>
                    <th scope="col">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {result.checks.map((c, i) => (
                    <tr key={i}>
                      <td>{c.color}</td>
                      <td>{c.against}</td>
                      <td>
                        <span style={{ background: c.against, color: c.color, padding: '2px 8px', fontWeight: 600 }}>Aa</span>
                      </td>
                      <td>{c.ratioDisplay}</td>
                      <td>{c.required ? `${c.required}:1` : 'none'}</td>
                      <td>
                        <PassFail passed={c.passed} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="ap-muted">A palette is only accessible for the pairings you actually use. Check any other text/background combinations in the Contrast matrix.</p>
          <div className="ap-row">
            <CopyButton text={result.colors.map((c) => c.hex).join(', ')} label="Copy palette" />
            <DownloadButton filename="palette.css" content={() => toCssVariables(tokens)} />
            <DownloadButton filename="palette.json" content={() => toJsonTokens(tokens)} type="application/json" />
            <DownloadButton filename="palette.csv" content={() => toCsv(result.checks.map((c) => ({ ...c })))} type="text/csv" label="Download checks (CSV)" />
            <DownloadButton filename="palette.svg" content={() => toSvgSwatches(result.colors.map((c) => c.hex))} type="image/svg+xml" />
          </div>
          <CodeBlock label="CSS variables" code={toCssVariables(tokens)} />
        </>
      )}
    </div>
  );
}

function Matrix() {
  const { config } = useApp();
  const [colors, setColors] = useState(config.designSystem.colors.map((c) => c.hex).join(', '));
  const [threshold, setThreshold] = useState<'aaNormal' | 'aaLarge' | 'aaaNormal'>('aaNormal');
  const list = colors.split(/[\s,;]+/).filter(Boolean);
  const invalid = list.filter((c) => !parseColor(c));
  const m = useMemo(() => (invalid.length ? null : contrastMatrix(list)), [colors]); // eslint-disable-line react-hooks/exhaustive-deps
  const label = { aaNormal: 'AA normal text (4.5:1)', aaLarge: 'AA large text / UI (3:1)', aaaNormal: 'AAA normal text (7:1)' }[threshold];
  return (
    <div className="ap-stack">
      <div className="ap-row">
        <TextField label="Colours" value={colors} onChange={setColors} hint="Comma-separated. Pre-filled from your design system." width={420} error={invalid.length ? `Invalid: ${invalid.join(', ')}` : undefined} />
        <Select label="Threshold" value={threshold} onChange={setThreshold} options={[{ value: 'aaNormal', label: 'AA normal text (4.5:1)' }, { value: 'aaLarge', label: 'AA large text / UI (3:1)' }, { value: 'aaaNormal', label: 'AAA normal text (7:1)' }]} />
      </div>
      {m && (
        <div className="ap-table-wrap">
          <table className="ap-data">
            <caption>Text colour (rows) on background colour (columns), judged against {label}</caption>
            <thead>
              <tr>
                <th scope="col">Text ↓ / Background →</th>
                {m[0].map((c) => (
                  <th scope="col" key={c.bg}>
                    <span style={{ display: 'inline-block', width: 14, height: 14, background: c.bg, border: '1px solid #757575', marginRight: 6, verticalAlign: 'middle' }} aria-hidden="true" />
                    {c.bg}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {m.map((row) => (
                <tr key={row[0].fg}>
                  <th scope="row">{row[0].fg}</th>
                  {row.map((cell) => (
                    <td key={cell.bg} style={{ background: cell.bg, color: cell.fg }}>
                      {cell.fg === cell.bg ? (
                        <span>—</span>
                      ) : (
                        <span style={{ background: '#fff', color: '#1A1A1A', padding: '0 4px', borderRadius: 3, fontSize: '.875rem' }}>
                          {cell[threshold] ? '✓ Pass' : '✕ Fail'} {cell.ratioDisplay}
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Replacement() {
  const { params } = useApp();
  const [fg, setFg] = useState(params.fg ?? '#FFFFFF');
  const [bg, setBg] = useState(params.bg ?? '#CCCCCC');
  const [target, setTarget] = useState(Number(params.target ?? 4.5));
  const [adjust, setAdjust] = useState<'foreground' | 'background' | 'both'>('both');
  let reps: ReturnType<typeof findAccessibleReplacements> = [];
  let err = '';
  try {
    reps = findAccessibleReplacements(fg, bg, target, { adjust });
  } catch (e) {
    err = (e as Error).message;
  }
  let current = '';
  try {
    current = evaluateContrast(fg, bg).ratioDisplay;
  } catch {
    /* shown by err */
  }
  return (
    <div className="ap-stack">
      <p>Finds the colours nearest to yours (smallest perceptual difference, ΔE) that reach the target, keeping the hue. Use it to stay on-brand while fixing a contrast failure.</p>
      <div className="ap-row">
        <ColorField label="Text colour" value={fg} onChange={setFg} />
        <ColorField label="Background" value={bg} onChange={setBg} />
        <Select label="Target" value={String(target)} onChange={(v) => setTarget(Number(v))} options={[{ value: '3', label: '3:1' }, { value: '4.5', label: '4.5:1' }, { value: '7', label: '7:1' }]} />
        <Select label="Change" value={adjust} onChange={setAdjust} options={[{ value: 'both', label: 'Either colour' }, { value: 'foreground', label: 'Text colour only' }, { value: 'background', label: 'Background only' }]} />
      </div>
      {err && <Notice kind="error">{err}</Notice>}
      <p>
        Current contrast: <strong>{current}</strong>
      </p>
      {reps.length === 0 && !err && <Notice kind="warn">No colour with this hue reaches the target. Try changing the other colour.</Notice>}
      <div className="ap-table-wrap">
        <table className="ap-data">
          <caption className="ap-sr">Suggested replacements, closest first</caption>
          <thead>
            <tr>
              <th scope="col">Before</th>
              <th scope="col">After</th>
              <th scope="col">Changed</th>
              <th scope="col">New colour</th>
              <th scope="col">New ratio</th>
              <th scope="col">Difference (ΔE)</th>
              <th scope="col">Copy</th>
            </tr>
          </thead>
          <tbody>
            {reps.map((r, i) => {
              const nf = r.changed === 'foreground' ? r.hex : fg;
              const nb = r.changed === 'background' ? r.hex : bg;
              return (
                <tr key={i}>
                  <td>
                    <span style={{ background: bg, color: fg, padding: '4px 10px', display: 'inline-block' }}>Sample text</span>
                  </td>
                  <td>
                    <span style={{ background: nb, color: nf, padding: '4px 10px', display: 'inline-block' }}>Sample text</span>
                  </td>
                  <td>
                    {r.changed === 'foreground' ? 'Text' : 'Background'} ({r.direction})
                  </td>
                  <td>
                    <code>{r.hex}</code>
                    {r.gamutMapped && <span className="ap-muted"> (chroma reduced to fit sRGB)</span>}
                  </td>
                  <td>
                    {r.ratioDisplay} <PassFail passed={r.ratio >= target} />
                  </td>
                  <td>{r.deltaE.toFixed(1)}</td>
                  <td>
                    <CopyButton text={r.hex} small />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Converter() {
  const [c, setC] = useState('#145B43');
  const [other, setOther] = useState('#076400');
  const d = describeColor(c);
  let st: { tints: string[]; shades: string[] } | null = null;
  try {
    st = shadesAndTints(c, 5);
  } catch {
    /* invalid */
  }
  return (
    <div className="ap-stack">
      <ColorField label="Colour" value={c} onChange={setC} />
      {d && (
        <div className="ap-table-wrap">
          <table className="ap-data">
            <caption className="ap-sr">Colour formats</caption>
            <tbody>
              {(['hex', 'rgb', 'hsl', 'hsv', 'oklch', 'cmyk'] as const).map((k) => (
                <tr key={k}>
                  <th scope="row">{k.toUpperCase()}</th>
                  <td>
                    <code>{d[k]}</code>
                  </td>
                  <td>
                    <CopyButton text={d[k]} small label={`Copy ${k.toUpperCase()}`} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {st && (
        <>
          <h3>Tints (lighter) and shades (darker)</h3>
          <div className="ap-swatches">
            {[...st.tints.reverse(), toHex(parseColor(c)!), ...st.shades].map((h, i) => (
              <Swatch key={i} color={h} />
            ))}
          </div>
          <h3>Tonal scale (design tokens 50–950)</h3>
          <div className="ap-swatches">
            {tonalScale(c).map((s) => (
              <Swatch key={s.step} color={s.hex} text={`${s.step} ${s.hex}`} />
            ))}
          </div>
          <CodeBlock label="Tonal scale CSS" code={toCssVariables(Object.fromEntries(tonalScale(c).map((s) => [`brand-${s.step}`, s.hex])))} />
          <h3>Harmonies</h3>
          {(['complementary', 'analogous', 'triadic', 'split-complementary', 'tetradic', 'monochromatic'] as const).map((h) => (
            <div key={h} style={{ marginBottom: 8 }}>
              <h4>{h[0].toUpperCase() + h.slice(1)}</h4>
              <div className="ap-swatches">
                {harmonyColors(c, h).map((x, i) => (
                  <Swatch key={i} color={x} />
                ))}
              </div>
            </div>
          ))}
        </>
      )}
      <h3>Colour distance</h3>
      <div className="ap-row">
        <ColorField label="Compare with" value={other} onChange={setOther} />
        {parseColor(c) && parseColor(other) && (
          <p style={{ margin: 0 }}>
            ΔE<sub>OK</sub> = <strong>{nearestDistance(c, other).toFixed(2)}</strong> (under 2: hard to tell apart; over 10: clearly different). Contrast: {formatRatio(evaluateContrast(c, other).ratio)}
          </p>
        )}
      </div>
    </div>
  );
}

function Themes() {
  const { config } = useApp();
  const [brand, setBrand] = useState(config.designSystem.colors.find((c) => c.role === 'primary')?.hex ?? '#145B43');
  let t: ReturnType<typeof generateThemes> | null = null;
  try {
    t = generateThemes(brand);
  } catch {
    /* invalid */
  }
  return (
    <div className="ap-stack">
      <ColorField label="Brand colour" value={brand} onChange={setBrand} />
      {t && (
        <>
          <div className="ap-two">
            {(['light', 'dark'] as const).map((mode) => {
              const th = t![mode];
              return (
                <div key={mode} style={{ background: th.background, color: th.text, padding: 16, borderRadius: 8, border: `1px solid ${th.border}` }}>
                  <h3 style={{ color: th.text }}>{mode === 'light' ? 'Light' : 'Dark'} theme</h3>
                  <div style={{ background: th.surface, padding: 12, borderRadius: 6 }}>
                    <p style={{ color: th.text }}>Body text on surface.</p>
                    <p style={{ color: th.mutedText }}>Muted supporting text.</p>
                    <p>
                      <span style={{ color: th.link, textDecoration: 'underline' }}>A link</span>
                    </p>
                    <span style={{ background: th.primary, color: th.onPrimary, padding: '6px 12px', borderRadius: 4, display: 'inline-block', fontWeight: 600, outline: `3px solid ${th.focus}`, outlineOffset: 2 }}>Primary button (focused)</span>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="ap-table-wrap">
            <table className="ap-data">
              <caption>Every pairing used by the themes</caption>
              <thead>
                <tr>
                  <th scope="col">Foreground</th>
                  <th scope="col">Background</th>
                  <th scope="col">Ratio</th>
                  <th scope="col">Required</th>
                  <th scope="col">Result</th>
                </tr>
              </thead>
              <tbody>
                {t.checks.map((c, i) => (
                  <tr key={i}>
                    <td>{c.color}</td>
                    <td>{c.against}</td>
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
          <CodeBlock
            label="Theme CSS"
            filename="theme.css"
            code={`${toCssVariables(t.light as unknown as Record<string, string>)}\n\n@media (prefers-color-scheme: dark) {\n${toCssVariables(t.dark as unknown as Record<string, string>)
              .split('\n')
              .map((l) => '  ' + l)
              .join('\n')}\n}`}
          />
        </>
      )}
    </div>
  );
}

const CVD_LABEL: Record<CvdType, string> = { protanopia: 'Protanopia (no red cones)', deuteranopia: 'Deuteranopia (no green cones)', tritanopia: 'Tritanopia (no blue cones)', achromatopsia: 'Achromatopsia (no colour)' };

function Cvd() {
  const { config } = useApp();
  const [colors, setColors] = useState(config.designSystem.colors.map((c) => c.hex).join(', ') + ', #D13438, #107C10');
  const list = colors.split(/[\s,;]+/).map(parseColor).filter(Boolean) as NonNullable<ReturnType<typeof parseColor>>[];
  return (
    <div className="ap-stack">
      <TextField label="Colours to simulate" value={colors} onChange={setColors} width={420} />
      <Notice>Simulations use the Machado et al. (2009) model. They are approximations to help spot colour-only meaning (WCAG 1.4.1), not a substitute for testing with people.</Notice>
      <div className="ap-table-wrap">
        <table className="ap-data">
          <caption className="ap-sr">How each colour may appear</caption>
          <thead>
            <tr>
              <th scope="col">Vision</th>
              {list.map((c, i) => (
                <th scope="col" key={i}>
                  {toHex(c)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Typical</th>
              {list.map((c, i) => (
                <td key={i}>
                  <Swatch color={toHex(c)} />
                </td>
              ))}
            </tr>
            {(Object.keys(CVD_LABEL) as CvdType[]).map((t) => (
              <tr key={t}>
                <th scope="row">{CVD_LABEL[t]}</th>
                {list.map((c, i) => (
                  <td key={i}>
                    <Swatch color={toHex(simulateCvd(c, t))} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <details>
        <summary>SVG filter values (for use in your own tools)</summary>
        {(Object.keys(CVD_LABEL) as CvdType[]).map((t) => (
          <CodeBlock key={t} label={t} code={`<filter id="${t}"><feColorMatrix type="matrix" values="${cvdFeColorMatrix(t)}"/></filter>`} />
        ))}
      </details>
    </div>
  );
}
