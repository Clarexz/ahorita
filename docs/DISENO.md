# Sistema de diseño — "ahorita" (v2)

> **Este documento es ley** (PLAN §8.5). Toda pantalla lo sigue. Si una fase necesita algo que no
> está aquí, primero se extiende el sistema (token o componente, con su entrada en este archivo) y
> después se usa en la pantalla. Nunca se improvisan estilos sueltos en una pantalla.
>
> Fuente: manual de marca `docs/rebranding/ahorita-brand-guidelines.pdf` (y su HTML
> `docs/rebranding/noviecitos-brand/html/guidelines.html`). Los huecos del manual (modo oscuro,
> acento de acción, semánticos, movimiento) se resolvieron en el prototipo aprobado
> `docs/design/ahorita-prototipo.html` (Fase 12A, D97–D103). Reemplaza al sistema "Bitácora" (D24).

---

## 1. Concepto

**"Dos mitades que se buscan."** ahorita es el lugar chiquito donde dos personas lejos se sienten
cerca, todos los días. El símbolo son dos medias lunas —una por persona— que se acercan pero nunca
se tocan: siempre queda una **rendija**. Cada quien elige una **fruta**, y esa fruta es su color en
toda la app.

### Principios (del manual)

1. **Chiquito.** Poco, claro y con aire. Si estorba, se quita. *Si dudas, quita algo.*
2. **Juguetón.** Nos reímos primero y nos ponemos serios después.
3. **De a dos.** Privada, sin anuncios ni premium. Solo ustedes.
4. **Honesto.** Lo que ves es lo que hay: sin trucos ni culpas.

### Reglas que mandan sobre todo lo demás

- **La fruta dice quién es quién, nunca qué hacer.** Tu fruta marca lo tuyo (tu mitad del símbolo,
  tu respuesta, tu aro, la pestaña activa); la de tu pareja, lo suyo. Las acciones van en Tinta.
- **Números siempre en display** (Bricolage Grotesque ExtraBold, cifras tabulares).
- **Frases en minúscula con mayúscula inicial.** MAYÚSCULAS solo en etiquetas (`label`).
- **Mínimo 14 sp** para cualquier texto.
- **Aire:** mínimo una media luna de espacio alrededor de todo; un solo dato importante por bloque.

---

## 2. Tokens

Única fuente: `src/theme/tokens.ts`, consumidos con `useTheme()`. Nada de hex sueltos en
pantallas ni componentes (salvo `src/lib/fruits.ts`, que es dominio, y `src/widgets/`, que dibuja
fuera de React Native y lee las mismas constantes).

### 2.1 Color neutro

| Token | Claro | Oscuro | Uso |
|---|---|---|---|
| `bg` | **Hueso** `#FFFDF8` | **Noche** `#141417` | Fondo de toda pantalla |
| `surface` | **Arena** `#F4EFE3` | **Carbón** `#1F1F24` | Tarjetas, inputs, filas agrupadas |
| `surface2` | **Arena 2** `#EAE3D3` | **Carbón 2** `#2A2A31` | Chips, botón secundario, cosas dentro de una tarjeta |
| `ink` | **Tinta** `#1B1B1F` | **Hueso** `#FFFDF8` | Texto e íconos |
| `inkMuted` | **Grafito** `#5E5E66` | **Niebla** `#A3A1A8` | Texto secundario, notas, etiquetas |
| `line` | Tinta 10 % | Hueso 10 % | Divisores de 1 dp |
| `action` | Tinta `#1B1B1F` | Hueso `#FFFDF8` | Botón principal (D99) |
| `onAction` | Hueso | Tinta | Texto del botón principal |
| `scrim` | Tinta 40 % | negro 60 % | Detrás de hojas y diálogos |

Modo oscuro (D98): parte del reverso del logo (Hueso sobre Tinta) con una Tinta más honda de
fondo. Se separa con superficies, **no con sombras**. Las frutas no cambian entre modos.

### 2.2 Frutas (`src/lib/fruits.ts`)

| Fruta | Hex | Encima | Sugerida |
|---|---|---|---|
| Sandía | `#F2495C` | Tinta | Mango |
| Mango | `#FFC24B` | Tinta | Sandía |
| Mandarina | `#FF8A3D` | Tinta | Uva |
| Limón | `#C5DC3A` | Tinta | Pitaya |
| Uva | `#8B5CF6` | Hueso | Limón |
| Arándano | `#3F6BFF` | Hueso | Mandarina |
| Pitaya | `#E83E9C` | Tinta | Limón |

- **Pares bloqueados:** Sandía–Pitaya, Sandía–Mandarina, Mango–Limón, Mango–Mandarina,
  Uva–Arándano, Uva–Pitaya, y nunca la misma fruta (D100).
- **Por defecto:** Sandía + Mango (id menor Sandía). Si solo uno eligió, el otro toma la sugerida.
  `resolveFruits()` decide; SQL lo replica en `private.effective_fruit`.
