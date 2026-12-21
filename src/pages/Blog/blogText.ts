// Blog text rules, the same ones obdsmart.com uses to show an article:
// blocks are separated by an empty line, "### " is a heading, "#### " a subheading.

export type BlogBlock =
  | { kind: 'heading' | 'subheading' | 'text' | 'code'; text: string }
  | { kind: 'bullets' | 'numbers'; items: string[] }
  | { kind: 'table'; head: string[]; rows: string[][] }
  | { kind: 'photos'; photos: { alt: string; url: string }[] }
  | { kind: 'line' };

const PHOTO = /!\[([^\]]*)\]\(((?:https?:\/\/|\/)[^)\s]+)\)/g;

function lineKind(line: string): string {
  const t = line.trim();
  if (!t) return 'empty';
  if (/^#{3,4} /.test(t)) return 'heading';
  if (t === '---') return 'line';
  if (t.startsWith('![')) return 'photo';
  if (t.startsWith('- ')) return 'bullet';
  if (/^\d+\.\s/.test(t)) return 'number';
  if (t.startsWith('|')) return 'table';
  return 'text';
}

/** Adds the empty lines the website needs, so a heading or list never merges with the text next to it. */
export function tidyBlogText(content: string): string {
  const out: string[] = [];
  let inCode = false;
  let last = 'empty';
  for (const raw of content.replace(/\r\n/g, '\n').split('\n')) {
    if (raw.trim().startsWith('```')) {
      if (!inCode && last !== 'empty') out.push('');
      out.push(raw);
      inCode = !inCode;
      last = inCode ? 'code' : 'codeEnd';
      continue;
    }
    if (inCode) {
      out.push(raw);
      continue;
    }
    // "# " and "## " are not known to the website; "* " is another way to write a bullet
    const line = raw.replace(/^\s*#{1,2} (?=\S)/, '### ').replace(/^(\s*)\* (?=\S)/, '$1- ');
    const kind = lineKind(line);
    if (kind !== 'empty' && last !== 'empty' && (kind !== last || kind === 'heading' || kind === 'line')) out.push('');
    out.push(line);
    last = kind;
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export function parseBlogText(content: string): BlogBlock[] {
  const blocks: BlogBlock[] = [];
  const cells = (l: string) => l.split('|').map((c) => c.trim()).filter(Boolean);
  for (const part of content.split('\n\n')) {
    const t = part.trim();
    if (!t) continue;
    const lines = t.split('\n').map((l) => l.trim());
    if (t.startsWith('### ')) blocks.push({ kind: 'heading', text: t.replace('### ', '') });
    else if (t.startsWith('#### ')) blocks.push({ kind: 'subheading', text: t.replace('#### ', '') });
    else if (t.startsWith('![')) blocks.push({ kind: 'photos', photos: [...t.matchAll(PHOTO)].map((m) => ({ alt: m[1], url: m[2] })) });
    else if (t === '---') blocks.push({ kind: 'line' });
    else if (lines.filter((l) => l.startsWith('|')).length >= 2) {
      const rows = lines.filter((l) => l.startsWith('|'));
      blocks.push({ kind: 'table', head: cells(rows[0]), rows: rows.slice(2).map(cells) });
    } else if (t.startsWith('```')) blocks.push({ kind: 'code', text: t.replace(/```/g, '').trim() });
    else if (t.startsWith('- ')) blocks.push({ kind: 'bullets', items: lines.map((l) => l.replace(/^- /, '')) });
    else if (/^\d+\.\s/.test(t)) blocks.push({ kind: 'numbers', items: lines.map((l) => l.replace(/^\d+\.\s*/, '')) });
    else blocks.push({ kind: 'text', text: t });
  }
  return blocks;
}

/** Shrinks a photo before upload, so articles open fast. Photos that are already small are left alone. */
export async function shrinkPhoto(file: File, maxSide = 1400): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    if (scale === 1 && file.size < 300 * 1024) return file;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.fillStyle = '#ffffff'; // see-through photos get a white background
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.85));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch {
    return file; // the browser could not read it: upload the original
  } finally {
    URL.revokeObjectURL(url);
  }
}
