# Estado del programa

Actualizado: 26 de diciembre de 2026. El detalle de cada versión está en
[CHANGELOG.md](CHANGELOG.md).

| | |
|---|---|
| Última versión publicada | 0.6.2 |
| Terminada, sin publicar | 0.8.0, en `main` (incluye la 0.7.0) |
| Lista para probar | 0.9.0, en la rama `v0.9.0` |
| Sistemas | Windows y Mac. Desde la 0.9.0, macOS 12 o posterior; la 0.8.0 es la última para macOS 11 |
| Formato de archivo | `.harris.json`, esquema 6; 7 si usa "Igual a" |

## Qué funciona

- Proyecto con varias secciones, UE, muestras y relaciones.
- Cálculo de la matriz, con aviso de ciclos, duplicados y redundancias.
- Posición horizontal automática o elegida por el usuario.
- Zoom, arrastre y mapa pequeño de la matriz; buscador de UE.
- Vista de UdE en tarjetas, lista o niveles, con columna esquemática de estratos.
- Símbolos por tipo de unidad, con leyenda y achurado opcional.
- Estilos "Estratos", "Corte" y "Clásico", en tema claro y oscuro; español e inglés.
- Relaciones: sobre, corta, contemporánea, igual a, sin contacto y anterior a.
- Importación desde ArchEd, BASP Harris y Stratify (`.lst`).
- Exportación a SVG, PNG, GeoJSON y GeoPackage.
- Dos ejemplos incluidos, que se eligen en "Abrir ejemplos".
- Todo funciona sin internet, salvo el mapa de fondo.

## Falta para publicar la 0.8.0

- [x] Registro de módulos (`js/modules.js`).
- [x] Importar de ArchEd: `.hm`, `.lst` y `.txt`. Probado con cuatro matrices, de
      dos versiones del programa.
- [x] Relación "Igual a" y tipo "Superficie".
- [x] Revisión del código, el rendimiento y la memoria.
- [x] Documentos: ideas, arquitectura, estado, changelog y README.
- [ ] Probar una matriz real de 300 unidades de un usuario.
- [ ] Compilar desde `main` con la casilla de Mac marcada, para comprobar que
      arranca con el aislamiento activado en Windows y Mac.
- [ ] Compilar de nuevo desde `main`: el tag `v0.8` es anterior a la corrección de
      deshacer (`69794d8`).
- [ ] Probar el instalador en Windows y publicar.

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
- [ ] Probar en Windows, pasar a `main`, compilar y publicar.

**Por qué Electron 43 y no la 45:** desde la 44 hace falta macOS 13, y no se sabe
cuántos usuarios siguen en macOS 12. La 43 dejará de recibir correcciones cuando
salga la 46. Es aceptable, porque la app trabaja con archivos locales y solo usa
internet para el fondo del mapa. Para subir de versión: cambiar el número en
`package.json`, `npm install` y `npm test`.

## Plan

Primero lo práctico (QGIS) y después lo analítico. El detalle técnico está en
[docs/ARQUITECTURA.md](docs/ARQUITECTURA.md) y la lista completa, en
[IDEAS.md](IDEAS.md).

| Versión | Contenido |
|---|---|
| **0.9.0** | Electron 43 y pruebas en el repositorio y ayuda por temas, con buscador, ejemplos y "?" en cada vista (hecho) |
| **0.10.0** | Mapa: CSV con coordenadas y capas propias. GeoPackage con un proyecto de QGIS dentro |
| **0.11.0** | Plugin de QGIS, y lectura del GeoPackage en la app |
| **0.12.0** | Captura en campo |
| **0.13.0** | Cronología: rcarbon, nimbleCarbon, OxCal, calibración y SPD |
| **1.0** | Nombre EchM, logo, plugins de terceros y artículo |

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