- En el tema: `theme.fruit.me` y `theme.fruit.partner` (objeto `Fruit`: `hex`, `on`, `name`).
- **Tinte de fruta** (respuestas sin abrir, historial): la fruta mezclada al **22 %** sobre Hueso en
  claro (`theme.tint(fruit)`). **En oscuro no hay tinte** (v0.18.3, D175): se ven lodosos, así que la
  tarjeta va en `surface` y la fruta aparece viva en un `FruitDot`, un aro o una etiqueta ("Te toca").
  El texto encima siempre es `ink`.
- **Burbujas de Inicio** (v0.18): la misma regla; en oscuro solo el aro dice de quién son.
- **Fruta sólida** (v0.18): un bloque completo en la fruta de alguien dice "esto es suyo": la
  pregunta que tu pareja ya contestó y las dos respuestas ya abiertas. **Un solo bloque sólido
  grande por pantalla** (la pareja de respuestas cuenta como uno). Texto y botón encima en
  `fruit.on`; nunca `ink` ni `inkMuted`.

#### 2.2.1 Color de categorías, temas y juegos (D174, `src/lib/topicColors.ts`)

Cada categoría y cada juego tiene su **tono** (`TOPIC_HUES`); los temas reutilizan los de las categorías.
Prototipo aprobado: `docs/design/color-v0.18.3/`.

- **Una fruta es una persona; un tono es una cosa.** La fruta es viva y va en círculos, puntos y
  etiquetas. El tono es suave y va en una **tarjeta entera** o un **encabezado**, nunca en un círculo ni en
  la mascota.
- Claridad e intensidad fijas en OKLCH; solo cambia el tono. `theme.topicColors(llave)` da `bg`, `art`
  (el dibujo grande, la pista de una barra) y `muted` (texto secundario, en lugar de `inkMuted`).

  | | `bg` | `art` | `muted` |
  |---|---|---|---|
  | Claro | 0.905 / 0.06 | 0.81 / 0.095 | 0.40 / 0.05 |
  | Oscuro | 0.35 / 0.072 | 0.46 / 0.095 | 0.84 / 0.035 |

- Una llave desconocida (categoría nueva en el servidor) toma siempre el mismo tono; al agregarla a
  `content/`, se le da el suyo.
- No se usan para acciones ni estados. Dentro de una categoría o un juego, preguntas y opciones siguen
  neutras: ahí manda quién contestó.

### 2.3 Semánticos (D101)

Ninguna fruta dice "error": una fruta es una persona. Solo dos colores fuera del sistema, **siempre
con ícono y texto**, nunca solo color:

| Token | Claro | Oscuro | Uso |
|---|---|---|---|
| `danger` | **Chile** `#B3261E` | `#FF8A80` | Errores, "Salir de la pareja", borrar |
| `success` | **Nopal** `#1D7A4A` | `#6BD49A` | "Listo", confirmaciones |

Avisos e información: `ink` con ícono sobre `surface` (componente `Notice`, tono `info`).

### 2.4 Tipografía

**Bricolage Grotesque ExtraBold** (display, `@expo-google-fonts/bricolage-grotesque`) +
**Albert Sans** 400/500/600/700 (texto, `@expo-google-fonts/albert-sans`). Ambas OFL.

| Variante | Fuente | Tamaño / línea (dp) | Tracking | Uso |
|---|---|---|---|---|
| `hero` | Bricolage 800 | 76 / 78 | −4 % | La cuenta de Inicio; se achica para caber en un renglón |
| `display` | Bricolage 800 | 56 / 58 | −3 % | El número protagonista ("12 días") |
| `h1` | Bricolage 800 | 40 / 44 | −2.5 % | Título de pantalla |
| `h2` | Bricolage 800 | 28 / 32 | −2 % | La pregunta del día, títulos de hoja |
| `h3` | Bricolage 800 | 22 / 28 | −1.5 % | Títulos de tarjeta y de sección |
| `num` | Bricolage 800 | 32 / 36 | −2 % | Números secundarios (412, 47) |
| `body` | Albert 400 | 18 / 26 | 0 | Texto corrido, respuestas |
| `bodyStrong` | Albert 700 | 18 / 26 | 0 | Renglones de lista, énfasis |
| `ui` | Albert 600 | 16 / 22 | 0 | Botones, nombres, chips grandes |
| `note` | Albert 400 | 14 / 20 | 0 | Notas, fechas, "hace 5 min" (`inkMuted`) |
| `label` | Albert 600 | 14 / 20 | +10 %, MAYÚSCULAS | Etiquetas de sección |

Wordmark: Bricolage 800, tracking −4.5 %, **siempre** "ahorita" en minúsculas; la "o" se parte en
las dos frutas con una rendija de 8 % (componente `Wordmark`). Nunca "Ahorita" en el logo; en
texto corrido sí se escribe "ahorita" en minúscula también.

### 2.5 Espaciado, radios y elevación

- Espaciado: `xxs 2 · xs 4 · sm 8 · md 12 · lg 16 · xl 24 · xxl 32 · xxxl 48`.
  Gutter de pantalla **20 dp**; separación entre bloques de una pantalla **24 dp**.
