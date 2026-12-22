/**
 * Días juntos con un número distintivo (v0.18.1): ese día el número de Inicio se resalta. Son más
 * que los hitos que abren solo el festejo (`dayMilestone`); todos los hitos entran aquí.
 */

/** De tres cifras en adelante: antes de los 100 días casi cualquier número "se vería especial". */
const MIN_SPECIAL = 100;

/** Todas las cifras avanzan de uno en uno en la misma dirección: 123, 1234, 321, 4321. */
function isStaircase(digits: readonly number[]): boolean {
  const step = digits[1]! - digits[0]!;
  return Math.abs(step) === 1 && digits.every((d, i) => i === 0 || d - digits[i - 1]! === step);
}

/** Redondos (100, 200…), cifras repetidas (111, 777…), escaleras y pares repetidos (1212, 1313…). */
export function isSpecialDayCount(days: number): boolean {
  if (!Number.isInteger(days) || days < MIN_SPECIAL) return false;
  if (days % 100 === 0) return true;
  const text = String(days);
  if (/^(\d)\1+$/.test(text) || /^(\d\d)\1$/.test(text)) return true;
  return isStaircase([...text].map(Number));
}

/** El número ya con formato, cifra por cifra; la coma se queda con la de antes: `['1,', '2', …]`. */
export function digitTurns(value: string): string[] {
  return value.match(/\d\D*/g) ?? [];
}
