/**
 * WCAG success-criteria registry (A/AA for 2.0, 2.1, 2.2 plus selected AAA) with AODA notes.
 * Source: https://www.w3.org/TR/WCAG22/ and O. Reg. 191/11 s.14.
 * `automation`: how much of the criterion automated tools can verify.
 */
import type { Conformance, WcagVersion } from './contrast.js';

export type Principle = 'Perceivable' | 'Operable' | 'Understandable' | 'Robust';
export type Automation = 'full' | 'partial' | 'manual';

export interface Criterion {
  id: string;
  name: string;
  level: Conformance;
  /** WCAG version that introduced it. */
  since: WcagVersion;
  /** Removed in this version (4.1.1 Parsing was removed in 2.2). */
  removedIn?: WcagVersion;
  principle: Principle;
  automation: Automation;
  /** AODA/IASR note, e.g. exemption. */
  aoda?: string;
  url: string;
}

const P = (id: string): Principle => (['Perceivable', 'Operable', 'Understandable', 'Robust'] as Principle[])[parseInt(id[0], 10) - 1];
const slugs: Record<string, string> = {};
const c = (id: string, name: string, level: Conformance, since: WcagVersion, automation: Automation, extra: Partial<Criterion> = {}): Criterion => ({
  id,
  name,
  level,
  since,
  principle: P(id),
  automation,
  url: `https://www.w3.org/WAI/WCAG22/Understanding/${slugs[id] ?? name.toLowerCase().replace(/\(|\)|,/g, '').replace(/[^a-z0-9]+/g, '-').replace(/-$/, '')}`,
  ...extra,
});

export const CRITERIA: Criterion[] = [
  c('1.1.1', 'Non-text Content', 'A', '2.0', 'partial'),
  c('1.2.1', 'Audio-only and Video-only (Prerecorded)', 'A', '2.0', 'manual'),
  c('1.2.2', 'Captions (Prerecorded)', 'A', '2.0', 'manual'),
  c('1.2.3', 'Audio Description or Media Alternative (Prerecorded)', 'A', '2.0', 'manual'),
  c('1.2.4', 'Captions (Live)', 'AA', '2.0', 'manual', { aoda: 'Exempt under IASR s.14(4).' }),
  c('1.2.5', 'Audio Description (Prerecorded)', 'AA', '2.0', 'manual', { aoda: 'Exempt under IASR s.14(4).' }),
  c('1.3.1', 'Info and Relationships', 'A', '2.0', 'partial'),
  c('1.3.2', 'Meaningful Sequence', 'A', '2.0', 'manual'),
  c('1.3.3', 'Sensory Characteristics', 'A', '2.0', 'manual'),
  c('1.3.4', 'Orientation', 'AA', '2.1', 'partial'),
  c('1.3.5', 'Identify Input Purpose', 'AA', '2.1', 'partial'),
  c('1.4.1', 'Use of Color', 'A', '2.0', 'manual'),
  c('1.4.2', 'Audio Control', 'A', '2.0', 'partial'),
  c('1.4.3', 'Contrast (Minimum)', 'AA', '2.0', 'partial'),
  c('1.4.4', 'Resize Text', 'AA', '2.0', 'partial'),
  c('1.4.5', 'Images of Text', 'AA', '2.0', 'manual'),
  c('1.4.6', 'Contrast (Enhanced)', 'AAA', '2.0', 'partial'),
  c('1.4.8', 'Visual Presentation', 'AAA', '2.0', 'manual'),
  c('1.4.10', 'Reflow', 'AA', '2.1', 'partial'),
  c('1.4.11', 'Non-text Contrast', 'AA', '2.1', 'partial'),
  c('1.4.12', 'Text Spacing', 'AA', '2.1', 'partial'),
  c('1.4.13', 'Content on Hover or Focus', 'AA', '2.1', 'manual'),
  c('2.1.1', 'Keyboard', 'A', '2.0', 'partial'),
  c('2.1.2', 'No Keyboard Trap', 'A', '2.0', 'partial'),
  c('2.1.4', 'Character Key Shortcuts', 'A', '2.1', 'manual'),
  c('2.2.1', 'Timing Adjustable', 'A', '2.0', 'partial'),
  c('2.2.2', 'Pause, Stop, Hide', 'A', '2.0', 'partial'),
  c('2.3.1', 'Three Flashes or Below Threshold', 'A', '2.0', 'manual'),
  c('2.4.1', 'Bypass Blocks', 'A', '2.0', 'partial'),
  c('2.4.2', 'Page Titled', 'A', '2.0', 'partial'),
  c('2.4.3', 'Focus Order', 'A', '2.0', 'manual'),
  c('2.4.4', 'Link Purpose (In Context)', 'A', '2.0', 'partial'),
  c('2.4.5', 'Multiple Ways', 'AA', '2.0', 'manual'),
  c('2.4.6', 'Headings and Labels', 'AA', '2.0', 'manual'),
  c('2.4.7', 'Focus Visible', 'AA', '2.0', 'partial'),
  c('2.4.9', 'Link Purpose (Link Only)', 'AAA', '2.0', 'partial'),
  c('2.4.10', 'Section Headings', 'AAA', '2.0', 'manual'),
  c('2.4.11', 'Focus Not Obscured (Minimum)', 'AA', '2.2', 'partial'),
  c('2.5.1', 'Pointer Gestures', 'A', '2.1', 'manual'),
  c('2.5.2', 'Pointer Cancellation', 'A', '2.1', 'manual'),
  c('2.5.3', 'Label in Name', 'A', '2.1', 'partial'),
  c('2.5.4', 'Motion Actuation', 'A', '2.1', 'manual'),
  c('2.5.5', 'Target Size (Enhanced)', 'AAA', '2.1', 'partial'),
  c('2.5.7', 'Dragging Movements', 'AA', '2.2', 'manual'),
  c('2.5.8', 'Target Size (Minimum)', 'AA', '2.2', 'partial'),
  c('3.1.1', 'Language of Page', 'A', '2.0', 'full'),
  c('3.1.2', 'Language of Parts', 'AA', '2.0', 'manual'),
  c('3.2.1', 'On Focus', 'A', '2.0', 'manual'),
  c('3.2.2', 'On Input', 'A', '2.0', 'manual'),
  c('3.2.3', 'Consistent Navigation', 'AA', '2.0', 'partial'),
  c('3.2.4', 'Consistent Identification', 'AA', '2.0', 'manual'),
  c('3.2.6', 'Consistent Help', 'A', '2.2', 'manual'),
  c('3.3.1', 'Error Identification', 'A', '2.0', 'manual'),
  c('3.3.2', 'Labels or Instructions', 'A', '2.0', 'partial'),
  c('3.3.3', 'Error Suggestion', 'AA', '2.0', 'manual'),
  c('3.3.4', 'Error Prevention (Legal, Financial, Data)', 'AA', '2.0', 'manual'),
  c('3.3.7', 'Redundant Entry', 'A', '2.2', 'manual'),
  c('3.3.8', 'Accessible Authentication (Minimum)', 'AA', '2.2', 'manual'),
  c('4.1.1', 'Parsing', 'A', '2.0', 'partial', { removedIn: '2.2' }),
  c('4.1.2', 'Name, Role, Value', 'A', '2.0', 'partial'),
  c('4.1.3', 'Status Messages', 'AA', '2.1', 'partial'),
];

