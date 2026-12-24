# Estado del programa

Actualizado: 24 de diciembre de 2026. El detalle de cada versión está en
[CHANGELOG.md](CHANGELOG.md).

| | |
|---|---|
| Última versión publicada | 0.6.2 |
| Terminada, sin publicar | 0.7.0, en `main` |
| En desarrollo | 0.8.0, rama `v0.8.0` |
| Sistemas | Windows y Mac |
| Formato de archivo | `.harris.json`, esquema 6; 7 si usa "Igual a" |

## Qué funciona

- Proyecto con varias secciones, UE, muestras y relaciones.
- Cálculo de la matriz, con aviso de ciclos, duplicados y redundancias.
- Posición horizontal automática o elegida por el usuario.
- Zoom, arrastre y mapa pequeño de la matriz; buscador de UE.
- Vista de UdE en tarjetas, lista o niveles, con columna esquemática de estratos.
- Símbolos por tipo de unidad, con leyenda y achurado opcional.
- Estilos "Estratos", "Corte" y "Clásico", en tema claro y oscuro; español e inglés.
- Exportación a SVG, PNG, GeoJSON y GeoPackage.
- Dos ejemplos incluidos, que se eligen en "Abrir ejemplos".
- Todo funciona sin internet, salvo el mapa de fondo.

## Falta para publicar la 0.7.0

- [ ] Compilar desde `main` y probar el instalador en Windows. En Mac no hay
      equipo para probarlo a mano: solo la prueba de arranque
      (`test/arranque.mjs`), al marcar la casilla de "Run workflow".
- [ ] Crear el tag `v0.7.0` y publicar.

## Después

- **0.8.0**, en este orden:
  1. Estructura de módulos (`js/modules.js`) e importación de ArchEd (`.hm`) y
     de `.lst`, y relación "Igual a". Programado; probado con tres archivos reales
     de cada formato, de dos versiones de ArchEd.
  2. Ayuda por temas con buscador y ejemplos que se abren desde la propia ayuda.
  3. Mapa: importar un CSV con coordenadas, como capa o creando una unidad por
     punto. Acepta latitud/longitud en grados decimales, o UTM con la zona
     obligatoria. No acepta grados, minutos y segundos: esa conversión se hace
     en QGIS. Después, capas propias, siempre locales, una por una: GeoJSON,
     KML, GPKG, SHP y GeoTIFF.
  4. GeoPackage con un proyecto de QGIS dentro: estilos, relaciones y
     formularios listos, sin instalar nada.
- **0.9.0**: plugin de QGIS que usa ese mismo GeoPackage, y lectura de GeoPackage
  en la app, con revisión de conflictos.
- **0.10.0**: captura en campo.
- **0.11.0**: cronología: fechas calibradas, nimbleCarbon, OxCal y SPD.
- **1.0**: nombre EchM, logo y artículo.
- **Más adelante**: colores propios creados por el usuario; tipo de unidad
  arqueológica (sondeo, trinchera, perfil, panel…); posición a la izquierda o
  derecha de una UE; `no-sandbox` solo donde haga falta.

## Problemas conocidos

- Con cientos de UE, cada cambio tarda alrededor de un cuarto de segundo en
  redibujarse.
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
