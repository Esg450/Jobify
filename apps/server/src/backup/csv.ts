/** Spreadsheets run cells that start with one of these as formulas. */
const FORMULA_START = /^[=+\-@\t\r]/;

/**
 * Serializes rows to RFC 4180 CSV. Text that a spreadsheet would run as a formula gets a leading
 * apostrophe, because titles and companies can come from imported web pages.
 */
export function toCsv<T extends Record<string, unknown>>(
  rows: T[],
  columns: (keyof T & string)[],
): string {
  const escape = (value: unknown): string => {
    if (value === null || value === undefined) return '';
    const raw = Array.isArray(value)
      ? value.join('; ')
      : value instanceof Date
        ? value.toISOString()
        : String(value);
    const text = typeof value !== 'number' && FORMULA_START.test(raw) ? `'${raw}` : raw;
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const lines = [
    columns.join(','),
    ...rows.map((row) => columns.map((column) => escape(row[column])).join(',')),
  ];
  return `${lines.join('\r\n')}\r\n`;
}
