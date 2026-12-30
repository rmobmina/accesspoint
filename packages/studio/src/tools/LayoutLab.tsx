import { STANDARD_VIEWPORTS, aspectRatio, borderRadiusCss, boxShadowCss, detectRatio, flexCss, gradientCss, gridCss, mediaQuery, objectFitBox, spacingScale, type ObjectFit } from '@accesspoint/core';
import { useState } from 'react';
import { useApp } from '../config';
import { CodeBlock, ColorField, Notice, NumberField, RadioGroup, Select, Tabs, ToolHeader } from '../ui';

export default function LayoutLab() {
  return (
    <>
      <ToolHeader
        title="Layout & CSS Lab"
        what="Calculate aspect ratios and see how images fit, then generate grid, flex, spacing, shadow, radius, gradient and breakpoint CSS."
        limits="The generated CSS is standard, but check which properties your SharePoint Markdown/HTML component keeps. Some renderers strip <style> blocks or certain properties."
      />
      <Tabs
        label="Layout tools"
        tabs={[
          { id: 'ratio', label: 'Aspect ratio', content: () => <Ratio /> },
          { id: 'fit', label: 'Object-fit', content: () => <Fit /> },
          { id: 'grid', label: 'Grid & flex', content: () => <GridFlex /> },
          { id: 'box', label: 'Shadow, radius, gradient', content: () => <BoxStyles /> },
          { id: 'spacing', label: 'Spacing & breakpoints', content: () => <SpacingBp /> },
        ]}
      />
    </>
  );
}

function Ratio() {
  const { config } = useApp();
  const [rw, setRw] = useState(Number(config.designSystem.image.bannerRatio.split(':')[0]) || 19);
  const [rh, setRh] = useState(Number(config.designSystem.image.bannerRatio.split(':')[1]) || 2);
  const [dim, setDim] = useState<'width' | 'height'>('width');
  const [val, setVal] = useState(1200);
  const [fit, setFit] = useState<ObjectFit>('contain');
  const [iw, setIw] = useState(1920);
  const [ih, setIh] = useState(1080);
  let r: ReturnType<typeof aspectRatio> | null = null;
  let err = '';
  try {
    r = aspectRatio({ ratioW: rw, ratioH: rh, [dim]: val, fit });
  } catch (e) {
    err = (e as Error).message;
  }
  const det = iw > 0 && ih > 0 ? detectRatio(iw, ih) : null;
  return (
    <div className="ap-two">
      <div className="ap-stack">
        <div className="ap-row">
          <NumberField label="Ratio width" value={rw} onChange={setRw} min={0.01} step={0.01} />
          <NumberField label="Ratio height" value={rh} onChange={setRh} min={0.01} step={0.01} />
          <Select label="I know the" value={dim} onChange={setDim} options={[{ value: 'width', label: 'Width' }, { value: 'height', label: 'Height' }]} />
          <NumberField label={dim === 'width' ? 'Container width' : 'Container height'} unit="px" value={val} onChange={setVal} min={1} />
        </div>
        <RadioGroup legend="Image fit behaviour" value={fit} onChange={setFit} options={[{ value: 'contain', label: 'Contain' }, { value: 'cover', label: 'Cover' }, { value: 'fill', label: 'Fill' }]} />
        {err && <Notice kind="error">{err}</Notice>}
        {r && (
          <>
            <div className="ap-row">
              <div>
                <div className="ap-muted">Width</div>
                <div className="ap-big">{r.width}px</div>
              </div>
              <div>
                <div className="ap-muted">Height</div>
                <div className="ap-big">{r.height}px</div>
              </div>
              <div>
                <div className="ap-muted">Simplified</div>
                <div className="ap-big">{r.simplified}</div>
              </div>
            </div>
            <CodeBlock label="CSS" code={r.css} />
          </>
        )}
        <h3>What ratio is my image?</h3>
        <div className="ap-row">
          <NumberField label="Image width" unit="px" value={iw} onChange={setIw} min={1} />
          <NumberField label="Image height" unit="px" value={ih} onChange={setIh} min={1} />
        </div>
        {det && (
          <p>
            Exact ratio <strong>{det.simplified}</strong> ({det.decimal.toFixed(3)}), closest common ratio <strong>{det.nearestCommon}</strong>.
          </p>
        )}
      </div>
      <div>
        <h3>Preview (scaled)</h3>
        {r && (
          <div role="img" aria-label={`A ${r.simplified} box`} style={{ width: '100%', aspectRatio: `${rw} / ${rh}`, background: '#E8F1FB', border: '2px dashed #0F5BA8', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
            <span style={{ fontWeight: 700, color: '#0C3B5E' }}>{r.simplified}</span>
          </div>
        )}
      </div>
    </div>
  );
}

function Fit() {
  const [nw, setNw] = useState(1600);
  const [nh, setNh] = useState(900);
  const [bw, setBw] = useState(320);
  const [bh, setBh] = useState(240);
  const fits: ObjectFit[] = ['contain', 'cover', 'fill', 'none', 'scale-down'];
  return (
    <div className="ap-stack">
      <div className="ap-row">
        <NumberField label="Image width" unit="px" value={nw} onChange={setNw} min={1} />
        <NumberField label="Image height" unit="px" value={nh} onChange={setNh} min={1} />
        <NumberField label="Box width" unit="px" value={bw} onChange={setBw} min={1} />
        <NumberField label="Box height" unit="px" value={bh} onChange={setBh} min={1} />
      </div>
      <div className="ap-grid">
        {fits.map((f) => {
          const m = objectFitBox({ w: nw, h: nh }, { w: bw, h: bh }, f);
          const scale = Math.min(1, 240 / bw);
          return (
            <figure key={f} className="ap-card" style={{ margin: 0 }}>
              <div style={{ width: bw * scale, height: bh * scale, border: '2px solid #1A1A1A', overflow: 'hidden', position: 'relative', background: '#F5F5F5' }}>
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    left: '50%',
                    top: '50%',
                    width: m.renderedW * scale,
                    height: m.renderedH * scale,
                    transform: 'translate(-50%, -50%)',
                    background: 'linear-gradient(135deg, #0F6CBD 0 50%, #145B43 50% 100%)',
                  }}
                />
              </div>
              <figcaption>
                <strong>object-fit: {f}</strong>
                <br />
                Rendered {Math.round(m.renderedW)}×{Math.round(m.renderedH)}px.
                {m.croppedPct > 0.5 && ` ${m.croppedPct.toFixed(0)}% of the image is cropped.`}
                {m.letterboxPct > 0.5 && ` ${m.letterboxPct.toFixed(0)}% of the box is empty.`}
                {m.distorted && ' Image is distorted.'}
              </figcaption>
            </figure>
          );
        })}
      </div>
      <p className="ap-muted">Use cover for decorative banners (cropping is fine), contain when the whole image matters (charts, logos, images with text). Never use fill on photos.</p>
    </div>
  );
}

