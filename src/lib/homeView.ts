/**
 * Textos puros del Inicio nuevo (v0.18, D161): la cuenta grande de arriba y los renglones
 * discretos de abajo. Las pantallas solo los dibujan.
 */
import { formatNumber } from './dates';
import type { DistanceView } from './distance';
import type { Countdown } from './events';
import { homeLists, type ListSummaryLike } from './lists';
import type { HomeLoveLanguages } from './loveLanguages';
import { mascotGap } from './mascot';
import { apartNote, plannedValue, togetherNote } from './nextTime';
import { visitTitle, type VisitLike, type VisitPhase } from './visits';

type PlacedVisit = VisitLike & { place?: string | null };

export type HomeHero = {
  /** Lo que va arriba del número ("Faltan"); null cuando no hay número. */
  before: string | null;
  /** El número ("12 días", "Día 3") o, sin visita, la pregunta. */
  value: string;
  /** Nombre de la visita, si le pusieron uno. */
  title: string | null;
  note: string;
};

const join = (...parts: (string | null | undefined)[]) =>
  parts
    .map((p) => p?.trim())
    .filter(Boolean)
    .join(' · ');

/** La cuenta de arriba en cada momento: esperando, el día que se ven, juntos o sin visita. */
export function homeHero<T extends PlacedVisit>(
  phase: VisitPhase<T> | null,
  shortDate: (iso: string) => string,
): HomeHero {
  const named = (v: T) => (v.title?.trim() ? visitTitle(v) : null);
  if (phase?.phase === 'planned') {
    const { visit, daysUntil } = phase;
    return {
      before: daysUntil === 1 ? 'Se ven' : 'Faltan',
      value: plannedValue(daysUntil),
      title: named(visit),
      note: join(shortDate(visit.start_date.slice(0, 10)), visit.place),
    };
  }
  if (phase?.phase === 'together') {
    const { visit, day, totalDays, daysLeft } = phase;
    return {
      before: day === 1 ? 'Hoy se ven' : 'Juntos',
      value: `Día ${formatNumber(day)}`,
      title: named(visit),
      note: join(togetherNote(totalDays, daysLeft), visit.place),
    };
  }
  return {
    before: null,
    value: '¿Cuándo se vuelven a ver?',
    title: null,
    note: apartNote(phase?.daysSince ?? null),
  };
}

/** Ancho medio de una letra del número grande, en em (Bricolage 800 con su tracking). */
const HERO_EM = 0.49;

/** Tamaño del número grande para que quepa en un renglón de `width` dp. */
export function heroFontSize(value: string, width: number, max: number): number {
  return Math.min(max, Math.floor(width / (Array.from(value).length * HERO_EM)));
}

/** Rendija de la mascota según el momento. */
export function phaseGap(phase: VisitPhase | null): number {
  return mascotGap({
    together: phase?.phase === 'together',
    daysUntil: phase?.phase === 'planned' ? phase.daysUntil : null,
  });
}

// ---------------------------------------------------------------------------
// Renglones
// ---------------------------------------------------------------------------

export function distanceRowValue(
  view: Pick<DistanceView, 'kind' | 'together' | 'kmText'>,
  partnerName: string,
): string {
  switch (view.kind) {
    case 'both':
      return view.together ? 'Aquí mismo' : view.kmText;
    case 'only_me':
      return `Falta ${partnerName}`;
    case 'only_partner':
      return 'Activa la tuya';
    default:
      return 'Actívenla';
  }
}

/** "Súper, 4 pendientes" de la lista con más movimiento; sin listas, invita a crear una. */
export function listsRowValue(lists: readonly (ListSummaryLike & { title: string })[]): string {
  const first = homeLists(lists, 1).shown[0];
  if (!first) return 'Crear una';
  const left = Math.max(0, first.itemCount - first.doneCount);
  if (left > 0) return `${first.title}, ${left} ${left === 1 ? 'pendiente' : 'pendientes'}`;
  return first.itemCount === 0 ? `${first.title}, vacía` : 'Todo tachado';
}

export function loveRowValue(view: HomeLoveLanguages, partnerName: string): string {
  switch (view.state) {
    case 'both':
      return 'Los dos ya lo tienen';
    case 'only_me':
      return `Falta ${partnerName}`;
    case 'only_partner':
      return 'Haz el tuyo';
    default:
      return 'Hagan el test';
  }
}

/** Fecha especial próxima: "Mesario" · "en 28 días". */
export function specialRow(c: Pick<Countdown, 'title' | 'emoji' | 'daysUntil'>): {
  label: string;
  value: string;
} {
  return {
    label: c.emoji ? `${c.emoji} ${c.title}` : c.title,
    value:
      c.daysUntil <= 0
        ? 'hoy'
        : c.daysUntil === 1
          ? 'mañana'
          : `en ${formatNumber(c.daysUntil)} días`,
  };
}
