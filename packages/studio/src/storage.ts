/**
 * Local browser storage for NON-SENSITIVE preferences and explicitly saved work only.
 * Everything lives under one prefix so "Clear my local data" can remove it all.
 */
const PREFIX = 'accesspoint:';

export function getLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function setLocal(key: string, value: unknown): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* storage disabled or full: the app keeps working without persistence */
  }
}

export function clearLocalData(): number {
  let n = 0;
  try {
    for (const k of Object.keys(localStorage)) {
      if (k.startsWith(PREFIX)) {
        localStorage.removeItem(k);
        n++;
      }
    }
  } catch {
    /* ignore */
  }
  return n;
}

/** Trigger a local download of generated content. Nothing is uploaded anywhere. */
export function download(filename: string, content: string | Blob, type = 'text/plain'): void {
  const blob = typeof content === 'string' ? new Blob([content], { type }) : content;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback for browsers/iframes that block the async clipboard API.
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

/** Read a local file the user picked, with a size limit. */
export function readFileAsText(file: File, maxBytes = 2_000_000): Promise<string> {
  if (file.size > maxBytes) return Promise.reject(new Error(`File is larger than ${Math.round(maxBytes / 1024)} KB.`));
  return file.text();
}
