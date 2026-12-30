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
import { Icon } from '../icons';
import { copyText } from '../storage';
import { Checkbox, CodeBlock, ColorField, CopyButton, Disclosure, DownloadButton, Notice, NumberField, PassFail, Select, StatusBadge, Swatch, Tabs, TextField, ToolHeader } from '../ui';

export default function ColourLab() {
  const { params } = useApp();
  return (
    <>
      <ToolHeader
        title="Colour Laboratory"
        what="Check contrast, generate accessible palettes and find the closest passing colour."
        how="Type a colour as HEX, rgb() or hsl(), or use the picker. Every result can show the exact calculation behind it under Mathematical evidence."
        limits="Contrast is calculated for solid colours. Text over images or gradients needs a manual check. Colour-vision simulations are approximations for awareness, not a substitute for testing with people."
      />
      <Tabs
        label="Colour tools"
        initial={params.tab}
        tabs={[
          { id: 'contrast', label: 'Contrast', content: () => <ContrastChecker /> },
          { id: 'palette', label: 'Palette Generator', content: () => <PaletteGenerator /> },
          { id: 'matrix', label: 'Contrast Matrix', content: () => <Matrix /> },
          { id: 'replace', label: 'Colour Replacement', content: () => <Replacement /> },
          { id: 'convert', label: 'Colour Utilities', content: () => <Converter /> },
          { id: 'theme', label: 'Themes', content: () => <Themes /> },
          { id: 'cvd', label: 'Colour Vision', content: () => <Cvd /> },
        ]}
      />
    </>
  );
}

