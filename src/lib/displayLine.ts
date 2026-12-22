/**
 * Interlineado de un valor gigante en Bricolage: las cifras solas caben en 0.95; con coma o letras
 * que bajan ("1,408", "Hoy") hace falta más o se cortan por abajo.
 */
export function displayLineRatio(text: string): number {
  return /^\d*$/.test(text) ? 0.95 : 1.15;
}
