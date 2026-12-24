import { ChevronDown } from 'lucide-react';

/** Native <details> accordion: works without JavaScript, is keyboard and screen-reader friendly, and prints open. */
export function FaqList({ items }: { items: [string, string][] }) {
  return (
    <div className="divide-y divide-ink-200 border-y border-ink-200">
      {items.map(([q, a]) => (
        <details key={q} className="group">
          <summary className="flex cursor-pointer items-start justify-between gap-6 py-5 font-display text-[1.2rem] font-medium leading-snug text-ink-900 transition-colors hover:text-brand-700 sm:text-[1.3rem]">
            {q}
            <ChevronDown className="chev mt-1 h-5 w-5 shrink-0 text-ink-400 transition-transform duration-300" aria-hidden />
          </summary>
          <p className="max-w-2xl pb-6 text-base leading-7 text-ink-600">{a}</p>
        </details>
      ))}
    </div>
  );
}
