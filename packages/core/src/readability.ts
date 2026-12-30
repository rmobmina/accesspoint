/**
 * Readability and plain-language helpers. Heuristic: results are guidance for writers,
 * not WCAG pass/fail (WCAG 3.1.5 Reading Level is AAA and not required by AODA).
 */

export function countSyllables(word: string): number {
  let w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return 0;
  if (w.length <= 3) return 1;
  w = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  const m = w.match(/[aeiouy]{1,2}/g);
  return Math.max(1, m ? m.length : 1);
}

export function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"'(])/)
    .map((s) => s.trim())
    .filter((s) => /[a-z0-9]/i.test(s));
}

export const words = (text: string) => text.match(/[A-Za-z0-9'’-]+/g) ?? [];

export interface ReadabilityReport {
  words: number;
  sentences: number;
  characters: number;
  charactersNoSpaces: number;
  paragraphs: number;
  syllables: number;
  avgWordsPerSentence: number;
  avgSyllablesPerWord: number;
  fleschReadingEase: number;
  fleschKincaidGrade: number;
  readingTimeMinutes: number;
  interpretation: string;
}

/** Reading speed of 238 wpm (Brysbaert, 2019 meta-analysis for silent reading of non-fiction). */
export function readability(text: string, wpm = 238): ReadabilityReport {
  const w = words(text);
  const sentences = Math.max(1, splitSentences(text).length);
  const syl = w.reduce((n, x) => n + countSyllables(x), 0);
  const nw = Math.max(1, w.length);
  const fre = 206.835 - 1.015 * (nw / sentences) - 84.6 * (syl / nw);
  const fk = 0.39 * (nw / sentences) + 11.8 * (syl / nw) - 15.59;
  const r1 = (n: number) => Math.round(n * 10) / 10;
  const interp =
    fre >= 80 ? 'Easy: suitable for most readers.' : fre >= 60 ? 'Plain English: suitable for most audiences.' : fre >= 50 ? 'Fairly difficult.' : fre >= 30 ? 'Difficult: consider simplifying.' : 'Very difficult: simplify for a general audience.';
  return {
    words: w.length,
    sentences: w.length ? sentences : 0,
    characters: text.length,
    charactersNoSpaces: text.replace(/\s/g, '').length,
    paragraphs: text.split(/\n\s*\n/).filter((p) => p.trim()).length,
    syllables: syl,
    avgWordsPerSentence: r1(nw / sentences),
    avgSyllablesPerWord: r1(syl / nw),
    fleschReadingEase: r1(fre),
    fleschKincaidGrade: r1(fk),
    readingTimeMinutes: Math.round((w.length / wpm) * 10) / 10,
    interpretation: w.length ? interp : 'No text.',
  };
}

/** Wordy phrases and suggested plain alternatives. Extend from organizational config. */
export const DEFAULT_PLAIN_LANGUAGE: Record<string, string> = {
  utilize: 'use',
  utilise: 'use',
  leverage: 'use',
  facilitate: 'help',
  commence: 'start',
  terminate: 'end',
  'in order to': 'to',
  'prior to': 'before',
  'subsequent to': 'after',
  'in the event that': 'if',
  'at this point in time': 'now',
  'due to the fact that': 'because',
  'with regard to': 'about',
  'in accordance with': 'under',
  endeavour: 'try',
  ascertain: 'find out',
  approximately: 'about',
  sufficient: 'enough',
  'a number of': 'some',
  'is able to': 'can',
};

export interface PlainLanguageIssue {
  type: 'long-sentence' | 'wordy-phrase' | 'passive-voice' | 'complex-word' | 'all-caps';
  text: string;
  suggestion: string;
  sentenceIndex: number;
}

export function plainLanguageCheck(text: string, opts: { maxSentenceWords?: number; phrases?: Record<string, string> } = {}): PlainLanguageIssue[] {
  const max = opts.maxSentenceWords ?? 25;
  const phrases = { ...DEFAULT_PLAIN_LANGUAGE, ...(opts.phrases ?? {}) };
  const out: PlainLanguageIssue[] = [];
  splitSentences(text).forEach((s, i) => {
    const w = words(s);
    if (w.length > max) out.push({ type: 'long-sentence', text: s, suggestion: `This sentence has ${w.length} words. Aim for ${max} or fewer.`, sentenceIndex: i });
    for (const [p, alt] of Object.entries(phrases)) {
      const re = new RegExp(`\\b${p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      const m = s.match(re);
      if (m) out.push({ type: 'wordy-phrase', text: m[0], suggestion: `Consider "${alt}".`, sentenceIndex: i });
    }
    const pv = s.match(/\b(?:am|is|are|was|were|be|been|being)\s+(?:\w+ly\s+)?(\w+(?:ed|en))\b/i);
    if (pv) out.push({ type: 'passive-voice', text: pv[0], suggestion: 'Possible passive voice. Consider saying who does the action.', sentenceIndex: i });
    for (const word of w) {
      if (word.length > 4 && word === word.toUpperCase() && /[A-Z]{5,}/.test(word))
        out.push({ type: 'all-caps', text: word, suggestion: 'Long all-caps words are harder to read and may be spelled out by screen readers. Use sentence case, or expand acronyms on first use.', sentenceIndex: i });
    }
  });
  return out;
}

const MINOR_WORDS = new Set(['a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'in', 'nor', 'of', 'on', 'or', 'so', 'the', 'to', 'up', 'yet', 'with']);

export const textTransforms = {
  upper: (s: string) => s.toUpperCase(),
  lower: (s: string) => s.toLowerCase(),
  sentence: (s: string) => s.toLowerCase().replace(/(^\s*\w|[.!?]\s+\w)/g, (m) => m.toUpperCase()),
  title: (s: string) =>
    s
      .toLowerCase()
      .split(/(\s+)/)
      .map((w, i, arr) => (i !== 0 && i !== arr.length - 1 && MINOR_WORDS.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
      .join(''),
  slug: (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
  camel: (s: string) => s.toLowerCase().replace(/[^a-z0-9]+(.)/g, (_, c) => c.toUpperCase()),
};
