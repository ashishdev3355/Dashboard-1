import { useRef, useState, type ReactNode } from 'react';
import { Bold, Heading2, Heading3, Image as ImageIcon, Link2, List, ListOrdered, Table } from 'lucide-react';
import { blogService } from '../../Services/blogService';
import { parseBlogText, shrinkPhoto, tidyBlogText, type BlogBlock } from './blogText';

const SITE = 'https://obdsmart.com';

/** Links and bold text inside a line. */
function inline(text: string): ReactNode {
  const out: ReactNode[] = [];
  const rule = /\[([^\]]+)\]\(((?:https?:\/\/|mailto:|\/)[^)\s]+)\)|\*\*([^*]+)\*\*/g;
  let end = 0;
  for (const m of text.matchAll(rule)) {
    if (m.index > end) out.push(text.slice(end, m.index));
    out.push(
      m[1] ? (
        <a key={m.index} href={m[2].startsWith('/') ? SITE + m[2] : m[2]} target="_blank" rel="noopener noreferrer" className="text-teal-600 font-bold hover:underline">
          {m[1]}
        </a>
      ) : (
        <strong key={m.index} className="text-gray-900">{inline(m[3])}</strong>
      )
    );
    end = m.index + m[0].length;
  }
  out.push(text.slice(end));
  return out;
}

