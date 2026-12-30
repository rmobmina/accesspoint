/** Local image tools: all processing uses <canvas> in this browser. Nothing is uploaded. */
import { detectRatio, parseColor, toHex } from '@accesspoint/core';
import QRCode from 'qrcode';
import { useEffect, useRef, useState } from 'react';
import { useApp } from '../config';
import { sanitizeSvg } from '../sanitize';
import { download } from '../storage';
import { Checkbox, CodeBlock, ColorField, CopyButton, FileInput, Notice, NumberField, Select, Swatch, Tabs, TextArea, TextField, ToolHeader } from '../ui';

const MAX_BYTES = 25 * 1024 * 1024;
const MAX_PIXELS = 40_000_000;

export default function ImageWorkshop() {
  return (
    <>
      <ToolHeader
        title="Image Workshop"
        what="Resize, crop to a ratio, compress and convert images, pick exact colours, extract palettes, clean up SVGs and make QR codes, all on your own computer."
        how="Choose an image file. Your settings apply instantly and you can download the result."
        limits="Supports PNG, JPEG, WebP and GIF (first frame). Re-saving removes embedded metadata such as camera details and GPS location. Background removal only works on solid colours; there is no AI cut-out."
      />
      <Tabs
        label="Image tools"
        tabs={[
          { id: 'edit', label: 'Resize, crop & compress', content: () => <Editor /> },
          { id: 'batch', label: 'Batch resize', content: () => <Batch /> },
          { id: 'colours', label: 'Colour picker & palette', content: () => <Colours /> },
          { id: 'svg', label: 'SVG clean-up', content: () => <SvgTool /> },
          { id: 'qr', label: 'QR code', content: () => <Qr /> },
        ]}
      />
    </>
  );
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    if (file.size > MAX_BYTES) return reject(new Error('File is larger than 25 MB.'));
    if (!/^image\/(png|jpeg|webp|gif|bmp)$/.test(file.type)) return reject(new Error(`Unsupported file type "${file.type || 'unknown'}". Use PNG, JPEG, WebP or GIF. For SVG, use the SVG clean-up tab.`));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => (img.naturalWidth * img.naturalHeight > MAX_PIXELS ? reject(new Error('Image is too large to process safely (over 40 megapixels).')) : resolve(img));
    img.onerror = () => reject(new Error('The file could not be read as an image.'));
    img.src = url;
  });
}

const kb = (n: number) => `${(n / 1024).toFixed(1)} KB`;

function canvasToBlob(c: HTMLCanvasElement, type: string, quality: number): Promise<Blob> {
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Encoding failed (format may be unsupported in this browser).'))), type, quality));
}

interface EditOpts {
  width: number;
  height: number;
  crop: { ratioW: number; ratioH: number; x: number; y: number } | null;
  type: string;
  quality: number;
  background: string;
}

function render(img: HTMLImageElement, o: EditOpts): HTMLCanvasElement {
  let sx = 0,
    sy = 0,
    sw = img.naturalWidth,
    sh = img.naturalHeight;
  if (o.crop) {
    const target = o.crop.ratioW / o.crop.ratioH;
    if (sw / sh > target) {
      const nw = sh * target;
      sx = (sw - nw) * (o.crop.x / 100);
      sw = nw;
    } else {
      const nh = sw / target;
      sy = (sh - nh) * (o.crop.y / 100);
      sh = nh;
    }
  }
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(o.width));
  c.height = Math.max(1, Math.round(o.height));
  const ctx = c.getContext('2d')!;
  if (o.type === 'image/jpeg') {
    ctx.fillStyle = o.background; // JPEG has no transparency
    ctx.fillRect(0, 0, c.width, c.height);
  }
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
  return c;
}