- Radios: `sm 12` (chips, inputs chicos) · `md 18` (avisos, comentarios) · `card 24` (tarjetas y
  fotos) · `sheet 28` (hojas) · `pill 999` (botones, segmentos).
- Elevación: **sin sombras** en tarjetas. Solo `Sheet` y `Toast` llevan una sombra suave
  (`0 8px 24px -8px` del scrim). Nada de bordes gruesos ni efectos 3D.

### 2.6 Tamaños fijos

Toque mínimo 48 dp. Botón 50 dp de alto. Avatar 64 (Inicio), 40 (listas), 28 (comentarios).
Símbolo en app 24, 48 y 96 dp. Pestaña activa: círculo de 48 dp.

---

## 3. Símbolo y logo

- `Symbol`: dos medias lunas (izquierda = tú, derecha = tu pareja, salvo que se indique) con
  rendija de 8 % del diámetro. Se dibuja en código (react-native-svg) para cambiar de fruta.
  Geometría en `viewBox 0 0 100 100`: `M46 4 A46 46 0 0 0 46 96 Z` y `M54 4 A46 46 0 0 1 54 96 Z`.
- `Wordmark`: horizontal (símbolo + nombre), apilado o solo nombre. Sin estirar, girar, sombras,
  colores que no sean frutas ni cambiar tipografía.
- Espacio libre: la mitad del ancho de una media luna. Tamaño mínimo del símbolo: 16 dp.

---

## 4. Iconografía

Set propio en `src/components/icons/paths.ts`: **trazo 2 dp en retícula de 24, puntas y uniones
redondas, círculos y arcos primero, esquinas con radio generoso**. Color `ink` en reposo; activo =
relleno de tu fruta detrás (pestañas). Base del manual: `home`, `question`, `mood`, `stories`,
`memories`, `countdown`, `distance`, `lists`, `games`, `love`, `stats`, `bell`. Extendidos en el
mismo estilo: `more`, `person`, `couple`, `fruit`, `suitcase`, `widgets`, `signal`, `door`,
`leave`, `chevron`, `back`, `plus`, `lock`, `send`, `spark`, `pin`, `alert`, `check`, `close`,
`map`, `camera`, `photo`, `pencil`, `trash`, `download`, `share`, `eye`, `archive`, `calendar`, `clock`,
`gift`, `settings`, `search`, `undo`, `type`, `sticker`, `envelope`, `chart`, `cloudOff`, `smile`. Si falta
uno, se dibuja con estas reglas (referencia: Material Symbols Rounded peso 500), nunca se usa un
emoji como ícono del sistema. Los emojis solo existen como **contenido** (moods, reacciones).

---

## 5. Movimiento y háptica (D102)

Juguetón pero corto. Tokens en `theme.motion`:

| Token | Valor | Para |
|---|---|---|
| `tap` | 120 ms, escala 0.97 | Presionar botones y tarjetas |
| `base` | 220 ms, `Easing.bezier(.2,.8,.2,1)` | Cambios de estado, fundidos |
| `exit` | 160 ms, ease-in | Salidas |

**Sin rebotes y sin entradas desde abajo:** no hay `spring` ni elementos que suban al aparecer. Todo es fundido o timing corto con `base`; la `Sheet` se desliza con `base` sin sobrepaso y las pantallas modales entran con `fade`.

**Excepción (D162): el rebote solo vive en los personajes y en las celebraciones.** La mascota brinca, se
estira y suelta corazones (§9.1); la chispa de la racha brinca y crece (§9.2); el festejo tiene confeti y un número que sube. Botones, hojas,
tarjetas y cambios de pantalla siguen sobrios.

- **Firma — la rendija:** las dos mitades llegan desde fuera (±26 dp) con timing `base` (sin rebote) y se quedan sin
  tocarse. Se usa en el splash animado y al completar algo "de a dos" (`ArrivalOverlay`). En Inicio
  la mascota llega igual, desde ±90 dp en 700 ms.
- **La cortina** (`AnswerCurtain`, v0.18): cuando ya contestaron los dos, dos paneles de sus frutas
  con media cara feliz cada uno se cierran **solo sobre las dos tarjetas** (500 ms), se quedan un
  momento y se abren dejando ver las respuestas. Reemplaza a `ArrivalOverlay` en la pregunta. Con
  "reducir movimiento" no hay cortina.
- **Cargando:** `LoadingSymbol`, las mitades de la mascota respiran (se separan 4 dp y regresan, 1.2 s). No hay
  spinners ni esqueletos de renglones.
- **Pestaña activa:** el círculo de fruta crece de 0.6 a 1 con timing `base` y el ícono hace su gesto una vez
  (`TabIcon`, 460 ms, sin rebote): se abre la puerta, el signo ladea la cabeza, gira el aro, sale el sol,
  los puntos hacen la ola.
- **Números que ruedan** (`RollingNumber`, D177): 700 ms, solo las cifras que cambian; entran desde abajo si
  sube y desde arriba si baja. En Inicio, una vez por cambio y con el número a la vista.
