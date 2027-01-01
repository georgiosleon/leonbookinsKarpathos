import { useEffect, useRef } from 'react';
import flowchart from 'flowchart.js';

export function FlowchartDiagram({ code }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!ref.current || !code) return;
    ref.current.innerHTML = '';
    try {
      const diagram = flowchart.parse(code);
      diagram.drawSVG(ref.current, {
        'line-width': 2,
        'font-size': 14,
        'yes-text': 'yes',
        'no-text': 'no',
        scale: 1,
        flowstate: {
          math: { fill: '#eefaf1' },
          input: { fill: '#f7f9fc' },
          output: { fill: '#fff8e6' },
        },
      });
    } catch (e) {
      ref.current.textContent = code;
    }
  }, [code]);
  return <div className="flowchart-diagram" ref={ref} style={{ overflowX: 'auto', marginTop: '8px' }} />;
}
