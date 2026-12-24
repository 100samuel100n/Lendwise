import * as React from 'react';
/** Minimal, SAFE markdown renderer for agreements/disclosures (React nodes only — no HTML injection). */
export function Markdown({ text }: { text: string }) {
  const lines = text.split('\n'); const out: React.ReactNode[] = []; let i = 0; let k = 0;
  const inline = (s: string) => s.split(/(\*\*[^*]+\*\*)/g).map((p, j) => (p.startsWith('**') && p.endsWith('**') ? <strong key={j}>{p.slice(2, -2)}</strong> : <React.Fragment key={j}>{p}</React.Fragment>));
  while (i < lines.length) {
    const l = lines[i];
    if (/^#\s/.test(l)) out.push(<h1 key={k++} className="mt-4 text-xl font-semibold">{l.slice(2)}</h1>);
    else if (/^##\s/.test(l)) out.push(<h2 key={k++} className="mt-4 text-base font-semibold">{l.slice(3)}</h2>);
    else if (/^###\s/.test(l)) out.push(<h3 key={k++} className="mt-3 text-sm font-semibold">{l.slice(4)}</h3>);
    else if (/^>\s?/.test(l)) out.push(<blockquote key={k++} className="mt-2 rounded border-l-4 border-warn-600 bg-warn-50 px-3 py-1 text-xs text-warn-700">{l.replace(/^>\s?/, '')}</blockquote>);
    else if (/^\s*[-*]\s/.test(l)) { const items: string[] = []; while (i < lines.length && /^\s*[-*]\s/.test(lines[i])) items.push(lines[i++].replace(/^\s*[-*]\s/, '')); i--; out.push(<ul key={k++} className="mt-2 list-disc space-y-1 pl-5 text-sm">{items.map((x, j) => <li key={j}>{inline(x)}</li>)}</ul>); }
    else if (/^\|/.test(l)) { const rows: string[][] = []; while (i < lines.length && /^\|/.test(lines[i])) { if (!/^\|[\s:|-]+\|$/.test(lines[i])) rows.push(lines[i].split('|').slice(1, -1).map((c) => c.trim())); i++; } i--; out.push(<div key={k++} className="mt-3 overflow-x-auto"><table className="min-w-full text-xs"><thead><tr>{rows[0].map((c, j) => <th key={j} className="border-b px-2 py-1 text-left font-semibold">{c}</th>)}</tr></thead><tbody>{rows.slice(1).map((r, a) => <tr key={a}>{r.map((c, j) => <td key={j} className="border-b border-ink-100 px-2 py-1 tabular-nums">{c}</td>)}</tr>)}</tbody></table></div>); }
    else if (l.trim()) out.push(<p key={k++} className="mt-2 text-sm leading-6 text-ink-800">{inline(l)}</p>);
    i++;
  }
  return <div>{out}</div>;
}