- **Fotos que se expanden** (`ExpandingPhoto`, D178): del diario a la memoria en 320 ms y de regreso en 240;
  al visor en 300. La foto nunca se deforma: solo cambia su recorte. La pantalla de atrás entra en fundido.
- **La racha se enciende** (`StreakChip`): la chispa escala de 0.4 a 1 girando −12° → 0°.
- **Reducir movimiento** (`useReducedMotion`): todo se vuelve un fundido de 150 ms.
- Háptica: `light` al tocar mood, pestañas y reacciones; `success` al contestar y al completar algo
  de a dos; `warning` en confirmaciones destructivas.

---

## 6. Voz y tono

Habla como te escribirías con quien quieres: **juguetona, cálida, breve, directa**. Español de
México, de tú, "ustedes" y "celular". Nada de regaños ni culpas.

| Dónde | Ejemplo |
|---|---|
| Título | Falta menos de lo que parece. |
| Cuerpo | Ya contestó la pregunta de hoy. Ahora te toca a ti. |
| Botón | Contestar |
| Notificación | **Ximena** · Cambió su mood. Entra a ver cómo está. |
| Error | No pudimos mandarlo. Tu celular está sin señal; lo intentamos otra vez. |
| Vacío | Aquí irá su primera memoria. ¿Cuál sería? |

**Nunca decimos:** "usuario", "premium", "desbloquear", "conectar con tu pareja", "experiencia".
Nada de signos de admiración en cadena. Si una frase se puede decir más chiquito, se dice más
chiquito. Ya no se habla de "libreta", "cuaderno", "hoja" ni "pegar" (era "Bitácora").

---

## 7. Componentes

En `src/components/`, exportados desde `@/components`, solo con tokens. Cada uno con sus estados
en el Catálogo de diseño (`/catalogo`).

