'use client';

import * as Diff from 'diff';

export default function DiffView({ oldText, newText }: { oldText: string; newText: string }) {
  const diffResult = Diff.diffLines(oldText, newText);

  return (
    <div className="bg-zinc-950 p-4 rounded-md border border-zinc-800 overflow-x-auto font-mono text-sm">
      {diffResult.map((part, index) => {
        let className = 'text-zinc-300';
        let bgClass = '';
        let prefix = '  ';

        if (part.added) {
          className = 'text-emerald-400';
          bgClass = 'bg-emerald-500/10';
          prefix = '+ ';
        } else if (part.removed) {
          className = 'text-rose-400';
          bgClass = 'bg-rose-500/10';
          prefix = '- ';
        }

        const lines = part.value.replace(/\n$/, '').split('\n');

        return lines.map((line, lineIndex) => (
          <div key={`${index}-${lineIndex}`} className={`px-2 py-0.5 whitespace-pre ${bgClass} ${className}`}>
            <span className="select-none opacity-50 mr-4 w-4 inline-block">{prefix}</span>
            {line}
          </div>
        ));
      })}
    </div>
  );
}
