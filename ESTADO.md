# Estado del programa

Actualizado: 29 de diciembre de 2026. El detalle de cada versión está en
[CHANGELOG.md](CHANGELOG.md).

| | |
|---|---|
| Última versión publicada | 0.6.2 |
| En desarrollo | 0.13.0, en la rama `v0.13.0` (incluye la 0.12.0) |
| Terminada, sin publicar | 0.12.0, en su rama; 0.11.0, en `main` (incluye desde la 0.7.0) |
| Sistemas | Windows y Mac. Desde la 0.9.0, macOS 12 o posterior; para macOS 11, la última publicada es la 0.6.2 |
| Formato de archivo | `.harris.json`, esquema 6; 7 si usa "Igual a" |

## Qué funciona

- Proyecto con varias secciones, UdE, muestras y relaciones.
- Cálculo de la matriz, con aviso de ciclos, duplicados y redundancias.
- Posición horizontal automática o elegida por el usuario.
- Zoom, arrastre y mapa pequeño de la matriz; buscador de UdE.
- Vista de UdE en tarjetas, lista o niveles, con columna esquemática de estratos.
- Símbolos por tipo de unidad, con leyenda y achurado opcional.
- Estilos "Estratos", "Corte" y "Clásico", en tema claro y oscuro; español e inglés.
- Relaciones: sobre, corta, contemporánea, igual a, sin contacto y anterior a.
- Importación desde ArchEd (`.hm`, `.lst` y `.txt`), BASP Harris y Stratify (`.lst`).
- Exportación a SVG, PNG, GeoJSON y GeoPackage.
- Exportación de fechas y su orden estratigráfico para rcarbon y nimbleCarbon.
- Dos ejemplos incluidos, que se eligen en "Abrir ejemplos".
- Mapa de secciones; cada punto muestra su columna y abre su matriz.
- Capas propias en el mapa (GeoJSON, KML, KMZ, GeoPackage, Shapefile y CSV).
- GeoPackage con un proyecto de QGIS dentro; lo editado allí se puede traer de vuelta.
- Ayuda por temas, con buscador y ejemplos, en español e inglés.
- Copia automática y deshacer, también al crear secciones.
- Todo funciona sin internet, salvo el fondo del mapa. Cualquier otra conexión está
  bloqueada.

## Falta para publicar

**Objetivo: antes del 6 de enero de 2027.** Se publica lo que esté en `main`:
ahora la 0.11.0, o una posterior si se termina a tiempo. La 0.9.0 sigue en su rama.

- [ ] Compilar desde `main` con la casilla de Mac marcada, para comprobar que
      arranca con el aislamiento activado en Windows y Mac.
- [ ] Probar el instalador en Windows y publicar.
- [ ] Probar una matriz real de 300 unidades de un usuario.

La 0.8.0 no se compiló. Su versión final es el commit `69794d8`; el tag `v0.8` es
anterior y no lleva la corrección de deshacer.

## 0.9.0

- [x] Pruebas en el repositorio: `npm test`.
- [x] Electron 43 y electron-builder 26.
- [x] Recordar la última carpeta.
- [x] Mapa: columna de la sección en cada punto, que abre su matriz.
- [x] Sin corrector ortográfico, y ninguna conexión salvo el fondo del mapa.
- [x] Ayuda nueva: 19 páginas en dos idiomas, con buscador, dibujos, ejemplos y "?" en
      cada vista. La anterior se quitó.
- [x] Revisión visual en los tres estilos, los dos temas y los dos idiomas.
- [x] Documentos y README.
- [x] Probada en Windows y en `main`.

**Por qué Electron 43 y no la 45:** desde la 44 hace falta macOS 13, y no se sabe
cuántos usuarios siguen en macOS 12. La 43 dejará de recibir correcciones cuando
salga la 46. Es aceptable, porque la app trabaja con archivos locales y solo usa
internet para el fondo del mapa. Para subir de versión: cambiar el número en
`package.json`, `npm install` y `npm test`.

## 0.10.0

- [x] Puntos desde un CSV: como capa o como secciones. Grados decimales o UTM, en WGS 84.
- [x] El proyecto recuerda las capas por su nombre y la ruta del archivo.
- [x] Capas propias: GeoJSON, KML, KMZ, GeoPackage y Shapefile.
- [x] GeoPackage con nombres fijos y una tabla con la versión del esquema
      (`docs/GEOPACKAGE.md`).
- [x] Proyecto de QGIS dentro del GeoPackage. Probado por el usuario.
- [x] En `main`.

GeoTIFF queda para una versión posterior.

## 0.11.0

- [x] Traer de vuelta lo editado en QGIS, con revisión de lo que cambió en los dos lados.
- [x] Probado con el QGIS del autor (3.44).
- [x] En `main`.

## 0.12.0

Plan aprobado el 29 de diciembre de 2026. En Muestras, un botón "Exportar fechas": esta
sección o todo el proyecto.

- [x] `fechas.csv`: id, muestra, sitio, sección, UdE, edad, error, material y curva. El `id`
      (sección:UdE:muestra) se añadió porque un código puede repetirse en dos unidades.
- [x] `orden.csv`: qué muestra debe ser más reciente que cuál, según la matriz, sin pares
      que sobren. Si la matriz tiene un ciclo, no se exporta el orden y se avisa.
- [x] `analisis.R`: carga los dos, calibra con rcarbon y dibuja las fechas y la SPD de
      cada sección. Deja listos los datos para nimbleCarbon, sin elegir el modelo.
