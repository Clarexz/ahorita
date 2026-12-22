# Prototipo del nuevo Inicio (v0.18)

Aprobado por los dos el 2026-12-22 (D161). Es la referencia visual de la v0.18; el plan está en
`docs/PLAN.md` §9 y las reglas, en `docs/DISENO.md`.

- `pantallas.png`: Inicio claro, Inicio con scroll, selector de mood, cortina, respuestas, Inicio
  oscuro, festejo, tarjeta Mitades, tarjeta Color y juntos.
- `reacciones.png`: los 16 moods, cuatro cuadros de cada reacción (cada 430 ms).
- `inicio.dc.html`: la fuente. No se abre sola en el navegador (usa el lienzo de Claude); se lee
  para sacar **medidas, trazos y tiempos exactos**:
  - `MOODS`: trazos de media cara en un lienzo de 46×100 (la otra mitad es el espejo), cambios al
    reaccionar (`re`), movimiento (`cls`) y lo que sale de la mascota (`p`).
  - `@keyframes`: cada movimiento (`r*` cuerpo y cara, `p*` partículas) con sus duraciones.
  - `gap`: separación de las mitades según los días. `corte` y `encima`: fondo partido y tinta que
    mejor se lee.

Los colores de las capturas están comprimidos: los buenos salen de `src/theme/tokens.ts` y
`src/lib/fruits.ts`. Nombres, fechas y textos son de ejemplo.
