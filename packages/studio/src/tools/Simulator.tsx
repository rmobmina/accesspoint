import { TEXT_SPACING_CSS, cvdFeColorMatrix, createMarkdownRenderer, type CvdType } from '@accesspoint/core';
import { useState } from 'react';
import { useApp } from '../config';
import { Preview } from '../preview';
import { sanitizeHtml } from '../sanitize';
import { getLocal } from '../storage';
import { Checkbox, Notice, NumberField, Select, TextArea, ToolHeader } from '../ui';

const DEFAULT = `<section style="background:#145B43;color:#fff;padding:20px;border-radius:8px">
  <h2 style="color:inherit;margin:0 0 8px">Financial Management</h2>
  <p style="margin:0">Explore financial policies, tools and resources.</p>
</section>
<p>Status: <span style="color:#D13438">●</span> Overdue &nbsp; <span style="color:#107C10">●</span> On track</p>
<p><a href="#">Read more</a></p>`;

const FILTER_SVG = (Object.keys({ protanopia: 1, deuteranopia: 1, tritanopia: 1, achromatopsia: 1 }) as CvdType[])
  .map((t) => `<filter id="ap-sim-${t}" color-interpolation-filters="linearRGB"><feColorMatrix type="matrix" values="${cvdFeColorMatrix(t)}"/></filter>`)
  .join('');

export default function Simulator() {
  const { config } = useApp();
  const [src, setSrc] = useState(DEFAULT);
  const [cvd, setCvd] = useState<'none' | CvdType>('none');
  const [blur, setBlur] = useState(0);
  const [contrast, setContrast] = useState(100);
  const [zoom, setZoom] = useState(1);
  const [spacing, setSpacing] = useState(false);
  const [width, setWidth] = useState(768);
  const [dark, setDark] = useState(false);
  const [motion, setMotion] = useState(false);
  const [forced, setForced] = useState(false);
  const html = sanitizeHtml(/^\s*</.test(src) ? src : createMarkdownRenderer(config.renderer.allowHtml).render(src), { allowStyleTag: true }).html;
  const filter = [cvd !== 'none' ? `url(#ap-sim-${cvd})` : '', blur ? `blur(${blur}px)` : '', contrast !== 100 ? `contrast(${contrast}%)` : '', dark ? 'invert(1) hue-rotate(180deg)' : ''].filter(Boolean).join(' ') || undefined;
  const extra = [
    spacing ? TEXT_SPACING_CSS : '',
    motion ? '*{animation:none!important;transition:none!important;scroll-behavior:auto!important}' : '',
    forced ? '*{background:#000!important;color:#FFF!important;border-color:#FFF!important;background-image:none!important;box-shadow:none!important} a{color:#FF0!important} img{filter:grayscale(1) contrast(1.2)}' : '',
  ].join('\n');
  return (
    <>
      <ToolHeader
        title="Accessibility Simulator"
        what="Preview content the way it might look to people with different vision, or with larger text, wider spacing, a narrow screen or a high-contrast theme."
        how="Paste HTML or Markdown, or use content from the Markdown Playground. Turn simulations on and off and compare."
        limits="These are educational approximations. Passing a simulation does not prove WCAG compliance. The high-contrast option only approximates Windows forced-colours mode. Test with real assistive technology and with people with disabilities."
      />
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: FILTER_SVG }} />
      <div className="ap-two">
        <div className="ap-stack">
          <TextArea label="Content (HTML or Markdown)" value={src} onChange={setSrc} rows={12} />
          <button type="button" className="ap-btn ap-secondary" onClick={() => setSrc(getLocal('playground:md', DEFAULT))}>
            Use content from the Markdown Playground
          </button>
          <Select
            label="Colour vision"
            value={cvd}
            onChange={setCvd}
            options={[
              { value: 'none', label: 'Typical' },
              { value: 'protanopia', label: 'Protanopia (red-blind)' },
              { value: 'deuteranopia', label: 'Deuteranopia (green-blind)' },
              { value: 'tritanopia', label: 'Tritanopia (blue-blind)' },
              { value: 'achromatopsia', label: 'Achromatopsia (greyscale)' },
            ]}
          />
          <div className="ap-row">
            <NumberField label="Blur (low vision)" unit="px" value={blur} onChange={setBlur} min={0} max={8} step={0.5} slider />
            <NumberField label="Contrast" unit="%" value={contrast} onChange={setContrast} min={20} max={100} slider />
          </div>
          <div className="ap-row">
            <Select label="Zoom" value={String(zoom)} onChange={(v) => setZoom(Number(v))} options={[1, 1.5, 2, 4].map((z) => ({ value: String(z), label: `${z * 100}%` }))} />
            <Select label="Viewport width" value={String(width)} onChange={(v) => setWidth(Number(v))} options={[320, 375, 768, 1024, 1280].map((w) => ({ value: String(w), label: `${w}px` }))} />
          </div>
          <Checkbox label="WCAG text spacing (SC 1.4.12)" checked={spacing} onChange={setSpacing} />
          <Checkbox label="Dark mode (inverted approximation)" checked={dark} onChange={setDark} />
          <Checkbox label="High-contrast approximation" checked={forced} onChange={setForced} />
          <Checkbox label="Reduce motion" checked={motion} onChange={setMotion} />
        </div>
        <div className="ap-stack">
          <Preview title="Simulated preview" html={html} extraCss={extra} filter={filter} zoom={zoom} width={width} />
          {cvd !== 'none' && <Notice>Is any information conveyed only by colour (e.g. red/green dots)? If so, add text or a pattern (WCAG 1.4.1).</Notice>}
          {zoom >= 2 && <Notice>At {zoom * 100}% zoom, is all text visible, with nothing overlapping or cut off (WCAG 1.4.4){zoom === 4 ? ' and no horizontal scrolling at 320 CSS px (WCAG 2.1 1.4.10)' : ''}?</Notice>}
          <h3>Keyboard check (do this on the real page)</h3>
          <ol>
            <li>
              Press <span className="ap-kbd">Tab</span> repeatedly. Can you see where focus is every time?
            </li>
            <li>Does focus move in a logical order? Does it ever get stuck?</li>
            <li>
              Can you open and use every menu, tab and button with <span className="ap-kbd">Enter</span>, <span className="ap-kbd">Space</span> and the arrow keys?
            </li>
            <li>
              Does <span className="ap-kbd">Esc</span> close pop-ups and return focus to where you were?
            </li>
          </ol>
        </div>
      </div>
    </>
  );
}