| Componente | Qué es | Variantes / props | Estados |
|---|---|---|---|
| `Screen` | Fondo `bg`, safe area, gutter 20, `scroll`, `refreshing`/`onRefresh` (indicador en tu fruta) | `scroll`, `padded` | refrescando |
| `ScreenHeader` | Título `h1` + `label` opcional arriba + acción a la derecha; con `back` muestra flecha y texto de regreso | `title`, `label`, `right`, `back` | — |
| `TopicHeader` | Encabezado de lado a lado en el color de una categoría, tema o juego (§2.2.1), hasta la barra de estado. Va en `Screen padded={false} topColor={...}` | `topic`, `title`, `body`, `note`, `emoji` o `icon` (dibujo de la esquina), `back`, `onBack` | — |
| `Text` | Escala §2.4 | `variant`; `tone` = `ink`·`muted`·`danger`·`success`·`onFruit` | — |
| `Button` | Píldora de 50 dp | `primary` (`action`), `secondary` (`surface2` + `ink`), `ghost` (solo texto `ink` 600), `danger` (texto Chile); `onFruit` (sobre fruta sólida: fondo `fruit.on`), `fullWidth`, `icon`, `size: 'md'|'sm'`; sin `fullWidth` mide su contenido y respeta la alineación del padre (en un padre que estira, envuélvelo en `alignItems: 'flex-start'`) | normal, presionado (`tap`), deshabilitado (40 % opacidad), cargando (`LoadingSymbol` chico) |
| `GoogleButton` | "Continuar con Google": píldora de 50 dp con el logo "G" a color y borde de 1 dp, siguiendo las guías de marca de Google (claro: fondo `#FFFFFF`, borde `#747775`, texto `#1F1F1F`; oscuro: `#131314`, `#8E918F`, `#E3E3E3`). Son colores de Google, la misma excepción que las frutas (dominio, no tokens). Solo se muestra con `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`; va bajo un separador "o" después del formulario de correo | `onPress`, `loading`, `disabled`, `title` | normal, presionado, deshabilitado, cargando |
| `IconButton` | Ícono tocable 48×48 | `plain`, `filled` (círculo `action`), `soft` (círculo `surface2`) | normal, presionado, deshabilitado |
| `Card` | Superficie `surface`, radio 24, padding 18, sin sombra | `tone`: `surface` · `me` · `partner` (tinte de fruta; neutra en oscuro); `topic` (color de una categoría, tema o juego); `onPress` | normal, presionado |
| `Symbol` | §3 | `size`, `left`/`right` (`Fruit` o llave), `animate`: `none`·`arrive`·`breathe` | — |
| `Wordmark` | §3 | `size`, `layout`: `name`·`horizontal`·`stacked` | — |
| `Avatar` | Foto o inicial sobre `surface2`; aro de fruta 3 dp con separación `bg` | `size`, `fruit`, `ring`, `newDot` (punto de story nueva); `initialOf(nombre)` se exporta aparte | cargando, sin foto |
| `MoodBubble` | Burbuja con pico arriba en el tinte de la fruta: emoji + mood + nota | `fruit`, `empty` (contorno `line`, "¿Y tú?"), `note` (varias líneas), `pulse` (sube al llegar un mood nuevo: resorte; fundido con reducir movimiento) | vacío, cargando |
| `FruitDot` | Punto de 12 dp de la fruta: "esto es de…" | `fruit`, `size` | — |
| `FruitPicker` | Las 40 frutas por grupo de color (encabezado por grupo y rejilla de 4 columnas, D129); solo la que eligió tu pareja se bloquea con candado y "es de X" (D150), sugerida marcada; vista previa con `Symbol` | `value`, `partnerFruit`, `partnerName`, `onChange` | seleccionada (aro `ink`), bloqueada (30 %) |
| `AnswerCard` | Respuesta de una persona: `FruitDot` + nombre + texto, fondo tinte de su fruta; `solid` (ya abiertas) va en fruta sólida con todo en `fruit.on`; `locked` muestra renglones borrosos y "Se abre cuando contestes." | `fruit`, `name`, `text`, `locked` | revelándose (§5) |
| `StatTile` | Número `num` + nota, sobre `surface`; tocable se achica al presionar | `value`, `label`, `icon`, `iconColor` (p. ej. tu fruta en la racha), `onPress`, `accessibilityHint` | presionado (si es tocable) |
| `RollingNumber` | Texto con un número que rueda al cambiar (§5) | `value` (el texto completo), `variant` y lo de `Text` | quieto, rodando, reducir movimiento |
| `StreakPet` | La chispa de la racha (§9.2). Si `days` sube a la vista, brinca; si cruza de etapa, crece | `days`, `face`: `asleep`·`calm`·`happy` (`petFace`), `size` (64) | cinco etapas y dormida |
| `Chip` | Píldora `surface2` | `selected` (fondo `ink`, texto `bg`), `icon`, `iconColor` | seleccionado, deshabilitado |
| `Segmented` | Píldora `surface` con opciones; la activa en `ink`. Mide lo que dicen (cada opción con `minWidth` 88); `fullWidth` la estira y reparte por igual | `options`, `value`, `fullWidth` | — |
| `Input` | Campo `surface`, radio 18, texto `body`; foco = contorno 2 dp de tu fruta | `label`, `error`, `multiline`, `icon` (a la izquierda, p. ej. `search`) | foco, error (texto Chile + ícono), deshabilitado |
| `ListRow` / `ListGroup` | Renglón de 52 dp: ícono `ink`, texto `body`, chevrón `inkMuted`; divisor `line`. `ListGroup` pone la etiqueta arriba | `tone: 'danger'`, `right`, `divider` | presionado (`surface`), deshabilitado |
| `Sheet` | Hoja inferior radio 28, `bg`, agarradera | `title` | — |
| `Toast` | Píldora `ink` con texto `bg` y ícono | `tone` `info`·`success`·`danger` | — |
| `Notice` | Aviso en `surface`, radio 18, ícono + texto; `danger`/`success` colorean el ícono | `tone`, `action`; `children` acepta texto suelto o varias partes (`Text` anidados) | — |
| `EmptyState` | La mascota (`MascotPair`, 104 dp) + `h3` + nota + acción opcional; con humor. La cara dice qué pasó: sin señal `soSo`, ya no existe o sin resultados `thinking`, falla nuestra `stressed`, primera vez `smitten`/`happy`/`excited`. Al tocarla actúa; a los 20 s se queda quieta | `face` (por defecto `calm`), `title`, `body`, `action` | — |
| `LoadingSymbol` | La mascota tranquila que respira (§5); de menos de 40 dp (botones, fotos), el símbolo sin cara | `size` (56) | — |
| `ArrivalOverlay` | Las mitades llegan y aparece una frase corta | `text`, `onDone` | — |
| `AnswerCurtain` | La cortina (§5) sobre las dos respuestas; oculta el contenido hasta cerrarse | `active`, `left`/`right` (frutas), `onCovered`, `onDone` | cerrando, cerrada, abriendo, reducir movimiento |
| `Mascot` | La mascota viva (§9.1): dos mitades, cada una con la cara de su mood y tocable por separado | `me`/`partner` (`fruit`, `face`, `react`, `onPress`), `gap`, `height` (187 en Inicio), `active` | reposo, actuando, detenida (`active` falso), reducir movimiento |
| `MascotFace` | Media cara quieta, en un solo Svg | `face`, `side`, `height`, `fruit` (sin ella, solo la cara para ponerla sobre un fondo de fruta) | — |
| `TabBar` | 5 pestañas solo ícono (con `accessibilityLabel`); activa = círculo de tu fruta (`on` encima) | — | activa (timing `base`) |
| `Checkbox` | Casilla redonda; marcada = círculo de tu fruta con palomita | `size`: `md` (26) · `lg` (círculo de 32, detalle de listas) | — |
| `PermissionNote` | Estado de un permiso: activo, por pedir, bloqueado o solo-celular | `kind`: `notifications` · `location` (cada uno con sus textos) | — |
| `Toggle`, `DateField`, `TimeField`, `CodeInput`, `InviteCode`, `AvatarPicker`, `SoftAskNote`, `Divider`, `FieldError` | Mismos contratos que antes, redibujados con estos tokens (Toggle encendido = tu fruta) | — | — |
| `Sticker` | Sticker de stories: círculo de fruta con frase corta en display (manual §15) | `text`, `fruit` | — |
| `ShareCard` | Tarjeta-imagen para compartir: lienzo vertical 1080×1350 que no depende del modo del celular, `Wordmark` + `Symbol`, etiqueta, número en display, línea y las dos frutas con nombre. Las medidas son del lienzo, no dp de pantalla (sale a 1080×1350 px). `cardStyle` elige el estilo (§8; claro si no se pasa). El hook `useShareCard` la captura con `captureRef` y la manda con `expo-sharing` | `data` (`streak`·`together`·`visit`·`anniversary`·`monthiversary`·`game`), `meName`, `partnerName`, `scale` (vista previa) | — |

