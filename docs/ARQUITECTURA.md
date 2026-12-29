# Arquitectura

Cómo está hecho el programa, qué límites tiene y cómo crecerá. Revisión del 24 de
diciembre de 2026, sobre la versión 0.8.0.

## En una frase

Los datos son un JSON; de ellos se calcula un grafo, del grafo una distribución, y
de la distribución un dibujo. Cada paso solo depende del anterior.

```
.harris.json ─► DB ─► analyze() ─► computeLayout() ─► routeMatrix() ─► buildMatrixSVG()
 ArchEd, …      │     grafo,        columnas            líneas           pantalla, SVG, PNG
                │     niveles, avisos
                └─► GeoPackage, GeoJSON
```

| Parte | Archivos |
|---|---|
| Ventana y archivos del sistema (Electron) | `main.js`, `preload.js` |
| Datos, análisis y deshacer | `js/data.js` |
| Dibujo | `js/matrix.js`, `js/routing.js`, `js/matrixview.js` |
| Vistas y formularios | `js/views.js`, `unitsview.js`, `samples.js`, `modals.js`, `position.js`, `uepicker.js` |
| Fechas calibradas | `js/calibrate.js` (cálculo, sin pantalla), `js/calplot.js` (gráfica), `curves/` (curvas, con su cita) |
| Mapa | `js/csv.js` (lectura y coordenadas, sin pantalla), `js/maplayers.js` (cuadro y capas), `js/layers/` (un lector por formato) |
| Ayuda | `js/help.js`, `help/` |
| Estilos | `js/estratos.js`, `js/corte.js`, `css/` |
| Módulos | `js/modules.js`, `js/import.js`, `js/importers/` |
| Exportar | `js/gpkg.js`, `js/qgis.js` (proyecto de QGIS dentro), `js/gpkgback.js` (traer lo editado en QGIS); `js/exporters/dates.js` (fechas para R, sin pantalla), `js/datesexport.js` (su cuadro) y `r/` (el script); SVG, PNG y GeoJSON en `js/main.js` |

Unas 3.300 líneas propias. Sin framework y sin paso de compilación: lo que está en
el repositorio es lo que se ejecuta.

## Resultado de la revisión

**Bien:** el cálculo está separado de la pantalla, los datos son un JSON legible,
no hay fugas de memoria (200 cambios seguidos en 300 unidades: la memoria sube al
principio y se estabiliza) y la app solo usa seis funciones de Electron.

**Corregido en la 0.8.0:**

- Eliminar una sección dejaba sus unidades, muestras y relaciones escondidas en el
  archivo, sin forma de verlas ni borrarlas, y no se podía deshacer. Los proyectos
  de antes pueden conservar ese resto; no molesta, pero ocupa espacio.
- Si fallaba el guardado del archivo o la copia automática, no se avisaba.
- Ctrl+Z mientras se escribía deshacía el proyecto, no el texto.
- Deshacer cambiaba de sección.
- Un archivo de proyecto preparado con mala intención podía ejecutar código.
- La ventana corría sin el aislamiento de Chromium.

**Pendiente, por importancia:**

1. ~~Electron 36 es antiguo.~~ Hecho en la 0.9.0: Electron 43. El motivo de no pasar
   a la 45 está en [ESTADO.md](../ESTADO.md).
2. ~~Las pruebas no están en el repositorio.~~ Hecho en la 0.9.0; ver "Pruebas".
3. ~~`views.js` mezcla las vistas y la ayuda.~~ Hecho en la 0.9.0: `js/help.js`.
4. Todo se redibuja con cada cambio. Hoy basta; ver los límites.

## Pruebas

`npm test` las ejecuta todas en menos de un minuto. No tocan los proyectos del usuario:
usan una carpeta temporal.

