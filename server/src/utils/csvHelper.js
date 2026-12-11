const escapeCsvCell = (value) => {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

/**
 * Converts an array of flat objects into RFC-4180 CSV text.
 */
export const convertToCsv = (rows, columns) => {
  if (!rows || rows.length === 0) {
    return columns.map((col) => escapeCsvCell(col.header)).join(',') + '\n';
  }
  const headerLine = columns.map((col) => escapeCsvCell(col.header)).join(',');
  const dataLines = rows.map((row) =>
    columns.map((col) => escapeCsvCell(row[col.key])).join(',')
  );
  return [headerLine, ...dataLines].join('\n');
};

