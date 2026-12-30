/**
 * WCAG/AODA checklist with manual-review tracking. A criterion is only "Passed" when a named reviewer
 * records it; automated results alone never close a criterion that needs manual verification.
 */
import { criteriaFor, toCsv, type Conformance, type Principle, type WcagVersion } from '@accesspoint/core';
import { useState } from 'react';
import { useApp } from '../config';
import { download, getLocal, setLocal } from '../storage';
import { Checkbox, Notice, Select, StatusBadge, TextField, ToolHeader } from '../ui';

type Result = 'not-tested' | 'passed' | 'failed' | 'not-applicable';
interface Review {
  result: Result;
  notes: string;
  reviewer: string;
  date: string;
}

const HOW: Record<string, string> = {
  '1.1.1': 'Check every image: is the alt text accurate and meaningful? Decorative images should have empty alt text.',
  '1.2.2': 'Play each pre-recorded video with sound. Are there accurate captions for all speech and important sounds?',
  '1.3.1': 'Check that headings, lists and tables use real markup (the Markdown Playground outline helps).',
  '1.3.2': 'Read the page in DOM order (e.g. with a screen reader). Does it still make sense?',
  '1.3.3': 'Look for instructions like "click the green button" or "see the box on the right". Add text that does not rely on shape, colour or position.',
  '1.4.1': 'Is any information shown only by colour (e.g. red = overdue)? Use the Simulator in greyscale mode.',
  '1.4.3': 'The Site Auditor measures this automatically. Manually check text over images and gradients.',
  '1.4.4': 'Zoom the browser to 200%. Is all text visible, with nothing cut off or overlapping?',
  '2.1.1': 'Unplug the mouse. Can you reach and operate everything with Tab, Enter, Space and the arrow keys?',
  '2.1.2': 'Tab through the page, including embedded content. Can you always tab away?',
  '2.4.1': 'Is there a way to skip repeated navigation (skip link or landmarks/headings)?',
  '2.4.2': 'Does the browser tab title describe the page?',
  '2.4.3': 'Tab through: is the focus order logical?',
  '2.4.4': 'Read each link with its sentence. Is the destination clear?',
  '2.4.6': 'Do headings and form labels describe their content?',
  '2.4.7': 'Tab through: can you always see where focus is?',
  '3.1.1': 'Is the page language set correctly (SharePoint site language)?',
  '3.1.2': 'Are passages in another language (e.g. French) marked with lang?',
  '3.2.3': 'Is navigation in the same order on every page?',
  '3.3.2': 'Do all form fields have visible labels or instructions?',
  '4.1.2': 'Use a screen reader or the browser accessibility inspector: do custom controls announce their name, role and state?',
};

