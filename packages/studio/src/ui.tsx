/** Shared accessible UI primitives. Native controls first; every slider has a number input, every colour picker a text input. */
import { STATUS_ICON, STATUS_LABEL, isValidColor, parseColor, toHex, type Finding, type Status } from '@accesspoint/core';
import React, { useId, useRef, useState, type ReactNode } from 'react';
import { copyText, download } from './storage';
import { useApp } from './config';

export function ToolHeader({ title, what, how, limits }: { title: string; what: string; how?: string; limits?: string }) {
  return (
    <header style={{ marginBottom: 16 }}>
      <h2 tabIndex={-1} data-tool-heading>
        {title}
      </h2>
      <p className="ap-lead">{what}</p>
      {(how || limits) && (
        <details>
          <summary>How to use this tool and its limitations</summary>
          {how && <p>{how}</p>}
          {limits && (
            <p>
              <strong>Limitations: </strong>
              {limits}
            </p>
          )}
        </details>
      )}
    </header>
  );
}

export function Field({ label, hint, error, children, id }: { label: string; hint?: string; error?: string; children: (ids: { id: string; describedBy?: string }) => ReactNode; id?: string }) {
  const auto = useId();
  const fid = id ?? auto;
  const hintId = hint ? `${fid}-hint` : undefined;
  const errId = error ? `${fid}-err` : undefined;
  const describedBy = [hintId, errId].filter(Boolean).join(' ') || undefined;
  return (
    <div className="ap-field">
      <label htmlFor={fid}>{label}</label>
      {hint && (
        <span id={hintId} className="ap-hint">
          {hint}
        </span>
      )}
      {children({ id: fid, describedBy })}
      {error && (
        <span id={errId} className="ap-error" role="alert">
          ✕ {error}
        </span>
      )}
    </div>
  );
}

