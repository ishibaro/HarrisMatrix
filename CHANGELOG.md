# Changelog — Gestor de Matrices de Harris

«Gestor de Matrices de Harris» Copyright (C) 2026 iRO
Licencia: GNU General Public License v3 — https://www.gnu.org/licenses/

---

## [1.0.0] — en desarrollo

Sin funciones nuevas.

### Seguridad
Revisión de todo el código, con lo que entró después de la 0.8.0. Ningún fallo permitía
ejecutar código; estos son los que se corrigieron:
- Un proyecto preparado con identificadores reservados de JavaScript, o con filas que no son
  datos, podía estropear la aplicación hasta cerrarla.
- Si un proyecto no se puede dibujar, vuelve el que estaba abierto.
- Un KMZ, un Shapefile, un GeoPackage o una matriz de ArchEd con trampa, de pocos KB, podía
  bloquear la aplicación o agotar la memoria. Ahora se rechazan.
- `fechas.csv` y `orden.csv`: un nombre que empieza por `=`, `+`, `-` o `@` lleva delante un
  apóstrofo, para que Excel no lo ejecute como fórmula.
- La página tiene una política de contenido: solo carga sus archivos y el fondo del mapa. La
  cámara, el micrófono y la ubicación están denegados.
- SQLite 3.54.1 (sql.js 1.17.0).
- Al abrir archivos, el límite es de 300 MB, como en las capas.

### Corregido
- Un CSV de más de unas 120.000 filas no se abría, y no se avisaba.
- El SVG exportado ya no lleva restos de los botones de la aplicación.
- El instalador incluye el texto de la licencia GPL y el de la licencia de sql.js.

---

## [0.13.0] — en desarrollo

### Nuevo
- **Fecha calibrada con su curva**, en la ficha de cada muestra: aparece al escribir la edad y
  el error, con los rangos del 68,3 y del 95,4 % y la mediana. La curva se propone por la
  latitud de la sección. El cálculo da lo mismo que rcarbon.
- **Gráfica de la sección**, en Muestras: todas las fechas con el mismo eje, ordenadas por
  fecha o por la matriz. Una fecha fuera de lugar se ve enseguida.
- La ficha de la unidad, junto a la matriz, muestra sus fechas calibradas en pequeño.
- La curva se puede elegir en la sección y en cada muestra; las marinas llevan su corrección
  local (ΔR). El campo "Cal." no cambia: guarda lo que escriba el usuario.
- Exportar fechas usa la curva de cada muestra. `fechas.csv` tiene dos columnas más,
  `delta_r` y `delta_r_err`, que lee `analisis.R`.
- Página de ayuda nueva: "Fechas calibradas".
- IntCal20, SHCal20 y Marine20 van dentro de la app y se citan en los créditos.

---

## [0.12.0] — 2026-12-29

### Nuevo
- **Exportar fechas**, en la vista Muestras: guarda las fechas de carbono 14 de una sección
  o de todo el proyecto en `fechas.csv`, y en `orden.csv` qué muestra debe ser más reciente
  que cuál, según la matriz y sin pares que sobren. Con su página de ayuda.
- `analisis.R` lee los dos archivos, calibra con rcarbon, dibuja las fechas y la SPD de cada
  sección y deja los datos listos para nimbleCarbon. No elige el modelo.
- La curva se propone por la latitud (IntCal20 o SHCal20). Con Marine20 se avisa de que
  hace falta la corrección local (ΔR).
- Las muestras sin edad o sin error no se exportan y se dice cuáles son. Si una sección
  tiene un ciclo, salen sus fechas pero no su orden.
- Cada exportación va en una carpeta nueva: nunca reemplaza un script ya modificado.

---

## [0.11.0] — 2026-12-29

### Nuevo
- **Traer de vuelta lo editado en QGIS**: al abrir un GeoPackage exportado, la app lista
  lo nuevo, lo modificado y lo borrado, y se elige qué aceptar. Distingue lo que cambió
  QGIS de lo que cambió aquí después de exportar; si cambió en los dos lados, pregunta.
  Mover el punto de una sección cambia sus coordenadas. Se puede deshacer.
- Un GeoPackage de otro proyecto se abre como proyecto.
- Si QGIS tiene abierto el archivo, la app avisa en vez de leerlo a medias o de
  reemplazarlo.

---

## [0.10.0] — 2026-12-28

### Nuevo
- **Puntos desde un CSV**, en la vista Mapa: se ven como una capa o crean una sección
  cada uno. Coordenadas en grados decimales o en UTM con su zona, sobre WGS 84. Las
  filas que no se pueden leer se indican con su motivo. Con su página de ayuda.
- **Capas del mapa** desde GeoJSON, KML, KMZ, GeoPackage, Shapefile y CSV: puntos, líneas
  y polígonos, con sus datos al hacer clic. En WGS 84 o en sus zonas UTM. Con su página
  de ayuda.
- El proyecto recuerda el nombre de cada capa y dónde está su archivo, sin copiar los
  datos. Si el archivo se movió o el proyecto se abre en otro equipo, la lista avisa y
  basta con elegirlo otra vez. Una versión anterior de la app abre el proyecto, pero
  pierde las capas al guardarlo.
