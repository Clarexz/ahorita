# Prototipo de color en Preguntas y Juegos (v0.18.3)

**Aprobado el 2026-12-22:** Tarjeta de color y, en oscuro, lo de tu pareja neutro con su fruta (D174, D175).
La app usa `src/lib/topicColors.ts`. `index.html` se abre en el navegador: compara tres intensidades de color
(Tarjeta de color, Cuadrito y Cartel) en claro y oscuro, con las 40 frutas a elegir, y tres
tratamientos para lo de tu pareja en oscuro. Las imágenes son capturas de lo mismo.

- **Personas:** círculo o punto, en su fruta. **Cosas:** superficie entera o cuadrito, en tono suave.
- Cada categoría y cada juego es un tono (`CATS` y `GAMES`); la claridad y la intensidad son las
  mismas para todos (`.col`, `.solid`, `--tile`, `--draw`).
- Nombres, conteos y respuestas son de ejemplo.
