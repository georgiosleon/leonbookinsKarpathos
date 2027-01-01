import { useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';

export function KatexMath({ tex }) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(tex || '', { throwOnError: false, displayMode: false });
    } catch {
      return null;
    }
  }, [tex]);
  if (!html) return <code>{tex}</code>;
  return <span className="katex-math" dangerouslySetInnerHTML={{ __html: html }} />;
}

export function EquationBlocks({ blocks = [] }) {
  return (
    <div className="equation-blocks" style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap', marginTop: '6px' }}>
      {blocks.map((b, i) => (
        <span key={`${b.label}-${i}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
          {i > 0 && <span style={{ opacity: 0.7, fontWeight: 700 }}>{b.op || '×'}</span>}
          <span style={{ display: 'inline-grid', gap: '2px', padding: '6px 10px', borderRadius: '8px', border: '1px solid #d7d7d7', background: b.result ? '#eefaf1' : '#f7f9fc', minWidth: 70, textAlign: 'center' }}>
            <span style={{ fontWeight: 700 }}>{b.value}</span>
            <span style={{ fontSize: '0.78em', opacity: 0.75 }}>{b.label}</span>
          </span>
        </span>
      ))}
    </div>
  );
}