- El símbolo de cada capa indica si tiene polígonos, líneas o puntos. Con un GeoPackage,
  el lápiz muestra todas las capas del archivo para añadirlas o quitarlas del mapa.
- **GeoPackage exportado, preparado para QGIS**: cada tabla tiene `fid`, sin el que QGIS
  no podía editarla; se incluye la posición horizontal de las unidades, y una tabla
  indica la versión. Los nombres quedan fijos (`docs/GEOPACKAGE.md`).
- **Proyecto de QGIS dentro del GeoPackage**: se abre desde QGIS con las secciones en el
  mapa, formularios, y las unidades, muestras y relaciones ya unidas. Con su página de
  ayuda: cómo abrirlo, qué se puede hacer y qué no.

### Corregido
- El nombre propuesto al guardar o exportar conserva las letras con acento, sin el
  acento: `monte_tlaloc` y no `monte_tl_loc`.

---

## [0.9.0] — 2026-12-27

Incluye todo lo de la 0.8.0 y la 0.7.0, que no se publicaron por separado. Para quien
viene de la 0.6.2, las novedades son las de las tres.

### Nuevo
- **Mapa**: al hacer clic en un punto se ve la columna de estratos de su sección, y
  al pulsarla se abre su matriz. Si varias secciones comparten coordenadas, el punto
  las muestra todas.
- **Ayuda nueva**: 19 páginas por temas, en español e inglés, con buscador, dibujos
  hechos por el propio programa y "Abrir este ejemplo". El botón "?" de cada vista, o
  F1, abre su página. Funciona sin internet.

### Privacidad
- **La app solo se conecta a internet para el fondo del mapa** (OpenStreetMap), al
  abrir la pestaña Mapa. Cualquier otra conexión está bloqueada.
- Sin corrector ortográfico: Chromium descargaba su diccionario de un servidor de
  Google en cada arranque.

### Corregido
- El aviso de una unidad relacionada consigo misma salía en español en la app en inglés.
- Los enlaces del mapa ("OpenStreetMap", "Leaflet") se abren en el navegador. Antes
  la web ocupaba la ventana de la app.
- En el tema oscuro, las barras de desplazamiento ya no son blancas.
- El número de errores junto a "Diagnóstico" se lee en todos los estilos.
- En inglés quedaban textos en español: el título de Inicio en el estilo Clásico, la
  lista de unidades de Muestras y las marcas de las relaciones.

### Mejorado
- **Estilo Clásico, más legible**: textos con más contraste y sin letra de 10 px.
- En Muestras, las coordenadas x, y se ven completas.
- Los botones SVG y PNG ya no saltan de línea en ventanas medianas.
- Mismas palabras en toda la app: "UdE" ("UoS" en inglés), también en la posición
  horizontal, y "colour" en inglés.

### Cambiado
- **Electron 43** (antes 36), con siete versiones de correcciones de seguridad.
  **En Mac hace falta macOS 12 o posterior**; la 0.8.0 es la última que funciona en
  macOS 11.
- La app recuerda la última carpeta usada al abrir, guardar y exportar, también
  después de cerrarla.

### Por dentro
- **Pruebas en el repositorio** (`npm test`): cálculo, líneas de la matriz,
  importadores, "Igual a", deshacer, archivos manipulados, guardar y abrir, y
  rendimiento. GitHub las ejecuta en Windows cada vez que se sube código.
- electron-builder 26.

---

## [0.8.0] — 2026-12-24

### Nuevo
- **Importar matrices de ArchEd**: "Abrir" acepta archivos `.hm` (el formato
  propio de ArchEd) y `.lst` (texto, también de BASP Harris y Stratify). Se
  pueden elegir varios a la vez; cada uno será una sección, en el proyecto
  abierto o en uno nuevo. Se recuperan las unidades, sus notas (como etiquetas),
  las relaciones, las contemporáneas, las unidades "iguales" y las superficies.
  También lee el `.txt` con estadísticas que exporta ArchEd.
- **Relación "Igual a"**: una misma unidad registrada con varios nombres. La
  matriz la dibuja en una sola caja ("A=B=Q") y lo que se sabe de un nombre vale
  para los demás. El Diagnóstico avisa si dos unidades iguales están también una
  sobre la otra. Los proyectos que la usan se guardan en el esquema 7 y necesitan
  esta versión o una posterior; los demás siguen en el esquema 6.
- **Tipo "Superficie"**, con óvalo como los cortes: es como ArchEd distingue las
  superficies de los estratos.
- **Menú**: Editar > Configuración (Ctrl+,) y un menú Ayuda con la ayuda (F1) y
  "Abrir ejemplos".
- **Módulos** (`js/modules.js`): cada importador se registra solo, sin cambiar el
  resto del programa.

### Mejorado
- **Proyectos grandes, más ligeros**: con 300 unidades, la vista de Relaciones y
  Matriz se redibuja en la mitad de tiempo, y la de Muestras, siete veces más
  rápido.
- La ventana de la app vuelve a estar aislada del resto de la computadora
  (sandbox de Chromium), salvo en Linux como administrador.

### Corregido
- Deshacer después de crear o cambiar una sección ya no la hace perder: antes desaparecía
  y rehacer no la recuperaba. Igual con los datos del proyecto.