**Retirados** (no se usan más): `Paper`, `Tape`, `Polaroid`, `Stamp`, `Doodle`, `FoldedNote`,
`Note` (post-it), `PageHeader`, `GridColumns`, `GridScore`, `Tally`, `SealOverlay`,
`LoadingLines` y las ilustraciones `PencilNote`, `EmptyPolaroid`, `Scene`, `CloudOff`,
`WaitingIllustration`.

---

## 8. Patrones de pantalla

- **Estructura:** `ScreenHeader` (o el encabezado propio de Inicio) → bloques separados 24 dp →
  acción principal. Una sola acción principal (`primary`) por pantalla.
- **Pestañas:** Inicio · Pregunta · Stories · Memorias · Más (íconos del manual).
- **Inicio** (v0.18, D161), en este orden. La mascota es la protagonista y lo demás baja de volumen:
  1. `Wordmark` sin símbolo (la mascota ya es el símbolo) y la fecha en `note`.
  2. **La cuenta**: "Faltan" en `h3`, "12 días" en `hero` y fecha · lugar. Juntos: "Juntos" + "Día 3".
     Sin visita: "¿Cuándo se vuelven a ver?" en `h1` y Planear visita.
  3. **La mascota**, con 34 dp de aire arriba para lo que brinca. Tocar a tu pareja la hace actuar su
     mood; tocar tu mitad abre el selector y actúa al guardarlo.
  4. **Dos burbujas** con pico hacia su mitad: `FruitDot` + nombre, mood y mensaje completo. Un avatar
     de 36 con aro (y punto si hay story nueva) abre las stories.
  5. **La pregunta**: el único bloque grande de color. En la fruta de tu pareja si ya contestó y te
     toca; en `surface` en los demás casos.
  6. Días juntos (con compartir) y racha con su chispa (§9.2), en `num` a 28, centrados sobre su etiqueta y
     **siempre en un solo renglón**, sin tarjeta. En un **día especial** (redondo,
     cifras repetidas, escalera o pares repetidos; `isSpecialDayCount`) una
     sola diagonal parte el número completo en sus dos frutas, con la sombra tonal de la mascota (así se leen las
     claras sobre Hueso), y detrás de los días cae confeti chico y lento (`DaysConfetti`); con
     "reducir movimiento" se queda quieto.
  7. **Renglones discretos** de 52 dp con divisor `line`: distancia, un día como hoy, listas, cómo han
     andado, lenguajes del amor y la fecha especial próxima. Título a la izquierda y un dato corto.
- **Pregunta del día:** `label` + racha en `Chip` con chispa; la pregunta en `h2`; `AnswerCard`
  de tu pareja (cerrada hasta que contestes) y tu `Input`; al contestar, si tu pareja ya lo hizo, la cortina (§5)
  y las dos respuestas en su fruta sólida; comentarios en burbujas `surface` con `FruitDot`.
- **Preguntas y Juegos** (v0.18.3): categorías en 2 columnas y temas en carrusel, en su color, con el
  emoji arriba y el nombre abajo; los juegos, en su color con su ícono grande asomado en la esquina
  (`GameCard`). Al entrar, el color sigue en el `TopicHeader`.
- **Listas de cosas** (memorias, eventos, listas, visitas): agrupadas por mes con `h3` en
  minúscula ("noviembre") y conteo en `note`. Fotos con radio 24, sin marco.
- **Más:** `ListGroup` "De a dos" (Cuentas regresivas, Listas, Juegos, Distancia, Visitas,
  Lenguajes del amor, Estadísticas), "Ustedes" (Tu fruta, Mi perfil, Nuestra pareja, Avisos,
  Widgets) y "Cuenta" (Estado del servidor, Cerrar sesión, Salir de la pareja en `danger`). Arriba,
  tarjeta con tu avatar, nombre y fruta.
