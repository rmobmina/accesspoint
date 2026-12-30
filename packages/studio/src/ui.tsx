/**
 * Shared accessible UI components. Native controls first; every slider has a number input and every
 * colour picker a text input. All styling comes from styles.ts (design tokens).
 */
import { STATUS_LABEL, isValidColor, parseColor, toHex, type Finding, type Status } from '@accesspoint/core';
import React, { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { copyText, download } from './storage';
import { useApp } from './config';
import { Icon, type IconName } from './icons';

/* ───────────────────────── Page header ───────────────────────── */

/**
 * Standard page header: breadcrumb, title, one-sentence description, actions, and a Help toggle.
 * Longer guidance (`how`, `limits`, `help`) lives in the collapsible help panel, not above the tool.
 */
export function ToolHeader({ title, what, how, limits, actions, help }: { title: string; what: string; how?: string; limits?: string; actions?: ReactNode; help?: ReactNode }) {
  const { section } = useApp();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const hasHelp = Boolean(how || limits || help);
  return (
    <>
      <header className="ap-pagehead">
        <div className="ap-pagehead-text">
          {section && section !== title && <div className="ap-crumb">{section}</div>}
          <h2 className="ap-pagetitle" tabIndex={-1} data-tool-heading>
            {title}
          </h2>
          <p className="ap-pagedesc">{what}</p>
        </div>
        <div className="ap-pagehead-actions">
          {actions}
          {hasHelp && (
            <button type="button" className="ap-btn ap-ghost" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(!open)}>
              <Icon name="help" /> Help
            </button>
          )}
        </div>
      </header>
      {hasHelp && open && (
        <div className="ap-helppanel" id={panelId} role="region" aria-label={`Help: ${title}`}>
          {how && (
            <section>
              <h3>How to use it</h3>
              <p>{how}</p>
            </section>
          )}
          {limits && (
            <section>
              <h3>Limitations</h3>
              <p>{limits}</p>
            </section>
          )}
          {help}
        </div>
      )}
    </>
  );
}