function Block({ block }: { block: BlogBlock }) {
  switch (block.kind) {
    case 'heading':
      return <h2 className="text-2xl font-black text-gray-900 pt-4 pb-2 border-b border-gray-100">{block.text}</h2>;
    case 'subheading':
      return <h3 className="text-lg font-bold text-gray-900 pt-2">{block.text}</h3>;
    case 'line':
      return <hr className="border-gray-200" />;
    case 'code':
      return <pre className="p-4 rounded-xl bg-gray-900 text-gray-100 text-xs overflow-x-auto">{block.text}</pre>;
    case 'bullets':
      return <ul className="list-disc pl-6 space-y-1.5">{block.items.map((t, n) => <li key={n}>{inline(t)}</li>)}</ul>;
    case 'numbers':
      return <ol className="list-decimal pl-6 space-y-1.5">{block.items.map((t, n) => <li key={n}>{inline(t)}</li>)}</ol>;
    case 'table':
      return (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border border-gray-200">
            <thead className="bg-gray-100 text-gray-900">
              <tr>{block.head.map((c, n) => <th key={n} className="px-3 py-2 border-b border-gray-200">{c}</th>)}</tr>
            </thead>
            <tbody>
              {block.rows.map((row, r) => (
                <tr key={r} className="border-b border-gray-100">{row.map((c, n) => <td key={n} className="px-3 py-2">{inline(c)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case 'photos': {
      const one = block.photos.length === 1;
      return (
        <div className={one ? '' : 'grid gap-3 grid-cols-2 md:grid-cols-4'}>
          {block.photos.map((p, n) => (
            <figure key={n} className="border border-gray-200 rounded-xl p-2.5 text-center">
              <img src={p.url.startsWith('/') ? SITE + p.url : p.url} alt={p.alt} className={`w-full object-contain ${one ? 'max-h-[460px]' : 'h-36'}`} />
              <figcaption className="text-xs text-gray-500 mt-2">{p.alt}</figcaption>
            </figure>
          ))}
        </div>
      );
    }
    default:
      return <p className="whitespace-pre-line">{inline(block.text)}</p>;
  }
}

interface Props {
  value: string;
  onChange: (value: string) => void;
  onError: (message: string | null) => void;
}

export default function BlogEditor({ value, onChange, onError }: Props) {
  const box = useRef<HTMLTextAreaElement>(null);
  const latest = useRef(value);
  latest.current = value;
  const [preview, setPreview] = useState(false);
  const [uploading, setUploading] = useState(false);

  /** Puts text at [from, to] and selects part of it, ready to be typed over. */
  const put = (from: number, to: number, text: string, selectFrom: number, selectTo: number) => {
    const next = latest.current.slice(0, from) + text + latest.current.slice(to);
    latest.current = next;
    onChange(next);
    requestAnimationFrame(() => {
      box.current?.focus();
      box.current?.setSelectionRange(from + selectFrom, from + selectTo);
    });
  };

  const selection = () => {
    const start = Math.min(box.current?.selectionStart ?? latest.current.length, latest.current.length);
    const end = Math.min(box.current?.selectionEnd ?? start, latest.current.length);
    return { start, end, text: latest.current.slice(start, end) };
  };

  const wrap = (before: string, after: string, sample: string) => {
    const s = selection();
    const text = s.text || sample;
    put(s.start, s.end, before + text + after, before.length, before.length + text.length);
  };

  const addLink = () => {
    const s = selection();
    const text = s.text || 'link text';
    put(s.start, s.end, `[${text}](https://)`, text.length + 3, text.length + 11);
  };

  /** Turns the selected lines into a heading or a list. */
  const markLines = (mark: (n: number) => string, sample: string) => {
    const s = selection();
    const from = latest.current.lastIndexOf('\n', s.start - 1) + 1;
    const nextBreak = latest.current.indexOf('\n', s.end);
    const to = nextBreak < 0 ? latest.current.length : nextBreak;
    const lines = (latest.current.slice(from, to) || sample).split('\n').filter((l) => l.trim());
    const text = (lines.length ? lines : [sample]).map((l, n) => mark(n) + l.trim().replace(/^(#{1,4} |- |\d+\.\s)/, '')).join('\n');
    put(from, to, text, mark(0).length, text.length);
  };

  /** Adds a block after the paragraph, list or table the cursor is in, so it never splits one. */
  const addBlock = (text: string, selectFrom: number, selectTo: number, joinPhotos = false) => {
    const s = selection();
    const blockEnd = latest.current.slice(s.end).search(/\n[ \t]*(\n|$)/);
    const at = blockEnd < 0 ? latest.current.length : s.end + blockEnd;
    const line = latest.current.slice(latest.current.lastIndexOf('\n', at - 1) + 1, at);
    const gap = !latest.current.slice(0, at).trim() ? '' : joinPhotos && line.trim().startsWith('![') ? '\n' : '\n\n';
    put(at, at, gap + text, gap.length + selectFrom, gap.length + selectTo);
  };

  const addPhotos = async (files: File[]) => {
    if (!files.length) return;
    setUploading(true);
    onError(null);
    try {
      for (const file of files) {
        const res = await blogService.uploadImage(await shrinkPhoto(file));
        const alt = file.name.replace(/\.\w+$/, '').replace(/[-_[\]()]+/g, ' ').trim() || 'Photo';
        addBlock(`![${alt}](${blogService.imageUrl(res.imageUrl)})`, 2, 2 + alt.length, true);
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Photo upload failed');
    } finally {
      setUploading(false);
    }
  };

  const tools: [string, ReactNode, () => void][] = [
    ['Heading', <Heading2 className="w-4 h-4" />, () => markLines(() => '### ', 'Heading')],
    ['Subheading', <Heading3 className="w-4 h-4" />, () => markLines(() => '#### ', 'Subheading')],
    ['Bold', <Bold className="w-4 h-4" />, () => wrap('**', '**', 'bold text')],
    ['Link', <Link2 className="w-4 h-4" />, addLink],
    ['Bullet list', <List className="w-4 h-4" />, () => markLines(() => '- ', 'First point')],
    ['Numbered list', <ListOrdered className="w-4 h-4" />, () => markLines((n) => `${n + 1}. `, 'First step')],
    ['Table', <Table className="w-4 h-4" />, () => addBlock('| Column 1 | Column 2 |\n|---|---|\n| Text | Text |', 2, 10)]
  ];
  const tab = (on: boolean) => `px-3 py-1.5 text-xs font-bold rounded-md ${on ? 'bg-white shadow-sm text-blue-700' : 'text-gray-600'}`;

  return (
    <div className="border border-gray-300 rounded-lg overflow-hidden">
      <div className="flex flex-wrap items-center gap-1 bg-gray-50 border-b border-gray-200 px-2 py-1.5">
        {!preview && (
          <>
            {tools.map(([name, icon, run]) => (
              <button key={name} type="button" title={name} aria-label={name} onClick={run} className="p-2 rounded-md text-gray-700 hover:bg-gray-200">
                {icon}
              </button>
            ))}
            <label className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-bold text-gray-700 hover:bg-gray-200 ${uploading ? 'opacity-60' : 'cursor-pointer'}`}>
              <ImageIcon className="w-4 h-4" />
              {uploading ? 'Uploading...' : 'Insert photo'}
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                aria-label="Insert photo"
                className="hidden"
                disabled={uploading}
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  e.target.value = '';
                  void addPhotos(files);
                }}
              />
            </label>
          </>
        )}
        <div className="ml-auto flex bg-gray-200 rounded-lg p-0.5">
          <button type="button" className={tab(!preview)} onClick={() => setPreview(false)}>Write</button>
          <button type="button" className={tab(preview)} onClick={() => setPreview(true)}>Preview</button>
        </div>
      </div>
      {/* Kept in the page while previewing, so the cursor position and undo history stay */}
      <textarea
        ref={box}
        rows={18}
        required={!preview}
        aria-label="Article text"
        placeholder="Write the article here. Use the buttons above for headings, lists, links and photos."
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full px-3.5 py-2.5 text-sm font-mono leading-relaxed focus:outline-none ${preview ? 'hidden' : 'block'}`}
      />
      {preview && (
        <div className="p-6 space-y-4 text-gray-700 text-[15px] leading-relaxed max-h-[640px] overflow-y-auto">
          {value.trim() ? parseBlogText(tidyBlogText(value)).map((b, n) => <Block key={n} block={b} />) : <p className="text-gray-400">Nothing to preview yet.</p>}
        </div>
      )}
    </div>
  );
}