| Archivo en `test/` | Comprueba |
|---|---|
| `calculo.test.mjs` | Niveles, redundancias, contradicciones, "Igual a", posición e idiomas |
| `lineas.test.mjs` | Ninguna línea pasa detrás de una unidad, y dos solo comparten trazo si están relacionadas. Ejemplos y 220 matrices al azar |
| `importar.test.mjs` | `.hm` y `.lst` dan la misma matriz; archivos cortados o dañados |
| `csv.test.mjs` | Separadores, acentos, números, columnas y filas con errores. La conversión de UTM se compara con valores de PROJ, la librería de QGIS |
| `capas.test.mjs` | GeoJSON y Shapefile: geometrías, datos y sistemas de coordenadas. KML y GeoPackage se prueban con la app abierta. `datos/` tiene archivos inventados, escritos con GDAL |
| `calibrar.test.mjs` | La calibración da lo mismo que rcarbon en 120 fechas (`datos/rcarbon.json`), y lo que queda fuera de la curva |
| `fechas.test.mjs` | Exportar fechas: el orden, sin pares que falten ni sobren, también en 40 matrices al azar; columnas, curva propuesta, y que el script de R sea el mismo en los dos idiomas |
| `paquete.test.mjs` | SQLite es la copia de la versión de `package.json`, y cada librería lleva su licencia |
| `rendimiento.test.mjs` | Avisa si el cálculo se vuelve mucho más lento |
| `ayuda.test.mjs` | Páginas de ayuda: iguales en los dos idiomas, y sin textos, ejemplos ni enlaces que no existan |
| `app.test.mjs` | La app abierta: vistas, estilos, idiomas, deshacer, archivo manipulado, guardar, abrir y última carpeta. También que no se conecte a nada salvo al fondo del mapa |
| `arranque.mjs` | La app ya compilada. La ejecuta GitHub al hacer los instaladores |

Los cuatro primeros cargan `renderer/js` en Node, sin ventana. Las matrices de ArchEd
son inventadas (`util/arched.mjs` escribe los archivos); las matrices reales no van al
repositorio, que es público. Una función nueva entra con su prueba.

## Ayuda

Los temas y títulos están en `help/index.json`; cada página es un HTML en `help/es/` y
`help/en/`. Una página nueva no necesita cambios en el código: se escribe en los dos
idiomas y se añade al índice. `"view"` la une a una vista (F1) y `"words"`
añade palabras al buscador. El "?" se pone en la vista con `helpBtn('id')`.

Lo que puede cambiar no se copia, se toma del programa: los nombres de botones
(`data-t`), las relaciones (`data-rel`) y los dibujos, que hace el mismo código que la
matriz (`data-rels`, o `data-example` para un ejemplo incluido). La lista completa está al
principio de `help.js`. Siguen el estilo y el
tema elegidos.

## Capas del mapa

El proyecto guarda en `capas` el nombre, la ruta del archivo y cómo leerlo (`columnas`,
por título y no por posición); nunca los datos. El archivo se lee al abrir el mapa, una
vez por cada proyecto abierto. Si no está, la capa sigue en la lista y el usuario elige
el archivo de nuevo.

**Seguridad:** un proyecto puede venir de cualquiera, y una ruta escrita en él podría
señalar un archivo ajeno o un servidor. Por eso `main.js` solo lee las rutas que el
usuario eligió antes en ese equipo (`layer-files.json`, en la carpeta de datos de la app).

Cada formato es un módulo `layer` en `js/layers/`: recibe los bytes y devuelve los
elementos con su nombre, sus datos y su geometría en latitud y longitud. No toca la
pantalla. El CSV va aparte, porque antes hay que preguntar las columnas. Un KML no
descarga nada: sus enlaces e imágenes se ignoran. Un GeoPackage puede tener varias capas:
el módulo las enumera con `tables` y el proyecto recuerda cuál es en `tabla`. Con un
`.shp`, `main.js` entrega también los archivos que lo acompañan.

## Seguridad

Revisada el 29 de diciembre de 2026, antes de la 1.0. La regla: **un archivo puede venir de
cualquiera**, y ninguno debe ejecutar código, leer otros archivos ni conectarse a internet.

- **Proyecto:** `_cleanProject` cambia los identificadores que no son letras, números, `-` o `_`,
  y los reservados de JavaScript (`__proto__`); quita las filas que no son objetos y los colores
  raros. Lo usan el archivo, la copia automática y el GeoPackage de vuelta. Todo texto que va a
  la página pasa por `esc()`.