- [x] Curva a elegir al exportar: se propone IntCal20 o SHCal20 por la latitud. Marine20,
      con aviso: necesita la corrección local (ΔR).
- [x] Las fechas sin edad o sin error no se exportan, y se dice cuáles son.
- [x] Script probado en R 4.5 con rcarbon 1.5.2, y sus datos en un modelo de nimbleCarbon
      0.2.6. Pruebas en el repositorio y página de ayuda.
- [x] Probado por el autor en Windows, con su R (4.4).
- [ ] En `main`: pasará con la 0.13.0, por decisión del autor.

## 0.13.0

Plan aprobado el 29 de diciembre de 2026. Cada fecha con su curva, dentro de la app. Con
esta versión se cierran las funciones: la SPD y lo aorístico quedan para después de la 1.0.

- [x] Curvas IntCal20, SHCal20 y Marine20 incluidas y citadas. Las tres publicaciones tienen
      licencia CC BY 4.0, que permite el uso comercial si se citan.
- [x] Cálculo igual al de rcarbon: 120 fechas, con las mismas medianas y rangos.
- [x] Gráfica en la ficha de la muestra.
- [x] El autor da el visto bueno a la gráfica.
- [x] Vista Muestras, "Gráfica": las fechas de la sección, con el mismo eje, por fecha o por
      la matriz.
- [x] Ficha de la unidad, desde la matriz: sus fechas calibradas en pequeño.
- [x] Curva por sección, que se puede cambiar en cada muestra, y ΔR en las marinas. La usa
      también la exportación a R.
- [x] El campo "Cal." no se toca.
- [x] Ayuda: "Fechas calibradas", con cómo leer la gráfica y el paso a rcarbon.
- [ ] Probado por el autor en Windows.
- [ ] En `main`, junto con la 0.12.0.

La curva y ΔR se guardan en el proyecto, pero todavía no salen como columnas del GeoPackage.

## Hoja de ruta hasta la 1.0

La 1.0 es la aplicación como es ahora, terminada y sin plugins. Decisión del autor
(28 de diciembre de 2026): cerrar aquí lo principal, venderla unas semanas o meses y
dedicarse a darla a conocer. El detalle técnico está en
[docs/ARQUITECTURA.md](docs/ARQUITECTURA.md).

| Versión | Contenido |
|---|---|
| **0.11.0** | Traer de vuelta lo editado en QGIS (hecho) |
| **0.12.0** | CSV de fechas para rcarbon y nimbleCarbon (hecho) |
| **0.13.0** | Cada fecha calibrada con su curva, dentro de la app. Última con funciones nuevas |
| **1.0.0** | Lo mismo que la 0.13.0, revisado y con el nombre EchM. Sin funciones nuevas |

Decisión del autor (29 de diciembre de 2026): la aplicación ya es la 1.0. Antes de
publicarla:

- [x] Revisión de seguridad de todo el código, licencias y datos personales, con lo que salga
      corregido. Resultado en [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md), "Seguridad".
- [ ] Decidir si se publica con Electron 43, que deja de recibir correcciones el 5 de enero
      de 2027, o se sube de versión y se deja fuera macOS 12.
- [ ] Confirmar la licencia de los datos Munsell (munspace, de David W. Craig).
- [ ] Changelog, estado, README y ayuda, al día y sin contradicciones.
- [ ] Nombre EchM en la aplicación, los instaladores, los documentos y la cita. "Matriz de
      Harris" se queda como nombre del método. Al actualizar no se pierde el trabajo
      guardado: comprobarlo con una instalación anterior.
- [ ] Icono: el mismo, con otras letras.
- [ ] Número 1.0.0 y paso a `main`.

**Después de la 1.0**, lo nuevo entra como una función aparte, integrada con módulos o
plugins, sin cambiar la aplicación principal. Son ideas, sin fecha: plugin de QGIS (si se
venden al menos 10 copias), SPD y análisis aorístico, incertidumbre visible, persistencia,
redes y desigualdad (Gini), OxCal, captura en campo y plugins de terceros. La lista
completa está en [IDEAS.md](IDEAS.md).

## Problemas conocidos

- Con miles de unidades en una sección, cada cambio tarda más de medio segundo.
- La 0.8.0 usa Electron 36, que ya no recibe correcciones de seguridad.
- En la 0.8.0 y anteriores, el corrector ortográfico de Chromium pide su diccionario
  a un servidor de Google al arrancar (corregido en la 0.9.0).
- Si en ArchEd se movieron unidades a mano, ese acomodo no se conserva: el dibujo
  se calcula a partir de las relaciones.
- Los instaladores no están firmados; el sistema muestra una advertencia.

## Ejemplos incluidos

Los dos se abren desde "Abrir ejemplos", en Inicio.

- `ejemplo.harris.json`: la Figura 12 de Harris y otros casos pequeños.
- `ejemplo-monte-tlaloc.harris.json`: **ficticio**. Muestra el programa con
  muchos datos y es la base de pruebas de las siguientes versiones. El lugar
  existe, pero las excavaciones, unidades, muestras y fechas son inventadas, y
  las coordenadas son aproximadas. No debe citarse ni usarse como dato
  arqueológico. Dos muestras son residuales a propósito, para probar la
  cronología. Los rangos calibrados salen de fechas inventadas (IntCal20,
  95 %).