export default function Checklist() {
  const { config, user } = useApp();
  const [version, setVersion] = useState<WcagVersion>(config.compliance.wcagVersion);
  const [level, setLevel] = useState<Conformance>(config.compliance.level);
  const [aoda, setAoda] = useState(config.compliance.aoda);
  const [subject, setSubject] = useState(getLocal('checklist:subject', ''));
  const [filter, setFilter] = useState<'all' | Result | 'manual'>('all');
  const key = `checklist:${subject.trim().toLowerCase() || 'default'}`;
  const [reviews, setReviews] = useState<Record<string, Review>>(getLocal(key, {}));
  const [reviewer, setReviewer] = useState(user?.displayName ?? getLocal('checklist:reviewer', ''));
  const crit = criteriaFor(version, level, { aoda });
  const save = (id: string, patch: Partial<Review>) => {
    const cur = reviews[id] ?? { result: 'not-tested', notes: '', reviewer: '', date: '' };
    const next = { ...reviews, [id]: { ...cur, ...patch, reviewer: reviewer || cur.reviewer, date: new Date().toISOString().slice(0, 10) } };
    setReviews(next);
    setLocal(key, next);
    setLocal('checklist:reviewer', reviewer);
  };
  const switchSubject = (s: string) => {
    setSubject(s);
    setLocal('checklist:subject', s);
    setReviews(getLocal(`checklist:${s.trim().toLowerCase() || 'default'}`, {}));
  };
  const statusOf = (id: string) => {
    const r = reviews[id]?.result ?? 'not-tested';
    return r === 'not-tested' ? 'manual-review' : r;
  };
  const counts = crit.reduce((acc, c) => ((acc[statusOf(c.id)] = (acc[statusOf(c.id)] ?? 0) + 1), acc), {} as Record<string, number>);
  const shown = crit.filter((c) => filter === 'all' || (filter === 'manual' ? c.automation === 'manual' : (reviews[c.id]?.result ?? 'not-tested') === filter));
  const principles: Principle[] = ['Perceivable', 'Operable', 'Understandable', 'Robust'];
  const exportCsv = () =>
    download(
      `accesspoint-checklist-${(subject || 'page').replace(/[^a-z0-9]+/gi, '-').slice(0, 40)}.csv`,
      toCsv(
        crit.map((c) => ({
          criterion: c.id,
          name: c.name,
          level: c.level,
          wcag_version: c.since,
          automation: c.automation,
          aoda_note: c.aoda ?? '',
          result: reviews[c.id]?.result ?? 'not-tested',
          reviewer: reviews[c.id]?.reviewer ?? '',
          date: reviews[c.id]?.date ?? '',
          notes: reviews[c.id]?.notes ?? '',
        })),
      ),
      'text/csv',
    );
  return (
    <>
      <ToolHeader
        title="WCAG / AODA Checklist"
        what="Every success criterion for your target, with how to test it and a place to record manual results with reviewer, date and notes."
        how="Enter the page or site you are reviewing. Results are saved in this browser per page; export CSV to share or archive them."
        limits="A criterion is only marked Passed when a person records it. Automated scans cannot prove conformance on their own."
      />
      <div className="ap-row">
        <TextField label="Page or site being reviewed" value={subject} onChange={switchSubject} width={360} placeholder="https://…/SitePages/Home.aspx" />
        <TextField label="Reviewer" value={reviewer} onChange={setReviewer} />
        <Select label="WCAG version" value={version} onChange={setVersion} options={[{ value: '2.0', label: '2.0' }, { value: '2.1', label: '2.1' }, { value: '2.2', label: '2.2' }]} />
        <Select label="Level" value={level} onChange={setLevel} options={[{ value: 'A', label: 'A' }, { value: 'AA', label: 'AA' }, { value: 'AAA', label: 'AAA (selected criteria)' }]} />
        <Checkbox label="Apply AODA exemptions" checked={aoda} onChange={setAoda} hint="1.2.4, 1.2.5" />
      </div>
      <p role="status">
        {crit.length} criteria: <StatusBadge status="passed">{counts.passed ?? 0} passed</StatusBadge> <StatusBadge status="failed">{counts.failed ?? 0} failed</StatusBadge>{' '}
        <StatusBadge status="manual-review">{counts['manual-review'] ?? 0} awaiting review</StatusBadge> <StatusBadge status="not-applicable">{counts['not-applicable'] ?? 0} not applicable</StatusBadge>
      </p>
      <div className="ap-row" style={{ marginBottom: 12 }}>
        <Select
          label="Show"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: 'All criteria' },
            { value: 'not-tested', label: 'Not yet reviewed' },
            { value: 'failed', label: 'Failed' },
            { value: 'passed', label: 'Passed' },
            { value: 'not-applicable', label: 'Not applicable' },
            { value: 'manual', label: 'Manual-only criteria' },
          ]}
        />
        <button type="button" className="ap-btn ap-secondary" onClick={exportCsv}>
          Export CSV
        </button>
      </div>
      {!reviewer && <Notice kind="warn">Enter a reviewer name so results are attributable.</Notice>}
      {principles.map((p) => {
        const items = shown.filter((c) => c.principle === p);
        if (!items.length) return null;
        return (
          <section key={p} aria-labelledby={`cl-${p}`}>
            <h3 id={`cl-${p}`}>{p}</h3>
            {items.map((c) => {
              const r = reviews[c.id];
              return (
                <details key={c.id} className="ap-finding">
                  <summary>
                    <StatusBadge status={statusOf(c.id) as never} />
                    <strong>
                      {c.id} {c.name}
                    </strong>
                    <span className="ap-muted">
                      Level {c.level} · WCAG {c.since} · {c.automation === 'full' ? 'Automatable' : c.automation === 'partial' ? 'Partly automatable' : 'Manual only'}
                      {c.aoda ? ` · ${c.aoda}` : ''}
                    </span>
                  </summary>
                  <div className="ap-stack" style={{ marginTop: 8 }}>
                    <p style={{ margin: 0 }}>
                      <strong>How to test: </strong>
                      {HOW[c.id] ?? 'Follow the W3C Understanding document for test steps and examples.'} <a href={c.url}>Understanding {c.id}</a>
                    </p>
                    <div className="ap-row">
                      <Select
                        label={`Result for ${c.id}`}
                        value={r?.result ?? 'not-tested'}
                        onChange={(v) => save(c.id, { result: v as Result })}
                        options={[
                          { value: 'not-tested', label: 'Not yet reviewed' },
                          { value: 'passed', label: 'Passed' },
                          { value: 'failed', label: 'Failed' },
                          { value: 'not-applicable', label: 'Not applicable' },
                        ]}
                      />
                      <TextField label={`Notes / evidence for ${c.id}`} value={r?.notes ?? ''} onChange={(v) => save(c.id, { notes: v })} width={420} />
                    </div>
                    {r?.reviewer && (
                      <p className="ap-muted" style={{ margin: 0 }}>
                        Last recorded by {r.reviewer} on {r.date}.
                      </p>
                    )}
                  </div>
                </details>
              );
            })}
          </section>
        );
      })}
    </>
  );
}
