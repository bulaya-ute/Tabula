export interface DateParts { year: number; month: number; day: number; }

const MONTH_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const MONTH_ABBR = MONTH_FULL.map(m => m.slice(0, 3));

function isValidDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1) return false;
  return day <= new Date(year, month, 0).getDate();
}

function parseMonthName(token: string): number | null {
  const t = token.toLowerCase().replace(/[^a-z]/g, '');
  if (t.length < 3) return null;
  const idx = MONTH_ABBR.findIndex(m => m.toLowerCase() === t.slice(0, 3));
  return idx >= 0 ? idx + 1 : null;
}

// Two numeric tokens (besides the year) can each plausibly be day or month.
// Resolve unambiguously, treat genuinely conflicting interpretations as unparseable,
// and fall back to the shared value when both interpretations agree.
function resolveDayMonth(x: number, y: number, year: number): DateParts | null {
  const interp1Valid = x >= 1 && x <= 31 && y >= 1 && y <= 12 && isValidDate(year, y, x); // x=day, y=month
  const interp2Valid = x >= 1 && x <= 12 && y >= 1 && y <= 31 && isValidDate(year, x, y); // x=month, y=day

  if (interp1Valid && interp2Valid) {
    if (x === y) return { year, month: x, day: y };
    return null; // ambiguous and conflicting
  }
  if (interp1Valid) return { year, month: y, day: x };
  if (interp2Valid) return { year, month: x, day: y };
  return null;
}

function resolveNumericDate(a: number, b: number, c: number): DateParts | null {
  if (a > 31 || String(a).length === 4) return resolveDayMonth(b, c, a); // YYYY/?/?
  if (c > 31 || String(c).length === 4) return resolveDayMonth(a, b, c); // ?/?/YYYY
  return null; // can't identify the year token (e.g. ambiguous 2-digit year)
}

export function parseFlexibleDate(input: string): DateParts | null {
  const s = input.trim();
  if (!s) return null;

  // ISO 8601: YYYY-MM-DD (optionally with a time component)
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ].*)?$/);
  if (m) {
    const year = +m[1], month = +m[2], day = +m[3];
    return isValidDate(year, month, day) ? { year, month, day } : null;
  }

  // Written month, day first: "18 June 2026", "18-Jun-2026"
  m = s.match(/^(\d{1,2})[\s/-]+([A-Za-z]+)[\s,/-]+(\d{4})$/);
  if (m) {
    const day = +m[1], month = parseMonthName(m[2]), year = +m[3];
    return month !== null && isValidDate(year, month, day) ? { year, month, day } : null;
  }

  // Written month, month first: "June 18, 2026", "Jun 18 2026"
  m = s.match(/^([A-Za-z]+)[\s,]+(\d{1,2}),?\s+(\d{4})$/);
  if (m) {
    const month = parseMonthName(m[1]), day = +m[2], year = +m[3];
    return month !== null && isValidDate(year, month, day) ? { year, month, day } : null;
  }

  // Numeric, separated by /, -, or .
  m = s.match(/^(\d{1,4})[/.-](\d{1,4})[/.-](\d{1,4})$/);
  if (m) return resolveNumericDate(+m[1], +m[2], +m[3]);

  return null;
}

export function formatDate(d: DateParts, pattern: string): string {
  return pattern
    .replace(/YYYY/g, String(d.year))
    .replace(/YY/g, String(d.year % 100).padStart(2, '0'))
    .replace(/MMMM/g, MONTH_FULL[d.month - 1])
    .replace(/MMM/g, MONTH_ABBR[d.month - 1])
    .replace(/MM/g, String(d.month).padStart(2, '0'))
    .replace(/DD/g, String(d.day).padStart(2, '0'))
    .replace(/M/g, String(d.month))
    .replace(/D/g, String(d.day));
}
