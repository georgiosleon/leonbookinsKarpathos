import { useEffect, useRef } from 'react';

function sanitizeHtml(html) {
  if (!html) return '';
  const template = document.createElement('template');
  template.innerHTML = html;
  const allowed = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'UL', 'OL', 'LI', 'BR', 'P', 'DIV']);
  const walk = (node) => {
    [...node.childNodes].forEach((child) => {
      if (child.nodeType === Node.ELEMENT_NODE) {
        if (!allowed.has(child.tagName)) {
          child.replaceWith(...child.childNodes);
          return;
        }
        [...child.attributes].forEach((attr) => child.removeAttribute(attr.name));
        walk(child);
      } else if (child.nodeType === Node.COMMENT_NODE) {
        child.remove();
      }
    });
  };
  walk(template.content);
  return template.innerHTML.replace(/<div><br><\/div>/g, '<br>').trim();
}

export function sanitizeRichText(html) {
  return sanitizeHtml(html);
}

export function RichTextEditor({ value = '', onChange, placeholder = '', id }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const normalized = sanitizeHtml(value || '');
    if (el.innerHTML !== normalized) {
      el.innerHTML = normalized;
    }
  }, [value]);

  function emitChange() {
    const html = sanitizeHtml(ref.current?.innerHTML || '');
    onChange?.(html);
  }

  function command(cmd) {
    ref.current?.focus();
    document.execCommand(cmd, false, undefined);
    emitChange();
  }

  return (
    <div className="richtext">
      <div className="richtext-toolbar" role="toolbar" aria-label="Formatting">
        <button type="button" className="button button-muted" onClick={() => command('bold')}><strong>B</strong></button>
        <button type="button" className="button button-muted" onClick={() => command('italic')}><em>I</em></button>
        <button type="button" className="button button-muted" onClick={() => command('underline')}><u>U</u></button>
        <button type="button" className="button button-muted" onClick={() => command('insertUnorderedList')}>• List</button>
        <button type="button" className="button button-muted" onClick={() => command('removeFormat')}>Clear</button>
      </div>
      <div
        id={id}
        ref={ref}
        className="richtext-editor"
        contentEditable
        suppressContentEditableWarning
        data-placeholder={placeholder}
        onInput={emitChange}
        onBlur={emitChange}
      />
    </div>
  );
}