- **Lectores:** ninguno se fía de los tamaños que declara el archivo. Hay un límite de 300 MB,
  también para lo que sale de un KMZ. De un GeoPackage no se leen tablas virtuales ni vistas
  con `WITH`, que pueden no terminar nunca.
- **CSV exportado:** un texto que Excel tomaría por fórmula lleva un apóstrofo.
- **Ventana:** aislada, sin Node, con política de contenido en `index.html` y sin permisos de
  cámara, micrófono ni ubicación. `main.js` bloquea toda conexión salvo el fondo del mapa.

**Lo que queda, sabido:**

- La política de contenido permite `'unsafe-inline'`, porque los botones usan `onclick`. Si un día
  se escapa un texto sin `esc()`, no lo frenaría. Quitarlo pide cambiar todos los botones.
- Un GeoPackage o un proyecto enorme y mal intencionado todavía puede dejar la app trabada un
  rato. No se pierde nada: la copia automática está guardada.
- `npm audit` avisa de fallos en electron-builder y en sus dependencias. Son herramientas para
  compilar: no van en la aplicación.
- Los instaladores no están firmados.
- Un proyecto con capas guarda la ruta de cada archivo, que suele llevar el nombre de usuario
  de Windows. Quien reciba el proyecto lo verá.

Para actualizar SQLite: cambiar la versión de `sql.js` en `package.json`, `npm install` y copiar
`node_modules/sql.js/dist/sql-wasm-inline.js` a `renderer/vendor/`. Una prueba compara los dos.

## Rendimiento y memoria

Medido en un equipo modesto de dos núcleos, con la sección U3 de Monte Tláloc (300
unidades, 373 relaciones). Los números sirven para comparar, no como promesa.

| | Antes de la revisión | Después |
|---|---|---|
| Calcular la matriz (grafo, columnas y líneas) | 15 ms | 15 ms |
| Redibujar Relaciones / Matriz | 172 ms | 82 ms |
| Redibujar Muestras | 324 ms | 43 ms |

La lentitud no estaba en el cálculo sino en la pantalla: cada fila de una tabla
llevaba su lista completa de opciones. Ahora se llenan al usarlas y el navegador
solo compone las filas visibles.

| Unidades en una sección | Redibujar | Tamaño de los datos |
|---|---|---|
| 300 | 0,15 s | 49 KB |
| 1.000 | 0,33 s | 159 KB |
| 2.000 | 0,74 s | 325 KB |

(Matrices al azar, sin descripciones ni muestras.)

**Límites previstos**

- **Copia automática:** usa `localStorage`, con unos 5 millones de caracteres. Un
  proyecto como Monte Tláloc ocupa 220.000. Desde la 0.8.0 se avisa si no cabe. Si
  algún proyecto se acerca, pasar a un archivo en la carpeta de datos de la app.
- **Deshacer:** guarda 50 copias completas; unos 11 MB con Monte Tláloc. Con proyectos
  diez veces mayores convendría guardar solo las diferencias.
- **Fotos:** nunca dentro del JSON. Se guardará la ruta, o una carpeta junto al
  proyecto.
- **GeoTIFF:** es lo único previsto que puede agotar la memoria. Hará falta un límite
  de tamaño y leer solo la resolución necesaria.

## Por qué JavaScript y Electron

**Se queda, al menos hasta la 1.0.** El cálculo de 300 unidades tarda 15 ms: en Rust
tardaría menos, pero nadie lo notaría. Lo que pesa es Chromium, no el lenguaje.

La alternativa real es **Tauri**: el núcleo en Rust y la misma interfaz en JavaScript,
usando el navegador que ya trae el sistema.

- **A favor:** instaladores de unos pocos MB en vez de unos 100, y arranque más rápido.
- **En contra:** la pantalla la seguiría dibujando un navegador, así que una matriz
  grande no iría mucho más fluida. Y en Mac sería otro motor (WebKit), distinto al de
  Windows: habría que probar cada vista en una Mac, y hoy no hay ninguna.