- **Festejo** (v0.18; más motivos en la v0.18.2, D171): pantalla completa partida en las dos frutas con
  una carita, el número que sube (1.8 s), confeti y abajo "Compartir" y "Regresar". El de días juntos se
  abre al tocar los días o el ícono de compartir de Inicio. Además **sale solo**, una vez cada uno y solo
  el más importante del día, en este orden:

  | Motivo | Número | Debajo | Globito | Carita y confeti |
  |---|---|---|---|---|
  | Día de verse (empieza una visita) | "Hoy" (fijo) | se · ven | "Esperaron 41 días" | enamorada, corazones |
  | Aniversario | años | años · juntos | "Feliz aniversario" | enamorada, corazones |
  | Hito de días (`milestoneToday`) | días | días · juntos | — | feliz, papelitos |
  | Récord de racha (al superar el anterior) | días | días · al hilo | "Nuevo récord, antes 10" | emocionada, papelitos |
  | Mesario | meses totales | meses · juntos | "Feliz mesario" | feliz, papelitos |

  El globito va en `ink` con texto `bg` porque cruza la rendija. Sale al ver Inicio, nunca encima de otra
  pantalla ni de "Ya están los dos". Es celebración: aquí sí hay rebote.
- **Tarjeta para compartir** (v0.18): toda tarjeta (días juntos, racha, juegos y festejos) pasa por `/share`
  para elegir entre cuatro estilos. **Claro** y **Oscuro** (fondo Hueso o Noche),
  **Mitades** (las dos frutas; corte vertical, horizontal o diagonal) y **Color** (una de las 40
  frutas). La tinta es la de más contraste; en Mitades, la que mejor se lee en la fruta más difícil,
  y el símbolo y los puntos llevan borde de esa tinta. Se recuerda el último estilo.
- **Formularios:** `ScreenHeader` con `back`, campos `Input`, botón `primary` `fullWidth` abajo.
- **Errores:** `Notice tone="danger"` cerca de donde pasó, con qué hacer. **Vacíos:** `EmptyState`.
  **Cargando:** `LoadingSymbol` centrado.
- **Fotos de una memoria (visor)** (v0.18.4): siempre de noche, la foto completa sin recorte, zoom hasta 4×
  (pellizco o doble toque), a los lados cambia de foto y hacia abajo se cierra regresando a su lugar.
- **Stories (visor):** siempre de noche (`ThemeProvider scheme="dark"`); barra de progreso en la
  fruta de quien publicó.

---

## 9. Widgets (D103, manual §09–10)

Seis widgets **1×1**, cada uno con su forma, **sin fondo**: la forma ocupa 60 % del cuadro y un
solo dato va debajo.

| Widget | Forma | Dato |
|---|---|---|
| Días juntos | Corazón partido en las dos frutas con rendija | "412 días" |
| Mood de tu pareja | La **mascota** con la cara y la postura del mood de tu pareja (§9.1) | "feliz" (el mood) |
| La próxima vez | Media luna de tu fruta que se llena con la de tu pareja conforme se acerca la visita | "faltan 12" |
| Distancia | Dos círculos (tú, tu pareja) con ruta punteada; más cerca, menos espacio | "1,240 km" |
| Story de tu pareja | Foto en círculo con aro de las dos frutas y punto si hay nueva | "nueva" |
| Racha (nuevo) | Chispa grande (tu fruta) y chica (su fruta) | "47 días" |

- **Estilo tonal** (D128; reemplaza el vidrio simulado de D103): cada pieza en su fruta al 100 % y,
  debajo, una copia de la misma fruta oscurecida 30 % y desplazada 4 hacia abajo (lienzo de 100).
  Sin brillos, transparencias ni contornos; se ve igual en claro y en oscuro. Detalles en blanco.
- Texto blanco 600 con sombra oscura. Estado vacío: la mascota tranquila.
- Una fruta es tú; la otra, tu pareja.

- **Escarcha** (D141, v0.14.0): cada widget tiene también una variante `<Nombre>Frost` con el mismo
  nombre visible: gris neutro `#8A8A90` translúcido (tu pieza 0.45, la de tu pareja 0.32, neutro
  0.38), contorno blanco 0.5, avance en blanco 0.75 y detalles/texto en blanco (`FROST` en
  `src/widgets/components/svg.ts`). Plano: sin desenfoque (Android no lo permite), brillos ni
  degradados. Las fotos de story siguen en color.
- **Mensaje de tu pareja** (D142): el único widget ancho (4×1, de 3×1 a 4×2): su fruta en círculo
  con la inicial y una burbuja con colita (tonal: Hueso con sombra de su fruta y texto en tinta;
  Escarcha: gris translúcido y texto blanco) con **solo** el mensaje de su mood (D153): Albert Sans
  500 a 15, hasta dos renglones con "…", alineado a la izquierda y centrado en el alto; uno solo si
  la celda es muy bajita.

### 9.1 Mascota (D128)