- Eliminar una sección elimina también sus unidades, muestras y relaciones. Antes
  quedaban escondidas en el archivo. Ahora se puede deshacer.
- La app avisa si no pudo guardar un archivo, o si el proyecto ya no cabe en la
  copia automática que se conserva al cerrar.
- Ctrl+Z mientras se escribe deshace el texto, no el proyecto.
- El menú aparece desde el inicio en el idioma elegido, no siempre en español.
- Deshacer ya no cambia de sección: lleva a donde se hizo el cambio.
- Los archivos de proyecto se limpian al abrirlos: uno manipulado ya no puede
  ejecutar código, y uno escrito a mano con números donde va texto ya no falla.

### Cambiado
- La columna de estratos de cada sección pone en el mismo nivel las unidades
  contemporáneas, como la matriz.
- Ayuda: explicación neutral de cómo se calcula la matriz.

---

## [0.7.0] — 2026-12-24

### Nuevo
- **Zoom y arrastre en la matriz**: rueda o pellizco para acercar hacia el
  cursor, arrastrar para moverse (también sobre una UE), Mayús + rueda para ir
  de lado, y botones para acercar, alejar, 100 % y ver toda la matriz. Teclado:
  + − 0 1 y flechas. Un mapa pequeño muestra qué parte se ve. Cada sección
  recuerda su vista. De lejos, los nombres crecen dentro de su caja.
- **Buscador de UE con lista** en origen y destino: barra de desplazamiento,
  búsqueda por nombre o etiqueta, y orden por nombre, creación o posición
  estratigráfica, en ambos sentidos. Sustituye también las listas de la tabla.
- **Ver por tipo**: símbolos de diagrama de flujo en la matriz. Depósito,
  rectángulo; relleno, documento; piso, romboide; muro, proceso predefinido;
  columna, cilindro; derrumbe, entrada manual; corte y fosa, elipse. Incluye leyenda, también en SVG y PNG.
- **Configuración** (engrane): líneas con o sin flecha, ver por tipo, colores,
  estilo, tema e idioma. Se recuerda en cada computadora.
- **Estilo "Estratos"**, el nuevo aspecto predeterminado, con tema claro y
  oscuro. El aspecto anterior sigue disponible, sin cambios: Configuración >
  Estilo > Clásico. En "Estratos":
  - Pantalla de inicio nueva, con "Continuar" para volver al proyecto abierto.
  - Las secciones van en una barra lateral, cada una con una columna de sus
    estratos en orden y con su color. Con más de seis aparece un buscador.
  - Al hacer clic en una UE de la matriz, su ficha se abre al lado y se
    resaltan sus líneas y relaciones. En ventanas angostas sigue la ventana
    emergente.
  - La matriz se dibuja sobre papel milimétrico.
- **Vista de UdE**: tarjetas (la vista principal, como antes) o lista, con orden
  por nombre, creación o estratigrafía, en ambos sentidos. Se recuerda en cada
  computadora. En orden estratigráfico, las unidades se agrupan por nivel (F1,
  F2…) en tarjetas compactas; cada nivel se puede plegar.
- **Columna de estratos en grande**, junto a los niveles: nombre y color de cada
  unidad. Un clic lleva a su nivel y la resalta. Es esquemática: muestra el
  orden, no el grosor ni la profundidad.
- **Aviso antes de reemplazar el proyecto** con un ejemplo o con "Abrir".
- **Estilo "Corte"**: las vistas son estratos de color en el menú y la activa
  sobresale; en Inicio, cada opción es un estrato. La sección se elige en una
  lista vertical con buscador. Con tema claro y oscuro.
- **Achurado** (opcional, desactivado al inicio): con "Ver por tipo", una trama
  distinta para cada símbolo, en todos los estilos y también en SVG y PNG.
- **Archivo de ejemplo grande** (`renderer/data/ejemplo-monte-tlaloc.harris.json`):
  5 secciones, 334 UE (300 en una sola) y 65 muestras. **Es ficticio**: solo
  sirve para mostrar y probar el programa.
- **Líneas de la matriz, trazadas de nuevo** (en la app, SVG y PNG):
  - Las relaciones que saltan niveles, y las contemporáneas con otras unidades en
    medio, rodean las unidades en vez de pasar por detrás.
  - Las líneas sin relación entre sí ya no se enciman: cada grupo tiene su propio
    carril y el espacio entre niveles crece si hace falta. Donde se cruzan, la
    horizontal se interrumpe.
  - Las uniones en T quedan a la misma altura.
- **"Abrir ejemplos"** sustituye a "Ver ejemplo" en Inicio: permite elegir entre
  la Figura 12 de Harris y Monte Tláloc.

### Corregido
- La app ya no necesita internet para mostrar los iconos ni para abrir el mapa
  (el mapa de fondo de OpenStreetMap sí lo necesita).
- Las ventanas de la app ya no quedan debajo del mapa.
- El nombre de una UE se lee sobre cualquier color, en tema claro y oscuro.
- Las líneas de las etiquetas ya no cruzan los nombres de otras UE en pantalla.
- Al editar una relación, la lista ya no salta al inicio ni se pierde el ancho
  de los paneles.
