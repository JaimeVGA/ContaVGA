const MONTHS_SHORT = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

const MONTHS_FULL = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

const WEEKDAYS_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatLocalDate(date: Date): string {
  const y = date.getFullYear();
  const m = pad2(date.getMonth() + 1);
  const d = pad2(date.getDate());
  return `${y}-${m}-${d}`;
}

export function formatLocalDateTime(date: Date): string {
  return `${formatLocalDate(date)}T${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`;
}

export function parseLocalDate(ymd: string): Date {
  const parts = ymd.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    throw new Error(`Fecha inválida: ${ymd}`);
  }
  const [year, month, day] = parts;
  return new Date(year, month - 1, day, 0, 0, 0, 0);
}

export function parseLocalDateTime(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value);
  if (match) {
    const [, y, m, d, hh, mm, ss] = match;
    return new Date(
      Number(y),
      Number(m) - 1,
      Number(d),
      Number(hh),
      Number(mm),
      Number(ss ?? '0'),
      0
    );
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return parseLocalDate(value);
  }
  return new Date(value);
}

export function getWeekStartSunday(date: Date): string {
  const localMidnight = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
  const dayOfWeek = localMidnight.getDay(); // 0 = Sunday .. 6 = Saturday
  localMidnight.setDate(localMidnight.getDate() - dayOfWeek);
  return formatLocalDate(localMidnight);
}

export function getWeekEndSaturday(weekId: string): string {
  const sunday = parseLocalDate(weekId);
  sunday.setDate(sunday.getDate() + 6);
  return formatLocalDate(sunday);
}

export function addWeeks(weekId: string, delta: number): string {
  const sunday = parseLocalDate(weekId);
  sunday.setDate(sunday.getDate() + delta * 7);
  return formatLocalDate(sunday);
}

export function getMonthKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`;
}

export function addMonths(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1, 0, 0, 0, 0);
  return getMonthKey(d);
}

export function formatWeekRangeLabel(weekId: string): string {
  const start = parseLocalDate(weekId);
  const end = parseLocalDate(getWeekEndSaturday(weekId));
  const startDay = start.getDate();
  const endDay = end.getDate();
  const startMonth = MONTHS_SHORT[start.getMonth()];
  const endMonth = MONTHS_SHORT[end.getMonth()];

  if (start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear()) {
    return `Dom ${startDay} - Sáb ${endDay} ${endMonth}`;
  }
  return `Dom ${startDay} ${startMonth} - Sáb ${endDay} ${endMonth}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  const monthName = MONTHS_FULL[(m - 1 + 12) % 12] ?? '';
  return `${monthName} ${y}`;
}

export function formatCurrency(amount: number): string {
  const normalized = Math.round((amount + Number.EPSILON) * 100) / 100;
  const isNegative = normalized < 0;
  const abs = Math.abs(normalized);
  const hasDecimals = Math.abs(abs - Math.round(abs)) > 0.001;
  const fixed = hasDecimals ? abs.toFixed(2) : String(Math.round(abs));
  const [intPart, decPart] = fixed.split('.');
  const withCommas = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const formatted = decPart !== undefined ? `$${withCommas}.${decPart}` : `$${withCommas}`;
  return isNegative ? `-${formatted}` : formatted;
}

export function formatShortDateTime(iso: string): string {
  const d = parseLocalDateTime(iso);
  if (Number.isNaN(d.getTime())) {
    return iso;
  }
  const weekday = WEEKDAYS_SHORT[d.getDay()];
  const day = d.getDate();
  const month = MONTHS_SHORT[d.getMonth()];
  return `${weekday} ${day} ${month} · ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}
