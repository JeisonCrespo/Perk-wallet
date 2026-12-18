import { formatMoney } from '../constants/currencies';

/** Monto entero sin centavos para StatTile, GoalCard y tarjetas de resumen. */
export function formatMoneyWhole(amount: number, currencyCode?: string): string {
  const rounded = Math.round(amount || 0);
  const abs = Math.abs(rounded);
  const formattedAbs = formatMoney(abs, currencyCode, false).replace(/\.00$/, '');
  return rounded < 0 ? `−${formattedAbs}` : formattedAbs;
}

/** Prefija "+" o "−" tipográfico según el signo del valor. */
export function signed(amount: number, formattedAbs: string): string {
  if (formattedAbs.startsWith('•')) return formattedAbs;
  const clean = formattedAbs.replace(/^[+\-−]/, '');
  if (amount < 0) return `−${clean}`;
  if (amount > 0) return `+${clean}`;
  return clean;
}

/** Quita aclaraciones entre paréntesis: "Streaming (Netflix, Spotify)" → "Streaming". */
export function shortName(name?: string | null): string {
  if (!name) return '';
  const cleaned = name.replace(/\s*\([^)]*\)/g, '').trim();
  return cleaned || name.trim();
}

/** Pluraliza correctamente con texto especial para 0 cuando aplica. */
export function pluralCount(
  count: number,
  singular: string,
  pluralWord: string,
  zeroText?: string
): string {
  if (count === 0 && zeroText) return zeroText;
  return `${count} ${count === 1 ? singular : pluralWord}`;
}

const SHORT_MONTHS_ES = [
  'ene', 'feb', 'mar', 'abr', 'may', 'jun',
  'jul', 'ago', 'sep', 'oct', 'nov', 'dic',
];

export function formatHourMinute12h(hour24: number, minute: number): string {
  const suffix = hour24 >= 12 ? 'p. m.' : 'a. m.';
  const h12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${h12}:${String(minute).padStart(2, '0')} ${suffix}`;
}

export function formatTime12h(hhmm: string): string {
  const [hStr, mStr] = (hhmm || '20:00').split(':');
  const h = parseInt(hStr, 10);
  const m = parseInt(mStr, 10);
  if (isNaN(h) || isNaN(m)) return hhmm;
  return formatHourMinute12h(h, m);
}

export function formatDayShort(dateStr: string): string {
  const parts = (dateStr || '').split('-').map(Number);
  if (parts.length !== 3 || isNaN(parts[1]) || isNaN(parts[2])) return dateStr;
  const monthLabel = SHORT_MONTHS_ES[parts[1] - 1];
  if (!monthLabel) return dateStr;
  return `${parts[2]} ${monthLabel}`;
}

export function formatRelativeBackup(isoOrRaw: string): string {
  const d = new Date(isoOrRaw);
  if (isNaN(d.getTime())) return isoOrRaw;
  const now = new Date();
  const diffMin = Math.max(0, Math.floor((now.getTime() - d.getTime()) / 60_000));
  if (diffMin < 1) return 'hace un momento';
  if (diffMin < 60) return `hace ${diffMin} min`;

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfDate = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const dayDiff = Math.round((startOfToday - startOfDate) / 86400_000);

  if (dayDiff === 0) {
    return `hace ${Math.max(1, Math.floor(diffMin / 60))} h`;
  }
  const timeStr = formatHourMinute12h(d.getHours(), d.getMinutes());
  if (dayDiff === 1) {
    return `ayer, ${timeStr}`;
  }
  return `${d.getDate()} ${SHORT_MONTHS_ES[d.getMonth()]}, ${timeStr}`;
}
