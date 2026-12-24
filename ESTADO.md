# Estado del programa

Actualizado: 24 de diciembre de 2026. El detalle de cada versión está en
[CHANGELOG.md](CHANGELOG.md).

| | |
|---|---|
| Última versión publicada | 0.6.2 |
| En desarrollo | 0.7.0, rama `v0.7.0` |
| Sistemas | Windows y Mac |
| Formato de archivo | `.harris.json`, esquema 6 |

## Qué funciona

- Proyecto con varias secciones, UE, muestras y relaciones.
- Cálculo de la matriz, con aviso de ciclos, duplicados y redundancias.
- Posición horizontal automática o elegida por el usuario.
- Zoom, arrastre y mapa pequeño de la matriz; buscador de UE.
- Símbolos por tipo de unidad, con leyenda.
- Estilos "Estratos" y "Clásico", en tema claro y oscuro; español e inglés.
- Exportación a SVG, PNG, GeoJSON y GeoPackage.
- Todo funciona sin internet, salvo el mapa de fondo.

## Falta para cerrar la 0.7.0

- [ ] Vista esquemática de estratos en grande.
- [ ] Vista de UdE: tarjetas (principal), lista y niveles; orden por nombre,
      creación o estratigrafía.
- [ ] Avisar antes de que "Ver ejemplo" o "Abrir" reemplacen el proyecto.
- [ ] Corregir las etiquetas que se enciman (ver problemas conocidos).
- [ ] Subir el número de versión en `package.json`, `APP_VERSION` y README.
- [ ] Probar los instaladores en Windows y Mac.

## Después

- **0.8.0**: ayuda por temas con buscador y ejemplos que se abren desde la
  propia ayuda; capas propias en el mapa (vectoriales y ráster, siempre
  locales); proyecto de QGIS dentro del GeoPackage.
- **0.9.0**: captura en campo e importador con revisión de conflictos.
- **0.10.0**: cronología: fechas calibradas, OxCal y nimbleCarbon.
- **Más adelante**: temas propios creados por el usuario.

## Problemas conocidos

- "Ver ejemplo" y "Abrir" reemplazan el proyecto actual sin preguntar. Guarda
  antes tu proyecto.
- Si dos UE del mismo nivel tienen etiqueta, los textos se enciman a la
  derecha de la matriz.
- Con cientos de UE, cada cambio tarda alrededor de un cuarto de segundo en
  redibujarse.
- En `ejemplo.harris.json`, las coordenadas x, y de las muestras están
  invertidas (x tiene la latitud).
- Los instaladores no están firmados; el sistema muestra una advertencia.

## Ejemplos incluidos

- `ejemplo.harris.json`: el que abre "Ver ejemplo". Casos pequeños.
- `ejemplo-monte-tlaloc.harris.json`: **ficticio**. Muestra el programa con
  muchos datos y es la base de pruebas de las siguientes versiones. El lugar
  existe, pero las excavaciones, unidades, muestras y fechas son inventadas, y
  las coordenadas son aproximadas. No debe citarse ni usarse como dato
  arqueológico. Dos muestras son residuales a propósito, para probar la
  cronología. Los rangos calibrados salen de fechas inventadas (IntCal20,
  95 %).