**Lo que mantiene abierta la puerta:** la interfaz solo habla con el sistema por
`preload.js`, y funciona también en un navegador normal. Cambiar a Tauri sería
reescribir `main.js` (unas 180 líneas), no la app.

**Cuándo reconsiderarlo:** si hay una Mac para probar, si el tamaño de descarga frena
a los usuarios, o si algún cálculo (calibrar miles de fechas, simulaciones) tarda
segundos. En ese último caso basta un módulo en WebAssembly, sin cambiar lo demás.

## Módulos y plugins

Tres niveles, en este orden:

**1. Módulos internos.** Cada pieza se registra sola y el resto del programa no
cambia. Ya funciona con el importador de ArchEd:

```js
registerModule('importer', { id:'arched', name:'ArchEd', exts:['hm','lst','txt'], read })
```

| Tipo | Hace | Primer uso |
|---|---|---|
| `importer` | bytes → unidades y relaciones | ArchEd (0.8.0) |
| `view` | una pestaña con su página de ayuda | Ayuda (0.9.0) |
| `exporter` | proyecto → archivos | rcarbon y nimbleCarbon (0.12.0) |
| `layer` | archivo → puntos, líneas y polígonos | GeoJSON, KML, GeoPackage, Shapefile (0.10.0) |
| `analysis` | proyecto → tabla, gráfica o avisos | SPD |

Regla: la función que lee, exporta o calcula es **pura** (recibe datos y devuelve
datos, sin tocar la pantalla ni `DB`). Así se puede probar sola y mover a otro sitio.

**2. Plugins de datos.** Una carpeta del usuario con idiomas, temas y ejemplos en
JSON. No ejecutan código, así que no hay riesgo.

**3. Plugins con código, de terceros** (después de la 1.0). Condiciones antes de permitirlos:

- Se ejecutan aislados (un *worker* o un marco sin acceso a la app).
- Reciben una **copia** del proyecto y devuelven un resultado; la app lo revisa y pide
  confirmación antes de aplicarlo.
- Declaran un `manifest.json` con nombre, versión, versión de la API y permisos.
- La API lleva número propio, para que una versión nueva de EchM no los rompa.

Python entraría aquí, como programa externo que lee y escribe archivos. Nunca como
requisito.

## QGIS

El GeoPackage es el punto de encuentro: EchM lo escribe y QGIS lo abre.

1. **Hecho:** todas las tablas, con nombres fijos y la versión del esquema (0.10.0). Son
   un contrato, descrito en [`GEOPACKAGE.md`](GEOPACKAGE.md).
2. **Hecho: proyecto de QGIS dentro del GeoPackage** (0.10.0), en la tabla
   `qgis_projects`. El usuario abre un archivo y encuentra estilos, relaciones y
   formularios, sin instalar nada.
   - El modelo es `renderer/qgis/matriz.qgs`. Lo escribe QGIS con
     `tools/proyecto-qgis.py`: para cambiarlo se edita ese programa, no el modelo.
   - `js/qgis.js` rellena sus marcas `{{…}}` (textos en el idioma de la app, título,
     nombre del archivo y extensión) y lo guarda comprimido, como hace QGIS.
   - Las capas se buscan por el nombre del archivo, en su misma carpeta. Por eso la app
     pide primero dónde guardar y después crea el GeoPackage. Si alguien lo renombra
     luego, el proyecto no encuentra las tablas.
   - El identificador de una capa necesita al menos 10 letras: QGIS cambia los más
     cortos y se pierden las relaciones.
3. **Hecho: de vuelta a la app** (0.11.0), en `js/gpkgback.js`. Se comparan tres cosas: el
   archivo, el proyecto como estaba al exportarlo (tabla `echm_original`) y el proyecto
   abierto. Solo es un cambio de QGIS lo que difiere del original; si también cambió
   aquí, se pregunta. Nada se escribe hasta que el usuario acepta la lista.
   - Con el archivo abierto en QGIS, los últimos cambios están en otro archivo
     (`-wal`). `main.js` lo detecta: ni se lee ni se reemplaza.
