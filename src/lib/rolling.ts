/** Números que ruedan (v0.18.4, D177): qué cifras cambian entre dos textos como "12 días" y "11 días". */

export type RollCell = {
  /** Cifra (o coma) que queda. */
  char: string;
  /** La que se va; null si esa posición no cambia y '' si antes no había nada. */
  from: string | null;
};

export type RollPlan = {
  prefix: string;
  cells: RollCell[];
  suffix: string;
  /** 1 si el número sube (la nueva entra desde abajo), -1 si baja. */
  dir: 1 | -1;
};

const PATTERN = /^(\D*)(\d[\d,]*)(.*)$/;

/** Cómo rodar de `from` a `to`, o null si no son el mismo tipo de texto ("2 días" → "Mañana"). */
export function rollPlan(from: string, to: string): RollPlan | null {
  const a = PATTERN.exec(from);
  const b = PATTERN.exec(to);
  if (!a || !b || a[1] !== b[1] || a[2] === b[2]) return null;
  const before = a[2]!;
  const after = b[2]!;
  const cells = Array.from(after, (char, i) => {
    // Se comparan desde la derecha: unidades con unidades.
    const old = before[before.length - after.length + i] ?? '';
    return { char, from: old === char ? null : old };
  });
  const value = (text: string) => Number(text.replace(/,/g, ''));
  return { prefix: b[1]!, cells, suffix: b[3]!, dir: value(after) > value(before) ? 1 : -1 };
}
