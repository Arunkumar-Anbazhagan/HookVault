'use client';

export default function HexView({ data }: { data: string }) {
  // Simple hex view implementation
  const buffer = new TextEncoder().encode(data);
  const rows = [];
  
  for (let i = 0; i < buffer.length; i += 16) {
    const chunk = buffer.slice(i, i + 16);
    
    // Offset
    const offset = i.toString(16).padStart(8, '0');
    
    // Hex
    const hexParts = [];
    for (let j = 0; j < 16; j++) {
      if (j < chunk.length) {
        hexParts.push(chunk[j].toString(16).padStart(2, '0'));
      } else {
        hexParts.push('  ');
      }
    }
    // Add extra space in middle
    const hexString = hexParts.slice(0, 8).join(' ') + '  ' + hexParts.slice(8, 16).join(' ');
    
    // ASCII
    let ascii = '';
    for (let j = 0; j < chunk.length; j++) {
      const charCode = chunk[j];
      // Printable ASCII range
      if (charCode >= 32 && charCode <= 126) {
        ascii += String.fromCharCode(charCode);
      } else {
        ascii += '.';
      }
    }
    
    rows.push({ offset, hexString, ascii });
  }
  
  if (rows.length === 0) {
    return <div className="text-zinc-500 italic p-4">No content</div>;
  }

  return (
    <div className="bg-zinc-950 p-4 rounded-md border border-zinc-800 overflow-x-auto font-mono text-xs sm:text-sm">
      {rows.map((row, i) => (
        <div key={i} className="flex gap-4 hover:bg-zinc-900 px-2 py-0.5 rounded transition-colors">
          <div className="text-zinc-500 select-none">{row.offset}</div>
          <div className="text-zinc-300 w-[42ch] whitespace-pre">{row.hexString}</div>
          <div className="text-emerald-500/80 whitespace-pre">{row.ascii}</div>
        </div>
      ))}
    </div>
  );
}