export function TextField(p: { label: string; value: string; onChange: (v: string) => void; hint?: string; error?: string; type?: string; placeholder?: string; width?: number | string; autoComplete?: string }) {
  return (
    <Field label={p.label} hint={p.hint} error={p.error}>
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

export function TextArea(p: { label: string; value: string; onChange: (v: string) => void; hint?: string; rows?: number; spellCheck?: boolean; mono?: boolean }) {
  return (
    <Field label={p.label} hint={p.hint}>
      {({ id, describedBy }) => (
        <textarea
          id={id}
          value={p.value}
          rows={p.rows ?? 10}
          aria-describedby={describedBy}
          spellCheck={p.spellCheck ?? false}
          style={p.mono === false ? { fontFamily: 'inherit', fontSize: '1rem' } : undefined}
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
        <span className="ap-row" style={{ gap: 8, alignItems: 'center' }}>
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
    <Field label={p.label} hint={p.hint ?? 'HEX, rgb() or hsl()'} error={invalid ? 'Not a valid colour.' : undefined}>
      {({ id, describedBy }) => (
        <span className="ap-colorfield">
          <input
            id={id}
            type="text"
            value={shown}
            aria-describedby={describedBy}
            aria-invalid={invalid || undefined}
            onChange={(e) => {
              setText(e.target.value);
              const c = parseColor(e.target.value);
              if (c) p.onChange(c.a < 1 ? toHex(c, true) : toHex(c));
            }}
            onBlur={() => setText(null)}
          />
          <input type="color" aria-label={`${p.label} picker`} value={pickerValue} onChange={(e) => (setText(null), p.onChange(e.target.value.toUpperCase()))} />
        </span>
      )}
    </Field>
  );
}

export function Select<T extends string>(p: { label: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; hint?: string }) {
  return (
    <Field label={p.label} hint={p.hint}>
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
      <label htmlFor={id}>{p.label}</label>
      {p.hint && (
        <span id={`${id}-h`} className="ap-muted">
          ({p.hint})
        </span>
      )}
    </div>
  );
}

export function RadioGroup<T extends string>(p: { legend: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  const name = useId();
  return (
    <fieldset>
      <legend>{p.legend}</legend>
      <div className="ap-row" style={{ gap: 16 }}>
        {p.options.map((o) => (
          <label key={o.value} className="ap-check">
            <input type="radio" name={name} value={o.value} checked={p.value === o.value} onChange={() => p.onChange(o.value)} />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** WAI-ARIA tabs with arrow-key navigation (automatic activation). */
export function Tabs({ tabs, label, initial }: { tabs: { id: string; label: string; content: () => ReactNode }[]; label: string; initial?: string }) {
  const [active, setActive] = useState(initial && tabs.some((t) => t.id === initial) ? initial : tabs[0].id);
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
      refs.current[tabs[n].id]?.focus();
    }
  };
  const cur = tabs.find((t) => t.id === active)!;
  return (
    <div className="ap-tabs">
      <div role="tablist" aria-label={label}>
        {tabs.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => {
              refs.current[t.id] = el;
            }}
            role="tab"
            id={`${base}-tab-${t.id}`}
            aria-selected={t.id === active}
            aria-controls={`${base}-panel-${t.id}`}
            tabIndex={t.id === active ? 0 : -1}
            onClick={() => setActive(t.id)}
            onKeyDown={(e) => onKey(e, i)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${base}-panel-${cur.id}`} aria-labelledby={`${base}-tab-${cur.id}`} tabIndex={0}>
        {cur.content()}
      </div>
    </div>
  );
}

export function CopyButton({ text, label = 'Copy', small }: { text: string; label?: string; small?: boolean }) {
  const { announce } = useApp();
  return (
    <button
      type="button"
      className={`ap-btn ap-secondary${small ? ' ap-small' : ''}`}
      onClick={async () => announce((await copyText(text)) ? 'Copied to clipboard.' : 'Copy failed. Select the text and copy it manually.')}
    >
      {label}
    </button>
  );
}

export function DownloadButton({ filename, content, type, label }: { filename: string; content: () => string | Blob; type?: string; label?: string }) {
  return (
    <button type="button" className="ap-btn ap-secondary" onClick={() => download(filename, content(), type)}>
      {label ?? `Download ${filename.split('.').pop()?.toUpperCase()}`}
    </button>
  );
}

export function CodeBlock({ code, label, filename }: { code: string; label: string; filename?: string }) {
  return (
    <div className="ap-code">
      <div className="ap-codebar">
        <h4 style={{ margin: 0 }}>{label}</h4>
        <span className="ap-row" style={{ gap: 6 }}>
          <CopyButton text={code} label={`Copy ${label}`} small />
          {filename && <DownloadButton filename={filename} content={() => code} label="Download" />}
        </span>
      </div>
      <pre tabIndex={0} aria-label={label}>
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function StatusBadge({ status, children }: { status: Status; children?: ReactNode }) {
  return (
    <span className={`ap-badge ${status}`}>
      <span aria-hidden="true">{STATUS_ICON[status]}</span>
      {children ?? STATUS_LABEL[status]}
    </span>
  );
}

export function PassFail({ passed, children }: { passed: boolean; children?: ReactNode }) {
  return <StatusBadge status={passed ? 'passed' : 'failed'}>{children}</StatusBadge>;
}

export function Notice({ kind = 'info', children, title }: { kind?: 'info' | 'warn' | 'error' | 'ok'; children: ReactNode; title?: string }) {
  return (
    <div className={`ap-notice ${kind}`} role={kind === 'error' ? 'alert' : undefined}>
      {title && <strong>{title} </strong>}
      {children}
    </div>
  );
}

const CATEGORY_LABEL: Record<string, string> = { aoda: 'AODA', wcag: 'WCAG', organizational: 'Organizational standard', quality: 'Website quality', syntax: 'Syntax' };

export function FindingList({ findings, empty }: { findings: Finding[]; empty?: string }) {
  if (!findings.length) return <Notice kind="ok">{empty ?? 'No issues found by the automated checks. Manual review may still be required.'}</Notice>;
  const order: Record<string, number> = { failed: 0, 'manual-review': 1, 'unable-to-test': 2, passed: 3, 'not-applicable': 4, 'not-scanned': 5 };
  const sorted = [...findings].sort((a, b) => order[a.status] - order[b.status] || (a.line ?? 0) - (b.line ?? 0));
  return (
    <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
      {sorted.map((f, i) => (
        <li key={i}>
          <details className="ap-finding">
            <summary>
              <StatusBadge status={f.status}>{f.level === 'best-practice' && f.status === 'failed' ? 'Recommendation' : undefined}</StatusBadge>
              <span>{f.message}</span>
            </summary>
            <dl style={{ display: 'grid', gridTemplateColumns: 'max-content 1fr', gap: '2px 12px', margin: '8px 0 0' }}>
              <dt>Category</dt>
              <dd style={{ margin: 0 }}>
                {CATEGORY_LABEL[f.category]} · {f.level === 'requirement' ? 'Requirement' : 'Best practice'} · {f.certainty === 'confirmed' ? 'Confirmed' : 'Suspected: please verify'}
              </dd>
              {f.wcag.length > 0 && (
                <>
                  <dt>WCAG</dt>
                  <dd style={{ margin: 0 }}>{f.wcag.join(', ')}</dd>
                </>
              )}
              {f.line && (
                <>
                  <dt>Line</dt>
                  <dd style={{ margin: 0 }}>{f.line}</dd>
                </>
              )}
              {f.snippet && (
                <>
                  <dt>Source</dt>
                  <dd style={{ margin: 0 }}>
                    <code>{f.snippet}</code>
                  </dd>
                </>
              )}
              {f.suggestion && (
                <>
                  <dt>Suggested fix</dt>
                  <dd style={{ margin: 0 }}>
                    <code>{f.suggestion}</code> <CopyButton text={f.suggestion} small label="Copy fix" />
                  </dd>
                </>
              )}
            </dl>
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
