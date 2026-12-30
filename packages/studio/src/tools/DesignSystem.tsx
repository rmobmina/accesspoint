import { contrastMatrix, isValidColor, toCssVariables, typeScale } from '@accesspoint/core';
import { useState } from 'react';
import { useApp, type OrgConfig } from '../config';
import { download } from '../storage';
import { Checkbox, CodeBlock, Notice, PassFail, Swatch, ToolHeader } from '../ui';

export default function DesignSystem() {
  const { config, setConfig } = useApp();
  const ds = config.designSystem;
  const [draft, setDraft] = useState(JSON.stringify(config, null, 2));
  const [err, setErr] = useState('');
  const m = ds.colors.every((c) => isValidColor(c.hex)) ? contrastMatrix(ds.colors.map((c) => c.hex)) : null;
  const tokens = Object.fromEntries(ds.colors.map((c) => [c.name, c.hex]));
  const apply = () => {
    try {
      const parsed = JSON.parse(draft) as OrgConfig;
      setConfig(parsed);
      setErr('');
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  return (
    <>
      <ToolHeader
        title="Design System"
        what="Your organization's approved colours, safe colour pairings, fonts, spacing and image standards, loaded from the AccessPoint configuration file."
        how="Administrators: edit the configuration JSON below, test it here, download it, and upload it to the SharePoint library the web part points to. Everyone sees the change on their next page load; no redeployment needed."
        limits="Organizational standards are separate from WCAG. Breaking a design standard is not an accessibility failure unless it also fails a WCAG criterion."
      />
      <section aria-labelledby="ds-colors">
        <h3 id="ds-colors">Approved colours</h3>
        <div className="ap-swatches">
          {ds.colors.map((c) => (
            <div key={c.name}>
              <Swatch color={c.hex} />
              <strong>{c.name}</strong>
              <div className="ap-muted">
                {c.hex}
                {c.role ? ` · ${c.role}` : ''}
              </div>
            </div>
          ))}
        </div>
        <Checkbox label="Strict mode (builders only offer approved colours)" checked={ds.strictMode} onChange={(v) => setConfig({ ...config, designSystem: { ...ds, strictMode: v } })} hint="this session only; set it in the config file to make it permanent" />
      </section>
      {m && (
        <section aria-labelledby="ds-pairs">
          <h3 id="ds-pairs">Safe text pairings (AA normal text, 4.5:1)</h3>
          <ul>
            {m.flatMap((row, i) =>
              row
                .filter((cell, j) => i !== j && cell.aaNormal)
                .map((cell) => (
                  <li key={cell.fg + cell.bg}>
                    <span style={{ background: cell.bg, color: cell.fg, padding: '2px 8px', fontWeight: 600 }}>Sample</span> {ds.colors[i].name} text on {ds.colors.find((c) => c.hex.toUpperCase() === cell.bg)?.name ?? cell.bg} — {cell.ratioDisplay} <PassFail passed />
                  </li>
                )),
            )}
          </ul>
          {ds.approvedPairs.length > 0 && (
            <>
              <h4>Pairs listed in your configuration</h4>
              <ul>
                {ds.approvedPairs.map((p, i) => {
                  const cell = contrastMatrix([p.fg, p.bg])[0][1];
                  return (
                    <li key={i}>
                      {p.fg} on {p.bg}: {cell.ratioDisplay} <PassFail passed={cell.aaNormal}>{cell.aaNormal ? 'Passes 4.5:1' : 'Fails 4.5:1: only use for large text or decoration'}</PassFail>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </section>
      )}
      <section aria-labelledby="ds-type">
        <h3 id="ds-type">Typography</h3>
        <p>Fonts: {ds.fonts.join(' · ')}</p>
        <ul>
          {typeScale(ds.typeScale.basePx, ds.typeScale.ratio, ds.typeScale.lineHeight).map((s) => (
            <li key={s.name}>
              {s.name}: {s.px}px ({s.rem}rem), line height {s.lineHeight}
            </li>
          ))}
        </ul>
        <p>
          Spacing base {ds.spacingBasePx}px · radii {ds.radiiPx.join(', ')}px · icon sizes {ds.iconSizesPx.join(', ')}px · breakpoints {ds.breakpointsPx.join(', ')}px
        </p>
        <p>
          Images: banners {ds.image.bannerRatio}, cards {ds.image.cardRatio}, max {ds.image.maxUploadKb} KB, preferred {ds.image.preferredFormat}
        </p>
      </section>
      <CodeBlock label="Design tokens (CSS)" filename="design-tokens.css" code={toCssVariables(tokens)} />
      <section aria-labelledby="ds-admin">
        <h3 id="ds-admin">Administrator: edit configuration</h3>
        <Notice>Changes here only affect this browser tab until you download the file and upload it to SharePoint (see docs/ADMIN-GUIDE.md).</Notice>
        <div className="ap-field">
          <label htmlFor="ds-json">Configuration JSON</label>
          <textarea id="ds-json" value={draft} onChange={(e) => setDraft(e.target.value)} rows={18} />
        </div>
        {err && <Notice kind="error">Invalid JSON: {err}</Notice>}
        <div className="ap-row">
          <button type="button" className="ap-btn" onClick={apply}>
            Try it in this tab
          </button>
          <button type="button" className="ap-btn ap-secondary" onClick={() => download('accesspoint.config.json', draft, 'application/json')}>
            Download accesspoint.config.json
          </button>
        </div>
      </section>
    </>
  );
}