- Las etiquetas de varias UE del mismo nivel ya no se enciman a la derecha de la
  matriz: van en renglones, cada una con el nombre de su unidad. También en SVG
  y PNG, donde las etiquetas largas ya no se cortan.
- El buscador de UdE ya no pierde el cursor después de cada letra.
- Los avisos ("ya existe una unidad con ese nombre", archivo no válido, error al
  crear el GeoPackage) son ventanas de la app y no del sistema, que en Windows
  podían dejar los campos sin teclado. Al cerrar el aviso de nombre repetido, el
  formulario conserva lo escrito y el cursor vuelve al nombre.
- En el ejemplo de la Figura 12, las coordenadas x, y de las muestras estaban
  invertidas.
- "Abrir" rechaza los archivos JSON que no son proyectos de la aplicación.
- El Diagnóstico avisa si dos unidades están una sobre la otra y a la vez son
  contemporáneas, directamente o a través de otras. Antes esa relación
  desaparecía del dibujo sin aviso.
- En SVG y PNG, las unidades sin color tienen relleno blanco: las líneas ya no se
  ven a través de ellas. El fondo de la imagen sigue transparente.
- La exportación a PNG reduce la resolución si la matriz es demasiado grande
  para el tamaño máximo de imagen.

---

## [0.6.2] — 2026-11-02

