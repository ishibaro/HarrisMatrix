# Tablas del GeoPackage

Versión del esquema: **1** (desde la app 0.10.0)

Es un contrato con los programas que leen el archivo: el plugin de QGIS, consultas y
estilos de los usuarios.

- **Una tabla o una columna no cambia de nombre ni se quita.**
- Añadir una sube la versión. Quien lee el archivo debe ignorar lo que no conozca.
- La versión está en `esquema.version`. Un archivo sin esa tabla es anterior a la 0.10.0:
  tiene las mismas tablas, pero sin `fid` y sin la posición horizontal.
- Los nombres están en español en todos los idiomas de la app.

Todas las tablas tienen `fid`, un número de fila que pide el estándar GeoPackage y que
QGIS necesita para editar. Puede cambiar de una exportación a otra. Las tablas se unen
por `id`, el identificador de la app, que es un texto único y no cambia.

| Tabla | Columnas, además de `fid` |
|---|---|
| `esquema` | `version`, `programa`, `programa_version`, `exportado` (fecha UTC). Una sola fila |
| `proyecto` | `id`, `nombre`, `director`, `temporada`, `fecha`. Una sola fila |
| `unidades_excavacion` | `id`, `proyecto_id` → `proyecto.id`, `nombre`, `lat`, `lon`, `notas`. En la app, las secciones |
| `ue` | `id`, `unidad_excavacion_id` → `unidades_excavacion.id`, `nombre`, `tipo`, `etiqueta`, `descripcion`, `munsell`, `munsell_nombre`, `color`, `composicion`, `inclusiones`, `pos_modo`, `pos_a`, `pos_b`, `orden` |
| `muestras` | `id`, `ue_id` → `ue.id`, `codigo`, `id_completo`, `c14_bp`, `error`, `cal`, `fecha_rel`, `material`, `x`, `y`, `z`, `fecha_nominal_aprox` |
| `relaciones` | `id`, `ue1_id` → `ue.id`, `tipo`, `ue2_id` → `ue.id` |
| `puntos` | `geom` (punto, EPSG:4326), `tipo`, `ref_id` → `unidades_excavacion.id`, `nombre` |

La app añade además dos tablas que no son parte de este contrato y no hay que editar:
`qgis_projects`, donde QGIS guarda sus proyectos, y `echm_original` (desde la 0.11.0), con
el proyecto como estaba al exportarlo, para saber después qué cambió QGIS.

Valores fijos:

- `ue.tipo`: Estrato, Corte, Relleno, Derrumbe, Muro, Piso, Columna, Fosa, Superficie,
  Roca madre, Otro.
- `relaciones.tipo`: Sobre, Corta, Contemporánea, Igual a, Sin contacto, Anterior a. Se
  lee «`ue1` tipo `ue2`».
- `ue.pos_modo`: vacío (automática), `alinear` (con `pos_a`) o `entre` (`pos_a` y
  `pos_b`), que son `ue.id`. `orden` es la posición manual de proyectos antiguos.
- `puntos.tipo`: `unidad_excavacion`.

`id_completo` y `fecha_nominal_aprox` se calculan al exportar: no hay que editarlos. Las
coordenadas `x`, `y`, `z` de las muestras son locales, sin sistema conocido.

`test/datos/geopackage-v1.json` tiene esta misma lista, y una prueba la compara con lo que
exporta la app.
