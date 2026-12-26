/**
 * Utilidades puras para dividir gastos compartidos y préstamos por persona.
 */

export function splitSharedNames(raw?: string | null): string[] {
  if (!raw || !raw.trim()) return [];
  return raw
    .split(/,|\/|\s+\by\b\s+/i)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

export function roundMoney2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

export interface PersonShare {
  personName: string;
  amount: number;
}

/**
 * Calcula cuánto debe cada persona en un gasto recurrente compartido.
 * - Si hay nombres en `sharedWithNames`, reparte `(total - miParte)` entre esos nombres
 *   y ajusta la diferencia de redondeo a centavos en la última persona.
 * - Si no hay nombres, deja un solo préstamo "Compartido".
 */
export function computeSharedPersonShares(params: {
  totalAmount: number;
  myShareAmount?: number;
  sharedPeopleCount?: number;
  sharedWithNames?: string;
}): PersonShare[] {
  const { totalAmount, myShareAmount, sharedPeopleCount, sharedWithNames } = params;
  const names = splitSharedNames(sharedWithNames);
  const peopleCount =
    names.length > 0 ? names.length + 1 : Math.max(2, sharedPeopleCount || 2);

  const myShare =
    myShareAmount !== undefined && myShareAmount > 0
      ? myShareAmount
      : totalAmount / peopleCount;

  const owedByOthers = Math.max(0, roundMoney2(totalAmount - myShare));
  if (owedByOthers <= 0) return [];

  if (names.length === 0) {
    return [{ personName: 'Compartido', amount: owedByOthers }];
  }

  return splitAmountEqually(owedByOthers, names);
}

/**
 * Reparte un monto total en partes iguales entre `names`,
 * sumando cualquier diferencia de redondeo a centavos a la última persona.
 */
export function splitAmountEqually(totalAmount: number, names: string[]): PersonShare[] {
  if (names.length === 0) return [];
  const total = Math.max(0, roundMoney2(totalAmount));
  if (total <= 0) return names.map((personName) => ({ personName, amount: 0 }));

  const n = names.length;
  const baseShare = roundMoney2(total / n);
  const diff = roundMoney2(total - baseShare * n);

  return names.map((personName, idx) => ({
    personName,
    amount: idx === n - 1 ? roundMoney2(baseShare + diff) : baseShare,
  }));
}
