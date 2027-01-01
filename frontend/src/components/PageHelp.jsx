import { useEffect, useRef, useState } from 'react';
import { pageHelp } from '../helpContent.js';
import { useLanguage } from '../i18n.jsx';
import { KatexMath } from './MathPreview.jsx';
import { FlowchartDiagram } from './FlowchartDiagram.jsx';

export function PageHelp({ pageId }) {
  const { t } = useLanguage();
  const help = pageHelp[pageId];
  const ref = useRef(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (event) => {
      const isF1 = event.key === 'F1';
      const isAltH = event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && String(event.key).toLowerCase() === 'h';
      if (!isF1 && !isAltH) return;
      const target = event.target;
      const tag = target?.tagName?.toLowerCase();
      if (!isF1 && (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable)) return;
      event.preventDefault();
      setOpen((v) => {
        const next = !v;
        if (next) {
          requestAnimationFrame(() => {
            ref.current?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
          });
        }
        return next;
      });
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  if (!help) return null;

  return (
    <details className="page-help" ref={ref} open={open}>
      <summary
        className="page-help-summary"
        onClick={(e) => {
          e.preventDefault();
          setOpen((v) => !v);
        }}
      >
        <span aria-hidden="true">❓</span>
        <span>{t('Help')}</span>
        <span className="page-help-shortcut" aria-hidden="true">F1 / Alt+H</span>
      </summary>
      <div className="page-help-body">
        <p className="page-help-title">{t(help.title)}</p>
        <ul className="page-help-list">
          {help.items.map((item) => (
            <li key={item} className="page-help-item">{t(item)}</li>
          ))}
        </ul>
        {help.mathExamples?.length ? (
          <div className="page-help-math" style={{marginTop:'10px'}}>
            <p className="page-help-title">{t('Math examples (KaTeX)')}</p>
            <div style={{display:'grid', gap:'6px'}}>
              {help.mathExamples.map((ex) => (
                <div key={ex.label} style={{display:'flex', gap:'8px', alignItems:'center', flexWrap:'wrap'}}>
                  <span style={{minWidth:140, opacity:.8}}>{t(ex.label)}:</span>
                  <KatexMath tex={ex.tex} />
                </div>
              ))}
            </div>
          </div>
        ) : null}
        {help.flowchart ? (
          <div className="page-help-flow" style={{marginTop:'10px'}}>
            <p className="page-help-title">{t('Use-case flow')}</p>
            <FlowchartDiagram code={help.flowchart} />
          </div>
        ) : null}
        {help.note ? <p className="page-help-note">{t(help.note)}</p> : null}
      </div>
    </details>
  );
}