El símbolo con cara: las dos medias lunas (izquierda tú, derecha tu pareja) en estilo tonal y
**media cara en tinta** (`#1B1B1F`) en cada una; juntas completan la expresión y se lee sobre las 7
frutas. Es un
personaje aparte del logo: puede inclinarse, separarse, brincar o derretirse (el logo no), pero
**la rendija nunca se cierra** y ningún trazo la cruza. En el widget de mood siente lo que siente tu
pareja, con **las mismas caras que en la app** (v0.18.1: `halfFace` de `src/lib/mascot.ts`; aquí solo
se agrega la postura, `MASCOT_POSTURES` en `src/widgets/components/svg.ts`); un emoji desconocido usa
la tranquila. Chapitas, corazones, zz, confeti y gotas son los únicos adornos.

**En la app** (v0.18, D161; datos en `src/lib/mascot.ts`, dibujo en `Mascot`):

- **Cada mitad es uno de los dos**, con la cara de **su** mood; juntas completan la sonrisa. La boca
  llega al ras de la rendija (`butt`) y ningún trazo la cruza. Sin mood, cara tranquila.
- **La rendija dice cuánto falta** (`mascotGap`): 9 dp + 0.5 por día, tope 37; juntos, 7. Si un gesto
  empuja una mitad hacia la otra, se recorre hacia afuera: siempre quedan 3 dp.
- **En reposo** respira (3.6 s) y parpadea. **Al tocarla** actúa su mood una vez (2.4 a 3 s): cambia
  la cara, se mueve el cuerpo y salen sus cosas (corazones, zz, humo, una rebanada de pizza).
- **La pregunta de hoy** (v0.18.1): quien ya contestó lleva un globito en `ink` con palomita, afuera de
  su mitad; cuando ya están los dos, un corazón en cada uno. Si te toca, la mitad de tu pareja brinca
  una vez al ver Inicio; cuando se completan, brincan las dos.
- **De noche duerme** (v0.18.1): de 11 pm a 7 am en la hora de cada quien, ojos cerrados y zz (cara
  `asleep`). El mood no cambia: sigue en la burbuja, y al tocarla despierta, lo actúa y se vuelve a
  dormir.
- **Con "reducir movimiento"** solo cambia la cara: nada se mueve ni sale.
- **Se detiene** al salir de la pestaña, mandar la app a segundo plano o bajar hasta que ya no se ve.
- Los movimientos se muestrean en JS (`sampleMotion`) y el hilo de UI solo interpola (D144).

### 9.2 La chispa de la racha (D176)

El segundo personaje (`StreakPet`, datos en `src/lib/streakPet.ts`): la chispa de siempre, más gordita y con
cara en tinta, en **tu** fruta con sombra tonal; lo que la acompaña va en la de tu pareja. Crece desde el piso:

| Etapa | Desde | Qué gana |
|---|---|---|
| — | 0 días | Dormida, en `surface2` |
| 1 | 1 día | Despierta, chiquita |
| 2 | 7 días | Chapitas y una chispita |
| 3 | 30 días | Dos chispitas |
| 4 | 100 días | Un resplandor detrás en la fruta de tu pareja y otra chispita |
| 5 | 365 días | Corona en `ink` |

Tranquila mientras falta la de hoy y feliz cuando ya contestaron los dos. **Nunca triste ni preocupada:** la app
no culpa. No se mueve sola: brinca al sumar un día y, al cambiar de etapa, se encoge y sale más grande.

---

## 10. Ícono, splash y notificaciones

- **Ícono adaptativo:** símbolo Sandía + Mango sobre Hueso, dentro del 66 % central (foreground
  432×432); monocromo para Android 13. Play/legacy 512×512.
- **Splash:** símbolo + "ahorita" sobre Hueso (Noche en oscuro), 1 s.
- **Notificaciones:** nombre de quien escribe + una frase corta; el ícono chico es el símbolo en
  monocromo y el **color del aviso es la fruta de quien lo manda**.

---

## 11. Prohibido

- Fondo de color en un widget; juntar frutas que se parecen; usar una fruta para "error" o para
  una acción.
- Cuadrícula, washi, post-its, polaroids, sellos, texturas, garabatos, inclinaciones (todo lo de
  "Bitácora").
- Sombras en tarjetas, degradados decorativos fuera de los widgets, glassmorphism en la app.
- Emojis como íconos del sistema; "TODO EN MAYÚSCULAS" fuera de etiquetas; texto < 14 sp.
- Anuncios, "premium", cosas "por desbloquear", fotos de stock, filtros pastel, corazones de neón.

## 12. Checklist de revisión (cada pantalla, claro y oscuro)

1. ¿Solo tokens del tema y componentes de `@/components`?
2. ¿Una acción principal en Tinta/Hueso? ¿Las frutas solo dicen quién es quién?
3. ¿Números en display? ¿Etiquetas en MAYÚSCULAS y lo demás en minúscula inicial? ¿≥ 14 sp?
4. ¿Hay aire? ¿Se puede quitar algo?
5. ¿Estados vacío, cargando y error diseñados?
6. ¿Copy según §6 (sin palabras prohibidas, sin "libreta")?
7. ¿Se ve bien en oscuro (sin tintes lodosos, contraste suficiente)?
8. ¿Respeta reducir movimiento? ¿Áreas de toque ≥ 48 dp y `accessibilityLabel` en íconos?
