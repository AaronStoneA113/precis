import React from 'react';
import { Tip } from './Tip';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 35 }, (_, i) => String(CURRENT_YEAR + 1 - i));

interface PeriodPickerProps {
  value: string;
  onChange: (next: string) => void;
}

function parsePart(part: string): { month: string; year: string } {
  const trimmed = part.trim();
  const tokens = trimmed.split(/\s+/);
  if (tokens.length === 2 && MONTHS.includes(tokens[0])) {
    return { month: tokens[0], year: tokens[1] };
  }
  if (tokens.length === 1 && /^\d{4}$/.test(tokens[0])) {
    return { month: '', year: tokens[0] };
  }
  return { month: '', year: '' };
}

function formatPart(month: string, year: string): string {
  if (!year) return '';
  return month ? `${month} ${year}` : year;
}

export const PeriodPicker: React.FC<PeriodPickerProps> = ({ value, onChange }) => {
  const [rawStart = '', rawEnd = ''] = value.split(/–|-/).map((s) => s.trim());
  const isPresent = rawEnd.toLowerCase() === 'present';
  const start = parsePart(rawStart);
  const end = isPresent ? { month: '', year: '' } : parsePart(rawEnd);

  const update = (
    sMonth: string,
    sYear: string,
    eMonth: string,
    eYear: string,
    present: boolean
  ) => {
    const left = formatPart(sMonth, sYear) || String(CURRENT_YEAR);
    const right = present ? 'Present' : formatPart(eMonth, eYear) || String(CURRENT_YEAR);
    onChange(`${left} – ${right}`);
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs">
      <Tip text="Start month">
        <select
          value={start.month}
          onChange={(e) => update(e.target.value, start.year || String(CURRENT_YEAR), end.month, end.year, isPresent)}
          className="px-1.5 py-1 border border-slate-200 rounded bg-white text-slate-700"
        >
          <option value="">Mo</option>
          {MONTHS.map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
      </Tip>
      <Tip text="Start year">
        <select
          value={start.year}
          onChange={(e) => update(start.month, e.target.value, end.month, end.year, isPresent)}
          className="px-1.5 py-1 border border-slate-200 rounded bg-white text-slate-700"
        >
          <option value="">Year</option>
          {YEARS.map((y) => (
            <option key={y} value={y}>{y}</option>
          ))}
        </select>
      </Tip>

      <span className="text-slate-400">–</span>

      <Tip text={isPresent ? 'Disabled while Present is checked' : 'End month'}>
        <select
          disabled={isPresent}
          value={isPresent ? '' : end.month}
          onChange={(e) => update(start.month, start.year, e.target.value, end.year || String(CURRENT_YEAR), false)}
          className="px-1.5 py-1 border border-slate-200 rounded bg-white text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <option value="">Mo</option>
          {MONTHS.map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
      </Tip>
      <Tip text={isPresent ? 'Disabled while Present is checked' : 'End year'}>
        <select
          disabled={isPresent}
          value={isPresent ? '' : end.year}
          onChange={(e) => update(start.month, start.year, end.month, e.target.value, false)}
          className="px-1.5 py-1 border border-slate-200 rounded bg-white text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <option value="">Year</option>
          {YEARS.map((y) => (
            <option key={y} value={y}>{y}</option>
          ))}
        </select>
      </Tip>

      <label className="inline-flex items-center gap-1 text-slate-600 cursor-pointer ml-1">
        <input
          type="checkbox"
          checked={isPresent}
          onChange={(e) =>
            update(start.month, start.year, end.month, end.year || String(CURRENT_YEAR), e.target.checked)
          }
          className="rounded border-slate-300"
        />
        Present
      </label>
    </div>
  );
};