4. **Plugin**, sin fecha: después de la 1.0 y según las ventas. Primero, ver: la matriz
   junto al mapa, y al elegir un polígono se marca su unidad. La app calcula el dibujo y
   el plugin solo lo muestra. Debe servir en QGIS 3 y 4: importar desde `qgis.PyQt` y
   declarar `qgisMaximumVersion=4.99`.

## Cronología

Lo que EchM puede aportar es **la estratigrafía junto a las fechas**. De la matriz se obtiene, para cada par de muestras, cuál debe ser más antigua.

| Salida | Contenido |
|---|---|
| `fechas.csv` | `id, muestra, sitio, seccion, ue, edad, error, material, curva, delta_r, delta_r_err` |
| `orden.csv` | `mas_reciente, mas_antigua`: solo pares necesarios, sin redundantes |
| `analisis.R` | carga los dos archivos, calibra, dibuja y prepara los datos de nimbleCarbon |
| `modelo.oxcal` | el mismo orden, en el lenguaje de OxCal |

- **Hecho en la 0.12.0:** los tres primeros. Las unidades iguales o contemporáneas son un
  solo paso de la secuencia, como en la matriz: no hay orden entre sus muestras, pero sí con
  las demás. Una relación con error (una contradicción) no cuenta, y se avisa.
- **El script** es fijo, uno por idioma (`renderer/r/`), y solo cambian los textos. No lleva
  nada del proyecto dentro: un nombre podría ejecutarse como código. Las pruebas del
  repositorio no lo ejecutan, porque piden R: **si se cambia, hay que probarlo en R** con
  Monte Tláloc, una sola fecha, una fecha fuera de la curva, Marine20 y sin `orden.csv`.
- **rcarbon y nimbleCarbon.** rcarbon calibra y hace las SPD a partir de las edades y sus
  errores; nimbleCarbon ajusta modelos bayesianos. Los dos CSV bastan para ambos. Es lo
  más sencillo y lo primero que conviene hacer. nimbleCarbon necesita R y un compilador
  en el equipo del usuario: EchM genera los archivos, no lo ejecuta.
- **OxCal.** `Sequence` y `Phase` se anidan, pero una matriz es un grafo y no siempre se
  puede anidar. Plan: reducir el grafo a las unidades con fecha, anidar lo que se pueda
  y expresar el resto con referencias cruzadas. Si algo no se puede expresar, decirlo.
  Conviene mirar cómo lo resuelve stratigraphr, que ya escribe ese lenguaje.
- **SPD en la app.** Calibrar es sumar, para cada año, una campana alrededor de la curva:
  unas decenas de fechas son milisegundos en JavaScript. Hay que incluir las curvas
  (IntCal20, SHCal20 y Marine20), citar su origen y **comprobar los resultados contra
  rcarbon** antes de publicarlo.
- **Honestidad del resultado.** Una SPD con pocas fechas engaña. Mostrar siempre el
  número de fechas, agrupar las del mismo contexto, avisar por debajo de un mínimo por
  decidir, y no llamar "población" a la curva.
- **Diagnóstico.** Con las fechas calibradas y el orden, EchM puede señalar las que
  contradicen la estratigrafía. Monte Tláloc incluye dos a propósito, para probarlo.

## Decisiones tomadas

| Decisión | Motivo |
|---|---|
| Funciona sin internet | Se usa en campo. Librerías y fuentes van en `renderer/vendor/` |
| Solo se conecta al fondo del mapa | Decisión del autor: ningún intercambio con Google ni con nadie. `main.js` bloquea lo demás y una prueba lo vigila |
| El proyecto es un JSON legible | Nadie debe quedar atrapado, como pasó con ArchEd |
| Los lectores no adivinan | Ante una versión desconocida, error claro en vez de datos dudosos |
| Un archivo nuevo no se abre mal en una app vieja | Número de esquema; la app pide actualizar |
| Todo cambio visual se revisa en los tres estilos | |