const ORDER: WcagVersion[] = ['2.0', '2.1', '2.2'];
const LEVELS: Conformance[] = ['A', 'AA', 'AAA'];

/**
 * Criteria that apply to a version/level target.
 * `aoda: true` removes the IASR-exempt criteria (1.2.4, 1.2.5).
 */
export function criteriaFor(version: WcagVersion, level: Conformance, opts: { aoda?: boolean } = {}): Criterion[] {
  const vi = ORDER.indexOf(version);
  const li = LEVELS.indexOf(level);
  return CRITERIA.filter(
    (x) =>
      ORDER.indexOf(x.since) <= vi &&
      (!x.removedIn || ORDER.indexOf(x.removedIn) > vi) &&
      LEVELS.indexOf(x.level) <= li &&
      !(opts.aoda && x.aoda?.startsWith('Exempt')),
  );
}

export function getCriterion(id: string): Criterion | undefined {
  return CRITERIA.find((x) => x.id === id);
}

/** axe-core tags look like "wcag143" or "wcag1410". Returns "1.4.3" / "1.4.10". */
export function criterionFromAxeTag(tag: string): string | null {
  const m = tag.match(/^wcag(\d)(\d)(\d{1,2})$/);
  return m ? `${m[1]}.${m[2]}.${m[3]}` : null;
}

/** axe-core runOnly tags for a target. */
export function axeTagsFor(version: WcagVersion, level: Conformance): string[] {
  const tags: string[] = [];
  const levels = LEVELS.slice(0, LEVELS.indexOf(level) + 1).map((l) => l.toLowerCase());
  for (const v of ORDER.slice(0, ORDER.indexOf(version) + 1)) {
    const vv = v.replace('.', '');
    for (const l of levels) tags.push(vv === '20' ? `wcag2${l}` : `wcag${vv}${l}`);
  }
  return tags;
}
