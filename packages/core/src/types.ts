/**
 * Shared result model used by every AccessPoint engine (Design Studio, Markdown linter, auditor).
 * See docs/SPEC.md §3 (statuses) and §31 (finding categories).
 */

/** The six statuses from the spec. Always render with icon + text, never colour alone. */
export type Status =
  | 'passed'
  | 'failed'
  | 'manual-review'
  | 'not-applicable'
  | 'unable-to-test'
  | 'not-scanned';

/** What kind of rule produced the finding. Keep these separate in every UI and report. */
export type Category =
  | 'aoda' // AODA / IASR regulatory requirement
  | 'wcag' // WCAG success criterion
  | 'organizational' // organizational design standard
  | 'quality' // general website quality (broken links, inconsistent cards, ...)
  | 'syntax'; // Markdown / HTML / CSS syntax problem

/**
 * requirement: a failure means a WCAG/AODA requirement is not met.
 * best-practice: advisory; never presented as a compliance failure.
 */
export type Level = 'requirement' | 'best-practice';

/** confirmed: deterministic evidence. suspected: heuristic; a human should confirm. */
export type Certainty = 'confirmed' | 'suspected';

export type Severity = 'critical' | 'serious' | 'moderate' | 'minor';

export interface Finding {
  ruleId: string;
  status: Status;
  category: Category;
  level: Level;
  certainty: Certainty;
  severity: Severity;
  /** WCAG success criteria numbers, e.g. ["1.4.3"]. */
  wcag: string[];
  message: string;
  /** 1-based source line, only when the source is actually known. Never invented. */
  line?: number;
  snippet?: string;
  suggestion?: string;
  /** Free-form structured evidence (measurements, calculations). */
  evidence?: Record<string, unknown>;
}

export const STATUS_LABEL: Record<Status, string> = {
  passed: 'Passed',
  failed: 'Failed',
  'manual-review': 'Manual review required',
  'not-applicable': 'Not applicable',
  'unable-to-test': 'Unable to test',
  'not-scanned': 'Not scanned',
};

/** Text glyphs paired with labels so status never relies on colour alone. */
export const STATUS_ICON: Record<Status, string> = {
  passed: '✓',
  failed: '✕',
  'manual-review': '⚑',
  'not-applicable': '–',
  'unable-to-test': '?',
  'not-scanned': '○',
};