function Editor() {
  const { config } = useApp();
  const [file, setFile] = useState<File | null>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [err, setErr] = useState('');
  const [width, setWidth] = useState(1200);
  const [lock, setLock] = useState(true);
  const [height, setHeight] = useState(675);
  const [cropOn, setCropOn] = useState(false);
  const [ratio, setRatio] = useState(config.designSystem.image.cardRatio);
  const [cx, setCx] = useState(50);
  const [cy, setCy] = useState(50);
  const [type, setType] = useState(config.designSystem.image.preferredFormat || 'image/webp');
  const [quality, setQuality] = useState(0.82);
  const [targetKb, setTargetKb] = useState(0);
  const [bg, setBg] = useState('#FFFFFF');
  const [out, setOut] = useState<{ url: string; blob: Blob; w: number; h: number; q: number } | null>(null);
  const [busy, setBusy] = useState(false);

  const [rw, rh] = ratio.split(':').map(Number);
  const effRatio = cropOn && rw > 0 && rh > 0 ? rw / rh : img ? img.naturalWidth / img.naturalHeight : 1;
  useEffect(() => {
    if (lock) setHeight(Math.round(width / effRatio));
  }, [width, effRatio, lock]);

  const onFiles = async (fs: File[]) => {
    setErr('');
    setOut(null);
    if (!fs[0]) return;
    try {
      const i = await loadImage(fs[0]);
      setFile(fs[0]);
      setImg(i);
      setWidth(i.naturalWidth);
      setHeight(i.naturalHeight);
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  const process = async () => {
    if (!img) return;
    setBusy(true);
    setErr('');
    try {
      const c = render(img, { width, height, crop: cropOn ? { ratioW: rw, ratioH: rh, x: cx, y: cy } : null, type, quality, background: bg });
      let q = quality;
      let blob = await canvasToBlob(c, type, q);
      if (targetKb > 0 && type !== 'image/png') {
        // Binary search quality to fit the size target.
        let lo = 0.05,
          hi = quality;
        for (let i = 0; i < 8 && blob.size > targetKb * 1024; i++) {
          q = (lo + hi) / 2;
          const b = await canvasToBlob(c, type, q);
          if (b.size > targetKb * 1024) hi = q;
          else lo = q;
          blob = b;
        }
        if (blob.size > targetKb * 1024) setErr(`Could not reach ${targetKb} KB at these dimensions. Reduce the width/height.`);
      }
      if (out) URL.revokeObjectURL(out.url);
      setOut({ url: URL.createObjectURL(blob), blob, w: c.width, h: c.height, q });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const ext = type.split('/')[1].replace('jpeg', 'jpg');
  return (
    <div className="ap-stack">
      <FileInput label="Choose an image" accept="image/png,image/jpeg,image/webp,image/gif" onFiles={onFiles} />
      {err && <Notice kind="error">{err}</Notice>}
      {img && file && (
        <>
          <p>
            <strong>{file.name}</strong>: {file.type}, {kb(file.size)}, {img.naturalWidth}×{img.naturalHeight}px (ratio {detectRatio(img.naturalWidth, img.naturalHeight).simplified}, closest {detectRatio(img.naturalWidth, img.naturalHeight).nearestCommon}).
            Last modified {new Date(file.lastModified).toLocaleDateString()}.
          </p>
          <div className="ap-row">
            <Checkbox label="Crop to aspect ratio" checked={cropOn} onChange={setCropOn} />
            {cropOn && (
              <>
                <TextField label="Ratio (W:H)" value={ratio} onChange={setRatio} width={90} error={rw > 0 && rh > 0 ? undefined : 'Use W:H, e.g. 16:9'} />
                <NumberField label="Horizontal position" unit="%" value={cx} onChange={setCx} min={0} max={100} slider />
                <NumberField label="Vertical position" unit="%" value={cy} onChange={setCy} min={0} max={100} slider />
              </>
            )}
          </div>
          <div className="ap-row">
            <NumberField label="Width" unit="px" value={width} onChange={setWidth} min={1} max={10000} />
            <NumberField label="Height" unit="px" value={height} onChange={(v) => (setLock(false), setHeight(v))} min={1} max={10000} />
            <Checkbox label="Keep proportions" checked={lock} onChange={setLock} />
          </div>
          <div className="ap-row">
            <Select label="Format" value={type} onChange={setType} options={[{ value: 'image/webp', label: 'WebP' }, { value: 'image/jpeg', label: 'JPEG' }, { value: 'image/png', label: 'PNG (lossless)' }]} />
            {type !== 'image/png' && <NumberField label="Quality" value={quality} onChange={setQuality} min={0.05} max={1} step={0.01} slider />}
            {type !== 'image/png' && <NumberField label="Target max size" unit="KB, 0 = off" value={targetKb} onChange={setTargetKb} min={0} />}
            {type === 'image/jpeg' && <ColorField label="Fill for transparent areas" value={bg} onChange={setBg} />}
          </div>
          <div>
            <button type="button" className="ap-btn" onClick={process} disabled={busy}>
              {busy ? 'Processing…' : 'Process image'}
            </button>
          </div>
          <div className="ap-two">
            <figure style={{ margin: 0 }}>
              <img className="ap-imgbox" src={img.src} alt={`Original: ${file.name}`} />
              <figcaption>
                Original: {img.naturalWidth}×{img.naturalHeight}, {kb(file.size)}
              </figcaption>
            </figure>
            {out && (
              <figure style={{ margin: 0 }} role="status">
                <img className="ap-imgbox" src={out.url} alt={`Processed: ${out.w} by ${out.h} pixels`} />
                <figcaption>
                  Result: {out.w}×{out.h}, {kb(out.blob.size)} ({Math.round((1 - out.blob.size / file.size) * 100)}% {out.blob.size < file.size ? 'smaller' : 'larger'})
                  {type !== 'image/png' && `, quality ${out.q.toFixed(2)}`}.
                  {out.blob.size > config.designSystem.image.maxUploadKb * 1024 && ` Over your organization's ${config.designSystem.image.maxUploadKb} KB guideline.`}
                </figcaption>
                <button type="button" className="ap-btn" onClick={() => download(file.name.replace(/\.[^.]+$/, '') + `-${out.w}x${out.h}.${ext}`, out.blob)}>
                  Download
                </button>
              </figure>
            )}
          </div>
          <Notice>Remember to add alternative text when you place the image in SharePoint, or mark it decorative if it adds no information.</Notice>
        </>
      )}
    </div>
  );
}

function Batch() {
  const [files, setFiles] = useState<File[]>([]);
  const [width, setWidth] = useState(1200);
  const [type, setType] = useState('image/webp');
  const [quality, setQuality] = useState(0.82);
  const [log, setLog] = useState<string[]>([]);
  const run = async () => {
    const lines: string[] = [];
    for (const f of files) {
      try {
        const img = await loadImage(f);
        const w = Math.min(width, img.naturalWidth);
        const h = Math.round(w / (img.naturalWidth / img.naturalHeight));
        const c = render(img, { width: w, height: h, crop: null, type, quality, background: '#FFFFFF' });
        const b = await canvasToBlob(c, type, quality);
        download(f.name.replace(/\.[^.]+$/, '') + `-${w}w.${type.split('/')[1].replace('jpeg', 'jpg')}`, b);
        lines.push(`✓ ${f.name}: ${img.naturalWidth}×${img.naturalHeight} → ${w}×${h}, ${kb(f.size)} → ${kb(b.size)}`);
      } catch (e) {
        lines.push(`✕ ${f.name}: ${(e as Error).message}`);
      }
      setLog([...lines]);
    }
  };
  return (
    <div className="ap-stack">
      <FileInput label="Choose images" accept="image/*" multiple onFiles={setFiles} />
      <div className="ap-row">
        <NumberField label="Maximum width" unit="px" value={width} onChange={setWidth} min={16} />
        <Select label="Format" value={type} onChange={setType} options={[{ value: 'image/webp', label: 'WebP' }, { value: 'image/jpeg', label: 'JPEG' }, { value: 'image/png', label: 'PNG' }]} />
        <NumberField label="Quality" value={quality} onChange={setQuality} min={0.05} max={1} step={0.01} />
      </div>
      <p className="ap-muted">Images are never enlarged. Each result downloads separately (your browser may ask to allow multiple downloads).</p>
      <div>
        <button type="button" className="ap-btn" disabled={!files.length} onClick={run}>
          Resize {files.length} image{files.length === 1 ? '' : 's'}
        </button>
      </div>
      {log.length > 0 && (
        <ul role="status" aria-live="polite">
          {log.map((l, i) => (
            <li key={i}>{l}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Simple k-means on sampled pixels for dominant colours. */
function extractPalette(img: HTMLImageElement, k = 6): { hex: string; share: number }[] {
  const c = document.createElement('canvas');
  const scale = Math.min(1, 160 / Math.max(img.naturalWidth, img.naturalHeight));
  c.width = Math.max(1, Math.round(img.naturalWidth * scale));
  c.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = c.getContext('2d')!;
  ctx.drawImage(img, 0, 0, c.width, c.height);
  const d = ctx.getImageData(0, 0, c.width, c.height).data;
  const px: number[][] = [];
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) px.push([d[i], d[i + 1], d[i + 2]]);
  if (!px.length) return [];
  let centers = Array.from({ length: k }, (_, i) => px[Math.floor(((i + 0.5) / k) * px.length)]);
  let assign = new Array(px.length).fill(0);
  for (let iter = 0; iter < 12; iter++) {
    assign = px.map((p) => {
      let best = 0,
        bd = Infinity;
      centers.forEach((ce, j) => {
        const dd = (p[0] - ce[0]) ** 2 + (p[1] - ce[1]) ** 2 + (p[2] - ce[2]) ** 2;
        if (dd < bd) (bd = dd), (best = j);
      });
      return best;
    });
    centers = centers.map((ce, j) => {
      const mem = px.filter((_, i) => assign[i] === j);
      return mem.length ? [0, 1, 2].map((ch) => mem.reduce((s, m) => s + m[ch], 0) / mem.length) : ce;
    });
  }
  const counts = centers.map((_, j) => assign.filter((a) => a === j).length);
  return centers
    .map((ce, j) => ({ hex: toHex({ r: ce[0], g: ce[1], b: ce[2] }), share: counts[j] / px.length }))
    .filter((x) => x.share > 0.005)
    .sort((a, b) => b.share - a.share);
}

function Colours() {
  const { navigate } = useApp();
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [err, setErr] = useState('');
  const [x, setX] = useState(0);
  const [y, setY] = useState(0);
  const [picked, setPicked] = useState<string>('');
  const [palette, setPalette] = useState<{ hex: string; share: number }[]>([]);
  const [replFrom, setReplFrom] = useState('#FFFFFF');
  const [replTo, setReplTo] = useState('transparent');
  const [tol, setTol] = useState(24);
  const [replUrl, setReplUrl] = useState('');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!img || !canvasRef.current) return;
    const c = canvasRef.current;
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    c.getContext('2d', { willReadFrequently: true })!.drawImage(img, 0, 0);
    setPalette(extractPalette(img));
  }, [img]);
  const sample = (px: number, py: number) => {
    const c = canvasRef.current;
    if (!c) return;
    const cx = Math.max(0, Math.min(c.width - 1, Math.round(px)));
    const cy = Math.max(0, Math.min(c.height - 1, Math.round(py)));
    const d = c.getContext('2d')!.getImageData(cx, cy, 1, 1).data;
    setX(cx);
    setY(cy);
    setPicked(d[3] < 255 ? `rgba(${d[0]}, ${d[1]}, ${d[2]}, ${(d[3] / 255).toFixed(2)})` : toHex({ r: d[0], g: d[1], b: d[2] }));
  };
  const replace = async () => {
    const c = canvasRef.current;
    const from = parseColor(replFrom);
    const to = replTo === 'transparent' ? { r: 0, g: 0, b: 0, a: 0 } : parseColor(replTo);
    if (!c || !from || !to) return;
    const out = document.createElement('canvas');
    out.width = c.width;
    out.height = c.height;
    const ctx = out.getContext('2d')!;
    ctx.drawImage(c, 0, 0);
    const data = ctx.getImageData(0, 0, out.width, out.height);
    const d = data.data;
    for (let i = 0; i < d.length; i += 4) {
      if (Math.abs(d[i] - from.r) <= tol && Math.abs(d[i + 1] - from.g) <= tol && Math.abs(d[i + 2] - from.b) <= tol) {
        d[i] = to.r;
        d[i + 1] = to.g;
        d[i + 2] = to.b;
        d[i + 3] = Math.round(to.a * 255);
      }
    }
    ctx.putImageData(data, 0, 0);
    const b = await canvasToBlob(out, 'image/png', 1);
    if (replUrl) URL.revokeObjectURL(replUrl);
    setReplUrl(URL.createObjectURL(b));
  };
  return (
    <div className="ap-stack">
      <FileInput
        label="Choose an image"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onFiles={async (fs) => {
          setErr('');
          if (!fs[0]) return;
          try {
            setImg(await loadImage(fs[0]));
          } catch (e) {
            setErr((e as Error).message);
          }
        }}
      />
      {err && <Notice kind="error">{err}</Notice>}
      {img && (
        <div className="ap-two">
          <div>
            <canvas
              ref={canvasRef}
              className="ap-imgbox"
              style={{ cursor: 'crosshair', width: '100%', height: 'auto' }}
              aria-label="Image. Click to pick a colour, or use the X and Y fields."
              role="img"
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                sample(((e.clientX - r.left) / r.width) * img.naturalWidth, ((e.clientY - r.top) / r.height) * img.naturalHeight);
              }}
            />
            <div className="ap-row">
              <NumberField label="X" unit="px" value={x} onChange={(v) => sample(v, y)} min={0} max={img.naturalWidth - 1} />
              <NumberField label="Y" unit="px" value={y} onChange={(v) => sample(x, v)} min={0} max={img.naturalHeight - 1} />
            </div>
            {picked && (
              <div role="status">
                <Swatch color={picked} />
                <p>
                  Pixel ({x}, {y}): <code>{picked}</code> <CopyButton text={picked} small />{' '}
                  <button type="button" className="ap-btn ap-secondary ap-small" onClick={() => navigate('colour', { tab: 'contrast', bg: picked })}>
                    Check contrast with this
                  </button>
                </p>
              </div>
            )}
          </div>
          <div className="ap-stack">
            <h3>Dominant colours</h3>
            <div className="ap-swatches">
              {palette.map((p) => (
                <div key={p.hex}>
                  <Swatch color={p.hex} text={`${p.hex} · ${(p.share * 100).toFixed(0)}%`} />
                  <CopyButton text={p.hex} small />
                </div>
              ))}
            </div>
            <h3>Replace a solid colour</h3>
            <div className="ap-row">
              <ColorField label="Colour to replace" value={replFrom} onChange={setReplFrom} />
              <Select label="Replace with" value={replTo === 'transparent' ? 'transparent' : 'colour'} onChange={(v) => setReplTo(v === 'transparent' ? 'transparent' : '#FFFFFF')} options={[{ value: 'transparent', label: 'Transparent' }, { value: 'colour', label: 'A colour' }]} />
              {replTo !== 'transparent' && <ColorField label="New colour" value={replTo} onChange={setReplTo} />}
              <NumberField label="Tolerance" value={tol} onChange={setTol} min={0} max={128} slider />
            </div>
            <div>
              <button type="button" className="ap-btn" onClick={replace}>
                Replace
              </button>
            </div>
            {replUrl && (
              <>
                <img className="ap-imgbox" src={replUrl} alt="Image with colour replaced" />
                <button type="button" className="ap-btn ap-secondary" onClick={() => fetch(replUrl).then((r) => r.blob()).then((b) => download('recoloured.png', b))}>
                  Download PNG
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function SvgTool() {
  const [src, setSrc] = useState('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" onload="alert(1)"><!-- comment --><title>Download</title><path d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14" fill="none" stroke="#000000" stroke-width="2"/></svg>');
  const [color, setColor] = useState('#145B43');
  const [recolor, setRecolor] = useState(true);
  const [size, setSize] = useState(48);
  const [decorative, setDecorative] = useState(false);
  const [label, setLabel] = useState('Download');
  const { svg, removed } = sanitizeSvg(src);
  let out = svg
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<metadata[\s\S]*?<\/metadata>/gi, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/>\s+</g, '><')
    .trim();
  if (recolor) out = out.replace(/(fill|stroke)="(?!none)(#[0-9a-f]{3,8}|black|white|rgb\([^)]*\)|currentColor)"/gi, `$1="${color}"`);
  out = out.replace(/<svg\b([^>]*)>/i, (_m, attrs: string) => {
    let a = attrs.replace(/\s(width|height|role|aria-hidden|aria-label|focusable)="[^"]*"/gi, '');
    a += ` width="${size}" height="${size}" focusable="false"`;
    a += decorative ? ' aria-hidden="true"' : ` role="img" aria-label="${label.replace(/"/g, '&quot;')}"`;
    return `<svg${a}>`;
  });
  if (decorative) out = out.replace(/<title>[\s\S]*?<\/title>/i, '');
  return (
    <div className="ap-two">
      <div className="ap-stack">
        <TextArea label="SVG markup" value={src} onChange={setSrc} rows={8} />
        <div className="ap-row">
          <Checkbox label="Recolour" checked={recolor} onChange={setRecolor} />
          {recolor && <ColorField label="Colour" value={color} onChange={setColor} />}
          <NumberField label="Size" unit="px" value={size} onChange={setSize} min={8} max={512} />
        </div>
        <div className="ap-row">
          <Checkbox label="Decorative (hidden from screen readers)" checked={decorative} onChange={setDecorative} />
          {!decorative && <TextField label="Accessible name" value={label} onChange={setLabel} error={label.trim() ? undefined : 'Informative icons need a name.'} />}
        </div>
      </div>
      <div className="ap-stack">
        {removed.length > 0 && <Notice kind="warn">Removed unsafe content: {removed.join(', ')}</Notice>}
        <div className="ap-card" dangerouslySetInnerHTML={{ __html: sanitizeSvg(out).svg }} />
        <p className="ap-muted">
          {kb(new Blob([src]).size)} → {kb(new Blob([out]).size)}
        </p>
        <CodeBlock label="Clean SVG" code={out} filename="icon.svg" />
      </div>
    </div>
  );
}

function Qr() {
  const [text, setText] = useState('https://');
  const [fg, setFg] = useState('#000000');
  const [bg, setBg] = useState('#FFFFFF');
  const [size, setSize] = useState(256);
  const [png, setPng] = useState('');
  const [svg, setSvg] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => {
    let live = true;
    if (!text.trim() || text === 'https://') {
      setPng('');
      setSvg('');
      return;
    }
    const opts = { width: size, margin: 2, color: { dark: fg, light: bg }, errorCorrectionLevel: 'M' as const };
    Promise.all([QRCode.toDataURL(text, opts), QRCode.toString(text, { ...opts, type: 'svg' })])
      .then(([p, s]) => live && (setPng(p), setSvg(s), setErr('')))
      .catch((e) => live && setErr((e as Error).message));
    return () => {
      live = false;
    };
  }, [text, fg, bg, size]);
  const lowContrast = (() => {
    const a = parseColor(fg),
      b = parseColor(bg);
    if (!a || !b) return false;
    const L = (c: typeof a) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
    return L(a) > L(b) || Math.abs(L(a) - L(b)) < 120;
  })();
  return (
    <div className="ap-two">
      <div className="ap-stack">
        <TextField label="Link or text" value={text} onChange={setText} type="url" width="100%" />
        <div className="ap-row">
          <ColorField label="Dark modules" value={fg} onChange={setFg} />
          <ColorField label="Background" value={bg} onChange={setBg} />
          <NumberField label="Size" unit="px" value={size} onChange={setSize} min={64} max={1024} />
        </div>
        {lowContrast && <Notice kind="warn">Use a dark foreground on a light background with strong contrast, or scanners may fail.</Notice>}
        {text.startsWith('http://') && <Notice kind="warn">This link is not HTTPS.</Notice>}
        <Notice>Always print the link as text next to the QR code too, so people who cannot scan it can still use it.</Notice>
      </div>
      <div>
        {err && <Notice kind="error">{err}</Notice>}
        {png && (
          <>
            <img src={png} alt={`QR code for ${text}`} width={Math.min(size, 320)} height={Math.min(size, 320)} />
            <div className="ap-row">
              <button type="button" className="ap-btn" onClick={() => fetch(png).then((r) => r.blob()).then((b) => download('qr-code.png', b))}>
                Download PNG
              </button>
              <button type="button" className="ap-btn ap-secondary" onClick={() => download('qr-code.svg', svg, 'image/svg+xml')}>
                Download SVG
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