const fmt = (n: number, d = 5) => n.toFixed(d);
const textOn = (hex: string) => {
  const c = parseColor(hex);
  return c && 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b > 140 ? '#171717' : '#FFFFFF';
};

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
  const suggestions = useMemo(() => {
    if (!ev || ev.status !== 'failed' || !ev.threshold) return [];
    const out: { label: string; hex: string; ratio: string; apply: () => void }[] = [];
    try {
      const f = findAccessibleReplacements(fg, bg, ev.threshold.ratio, { adjust: 'foreground' })[0];
      if (f) out.push({ label: 'Text colour', hex: f.hex, ratio: f.ratioDisplay, apply: () => setFg(f.hex) });
      const b = findAccessibleReplacements(fg, bg, ev.threshold.ratio, { adjust: 'background' })[0];
      if (b) out.push({ label: 'Background', hex: b.hex, ratio: b.ratioDisplay, apply: () => setBg(b.hex) });
    } catch {
      /* no suggestion */
    }
    return out;
  }, [ev?.status, ev?.threshold?.ratio, fg, bg]); // eslint-disable-line react-hooks/exhaustive-deps

  const technical = ev
    ? (['foreground', 'background'] as const)
        .map((side) => {
          const s = ev![side];
          return `${side} ${s.hex} rgb(${s.rgb.r}, ${s.rgb.g}, ${s.rgb.b})\n  normalised  ${s.normalized.map((x) => fmt(x)).join('  ')}\n  linear      ${s.linear.map((x) => fmt(x)).join('  ')}\n  luminance   ${fmt(s.luminance)}`;
        })
        .join('\n') + `\ncontrast ${ev.formula}\nrequired ${ev.threshold ? ev.threshold.ratio + ':1 (' + ev.threshold.criterion + ')' : 'n/a'}\nresult ${ev.status}`
    : '';

  return (
    <div className="ap-split">
      <div className="ap-panel ap-stack" aria-label="Contrast settings" role="group">
        <ColorField label="Text colour" value={fg} onChange={setFg} />
        <div>
          <button type="button" className="ap-btn ap-secondary ap-small" onClick={() => (setFg(bg), setBg(fg))}>
            <Icon name="swap" size="sm" /> Swap colours
          </button>
        </div>
        <ColorField label="Background colour" value={bg} onChange={setBg} />
        <div className="ap-divider" style={{ margin: 0 }} />
        <Select
          label="What is being checked"
          value={kind}
          onChange={setKind}
          options={[
            { value: 'auto', label: 'Text (size decides normal or large)' },
            { value: 'normal-text', label: 'Normal text' },
            { value: 'large-text', label: 'Large text' },
            { value: 'non-text', label: 'Icon, border or control (non-text)' },
          ]}
        />
        <div className="ap-row" style={{ flexWrap: 'nowrap' }}>
          <NumberField label="Font size" unit="px" value={size} onChange={setSize} min={8} max={96} width={88} />
          <Select label="Font weight" value={String(weight)} onChange={(v) => setWeight(Number(v))} options={[300, 400, 500, 600, 700, 800, 900].map((w) => ({ value: String(w), label: `${w}${w >= 700 ? ' (bold)' : ''}` }))} />
        </div>
        <div className="ap-row" style={{ flexWrap: 'nowrap' }}>
          <Select label="WCAG version" value={version} onChange={setVersion} options={[{ value: '2.0', label: '2.0 (AODA)' }, { value: '2.1', label: '2.1' }, { value: '2.2', label: '2.2' }]} />
          <Select label="Level" value={level} onChange={setLevel} options={[{ value: 'AA', label: 'AA' }, { value: 'AAA', label: 'AAA' }]} />
        </div>
      </div>

      <div className="ap-stack" style={{ gap: 'var(--ap-space-5)' }}>
        {err && <Notice kind="error">{err}</Notice>}
        <div className="ap-panel flush">
          <div style={{ background: bg, color: fg, padding: 'var(--ap-space-8) var(--ap-space-6)', minHeight: 180, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 8 }} role="img" aria-label={`Preview: ${fg} text on ${bg} background`}>
            <span style={{ fontSize: 44, fontWeight: 600, lineHeight: 1 }}>Aa</span>
            <span style={{ fontSize: size, fontWeight: weight, lineHeight: 1.4 }}>Financial Management Resources</span>
          </div>
          <div className="ap-row center" style={{ padding: 'var(--ap-space-3) var(--ap-space-4)', borderTop: '1px solid var(--ap-border)', gap: 'var(--ap-space-5)' }}>
            {[
              ['Text', fg],
              ['Background', bg],
            ].map(([k, v]) => (
              <span key={k} className="ap-row center tight" style={{ flexWrap: 'nowrap' }}>
                <span className="ap-chip" style={{ background: v, width: 20, height: 20 }} aria-hidden="true" />
                <span className="ap-muted">{k}</span>
                <code>{parseColor(v) ? toHex(parseColor(v)!) : v}</code>
              </span>
            ))}
          </div>
        </div>

        {ev && (
          <div className="ap-panel ap-stack">
            <div className="ap-row center" style={{ gap: 'var(--ap-space-8)', alignItems: 'flex-end' }}>
              <div>
                <div className="ap-muted">Contrast ratio</div>
                <div className="ap-big" style={{ fontSize: 40 }}>
                  {ev.ratioDisplay}
                </div>
              </div>
              <div>
                <div className="ap-muted">Required</div>
                <div className="ap-big" style={{ color: 'var(--ap-text-secondary)' }}>
                  {ev.threshold ? `${ev.threshold.ratio}:1` : 'n/a'}
                </div>
              </div>
              <div style={{ paddingBottom: 6 }}>
                {ev.status === 'not-applicable' ? (
                  <StatusBadge status="not-applicable" />
                ) : (
                  <PassFail passed={ev.status === 'passed'}>{ev.status === 'passed' ? `Passes ${ev.threshold?.criterion ?? ''}` : `Fails ${ev.threshold?.criterion ?? ''}`}</PassFail>
                )}
              </div>
            </div>
            <p className="ap-secondary-text" style={{ margin: 0 }}>
              {ev.explanation}
            </p>
            <p className="ap-muted" style={{ margin: 0 }}>
              Checked as {ev.kind.replace('-', ' ')}: {size}px ({(size * 0.75).toFixed(1)}pt), weight {weight}. Large text is at least 24px, or 18.67px and bold.
              {ev.foreground.composited && ' The text colour is translucent and was blended over the background first.'}
            </p>
            {suggestions.length > 0 && (
              <div className="ap-stack tight">
                <h4>Closest passing colours</h4>
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {suggestions.map((sg) => (
                    <li key={sg.label} className="ap-row center" style={{ gap: 'var(--ap-space-3)', margin: 0 }}>
                      <span className="ap-chip" style={{ background: sg.hex, width: 20, height: 20 }} aria-hidden="true" />
                      <span style={{ minWidth: 92 }}>{sg.label}</span>
                      <code>{sg.hex}</code>
                      <span className="ap-muted ap-num">{sg.ratio}</span>
                      <button type="button" className="ap-btn ap-secondary ap-small" onClick={sg.apply}>
                        Apply
                      </button>
                    </li>
                  ))}
                </ul>
                <div>
                  <button type="button" className="ap-btn ap-ghost ap-small" onClick={() => navigate('colour', { tab: 'replace', fg, bg, target: String(ev!.threshold!.ratio) })}>
                    More alternatives <Icon name="arrowRight" size="sm" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {ev && (
          <Disclosure summary="Mathematical evidence">
            <div className="ap-stack">
              <div className="ap-table-wrap">
                <table className="ap-data compact">
                  <caption className="ap-sr">Relative luminance calculation per colour channel</caption>
                  <thead>
                    <tr>
                      <th scope="col">Colour</th>
                      <th scope="col">Channel</th>
                      <th scope="col" className="num">
                        sRGB (0–255)
                      </th>
                      <th scope="col" className="num">
                        Normalised (÷255)
                      </th>
                      <th scope="col" className="num">
                        Linearised
                      </th>
                      <th scope="col" className="num">
                        Weight
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {(['foreground', 'background'] as const).flatMap((side) => {
                      const s = ev![side];
                      const vals = [s.rgb.r, s.rgb.g, s.rgb.b];
                      return ['R', 'G', 'B'].map((ch, i) => (
                        <tr key={side + ch}>
                          {i === 0 && (
                            <th scope="rowgroup" rowSpan={3}>
                              <span className="ap-row center tight" style={{ flexWrap: 'nowrap' }}>
                                <span className="ap-chip" style={{ background: s.hex }} aria-hidden="true" />
                                {side === 'foreground' ? 'Text' : 'Background'} {s.hex}
                              </span>
                            </th>
                          )}
                          <td>{ch}</td>
                          <td className="num">{vals[i]}</td>
                          <td className="num">{fmt(s.normalized[i])}</td>
                          <td className="num">{fmt(s.linear[i])}</td>
                          <td className="num">{[0.2126, 0.7152, 0.0722][i]}</td>
                        </tr>
                      ));
                    })}
                  </tbody>
                </table>
              </div>
              <dl className="ap-kv">
                <dt>Linearisation</dt>
                <dd>
                  <span className="ap-eq">c ≤ 0.04045 ? c ÷ 12.92 : ((c + 0.055) ÷ 1.055)^2.4</span>
                </dd>
                <dt>Text luminance</dt>
                <dd>
                  <span className="ap-eq">L₁ = {fmt(ev.foreground.luminance)}</span>
                </dd>
                <dt>Background luminance</dt>
                <dd>
                  <span className="ap-eq">L₂ = {fmt(ev.background.luminance)}</span>
                </dd>
                <dt>Contrast</dt>
                <dd>
                  <span className="ap-eq">(L_lighter + 0.05) ÷ (L_darker + 0.05) = {ev.formula}</span>
                </dd>
              </dl>
              <p className="ap-muted" style={{ margin: 0 }}>
                Displayed ratios are truncated, never rounded up, so a failing result can never appear to pass.
              </p>
              <Disclosure summary="Technical view (raw values)">
                <CodeBlock label="Raw calculation" code={technical} />
              </Disclosure>
            </div>
          </Disclosure>
        )}
      </div>
    </div>
  );
}

function PaletteGenerator() {
  const { config, announce } = useApp();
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
  const lockedList = list(locked).map((x) => (parseColor(x) ? toHex(parseColor(x)!) : x));
  const run = (s = seed, lockedOverride?: string) => {
    const st = PALETTE_STYLES[style];
    const r = generatePalette({
      count,
      backgrounds: list(backgrounds),
      minContrast: target,
      locked: list(lockedOverride ?? locked),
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
    });
    setResult(r);
    announce(r.ok ? `Generated ${r.colors.length} colours.` : 'The constraints conflict. See the explanation.');
  };
  const toggleLock = (hex: string) => {
    const next = lockedList.includes(hex) ? lockedList.filter((x) => x !== hex) : [...lockedList, hex];
    setLocked(next.join(', '));
  };
  const tokens = result ? Object.fromEntries(result.colors.map((c, i) => [`color-${i + 1}`, c.hex])) : {};
  const firstBg = list(backgrounds)[0] ?? '#FFFFFF';
  return (
    <div className="ap-stack" style={{ gap: 'var(--ap-space-5)' }}>
      <div className="ap-panel ap-stack">
        <div className="ap-row">
          <NumberField label="Colours" value={count} onChange={setCount} min={1} max={16} width={80} />
          <TextField label="Must contrast with" value={backgrounds} onChange={setBackgrounds} hint="Backgrounds, comma-separated" width={200} />
          <Select
            label="Contrast target"
            value={String(target)}
            onChange={(v) => setTarget(Number(v))}
            options={[
              { value: '0', label: 'None' },
              { value: '3', label: 'Large text / UI (3:1)' },
              { value: '4.5', label: 'Normal text, AA (4.5:1)' },
              { value: '7', label: 'Normal text, AAA (7:1)' },
            ]}
          />
          <Select label="Style" value={style} onChange={setStyle} options={Object.entries(PALETTE_STYLES).map(([value, st]) => ({ value, label: st.label }))} />
          <div className="ap-actions">
            <button type="button" className="ap-btn" onClick={() => run()}>
              Generate palette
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
              <Icon name="shuffle" size="sm" /> Shuffle
            </button>
          </div>
        </div>
        <Disclosure summary="Advanced restrictions">
          <div className="ap-stack">
            <div className="ap-row">
              <TextField label="Locked colours" value={locked} onChange={setLocked} hint="Kept exactly as they are" width={220} />
              <TextField label="Colours to avoid" value={excluded} onChange={setExcluded} width={200} />
              <Select
                label="Harmony"
                value={harmony}
                onChange={setHarmony}
                options={(['any', 'monochromatic', 'analogous', 'complementary', 'split-complementary', 'triadic', 'tetradic'] as Harmony[]).map((h) => ({ value: h, label: h[0].toUpperCase() + h.slice(1) }))}
              />
              <Select label="Temperature" value={temperature} onChange={setTemperature} options={[{ value: 'any', label: 'Any' }, { value: 'warm', label: 'Warm' }, { value: 'cool', label: 'Cool' }]} />
            </div>
            <div className="ap-row">
              <NumberField label="Hue from" unit="°" value={hueMin} onChange={setHueMin} min={0} max={360} width={80} />
              <NumberField label="Hue to" unit="°" value={hueMax} onChange={setHueMax} min={0} max={360} width={80} />
              <NumberField label="Min. difference" unit="ΔE" value={sep} onChange={setSep} min={0} max={60} hint="2 is barely visible; 10+ is clearly different" width={80} />
              <TextField label="Stay close to brand colour" value={brand} onChange={setBrand} placeholder="#145B43" width={140} />
              <NumberField label="Max. distance" unit="ΔE" value={brandDev} onChange={setBrandDev} min={1} max={100} width={80} />
            </div>
            <div className="ap-row center">
              <Checkbox label="Distinguishable for colour-blind users (charts)" checked={cvd} onChange={setCvd} />
              <TextField label="Seed" value={seed} onChange={setSeed} hint="Same seed and settings give the same palette" width={140} />
            </div>
          </div>
        </Disclosure>
      </div>

      {result?.conflicts.map((c, i) => (
        <Notice key={i} kind="error" title="These restrictions conflict.">
          {c}
        </Notice>
      ))}
      {result?.warnings.map((w, i) => (
        <Notice key={i} kind="warn">
          {w}
        </Notice>
      ))}
      {!result && <p className="ap-muted">Set the number of colours and a contrast target, then choose Generate palette.</p>}

      {result && result.colors.length > 0 && (
        <>
          <ul className="ap-swatches" style={{ listStyle: 'none', padding: 0, margin: 0, gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }} aria-label="Generated colours">
            {result.colors.map((c) => {
              const isLocked = lockedList.includes(c.hex);
              const check = result.checks.find((k) => k.color === c.hex && k.against.toUpperCase() === toHex(parseColor(firstBg) ?? parseColor('#FFFFFF')!).toUpperCase()) ?? result.checks.find((k) => k.color === c.hex);
              return (
                <li key={c.hex} className="ap-panel flush" style={{ margin: 0 }}>
                  <div style={{ background: c.hex, height: 104, color: textOn(c.hex), padding: 10, display: 'flex', alignItems: 'flex-start', justifyContent: 'flex-end' }}>
                    {isLocked && <Icon name="lock" size="sm" label="Locked" />}
                  </div>
                  <div style={{ padding: '10px 12px' }} className="ap-stack tight">
                    <div className="ap-row center" style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
                      <code style={{ background: 'none', padding: 0, fontWeight: 600 }}>{c.hex}</code>
                      <span className="ap-row tight" style={{ flexWrap: 'nowrap' }}>
                        <button type="button" className="ap-iconbtn" aria-pressed={isLocked} aria-label={`${isLocked ? 'Unlock' : 'Lock'} ${c.hex}`} onClick={() => toggleLock(c.hex)}>
                          <Icon name={isLocked ? 'lock' : 'unlock'} />
                        </button>
                        <button type="button" className="ap-iconbtn" aria-label={`Copy ${c.hex}`} onClick={async () => announce((await copyText(c.hex)) ? `Copied ${c.hex}.` : 'Copy failed.')}>
                          <Icon name="copy" />
                        </button>
                      </span>
                    </div>
                    {check && (
                      <span className="ap-row center tight" style={{ flexWrap: 'nowrap' }}>
                        <span className="ap-muted ap-num">
                          {check.ratioDisplay} on {check.against}
                        </span>
                        {check.required ? <PassFail passed={check.passed} /> : null}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="ap-actions">
            <CopyButton text={result.colors.map((c) => c.hex).join(', ')} label="Copy palette" />
            <DownloadButton filename="palette.css" content={() => toCssVariables(tokens)} label="CSS" />
            <DownloadButton filename="palette.json" content={() => toJsonTokens(tokens)} type="application/json" label="JSON" />
            <DownloadButton filename="palette.svg" content={() => toSvgSwatches(result.colors.map((c) => c.hex))} type="image/svg+xml" label="SVG" />
            <DownloadButton filename="palette-checks.csv" content={() => toCsv(result.checks.map((c) => ({ ...c })))} type="text/csv" label="Checks (CSV)" />
          </div>
          {result.checks.length > 0 && (
            <Disclosure summary={`All contrast checks (${result.checks.length})`}>
              <div className="ap-table-wrap">
                <table className="ap-data compact">
                  <caption className="ap-sr">Contrast of each colour against each background</caption>
                  <thead>
                    <tr>
                      <th scope="col">Colour</th>
                      <th scope="col">Background</th>
                      <th scope="col">Sample</th>
                      <th scope="col" className="num">
                        Ratio
                      </th>
                      <th scope="col" className="num">
                        Required
                      </th>
                      <th scope="col">Result</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.checks.map((c, i) => (
                      <tr key={i}>
                        <td>
                          <code>{c.color}</code>
                        </td>
                        <td>
                          <code>{c.against}</code>
                        </td>
                        <td>
                          <span style={{ background: c.against, color: c.color, padding: '2px 8px', fontWeight: 600, borderRadius: 4, boxShadow: 'inset 0 0 0 1px rgba(0,0,0,.1)' }}>Aa</span>
                        </td>
                        <td className="num">{c.ratioDisplay}</td>
                        <td className="num">{c.required ? `${c.required}:1` : 'none'}</td>
                        <td>
                          <PassFail passed={c.passed} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="ap-muted" style={{ marginTop: 8 }}>
                A palette is only accessible for the pairings you actually use. Check other combinations in the Contrast Matrix.
              </p>
            </Disclosure>
          )}
          <Disclosure summary="CSS variables">
            <CodeBlock label="CSS variables" code={toCssVariables(tokens)} />
          </Disclosure>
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
  const passCount = m ? m.flat().filter((c) => c.fg !== c.bg && c[threshold]).length : 0;
  const total = m ? m.flat().filter((c) => c.fg !== c.bg).length : 0;
  return (
    <div className="ap-stack" style={{ gap: 'var(--ap-space-5)' }}>
      <div className="ap-row">
        <TextField label="Colours" value={colors} onChange={setColors} hint="Comma-separated. Pre-filled from your design system." width={420} error={invalid.length ? `Not valid colours: ${invalid.join(', ')}` : undefined} />
        <Select label="Threshold" value={threshold} onChange={setThreshold} options={[{ value: 'aaNormal', label: 'AA normal text (4.5:1)' }, { value: 'aaLarge', label: 'AA large text / UI (3:1)' }, { value: 'aaaNormal', label: 'AAA normal text (7:1)' }]} />
      </div>
      {m && (
        <>
          <p className="ap-secondary-text" style={{ margin: 0 }}>
            <strong>{passCount}</strong> of {total} combinations pass {label}.
          </p>
          <div className="ap-table-wrap">
            <table className="ap-data compact">
              <caption className="ap-sr">Text colour (rows) on background colour (columns), judged against {label}</caption>
              <thead>
                <tr>
                  <th scope="col">Text ↓ / Background →</th>
                  {m[0].map((c) => (
                    <th scope="col" key={c.bg}>
                      <span className="ap-row center tight" style={{ flexWrap: 'nowrap' }}>
                        <span className="ap-chip" style={{ background: c.bg }} aria-hidden="true" />
                        {c.bg}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {m.map((row) => (
                  <tr key={row[0].fg}>
                    <th scope="row">
                      <span className="ap-row center tight" style={{ flexWrap: 'nowrap' }}>
                        <span className="ap-chip" style={{ background: row[0].fg }} aria-hidden="true" />
                        <code style={{ background: 'none', padding: 0 }}>{row[0].fg}</code>
                      </span>
                    </th>
                    {row.map((cell) => (
                      <td key={cell.bg}>
                        {cell.fg === cell.bg ? (
                          <span className="ap-muted" aria-label="Same colour">
                            —
                          </span>
                        ) : (
                          <span className="ap-row center tight" style={{ flexWrap: 'nowrap' }}>
                            <span style={{ background: cell.bg, color: cell.fg, padding: '1px 7px', borderRadius: 4, fontWeight: 600, boxShadow: 'inset 0 0 0 1px rgba(0,0,0,.12)' }} aria-hidden="true">
                              Aa
                            </span>
                            <span className="ap-num" style={{ minWidth: 48 }}>
                              {cell.ratioDisplay}
                            </span>
                            {cell[threshold] ? (
                              <span style={{ color: 'var(--ap-success)' }}>
                                <Icon name="check" size="sm" /> <span className="ap-sr">Pass</span>
                              </span>
                            ) : (
                              <span style={{ color: 'var(--ap-error)' }}>
                                <Icon name="fail" size="sm" /> <span className="ap-sr">Fail</span>
                              </span>
                            )}
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="ap-muted" style={{ margin: 0 }}>
            ✓ passes, ✕ fails the selected threshold. The sample “Aa” shows each pair as it would appear.
          </p>
        </>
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
      <details className="ap-disclosure">
        <summary>SVG filter values (for use in your own tools)</summary>
        {(Object.keys(CVD_LABEL) as CvdType[]).map((t) => (
          <CodeBlock key={t} label={t} code={`<filter id="${t}"><feColorMatrix type="matrix" values="${cvdFeColorMatrix(t)}"/></filter>`} />
        ))}
      </details>
    </div>
  );
}
