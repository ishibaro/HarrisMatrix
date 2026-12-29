# Harris Matrix Manager

**A desktop editor for stratigraphic recording. Describe the relationships between stratigraphic units and the Harris Matrix is computed for you.**

*Version 0.11.0 · [Versión en español](#español)*

![Screenshot](docs/screenshot.png)

## What is it?

HM is an editor of stratigraphic units that builds Harris Matrices. Instead of drawing the diagram by hand, you record each stratigraphic unit (SU) and its relationships (above, below, cuts, contemporary with, equal to). The program treats the sequence as a directed acyclic graph and builds the matrix automatically:

- **Level assignment** by topological sort.
- **Contradiction detection** (stratigraphic cycles).
- **Redundant relationship detection** (Harris's Law of Stratigraphical Succession).
- Several excavation sections per project, each with its own matrix.
- **Import from ArchEd** (`.hm`, `.lst`), several matrices at once. The `.lst` format is also used by BASP Harris and Stratify.
- Munsell colour picker, unit descriptions, composition and inclusions.
- Map of sections (Leaflet): click a point to see its column of layers and open its matrix. **GeoJSON export**, compatible with QGIS.
- **Your own layers on the map**, always from local files: GeoJSON, KML, KMZ, GeoPackage and Shapefile, and points from a CSV (decimal degrees or UTM, WGS 84).
- Interface in English and Spanish. More languages can be added with a single JSON file in `renderer/lang/`.
- **Samples** (C14 BP, error, material, x/y/z) attached to each stratigraphic unit, with nominal CE/BCE and HE/BH dates (uncalibrated, approximate).
- **Automatic horizontal layout** of the matrix. To place a unit elsewhere, put it above/below another unit or between two, with a live preview.
- **Zoom and pan** in the matrix, with an overview map and keyboard shortcuts.
- **Units as cards, a list or levels**, sorted by name, creation or stratigraphy, next to a schematic column of layers.
- **Symbols by type of unit** (fill, floor, wall, cut…), with a legend and optional hatching, also in SVG and PNG exports.
- Three styles (Strata, Cut and Classic), each with a light and a dark theme.
- **Built-in help**, offline and in both languages: one page per function, with a search box and examples to open. Press F1 or the "?" of any view.
- **Private and offline.** Your data stays on your computer. The app only connects to OpenStreetMap, for the background of the map; everything else is blocked.
- **GeoPackage export (.gpkg)** for QGIS: project, excavation units, stratigraphic units, samples and relationships, with a **QGIS project inside**: map, forms and related tables, ready to open. What you edit in QGIS can be **brought back**, choosing which changes to accept.
- Two examples to open: Harris's Figure 12 with extra cases, and a large fictional excavation (334 units).

![Built-in help](docs/help.png)

## Get the app

Ready-to-use installers for Windows and macOS (12 or later) are available here:
**https://ishiba.gumroad.com/l/matrizdeharris**

Buying it supports the development of the project. A Linux build is planned.

**macOS note.** The Mac build is not signed with an Apple developer certificate (it costs 99 USD per year), so macOS blocks it the first time. After dragging the app to *Applications*, open Terminal and run:

```bash
sudo xattr -rd com.apple.quarantine "/Applications/Matriz de Harris.app"
```

Then type your password (it won't be displayed) and open the app.

## Run from source

Requires [Node.js](https://nodejs.org/).

```bash
git clone <this repository>
cd <folder>
npm install
npm start
```

To build an installer:

```bash
npm run build
```

The result is created in `dist/`.

To run the tests: `npm test`.

## Project documents

In Spanish: [current state and plan](ESTADO.md), [changelog](CHANGELOG.md), [ideas](IDEAS.md) and [architecture](docs/ARQUITECTURA.md).

## Feedback

This is an early version (0.11.0). Bug reports and suggestions are very welcome.

## License

Released under the **GNU General Public License v3.0**. See [LICENSE](LICENSE).
Copyright © 2026 iRO.

---

## Español

**Editor de escritorio para el registro estratigráfico. Describes las relaciones entre unidades estratigráficas y la matriz de Harris se calcula sola.**

### ¿Qué es?

HM es un gestor de unidades estratigráficas que puede producir matrices de Harris. En lugar de dibujar el diagrama a mano, registras cada unidad estratigráfica (UE) y sus relaciones (sobre, bajo, corta, contemporánea con, igual a). El programa trata la secuencia como un grafo dirigido acíclico y construye la matriz automáticamente:

- **Asignación de niveles** mediante ordenamiento topológico.
- **Detección de contradicciones** (ciclos estratigráficos).
- **Detección de relaciones redundantes** (Ley de Sucesión Estratigráfica de Harris).
- Varias secciones de excavación por proyecto, cada una con su propia matriz.
- **Importación desde ArchEd** (`.hm`, `.lst`), con varias matrices a la vez. El formato `.lst` también lo usan BASP Harris y Stratify.
- Selector de color Munsell, descripción, composición e inclusiones de cada unidad.
- Mapa de secciones (Leaflet): al hacer clic en un punto se ve su columna de estratos, que abre su matriz. **Exportación a GeoJSON**, compatible con QGIS.
- **Tus propias capas en el mapa**, siempre desde archivos locales: GeoJSON, KML, KMZ, GeoPackage y Shapefile, y puntos desde un CSV (grados decimales o UTM, WGS 84).
- Interfaz en español e inglés. Se pueden añadir más idiomas con un solo archivo JSON en `renderer/lang/`.
- **Muestras** (C14 BP, error, material, x/y/z) vinculadas a cada unidad estratigráfica, con fechas nominales CE/BCE y HE/BH (sin calibrar, aproximadas).
- **Posición horizontal automática** en la matriz. Para colocar una unidad en otro lugar, ponla sobre/bajo otra unidad o entre dos, con vista previa en vivo.
- **Zoom y arrastre** en la matriz, con mapa pequeño y atajos de teclado.
- **Unidades en tarjetas, lista o niveles**, ordenadas por nombre, creación o estratigrafía, junto a una columna esquemática de estratos.
- **Símbolos por tipo de unidad** (relleno, piso, muro, corte…), con leyenda y achurado opcional, también al exportar a SVG y PNG.
- Tres estilos (Estratos, Corte y Clásico), cada uno con tema claro y oscuro.
- **Ayuda incluida**, sin internet y en los dos idiomas: una página por función, con buscador y ejemplos que se abren. Se llega con F1 o con el "?" de cada vista.
- **Privado y sin internet.** Tus datos se quedan en tu equipo. La app solo se conecta a OpenStreetMap, para el fondo del mapa; todo lo demás está bloqueado.
- **Exportación a GeoPackage (.gpkg)** para QGIS: proyecto, unidades de excavación, unidades estratigráficas, muestras y relaciones, con un **proyecto de QGIS dentro**: mapa, formularios y tablas relacionadas, listo para abrirse. Lo que edites en QGIS se puede **traer de vuelta**, eligiendo qué cambios aceptar.
- Dos ejemplos para abrir: la Figura 12 de Harris con casos adicionales, y una excavación grande y ficticia (334 unidades).

### Conseguir la aplicación

Hay instaladores listos para usar en Windows y macOS (12 o posterior):
**https://ishiba.gumroad.com/l/matrizdeharris**

Comprarlo apoya el desarrollo del proyecto. La versión para Linux está planeada.

**Nota para macOS.** La versión para Mac no está firmada con un certificado de desarrollador de Apple (cuesta 99 USD al año), por lo que macOS la bloquea la primera vez. Después de arrastrar la aplicación a *Aplicaciones*, abre la Terminal y ejecuta:

```bash
sudo xattr -rd com.apple.quarantine "/Applications/Matriz de Harris.app"
```

Escribe tu contraseña (no se mostrará) y abre la aplicación.

### Ejecutar desde el código

Requiere [Node.js](https://nodejs.org/).

```bash
git clone <este repositorio>
cd <carpeta>
npm install
npm start
```

Para generar un instalador:

```bash
npm run build
```

El resultado se crea en `dist/`.

Para ejecutar las pruebas: `npm test`.

### Documentos del proyecto

[Estado y plan](ESTADO.md), [cambios](CHANGELOG.md), [ideas](IDEAS.md) y [arquitectura](docs/ARQUITECTURA.md).

### Comentarios

Es una versión temprana (0.11.0). Los reportes de errores y sugerencias son muy bienvenidos.

### Licencia

Publicado bajo la **Licencia Pública General de GNU v3.0**. Consulta [LICENSE](LICENSE).
Copyright © 2026 iRO.