export function Section({ title, description, actions, children, id }: { title: string; description?: ReactNode; actions?: ReactNode; children: ReactNode; id?: string }) {
  const auto = useId();
  const hid = id ?? `${auto}-h`;
  return (
    <section className="ap-section" aria-labelledby={hid}>
      <div className="ap-section-head">
        <div>
          <h3 id={hid}>{title}</h3>
          {description && <p>{description}</p>}
        </div>
        {actions && <div className="ap-actions">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

export function Disclosure({ summary, children, open, className }: { summary: ReactNode; children: ReactNode; open?: boolean; className?: string }) {
  return (
    <details className={`ap-disclosure${className ? ` ${className}` : ''}`} open={open}>
      <summary>{summary}</summary>
      <div className="ap-disclosure-body">{children}</div>
    </details>
  );
}

/* ───────────────────────── Form fields ───────────────────────── */

export function Field({ label, hint, error, children, id, className }: { label: string; hint?: string; error?: string; children: (ids: { id: string; describedBy?: string }) => ReactNode; id?: string; className?: string }) {
  const auto = useId();
  const fid = id ?? auto;
  const hintId = hint ? `${fid}-hint` : undefined;
  const errId = error ? `${fid}-err` : undefined;
  const describedBy = [hintId, errId].filter(Boolean).join(' ') || undefined;
  return (
    <div className={`ap-field${className ? ` ${className}` : ''}`}>
      <label htmlFor={fid}>{label}</label>
      {hint && (
        <span id={hintId} className="ap-hint">
          {hint}
        </span>
      )}
      {children({ id: fid, describedBy })}
      {error && (
        <span id={errId} className="ap-error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}

export function TextField(p: { label: string; value: string; onChange: (v: string) => void; hint?: string; error?: string; type?: string; placeholder?: string; width?: number | string; autoComplete?: string; className?: string }) {
  return (
    <Field label={p.label} hint={p.hint} error={p.error} className={p.className}>
      {({ id, describedBy }) => (
        <input
          id={id}
          type={p.type ?? 'text'}
          value={p.value}
          placeholder={p.placeholder}
          aria-describedby={describedBy}
          aria-invalid={p.error ? true : undefined}
          autoComplete={p.autoComplete ?? 'off'}
          style={{ width: p.width }}
          onChange={(e) => p.onChange(e.target.value)}
        />
      )}
    </Field>
  );
}

export function TextArea(p: { label: string; value: string; onChange: (v: string) => void; hint?: string; rows?: number; spellCheck?: boolean; mono?: boolean; error?: string }) {
  return (
    <Field label={p.label} hint={p.hint} error={p.error}>
      {({ id, describedBy }) => (
        <textarea
          id={id}
          value={p.value}
          rows={p.rows ?? 10}
          aria-describedby={describedBy}
          aria-invalid={p.error ? true : undefined}
          spellCheck={p.spellCheck ?? false}
          style={p.mono === false ? { fontFamily: 'inherit', fontSize: 'var(--ap-fs-md)' } : undefined}
          onChange={(e) => p.onChange(e.target.value)}
        />
      )}
    </Field>
  );
}

/** Number input with an optional companion slider. Both are labelled; the slider is never the only way in. */
export function NumberField(p: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; unit?: string; slider?: boolean; hint?: string; width?: number }) {
  const [raw, setRaw] = useState<string | null>(null);
  const err = raw !== null && (raw.trim() === '' || !Number.isFinite(Number(raw))) ? 'Enter a number.' : undefined;
  return (
    <Field label={p.unit ? `${p.label} (${p.unit})` : p.label} hint={p.hint} error={err}>
      {({ id, describedBy }) => (
        <span className="ap-row center tight" style={{ flexWrap: 'nowrap' }}>
          <input
            id={id}
            type="number"
            inputMode="decimal"
            value={raw ?? String(p.value)}
            min={p.min}
            max={p.max}
            step={p.step ?? 1}
            aria-describedby={describedBy}
            aria-invalid={err ? true : undefined}
            style={{ width: p.width ?? 96 }}
            onChange={(e) => {
              setRaw(e.target.value);
              const n = Number(e.target.value);
              if (e.target.value.trim() !== '' && Number.isFinite(n)) p.onChange(n);
            }}
            onBlur={() => setRaw(null)}
          />
          {p.slider && p.min !== undefined && p.max !== undefined && (
            <input type="range" aria-label={`${p.label} slider`} min={p.min} max={p.max} step={p.step ?? 1} value={p.value} onChange={(e) => p.onChange(Number(e.target.value))} />
          )}
        </span>
      )}
    </Field>
  );
}

/** Colour input: text (HEX/RGB/HSL accepted) + native picker. Invalid text is reported, not silently dropped. */
export function ColorField(p: { label: string; value: string; onChange: (v: string) => void; hint?: string }) {
  const [text, setText] = useState<string | null>(null);
  const shown = text ?? p.value;
  const invalid = text !== null && !isValidColor(text);
  const pickerValue = (() => {
    const c = parseColor(p.value);
    return c ? toHex(c).toLowerCase() : '#000000';
  })();
  return (
    <Field label={p.label} hint={p.hint} error={invalid ? 'Not a valid colour. Use HEX, rgb() or hsl().' : undefined}>
      {({ id, describedBy }) => (
        <span className="ap-colorfield">
          <input type="color" aria-label={`${p.label} picker`} value={pickerValue} onChange={(e) => (setText(null), p.onChange(e.target.value.toUpperCase()))} />
          <input
            id={id}
            type="text"
            value={shown}
            aria-describedby={describedBy}
            aria-invalid={invalid || undefined}
            spellCheck={false}
            onChange={(e) => {
              setText(e.target.value);
              const c = parseColor(e.target.value);
              if (c) p.onChange(c.a < 1 ? toHex(c, true) : toHex(c));
            }}
            onBlur={() => setText(null)}
          />
        </span>
      )}
    </Field>
  );
}

export function Select<T extends string>(p: { label: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; hint?: string; className?: string }) {
  return (
    <Field label={p.label} hint={p.hint} className={p.className}>
      {({ id, describedBy }) => (
        <select id={id} value={p.value} aria-describedby={describedBy} onChange={(e) => p.onChange(e.target.value as T)}>
          {p.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

export function Checkbox(p: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  const id = useId();
  return (
    <div className="ap-check">
      <input id={id} type="checkbox" checked={p.checked} onChange={(e) => p.onChange(e.target.checked)} aria-describedby={p.hint ? `${id}-h` : undefined} />
      <span>
        <label htmlFor={id}>{p.label}</label>
        {p.hint && (
          <span id={`${id}-h`} className="ap-muted">
            {p.hint}
          </span>
        )}
      </span>
    </div>
  );
}

/**
 * Radio group. `variant`:
 *  - "segmented" (default): compact segmented control for 2–4 short options
 *  - "cards": larger choices with an optional description
 *  - "list": plain vertical radios
 */
export function RadioGroup<T extends string>(p: { legend: string; value: T; onChange: (v: T) => void; options: { value: T; label: string; description?: string }[]; variant?: 'segmented' | 'cards' | 'list'; hideLegend?: boolean }) {
  const name = useId();
  const variant = p.variant ?? (p.options.some((o) => o.description) ? 'cards' : 'segmented');
  return (
    <fieldset className="ap-field">
      <legend className={p.hideLegend ? 'ap-sr' : undefined}>{p.legend}</legend>
      {variant === 'segmented' ? (
        <div className="ap-seg">
          {p.options.map((o) => (
            <label key={o.value}>
              <input type="radio" name={name} value={o.value} checked={p.value === o.value} onChange={() => p.onChange(o.value)} />
              {o.label}
            </label>
          ))}
        </div>
      ) : variant === 'cards' ? (
        <div className="ap-choices">
          {p.options.map((o) => (
            <label key={o.value} className="ap-choice">
              <input type="radio" name={name} value={o.value} checked={p.value === o.value} onChange={() => p.onChange(o.value)} />
              <span>
                <strong>{o.label}</strong>
                {o.description && <span className="ap-muted">{o.description}</span>}
              </span>
            </label>
          ))}
        </div>
      ) : (
        <div className="ap-checks">
          {p.options.map((o) => (
            <label key={o.value} className="ap-check">
              <input type="radio" name={name} value={o.value} checked={p.value === o.value} onChange={() => p.onChange(o.value)} />
              <span>{o.label}</span>
            </label>
          ))}
        </div>
      )}
    </fieldset>
  );
}

/* ───────────────────────── Tabs ───────────────────────── */

/** WAI-ARIA tabs with arrow-key navigation (automatic activation). One row; scrolls horizontally when it overflows. */
export function Tabs({ tabs, label, initial, active: controlled, onChange }: { tabs: { id: string; label: string; count?: number; content: () => ReactNode }[]; label: string; initial?: string; active?: string; onChange?: (id: string) => void }) {
  const [own, setOwn] = useState(initial && tabs.some((t) => t.id === initial) ? initial : tabs[0].id);
  const active = controlled && tabs.some((t) => t.id === controlled) ? controlled : own;
  const setActive = (id: string) => (setOwn(id), onChange?.(id));
  const base = useId();
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const onKey = (e: React.KeyboardEvent, i: number) => {
    let n = -1;
    if (e.key === 'ArrowRight') n = (i + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') n = (i - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') n = 0;
    else if (e.key === 'End') n = tabs.length - 1;
    if (n >= 0) {
      e.preventDefault();
      setActive(tabs[n].id);
      const el = refs.current[tabs[n].id];
      el?.focus();
      el?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  };
  const cur = tabs.find((t) => t.id === active) ?? tabs[0];
  return (
    <div className="ap-tabs">
      <div role="tablist" aria-label={label}>
        {tabs.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => {
              refs.current[t.id] = el;
            }}
            type="button"
            role="tab"
            id={`${base}-tab-${t.id}`}
            aria-selected={t.id === cur.id}
            aria-controls={`${base}-panel-${t.id}`}
            tabIndex={t.id === cur.id ? 0 : -1}
            onClick={() => setActive(t.id)}
            onKeyDown={(e) => onKey(e, i)}
          >
            {t.label}
            {t.count !== undefined && <span className="ap-tabcount">{t.count}</span>}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${base}-panel-${cur.id}`} aria-labelledby={`${base}-tab-${cur.id}`} tabIndex={0}>
        {cur.content()}
      </div>
    </div>
  );
}

/* ───────────────────────── Actions ───────────────────────── */

export function CopyButton({ text, label = 'Copy', small, ghost }: { text: string; label?: string; small?: boolean; ghost?: boolean }) {
  const { announce } = useApp();
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setDone(false), 1500);
    return () => clearTimeout(t);
  }, [done]);
  return (
    <button
      type="button"
      className={`ap-btn ${ghost ? 'ap-ghost' : 'ap-secondary'}${small ? ' ap-small' : ''}`}
      onClick={async () => {
        const ok = await copyText(text);
        setDone(ok);
        announce(ok ? 'Copied to clipboard.' : 'Copy failed. Select the text and copy it manually.');
      }}
    >
      <Icon name={done ? 'check' : 'copy'} size="sm" />
      {done ? 'Copied' : label}
    </button>
  );
}

export function DownloadButton({ filename, content, type, label, small }: { filename: string; content: () => string | Blob; type?: string; label?: string; small?: boolean }) {
  return (
    <button type="button" className={`ap-btn ap-secondary${small ? ' ap-small' : ''}`} onClick={() => download(filename, content(), type)}>
      <Icon name="download" size="sm" />
      {label ?? `${filename.split('.').pop()?.toUpperCase()}`}
    </button>
  );
}

/** Simple disclosure menu (button + list of actions). Escape closes and returns focus. */
export function Menu({ label, icon, items, primary }: { label: string; icon?: IconName; items: { label: string; description?: string; onSelect: () => void }[]; primary?: boolean }) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    list.current?.querySelector('button')?.focus();
    const onDoc = (e: MouseEvent) => {
      if (!list.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);
  const onKey = (e: React.KeyboardEvent) => {
    const items = Array.from(list.current?.querySelectorAll('button') ?? []);
    const i = items.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'Escape') (setOpen(false), btn.current?.focus());
    else if (e.key === 'ArrowDown') (e.preventDefault(), items[(i + 1) % items.length]?.focus());
    else if (e.key === 'ArrowUp') (e.preventDefault(), items[(i - 1 + items.length) % items.length]?.focus());
  };
  return (
    <div className="ap-menu">
      <button ref={btn} type="button" className={`ap-btn${primary ? '' : ' ap-secondary'}`} aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        {icon && <Icon name={icon} size="sm" />}
        {label}
        <Icon name="chevronDown" size="sm" />
      </button>
      {open && (
        <ul className="ap-menu-list" id={id} onKeyDown={onKey}>
          {items.map((it) => (
            <li key={it.label}>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  btn.current?.focus();
                  it.onSelect();
                }}
              >
                <span>{it.label}</span>
                {it.description && <span className="ap-muted">{it.description}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function CodeBlock({ code, label, filename }: { code: string; label: string; filename?: string }) {
  return (
    <div className="ap-code">
      <div className="ap-codebar">
        <h4>{label}</h4>
        <span className="ap-actions">
          <CopyButton text={code} label="Copy" small />
          {filename && <DownloadButton filename={filename} content={() => code} label="Download" small />}
        </span>
      </div>
      <pre tabIndex={0} aria-label={label}>
        <code>{code}</code>
      </pre>
    </div>
  );
}

/* ───────────────────────── Status & feedback ───────────────────────── */

export function StatusBadge({ status, children }: { status: Status | 'info'; children?: ReactNode }) {
  return (
    <span className={`ap-badge ${status}`}>
      <span className="ap-dot" aria-hidden="true" />
      {children ?? (status === 'info' ? 'Info' : STATUS_LABEL[status])}
    </span>
  );
}

export function PassFail({ passed, children }: { passed: boolean; children?: ReactNode }) {
  return <StatusBadge status={passed ? 'passed' : 'failed'}>{children ?? (passed ? 'Pass' : 'Fail')}</StatusBadge>;
}

const NOTICE_ICON: Record<string, IconName> = { info: 'info', warn: 'warn', error: 'fail', ok: 'check' };
export function Notice({ kind = 'info', children, title, actions }: { kind?: 'info' | 'warn' | 'error' | 'ok'; children?: ReactNode; title?: string; actions?: ReactNode }) {
  return (
    <div className={`ap-notice ${kind}`} role={kind === 'error' ? 'alert' : undefined}>
      <Icon name={NOTICE_ICON[kind]} />
      <div className="ap-notice-body">
        {title && <strong>{title} </strong>}
        {children}
        {actions && <div className="ap-actions" style={{ marginTop: 8 }}>{actions}</div>}
      </div>
    </div>
  );
}

export function EmptyState({ icon = 'info', title, children, actions }: { icon?: IconName; title: string; children?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="ap-empty">
      <Icon name={icon} />
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {actions && <div className="ap-actions" style={{ justifyContent: 'center' }}>{actions}</div>}
    </div>
  );
}

/* ───────────────────────── Data display ───────────────────────── */

export interface MetricDef {
  label: string;
  value: ReactNode;
  of?: ReactNode;
  note?: ReactNode;
  tone?: 'error' | 'warn';
}
export function Metrics({ items, label }: { items: MetricDef[]; label?: string }) {
  return (
    <dl className="ap-metrics" aria-label={label}>
      {items.map((m) => (
        <div className={`ap-metric${m.tone ? ` tone-${m.tone}` : ''}`} key={m.label}>
          <dt>{m.label}</dt>
          <dd>
            {m.value}
            {m.of !== undefined && <span className="ap-metric-of"> / {m.of}</span>}
            {m.note && <div className="ap-metric-note">{m.note}</div>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export type SegTone = 'ok' | 'fail' | 'warn' | 'neutral' | 'info' | 'critical' | 'serious' | 'moderate' | 'minor';
const SWATCH: Record<SegTone, string> = { ok: '#2E9E5B', fail: '#B42318', warn: '#D98E04', neutral: '#A9B0BC', info: '#175CD3', critical: '#B42318', serious: '#D9480F', moderate: '#C4870B', minor: '#A9B0BC' };

/** Stacked horizontal bar with a text legend of exact values (the legend IS the text alternative). */
export function StackedBar({ segments, label }: { segments: { label: string; value: number; tone: SegTone }[]; label: string }) {
  const total = segments.reduce((n, s) => n + s.value, 0);
  return (
    <figure style={{ margin: 0 }}>
      <div className="ap-bar" role="img" aria-label={`${label}: ${segments.map((s) => `${s.label} ${s.value}`).join(', ')} (total ${total})`}>
        {total > 0 && segments.filter((s) => s.value > 0).map((s) => <span key={s.label} className={`s-${s.tone}`} style={{ width: `${(s.value / total) * 100}%` }} />)}
      </div>
      <figcaption>
        <ul className="ap-legend">
          {segments.map((s) => (
            <li key={s.label}>
              <span className="sw" style={{ background: SWATCH[s.tone] }} aria-hidden="true" />
              {s.label} <strong>{s.value}</strong>
            </li>
          ))}
        </ul>
      </figcaption>
    </figure>
  );
}

/** Ranked horizontal bars. Exact values are always printed. */
export function HBars({ rows, label, tone }: { rows: { label: ReactNode; value: number; key?: string }[]; label: string; tone?: 'error' | 'warn' | 'accent' }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="ap-muted">No data.</p>;
  return (
    <ul className="ap-hbars" aria-label={label}>
      {rows.map((r, i) => (
        <li key={r.key ?? i}>
          <span className="lbl">{r.label}</span>
          <span className="track" aria-hidden="true">
            {r.value > 0 && <span className={`fill${tone ? ` tone-${tone}` : ''}`} style={{ width: `${(r.value / max) * 100}%`, display: 'block' }} />}
          </span>
          <span className="val">{r.value}</span>
        </li>
      ))}
    </ul>
  );
}

export function ProgressBar({ value, max, label }: { value?: number; max?: number; label: string }) {
  const known = value !== undefined && max !== undefined && max > 0;
  return (
    <div
      className={`ap-progress${known ? '' : ' indeterminate'}`}
      role="progressbar"
      aria-label={label}
      aria-valuemin={known ? 0 : undefined}
      aria-valuemax={known ? max : undefined}
      aria-valuenow={known ? value : undefined}
    >
      <span style={known ? { width: `${Math.min(100, (value! / max!) * 100)}%` } : undefined} />
    </div>
  );
}

export function KeyValue({ items }: { items: [ReactNode, ReactNode][] }) {
  return (
    <dl className="ap-kv">
      {items.map(([k, v], i) => (
        <React.Fragment key={i}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </React.Fragment>
      ))}
    </dl>
  );
}

const CATEGORY_LABEL: Record<string, string> = { aoda: 'AODA', wcag: 'WCAG', organizational: 'Organizational standard', quality: 'Website quality', syntax: 'Syntax' };

export function FindingList({ findings, empty }: { findings: Finding[]; empty?: string }) {
  if (!findings.length) return <Notice kind="ok">{empty ?? 'No issues found by the automated checks. Manual review may still be required.'}</Notice>;
  const order: Record<string, number> = { failed: 0, 'manual-review': 1, 'unable-to-test': 2, passed: 3, 'not-applicable': 4, 'not-scanned': 5 };
  const sorted = [...findings].sort((a, b) => order[a.status] - order[b.status] || (a.line ?? 0) - (b.line ?? 0));
  return (
    <ul className="ap-findings">
      {sorted.map((f, i) => (
        <li key={i}>
          <details className="ap-finding">
            <summary>
              <StatusBadge status={f.status}>{f.level === 'best-practice' && f.status === 'failed' ? 'Recommendation' : undefined}</StatusBadge>
              <span className="ap-finding-msg">
                {f.message}
                <span className="ap-finding-meta" style={{ display: 'block' }}>
                  {[f.wcag.length ? `WCAG ${f.wcag.join(', ')}` : CATEGORY_LABEL[f.category], f.line ? `Line ${f.line}` : null].filter(Boolean).join(' · ')}
                </span>
              </span>
            </summary>
            <div className="ap-finding-body">
              <KeyValue
                items={[
                  ['Type', `${CATEGORY_LABEL[f.category]} · ${f.level === 'requirement' ? 'Requirement' : 'Best practice'} · ${f.certainty === 'confirmed' ? 'Confirmed' : 'Suspected, please verify'}`],
                  ...(f.snippet ? ([['Source', <code key="s">{f.snippet}</code>]] as [ReactNode, ReactNode][]) : []),
                  ...(f.suggestion
                    ? ([
                        [
                          'Suggested fix',
                          <span key="f" className="ap-stack tight">
                            <code>{f.suggestion}</code>
                            <span>
                              <CopyButton text={f.suggestion} small label="Copy fix" />
                            </span>
                          </span>,
                        ],
                      ] as [ReactNode, ReactNode][])
                    : []),
                ]}
              />
            </div>
          </details>
        </li>
      ))}
    </ul>
  );
}

export function Swatch({ color, text }: { color: string; text?: string }) {
  const c = parseColor(color);
  if (!c) return null;
  const lum = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  return (
    <div className="ap-swatch" style={{ background: color, color: lum > 140 ? '#000' : '#fff' }}>
      {text ?? toHex(c)}
    </div>
  );
}

export function FileInput({ label, accept, onFiles, multiple, hint }: { label: string; accept?: string; onFiles: (f: File[]) => void; multiple?: boolean; hint?: string }) {
  return (
    <Field label={label} hint={hint ?? 'Files stay on this computer. Nothing is uploaded.'}>
      {({ id, describedBy }) => <input id={id} type="file" accept={accept} multiple={multiple} aria-describedby={describedBy} onChange={(e) => onFiles(Array.from(e.target.files ?? []))} />}
    </Field>
  );
}
