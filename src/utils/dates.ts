/**
 * Fechas locales (del teléfono), NO en UTC.
 *
 * ⚠️ No usar new Date().toISOString().slice(0, 10) para "hoy": eso da la fecha de Londres (UTC).
 * En EE. UU. después de las 7–8 p. m. ya sería "mañana" y el gasto quedaría con la fecha equivocada.
 */
export function localDateKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** "YYYY-MM" del mes local. */
export function localMonthKey(d: Date = new Date()): string {
  return localDateKey(d).slice(0, 7);
}