### Nuevo
- **Selector de posición horizontal** en la ficha de la UE (reemplaza el campo
  numérico "Orden horizontal"). Muestra dónde está la unidad ("Automática ·
  entre 3 y 4") y el botón "Modificar posición" permite elegir: Automática,
  Sobre/bajo la UE… (misma columna que otra unidad) o Entre las UE… y…. Las
  listas solo ofrecen unidades de otros niveles. Incluye una **vista previa**
  en vivo de la matriz, con la unidad resaltada, antes de guardar. Si se borra
  la unidad de referencia, la unidad vuelve a automática.
- **Ejemplo por defecto nuevo**: "Harris Matrix textbook", con la Figura 12 de
  Harris y otras secciones que ejercitan relaciones, cortes, colores Munsell,
  muestras y coordenadas.

### Mejorado
- **Posición horizontal automática en la matriz**: las unidades sin posición se
  reparten solas en su nivel y quedan centradas bajo (o sobre) las unidades con
  las que se relacionan, sin encimarse.
- **Aviso de empalme** en Diagnóstico cuando dos unidades del mismo nivel piden
  la misma posición. También avisa si una posición depende de una unidad que ya
  no está en la matriz, de su mismo nivel, o forma un ciclo; en esos casos se
  usa la posición automática.
- **Texto dentro de las cajas**: las cajas mantienen su tamaño; el nombre se
  reduce o pasa a dos líneas, y si aún no cabe se corta con "…" (el nombre
  completo aparece al pasar el cursor y en la ficha de la unidad).
- README actualizado: instalador de macOS y su instrucción de instalación.
- Corregido: los botones redondos de la ficha de UE aparecían desalineados
  respecto a su texto.

### Cambiado
- Los archivos con el número de orden antiguo siguen funcionando: la ficha
  muestra la casilla "Usar la posición heredada, orden N" (marcada, con las
  demás opciones bloqueadas). Al desmarcarla y guardar, el número se descarta.
- La exportación a GeoPackage ya no incluye la columna `orden` (es solo del
  dibujo de la matriz).

---

## [0.6]

### Nuevo
- **Muestras**: nueva tabla vinculada a cada UE (código propio, C14 BP, error,
  calibrada, fecha relativa, material, x/y/z libres). Pestaña "Muestras" y botón
  para añadirlas desde las propiedades de la UE.
- Fechas nominales (CE/BCE y HE/BH) de solo lectura, marcadas como
  "nominal, sin calibrar, aproximada".
- **Exportar a GeoPackage (.gpkg)**: botón "GPKG" a la izquierda de "Guardar".
  Tablas: proyecto, unidades_excavacion, ue, muestras, relaciones y puntos
  (única con geometría, EPSG:4326). Usa sql.js incluido; funciona sin internet.
- Formato de archivo .harris.json versión 6 (abre archivos de versiones anteriores).

### Corregido
- Al cancelar el aviso de "descartar cambios" ya no se pierde lo escrito en el formulario.

---

## [0.5] — 2026-07-10

Primera versión candidata a release público. Reestructuración completa a
arquitectura modular + estabilización de Electron tras pruebas reales en
Windows.

### Reestructuración a archivos modulares

- **De un solo HTML a estructura de carpetas.** `renderer/index.html` pasó de
  contener todo (CSS, JS, datos, diccionarios) embebido en un solo archivo a
  una estructura modular:
  ```
  renderer/
    index.html
    css/main.css
    js/{munsell-data,i18n,data,matrix,views,modals,main}.js
    lang/{es,en,index}.json
    data/figura_12.harris.json
    img/ (logo.svg del usuario, opcional)
  ```
- **Motivación doble:** (1) facilita mantenimiento y contribuciones — cada
  archivo tiene una responsabilidad clara; (2) hace que el HTML suelto ya no
  sea funcional por sí solo sin el resto de archivos, alineado con el modelo
  de distribución (código abierto en GitHub, instalador compilado de pago).

### Sistema de idiomas dinámico

- **Diccionarios externos en JSON.** `lang/es.json` y `lang/en.json` contienen
  cada uno ~98 strings, las etiquetas de relaciones (`rel_labels`) y las
  etiquetas de composición (`comp_labels`) — un solo archivo autocontenido por
  idioma, pensado para traducciones comunitarias sin tocar código.
- **`lang/index.json`** — manifest de idiomas disponibles con nombre y bandera.
  Añadir un idioma nuevo es agregar un archivo `{code}.json` + una entrada en
  el manifest; el selector se puebla solo.
- **Selector de idioma reemplaza los botones ES/EN.** Ahora es un `<select>`
  con bandera + nombre: 🇲🇽 Español, 🇬🇧 English (bandera de Reino Unido). Presente tanto en la home screen como en el header de
  trabajo.
- **Strings parametrizados sin funciones.** Como JSON no puede contener
  funciones, los mensajes de confirmación con variables (`del_ue_q`,
  `del_sec_q`) se guardan como templates con placeholders `{0}`/`{1}` y se
  resuelven con `tParam()` / `delUeQ()` / `delSecQ()`.

### Logo del proyecto

- **Tres puntos de anclaje preparados** para `img/logo.svg` (o `.png`): home
  screen (grande), modal "Acerca de / Referencias" (mediano), pestaña Ayuda
  (pequeño, junto al título). Usan `onerror` para ocultarse limpiamente si el
  archivo no existe — cero configuración para activarlo, solo colocar el
  archivo.

### Ejemplo oficial: Figura 12 del libro

- **"Ver ejemplo" ahora carga la Figura 12 real** de *Principles of
  Archaeological Stratigraphy* (Harris 1979) vía `fetch('data/figura_12.harris.json')`,
  con "Natural Ground" correctamente tipado como Roca madre y el corte 6
  como "Foundation trench". Reemplaza el ejemplo sintético del muro romano,
  que queda como función de respaldo (`loadSampleFallback()`) si el fetch
  falla.

### Corrección crítica: pérdida de foco de teclado en Windows

- **`window.confirm()` eliminado por completo de la aplicación.** Se
  identificó que el diálogo nativo de Windows usado para confirmaciones
  ("¿Descartar cambios?", "¿Eliminar UdE?", etc.) dejaba a veces el proceso de
  Chromium sin enrutar el teclado a los campos de texto después de cerrarse,
  obligando al usuario a cambiar de ventana y volver para recuperar el foco.
- **Reemplazado por `customConfirm()`** — un modal propio en HTML/CSS, con el
  mismo estilo visual del resto de la app (tema oscuro/claro, idioma actual),
  que nunca invoca el sistema de diálogos del sistema operativo. Elimina el
  bug de raíz en lugar de parchearlo, y de paso unifica visualmente toda la
  experiencia.
- Las funciones `tryClose()`, `doDelUE()`, `doDelSec()` y `newProject()` pasan
  a ser `async` para poder esperar la resolución del modal propio.

### Electron — ajustes de estabilidad

- **`preload.js`: nuevo método `refocus()`** expuesto vía `contextBridge`,
  para forzar un ciclo de blur/focus a nivel de sistema operativo cuando se
  necesite (usado como refuerzo adicional al abrir formularios).
- **`main.js`: handler IPC `win:refocus`** que ejecuta
  `mainWindow.blur(); mainWindow.focus(); mainWindow.webContents.focus()`.
- Acciones del menú nativo (`send()` en `main.js`) fuerzan foco de ventana
  antes de notificar al renderer, para el caso en que el usuario interactúe
  vía menú en lugar de clic directo en la interfaz.

### Otras correcciones menores

- CSS del split view (Relaciones/Matriz) corregido: las clases del divisor
  arrastrable (`.split-handle`, `.split-collapse-btn`, `.rm-split`) se habían
  quedado en una versión desactualizada tras la reestructuración; restauradas
  con scroll funcional y el divisor centrado con botones ← →.
- Versión mostrada en home screen ajustada a **v0.5** en lugar de v4.0,
  reflejando que este es el candidato a primer release público, no una
  iteración de desarrollo interno.

---

## [3.0] — 2026-07-09

### Pantalla de inicio y flujo de onboarding

- **Home screen.** Primera pantalla al abrir la app (o al pulsar 🏠). Cuatro
  cards: *Nuevo proyecto*, *Abrir proyecto*, *Ver ejemplo*, *Ayuda*. Desaparece
  al cargar un proyecto y puede recuperarse desde el botón Home del header.

- **Flujo guiado de nuevo proyecto.** Pulsar "Nuevo proyecto" abre un proceso
  de dos pasos: formulario de proyecto ("Paso 1 de 2") → formulario de sección
  ("Paso 2 de 2") → llega directo a la vista de Unidades lista para trabajar.

### Terminología y modelo de datos

- **"Localizaciones" renombradas a "Secciones".** Harris habla de *sections*
  como perfiles de excavación. El campo interior pasa de "Unidad / Sondeo" a
  "Nombre de sección". localStorage migra a `harris-db-v5`; al abrir proyectos
  anteriores, `localizacion_id` se renombra automáticamente a `seccion_id`.

- **UdE / UoS (Unidades de Estratificación / Units of Stratification).** El tab
  muestra "UdE" (ES) o "UoS" (EN). El formulario dice "Nueva Unidad de
  Estratificación (UdE)".

- **Tipos de UE ampliados de 2 a 10.** Estrato, Corte, Relleno, Derrumbe, Muro,
  Piso, Columna, Fosa, Roca madre, Otro. Corte y Fosa renderizan como elipse;
  el resto como rectángulo. Todos traducidos ES/EN.

- **Campo "Inclusiones".** Nuevo campo opcional en la ficha de UE (carbón,
  conchas, gravas, etc.).

- **"Anterior a" como alias inverso.** "A anterior a B" se almacena como
  "B sobre A". El análisis invierte los extremos antes de construir el grafo.
  Útil cuando se trabaja de abajo hacia arriba en el perfil.

### Visualización de la matriz

- **Routing reescrito: bus bar unificado.** El sistema de raíles por columna
  generaba rectángulos cuando el padre tenía hijos en columnas distintas. El
  nuevo algoritmo usa una sola barra horizontal que abarca todos los hijos con
  líneas rectas a cada uno — T's/brackets limpios como en la figura C de Harris
  (1979).

- **Nodos clicables.** Pulsar un nodo abre un popup de solo lectura con todos
  los datos de la UE y un botón "Editar".

- **Aviso de Roca madre.** El Diagnóstico avisa si una UE de tipo "Roca madre"
  no está en el nivel más bajo de la sección.

### Vista dividida Relaciones / Matriz

- **Split view con divisor arrastrable.** Paneles lado a lado en >1024px. La
  matriz actualiza en tiempo real.

- **Divisor central con botones de colapso (← →).** Clic = colapso total.
  Arrastrar = tamaño personalizado (20%–80%). El panel opuesto toma el 100%.

- **Comportamiento mobile.** En <1024px los paneles se apilan verticalmente con
  scroll.

- **Tab renombrada** a "Relaciones / Matriz" / "Relationships / Matrix".

### Tab de Ayuda

- **Nueva pestaña permanente** con contenido completo ES/EN:
  - Qué es la Matriz de Harris
  - **La innovación: teoría de grafos dirigidos.** El motor es un DAG. Describe
    los tres algoritmos: sort topológico (longest-path) para niveles, DFS para
    ciclos, y reducción transitiva para redundancias. Conecta con la Ley de
    Sucesión Estratigráfica de Harris.
  - Guía de uso, tabla de relaciones ES/EN, atajos de teclado, 6 FAQ.

### Atajos de teclado

| Atajo | Acción |
|---|---|
| `Ctrl+Enter` | Añadir relación |
| `Ctrl+S` | Guardar proyecto |
| `Escape` | Cerrar modal |

### Correcciones menores

- UE 415 del ejemplo ahora tiene **tipo** "Roca madre" (no solo etiqueta).
- Ícono de referencias: `ti-info-circle` → `ti-license`.
- Botón "Nuevo" añade `<span class="btn-lbl">` para ser traducible.

### Electron — primera versión de escritorio

- **`main.js`** — proceso principal. Ventana 1280×820 (mínimo 640×500). Links
  externos abren en el navegador por defecto.
- **`package.json`** — electron-builder: `.exe` (NSIS, Windows), `.dmg` (macOS,
  x64+arm64), `.AppImage` (Linux). AppId: `com.iro.harris-matrix`.
- **Menú nativo.** Archivo, Ver, Editar. `Ctrl+S` → Guardar, `Ctrl+O` → Abrir.
- `npm start` arranca. `npm run dev` abre DevTools. `npm run build` genera
  instaladores en `dist/`.
- El HTML entra sin cambios en `renderer/index.html`.

---

## [2.1] — 2026-06-18

### Arquitectura — Modelo relacional completo

- **Localización activa como eje del sistema.** Cada matriz está ahora asociada
  a una localización independiente. Cambiar de localización reinicia la vista de
  Relaciones, Unidades y Matriz mostrando solo los datos de esa localización.
  Las localizaciones son entidades aisladas; las relaciones son estrictamente
  internas a cada una.

- **Selector de localización activa en el header.** Siempre visible. Si no existe
  ninguna localización, se muestra el botón "Crear localización" que inicia el
  sistema. Sin localización activa, las pestañas de Relaciones, Unidades y Matriz
  quedan bloqueadas con un estado vacío y el botón para crear.

- **`proyecto_id` en localizaciones.** El campo faltante se añadió al modelo.
  Cada localización referencia ahora su proyecto por UUID, preparando el esquema
  para expansión futura a GeoPackage / SQLite.

- **Modelo de localización simplificado.** Los campos `este_x`, `norte_y`, `z`,
  `crs` fueron reemplazados por `lat`, `lon` (grados decimales) y `notas`. CRS
  siempre EPSG:4326 (WGS 84), implícito. Decisión basada en que las distancias
  entre localizaciones dentro de un mismo sitio son mínimas y lat/lon es el
  formato más directo para integración con visores web.

### Nuevas funcionalidades

- **Pestaña Localizaciones rediseñada.** Cards con estado visual activo (borde
  coral + badge verde). Clic en card inactiva = activar; botón de lápiz = editar
  sin cambiar la localización activa. El selector del header se actualiza al
  activar desde la card.

- **Pestaña Mapa.** Visor Leaflet (OpenStreetMap) que muestra todas las
  localizaciones con coordenadas como marcadores de puntos. Marcador activo en
  coral, resto en azul. Tooltip con nombre al hacer hover. Sin interacción
  adicional — vista de distribución espacial expedita. Requiere conexión a
  internet para cargar el mapa base.

- **Exportar GeoJSON.** Botón en pestaña Localizaciones. Genera un
  `FeatureCollection` con coordenadas `[lon, lat]` (convención GeoJSON / QGIS)
  y propiedades: `nombre`, `proyecto`, `temporada`, `director`, `num_ues`,
  `notas`. CRS declarado explícitamente como `urn:ogc:def:crs:OGC:1.3:CRS84`.
  Abre directamente en QGIS u otros SIG sin conversión.

- **Análisis filtrado por localización activa.** `analyze()` considera solo las
  UEs cuyo `localizacion_id` coincide con `activeLocId`, y solo las relaciones
  donde ambos extremos pertenecen a esa localización. Las relaciones
  inter-localización quedan almacenadas en el modelo pero no se procesan ni
  visualizan en esta versión (reservadas para futura "matriz de matrices").

- **Nomenclatura de UEs por localización.** El mismo nombre puede repetirse en
  localizaciones distintas sin generar error. La validación de duplicados opera
  dentro del ámbito de la localización activa únicamente.

### Correcciones

- **localStorage key actualizada** a `harris-db-v4` para evitar colisiones con
  esquemas anteriores al cargar proyectos guardados en el navegador.
- **`activeLocId` persiste** en el guardado automático y se restaura al recargar.

### Cambios de dependencias

- Tabler Icons actualizado a **3.35.0** via jsDelivr
  (`cdn.jsdelivr.net/npm/@tabler/icons-webfont@3.35.0`). Migrado de cdnjs
  (versión 3.1.0) a jsDelivr para mayor confiabilidad en la entrega de fuentes
  del webfont.

---

## [2.0] — 2026-06-16

### Arquitectura — Separación de entidades

Refactorización mayor respecto a v1. Se abandona el modelo CSV plano de una sola
tabla para adoptar un **esquema relacional de cuatro tablas** con UUIDs:

| Tabla | Descripción |
|---|---|
| `proyecto` | Metadatos del sitio (nombre, director, temporada) |
| `localizaciones` | Unidades de excavación con coordenadas |
| `unidades` | Fichas de UE — fuente única de verdad |
| `relaciones` | Vínculos entre UEs (3 campos: ue1\_id, tipo, ue2\_id) |

- Las UEs se definen **independientemente** de las relaciones. El tipo, etiqueta,
  color y campos descriptivos viven en la ficha, no en cada fila de relación.
  Esto elimina la clase de errores "tipo contradictorio" que requería detección
  en v1.
- Los nombres de UE son la **etiqueta visible**; el UUID es el vínculo real.
  Renombrar una UE no rompe sus relaciones.
- Formato de archivo del proyecto: `.harris.json` — un único archivo JSON con
  las cuatro tablas. Diseñado para ser convertible a GeoJSON y extensible a
  GeoPackage en versiones futuras.
- Guardado automático en `localStorage` (`harris-db-v3`). Importar/exportar
  como `.harris.json`.

### Nuevas funcionalidades

- **Tres vistas principales:** Relaciones (3 campos: UE origen / relación / UE
  destino), Unidades (fichas en cards), Diagnóstico.
- **Fichas de UE con campos opcionales:** descripción, Munsell, color, composición
  del sedimento. Sección plegable para no sobrecargar el formulario en uso normal.
- **Selector de color Munsell con autocompletado.** 1 634 chips embebidos del
  dataset [munspace (David W. Craig)](https://github.com/davidwcraig/munspace/).
  Al teclear un código (ej. `10YR 5/3`) se sugieren chips válidos; al
  seleccionar uno, se autocompletan el hex y el nombre perceptual USDA (ej.
  `very dark grayish brown`). Nombres perceptuales basados en USDA Soil Survey
  Manual / Munsell Soil Color Charts (~239 chips con nombre del subconjunto de
  suelos).
- **Color de UE reflejado en la matriz.** Si una UE tiene color asignado, el nodo
  en la matriz se rellena con ese color. Toggle "Usar colores" para encender/apagar.
- **Toggle de tema claro / oscuro** con persistencia en `localStorage`. Tema
  oscuro por defecto.
- **Toggle ES / EN** — traducción completa de la interfaz (botones, pestañas,
  campos, mensajes, diagnósticos). Terminología Harris clásica en inglés: *Above,
  Cuts, Contemporary with, No physical relationship*. Los datos se guardan siempre
  en español internamente.
- **Diagnóstico mejorado:** ciclos estratigráficos, auto-referencias,
  duplicados, tipos contradictorios, UEs sin relaciones, redundancias por
  transitividad. Contador de errores/advertencias en el tab.
- **Formularios con detección de cambios sin guardar.** Clic fuera del diálogo,
  Cancelar o X preguntan "¿Descartar cambios?" si el formulario fue modificado.
- **Export SVG y PNG con fondo transparente** (2× resolución). Listo para
  publicaciones e impresión.
- **Botón de Referencias** con popup: atribución Munsell (munspace + USDA),
  enlace a *Principles of Archaeological Stratigraphy* (Harris, harrismatrix.com),
  cómo citar la herramienta, y texto completo de licencia GPL v3.

### Motor de la matriz

- **Sistema de columnas por `Orden`** — número que define la posición horizontal
  de cada UE en el perfil. Columnas fijas: UEs con el mismo `Orden` se dibujan
  en la misma columna vertical independientemente de su fase. Sin `Orden`
  asignado, la UE va al final por orden de primera aparición.
- **Routing de líneas con barra de bus.** Cuando un nodo tiene múltiples hijos,
  desciende una línea vertical hasta una barra horizontal que abarca todos los
  destinos, y de ahí bajan líneas rectas a cada hijo. Elimina el "espagueti" de
  versiones anteriores.
- **Raíles verticales entre columnas.** Para conexiones entre columnas distintas,
  se usa un raíl en el espacio de separación con stubs horizontales a cada hijo
  en su nivel exacto. Sistema de anti-colisión de raíles.
- **Detección de redundancias** (reducción transitiva): una relación A→C es
  redundante si existe A→B→C. Toggle para ocultarlas en la matriz.

---

## [1.0] — 2026-05-25

Versión inicial. Aplicación web standalone en un solo archivo HTML.

### Funcionalidades

- **Editor tabular de relaciones** con entrada CSV directa en un textarea.
  Formato: `UE1, Relación, UE2 [, Tipo] [, Orden] [, Etiqueta]`.
- **Relaciones soportadas:** Sobre, Corta, Contemporánea, Sin contacto.
  Reconocimiento normalizado (sin acento, sin distinción mayúsculas).
- **Tipos de UE:** Estrato (rectángulo) / Corte (elipse coral). Inferencia
  automática: si la relación es "Corta", UE1 se marca como Corte.
- **Etiquetas de UE** en columna opcional; se muestran a la derecha del nodo
  con línea guía punteada.
- **Orden horizontal** por columna numérica: define la posición izquierda-derecha
  de cada UE en el perfil. Primer número = más a la izquierda.
- **Asignación automática de fases** (F1, F2…) por el algoritmo de camino más
  largo (topological sort con longest-path). Contemporáneos (Union-Find) quedan
  en la misma fase.
- **Exportar SVG** y **Exportar PNG** (2× resolución).
- **Guardado automático** en `localStorage`.
- **Detección básica de errores:** tipos contradictorios, órdenes contradictorios,
  advertencia de relaciones redundantes.
- **Tema oscuro** únicamente.
- Sin separación de localizaciones; todas las UEs en un espacio único.

### Limitaciones conocidas (resueltas en v2.0)

- Tipo y etiqueta de UE definidos por fila de relación, no por ficha independiente.
  Una misma UE con tipo diferente en dos filas genera conflicto.
- Sin separación de proyectos ni localizaciones.
- Sin traducción de interfaz.
- Sin selector de color Munsell.
- Routing de líneas con L-shapes podía producir empalmes en matrices complejas.

---

## Hoja de ruta (futuras versiones)

- **v0.6–v0.9** — Ciclos de feedback con usuarios reales (distribución a
  colegas). Ajustes de usabilidad según lo reportado.
- **v1.0** — Primer release público: GitHub (código + instalador) + Gumroad
  (instalador, 10–15 libras). GitHub Actions para build automático en las tres
  plataformas.
- **Suma de secciones y periodización.** Correlación de UEs entre secciones
  distintas de un mismo proyecto (relaciones inter-sección, ya almacenadas en
  el modelo pero no visualizadas). Vista de "matriz de matrices" y agrupación
  de fases en periodos con nombre, inspirada en las figuras 21–22 de Harris
  (1979).
- **GeoPackage como exportador** (no como formato nativo — JSON se mantiene
  como formato de trabajo). Permite abrir las secciones directamente en QGIS
  sin conversión manual.
- **Tauri** como alternativa a Electron cuando el producto esté maduro y se
  priorice reducir el tamaño del instalador (~150MB en Electron → ~5–10MB en
  Tauri, mismo HTML/JS sin cambios).

---

## Dependencias y referencias

| Recurso | Versión / URL | Uso |
|---|---|---|
| Electron | ^36.0.0 | Runtime de escritorio |
| electron-builder | ^25.0.0 | Generación de instaladores |
| Tabler Icons | 3.35.0 · jsDelivr | Iconografía |
| Leaflet | 1.9.4 · unpkg | Visor de mapa |
| munspace (David W. Craig) | github.com/davidwcraig/munspace | Dataset Munsell hex (1 634 chips) |
| USDA Soil Survey Manual | — | Nombres perceptuales Munsell |
| Harris, E.C. (1979) | harrismatrix.com/about-the-book | *Principles of Archaeological Stratigraphy* |
