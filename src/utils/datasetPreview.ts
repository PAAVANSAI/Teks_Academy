export interface DatasetInspection {
  columns: string[];
  rows: string[][];
  totalRows: number;
  totalCols: number;
  missingCells: number;
  duplicateRows: number;
}

function parseCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function isMissingValue(val: string): boolean {
  const clean = val.trim().toLowerCase();
  return clean === '' || clean === 'na' || clean === 'n/a' || clean === 'null' || clean === 'nan' || clean === 'none';
}

/**
 * Parses CSV/TSV or JSON records into a quick client-side preview with
 * shape, missing-value counts, and duplicate-row counts (capped preview rows).
 */
export function inspectDatasetContent(
  content: string,
  fileName = 'dataset.csv',
  maxPreviewRows = 8
): DatasetInspection {
  const trimmed = content.trim();
  if (!trimmed) {
    return {
      columns: [],
      rows: [],
      totalRows: 0,
      totalCols: 0,
      missingCells: 0,
      duplicateRows: 0,
    };
  }

  if (fileName.toLowerCase().endsWith('.json') || trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      const records = Array.isArray(parsed)
        ? (parsed.filter((r) => r && typeof r === 'object') as Record<string, unknown>[])
        : [];
      if (records.length > 0) {
        const columns = Array.from(
          new Set(records.flatMap((r) => Object.keys(r)))
        );
        const allRows = records.map((r) =>
          columns.map((col) =>
            r[col] === null || r[col] === undefined ? '' : String(r[col])
          )
        );
        let missingCells = 0;
        const seen = new Set<string>();
        let duplicateRows = 0;
        for (const row of allRows) {
          for (const cell of row) {
            if (isMissingValue(cell)) missingCells++;
          }
          const sig = JSON.stringify(row);
          if (seen.has(sig)) duplicateRows++;
          else seen.add(sig);
        }
        return {
          columns,
          rows: allRows.slice(0, maxPreviewRows),
          totalRows: allRows.length,
          totalCols: columns.length,
          missingCells,
          duplicateRows,
        };
      }
    } catch {
      // Fallback to delimited parser
    }
  }

  const lines = trimmed
    .replace(/\r\n/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0);
  if (lines.length === 0) {
    return {
      columns: [],
      rows: [],
      totalRows: 0,
      totalCols: 0,
      missingCells: 0,
      duplicateRows: 0,
    };
  }

  const delimiter = fileName.toLowerCase().endsWith('.tsv') ? '\t' : ',';
  const columns = parseCsvLine(lines[0], delimiter);
  const dataLines = lines.slice(1);

  let missingCells = 0;
  let duplicateRows = 0;
  const seen = new Set<string>();
  const previewRows: string[][] = [];

  for (let i = 0; i < dataLines.length; i++) {
    const rawCells = parseCsvLine(dataLines[i], delimiter);
    const normalizedRow = columns.map((_, colIdx) => rawCells[colIdx] ?? '');
    for (const cell of normalizedRow) {
      if (isMissingValue(cell)) missingCells++;
    }
    const sig = JSON.stringify(normalizedRow);
    if (seen.has(sig)) duplicateRows++;
    else seen.add(sig);

    if (previewRows.length < maxPreviewRows) {
      previewRows.push(normalizedRow);
    }
  }

  return {
    columns,
    rows: previewRows,
    totalRows: dataLines.length,
    totalCols: columns.length,
    missingCells,
    duplicateRows,
  };
}
