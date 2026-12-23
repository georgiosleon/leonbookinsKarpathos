import { formatMoney, useLanguage } from '../i18n.jsx';

export function FinancialLinesTable({
  title,
  subtitle,
  columns,
  rows,
  total,
  addLabel,
  emptyMessage,
  removeAriaLabel,
  removeConfirmMessage,
  removeKind,
  onAdd,
  onChangeRow,
  onRequestRemove,
  actions,
}) {
  const { locale, t } = useLanguage();

  return (
    <div className="fin-ledger">
      <div className="fin-ledger-head">
        <div className="fin-ledger-title">
          <h4>{title}</h4>
          {subtitle && <p className="field-hint">{subtitle}</p>}
        </div>
        <div className="fin-ledger-tools">
          <span className="fin-count" aria-label={`${rows.length} ${title}`}>{rows.length}</span>
          <span className="fin-ledger-total">
            {t('Total')}: <strong>{formatMoney(total, locale)}</strong>
          </span>
          {actions}
          <button type="button" className="button button-muted" onClick={onAdd}>+ {addLabel}</button>
        </div>
      </div>
      <div className="fin-table-wrap">
        <table className="fin-table">
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column.key} scope="col" className={column.className}>
                  {column.label}
                </th>
              ))}
              <th scope="col" className="fin-col-remove" aria-label={t('Remove')} />
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={columns.length + 1} className="fin-empty">{emptyMessage}</td>
              </tr>
            )}
            {rows.map((row, index) => (
              <tr key={row.id || `row-${index}`}>
                {columns.map((column) => (
                  <td key={column.key} className={column.className}>
                    {column.type === 'select' ? (
                      <select
                        aria-label={`${title} ${column.label} ${index + 1}`}
                        value={row[column.key] ?? ''}
                        onChange={(event) => onChangeRow(index, column.key, event.target.value)}
                      >
                        {column.placeholder && <option value="">{column.placeholder}</option>}
                        {column.options.map((option) => (
                          <option value={option.value} key={option.value}>{option.label}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type={column.type || 'text'}
                        aria-label={`${title} ${column.label} ${index + 1}`}
                        min={column.type === 'number' ? '0' : undefined}
                        step={column.type === 'number' ? '0.01' : undefined}
                        inputMode={column.type === 'number' ? 'decimal' : undefined}
                        value={row[column.key] ?? ''}
                        onChange={(event) => onChangeRow(index, column.key, event.target.value)}
                      />
                    )}
                  </td>
                ))}
                <td className="fin-col-remove">
                  <button
                    type="button"
                    className="fin-remove-button"
                    aria-label={`${removeAriaLabel} ${index + 1}`}
                    title={t('Remove')}
                    onClick={() => onRequestRemove(removeKind, index, removeConfirmMessage)}
                  >✕</button>
                </td>
              </tr>
            ))}
          </tbody>
          {rows.length > 0 && (
            <tfoot>
              <tr>
                <td colSpan={columns.length - 1} className="fin-total-label">{t('Total')}</td>
                <td className="fin-amount fin-total-value">{formatMoney(total, locale)}</td>
                <td className="fin-col-remove" />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