function GridFlex() {
  const [min, setMin] = useState(260);
  const [gap, setGap] = useState(16);
  const [n, setN] = useState(6);
  const [dir, setDir] = useState<'row' | 'column'>('row');
  const [justify, setJustify] = useState('flex-start');
  const [align, setAlign] = useState('stretch');
  const [wrap, setWrap] = useState(true);
  return (
    <div className="ap-stack">
      <h3>Responsive card grid</h3>
      <div className="ap-row">
        <NumberField label="Minimum card width" unit="px" value={min} onChange={setMin} min={80} max={600} slider />
        <NumberField label="Gap" unit="px" value={gap} onChange={setGap} min={0} max={64} />
        <NumberField label="Items in preview" value={n} onChange={setN} min={1} max={12} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(min(${min}px, 100%), 1fr))`, gap }}>
        {Array.from({ length: n }, (_, i) => (
          <div key={i} style={{ background: '#E8F1FB', border: '1px solid #0F5BA8', padding: 12, borderRadius: 6, minHeight: 60 }}>
            Card {i + 1}
          </div>
        ))}
      </div>
      <CodeBlock label="Grid CSS" code={gridCss({ minColumnPx: min, gapPx: gap })} />
      <h3>Flexbox</h3>
      <div className="ap-row">
        <Select label="Direction" value={dir} onChange={setDir} options={[{ value: 'row', label: 'Row' }, { value: 'column', label: 'Column' }]} />
        <Select label="Justify content" value={justify} onChange={setJustify} options={['flex-start', 'center', 'flex-end', 'space-between', 'space-around', 'space-evenly'].map((v) => ({ value: v, label: v }))} />
        <Select label="Align items" value={align} onChange={setAlign} options={['stretch', 'flex-start', 'center', 'flex-end', 'baseline'].map((v) => ({ value: v, label: v }))} />
        <Select label="Wrap" value={wrap ? 'wrap' : 'nowrap'} onChange={(v) => setWrap(v === 'wrap')} options={[{ value: 'wrap', label: 'Wrap' }, { value: 'nowrap', label: 'No wrap' }]} />
      </div>
      <div style={{ display: 'flex', flexDirection: dir, justifyContent: justify, alignItems: align, flexWrap: wrap ? 'wrap' : 'nowrap', gap, border: '1px dashed #757575', padding: 8, minHeight: 140 }}>
        {['Short', 'A longer item', 'Item three'].map((t, i) => (
          <div key={i} style={{ background: '#F1FAF1', border: '1px solid #0E700E', padding: 8, borderRadius: 4 }}>
            {t}
          </div>
        ))}
      </div>
      <Notice>Changing visual order with flex-direction: row-reverse or the order property does not change reading or keyboard order (WCAG 1.3.2, 2.4.3). Keep source order logical.</Notice>
      <CodeBlock label="Flex CSS" code={flexCss({ direction: dir, justify, align, wrap, gapPx: gap })} />
    </div>
  );
}

function BoxStyles() {
  const [x, setX] = useState(0);
  const [y, setY] = useState(4);
  const [blur, setBlur] = useState(12);
  const [spread, setSpread] = useState(0);
  const [shadow, setShadow] = useState('rgba(0,0,0,0.18)');
  const [radius, setRadius] = useState(8);
  const [g1, setG1] = useState('#145B43');
  const [g2, setG2] = useState('#0F5BA8');
  const [angle, setAngle] = useState(135);
  const [type, setType] = useState<'linear' | 'radial' | 'conic'>('linear');
  const sh = boxShadowCss([{ x, y, blur, spread, color: shadow }]);
  const br = borderRadiusCss(radius);
  const gr = gradientCss({ type, angle, stops: [{ color: g1, pos: 0 }, { color: g2, pos: 100 }] });
  const css = (s: string) => Object.fromEntries(s.split(';').filter(Boolean).map((d) => { const [k, ...v] = d.split(':'); return [k.trim().replace(/-([a-z])/g, (_, c) => c.toUpperCase()), v.join(':').trim()]; }));
  return (
    <div className="ap-two">
      <div className="ap-stack">
        <h3>Shadow &amp; radius</h3>
        <div className="ap-row">
          <NumberField label="X offset" unit="px" value={x} onChange={setX} min={-50} max={50} />
          <NumberField label="Y offset" unit="px" value={y} onChange={setY} min={-50} max={50} />
          <NumberField label="Blur" unit="px" value={blur} onChange={setBlur} min={0} max={100} />
          <NumberField label="Spread" unit="px" value={spread} onChange={setSpread} min={-50} max={50} />
          <ColorField label="Shadow colour" value={shadow} onChange={setShadow} />
          <NumberField label="Corner radius" unit="px" value={radius} onChange={setRadius} min={0} max={64} slider />
        </div>
        <div style={{ ...css(sh), ...css(br), padding: 24, background: '#fff', border: '1px solid #D1D1D1' }}>Card with shadow</div>
        <CodeBlock label="Shadow and radius CSS" code={`${sh}\n${br}`} />
        <Notice>Shadows are decorative. If the card edge is the only way to see the card boundary, add a border with at least 3:1 contrast (WCAG 2.1 SC 1.4.11).</Notice>
      </div>
      <div className="ap-stack">
        <h3>Gradient</h3>
        <div className="ap-row">
          <Select label="Type" value={type} onChange={setType} options={[{ value: 'linear', label: 'Linear' }, { value: 'radial', label: 'Radial' }, { value: 'conic', label: 'Conic' }]} />
          <ColorField label="Start" value={g1} onChange={setG1} />
          <ColorField label="End" value={g2} onChange={setG2} />
          <NumberField label="Angle" unit="°" value={angle} onChange={setAngle} min={0} max={360} />
        </div>
        <div style={{ ...css(gr), height: 140, borderRadius: 8 }} role="img" aria-label="Gradient preview" />
        <CodeBlock label="Gradient CSS" code={`background-color: ${g1}; /* fallback */\n${gr}`} />
        <Notice kind="warn">For text over a gradient, check contrast against both ends: use the Colour Lab with each end colour. Automated tools cannot reliably check gradients.</Notice>
      </div>
    </div>
  );
}

function SpacingBp() {
  const { config } = useApp();
  const [base, setBase] = useState(config.designSystem.spacingBasePx);
  const [min, setMin] = useState(768);
  const [max, setMax] = useState(1024);
  return (
    <div className="ap-two">
      <div>
        <h3>Spacing scale</h3>
        <NumberField label="Base unit" unit="px" value={base} onChange={setBase} min={1} max={16} />
        <table className="ap-data">
          <caption className="ap-sr">Spacing tokens</caption>
          <thead>
            <tr>
              <th scope="col">Token</th>
              <th scope="col">px</th>
              <th scope="col">rem</th>
              <th scope="col">Size</th>
            </tr>
          </thead>
          <tbody>
            {spacingScale(base).map((s) => (
              <tr key={s.token}>
                <td>--{s.token}</td>
                <td>{s.px}</td>
                <td>{s.rem}</td>
                <td>
                  <span aria-hidden="true" style={{ display: 'inline-block', height: 10, width: s.px, background: '#0F6CBD' }} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <CodeBlock label="Spacing CSS" code={`:root {\n${spacingScale(base).map((s) => `  --${s.token}: ${s.rem}rem;`).join('\n')}\n}`} />
      </div>
      <div>
        <h3>Media query</h3>
        <div className="ap-row">
          <NumberField label="From width" unit="px" value={min} onChange={setMin} />
          <NumberField label="Up to width" unit="px" value={max} onChange={setMax} />
        </div>
        <CodeBlock label="Media query" code={mediaQuery(min, max)} />
        <p className="ap-muted">Breakpoints are in em so they respond to the user's text size. Your organization's breakpoints: {config.designSystem.breakpointsPx.join(', ')}px.</p>
        <h4>Standard test viewports</h4>
        <ul>
          {STANDARD_VIEWPORTS.map((v) => (
            <li key={v.width}>
              {v.name}: {v.width}×{v.height}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
