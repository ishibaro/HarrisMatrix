# Ideas

Todo lo que se ha pensado para el programa. Lo hecho se tacha y **no se borra**;
lo descartado se queda con su motivo. El orden de trabajo está en
[ESTADO.md](ESTADO.md) y el cómo, en [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md).

Marcas: `[x]` hecho · `[ ]` pendiente · `[?]` falta decidir · `[-]` descartado

## Matriz

- [x] ~~Zoom, arrastre, mapa pequeño y atajos~~ (0.7.0)
- [x] ~~Posición horizontal automática, alineada o entre dos unidades~~ (0.6.2)
- [x] ~~Símbolos por tipo de unidad, con leyenda~~ (0.7.0)
- [x] ~~Achurado por tipo~~ (0.7.0)
- [x] ~~Líneas que rodean las unidades, con un carril por grupo de relaciones~~ (0.7.0)
- [x] ~~Símbolos con relleno al exportar a SVG y PNG~~ (0.7.0)
- [x] ~~Relación "Igual a": una sola caja para varios nombres~~ (0.8.0)
- [x] ~~Tipo "Superficie"~~ (0.8.0)
- [ ] Posición "a la izquierda" o "a la derecha" de una unidad
- [ ] Elegir en Configuración el color de las líneas de conexión y del borde de las
  unidades. Algo simple, en una versión posterior
- [ ] Probar una matriz real de 300 unidades de un usuario
- [ ] Unir las matrices de varias secciones en una general
- [ ] Agrupar unidades en fases y periodos, y mostrarlos en la matriz
- [-] Acercar las contemporáneas al acomodar las unidades. Se queda como está: a
  veces hay un corte o un estrato que de verdad está entre ellas en el perfil

## Unidades y secciones

- [x] ~~Vista de UdE en tarjetas, lista y niveles~~ (0.7.0)
- [x] ~~Columna esquemática de estratos, en grande~~ (0.7.0)
- [x] ~~Buscador de unidades con orden por nombre, creación o estratigrafía~~ (0.7.0)
- [ ] Grosor real de los estratos en la columna, si hay profundidades
- [ ] Tipo de unidad arqueológica: sondeo, trinchera, perfil, panel…
- [ ] Fotos y dibujos vinculados a cada unidad
- [ ] Análisis horizontal: distribución en planta
- [?] Terminología: sección, unidad de excavación, UE o UdE

## Importar y exportar

- [x] ~~SVG, PNG y GeoJSON~~
- [x] ~~GeoPackage con todas las tablas~~ (0.6)
- [x] ~~Importar de ArchEd (`.hm`, `.lst`, `.txt`), varios archivos a la vez~~ (0.8.0)
- [x] ~~Importar un CSV con coordenadas, como capa o como una sección por punto.
  Latitud y longitud solo en grados decimales; UTM con la zona obligatoria, siempre en
  WGS 84. Sin grados, minutos y segundos: eso se hace en QGIS~~ (0.10.0)
- [ ] Importar un CSV de unidades y relaciones
- [x] ~~Leer de vuelta un GeoPackage, con revisión de conflictos~~ (0.11.0)
- [ ] Importar de Harris Matrix Composer y Stratify (hacen falta archivos reales)
- [ ] Exportar a `.lst`, para que los datos nunca queden atrapados en EchM
- [ ] Harris Matrix Data Package: formato abierto en CSV y JSON

## Mapa y QGIS

- [x] ~~Mapa de secciones, incluido en la app~~
- [x] ~~Columna de la sección al hacer clic en su punto, con acceso a la matriz~~ (0.9.0)
- [ ] Elegir el fondo: calles o ninguno
- [x] ~~Capas propias, siempre locales: GeoJSON, KML, KMZ, GeoPackage y Shapefile~~ (0.10.0)
- [ ] Capas propias: GeoTIFF
- [x] ~~Recordar las capas propias: el proyecto guarda su nombre y la ruta del archivo, que se
  corrige en otro equipo~~ (0.10.0)
- [x] ~~Proyecto de QGIS dentro del GeoPackage: estilos, relaciones y formularios~~ (0.10.0)
- [ ] Plugin de QGIS que muestra la matriz junto al mapa y, después, edita con las reglas
  de EchM. Después de la 1.0, si se venden al menos 10 copias
- [-] Satélite y relieve en la app: de eso se encarga QGIS

## Cronología

- [x] ~~Muestras de C14 por unidad, con fecha nominal~~ (0.6)
- [x] ~~CSV de fechas para rcarbon y nimbleCarbon, con el contexto de cada muestra~~ (0.12.0)
- [x] ~~Tabla de restricciones: qué fecha debe ser anterior a cuál, según la matriz~~ (0.12.0)
- [ ] Script de OxCal a partir de la matriz
- [ ] Calibrar en la app (IntCal20, SHCal20 y Marine20) (0.13.0)
- [ ] Avisar de fechas que contradicen la estratigrafía (residuales o intrusivas)
- [ ] Leer los resultados de OxCal y nimbleCarbon
- [ ] Otros calendarios: maya, persa y chino
- [ ] Mostrar las fechas relativas junto a las calibradas. Para ordenarlas o dibujarlas hace
  falta un inicio y un fin en años; hoy el campo es texto libre

## Análisis, después de la 1.0

Ideas del autor (29 de diciembre de 2026). Aportará su script, sus artículos y ejemplos de
cómo presentarlo; se diseña a partir de ellos.

- [ ] SPD por sección, sitio o conjunto. Condición propuesta: al menos 5 secciones y un
  mínimo de fechas por decidir
- [ ] Análisis aorístico, también para fechas relativas como la cerámica
- [ ] Medir la incertidumbre y verla en la gráfica
- [ ] Persistencia: cuánto dura la ocupación de un lugar, hasta el análisis regional
- [ ] "Matrices" horizontales: relaciones entre contextos, casas o sitios, no solo entre
  estratos. Análisis de redes y de conectividad (Circuitscape)
- [ ] Desigualdad (Gini): guardar medidas por sitio y por área, casa o contexto, además de las
  secciones. Pide un nivel más en los datos, entre la sección y el sitio, y campos con número
  y unidad: decidirlo antes de programar cualquiera de estos análisis
- [ ] QGIS como puente para lo espacial, con el GeoPackage que ya va y vuelve

## Interfaz

- [x] ~~Estilos "Estratos", "Corte" y "Clásico", con tema claro y oscuro~~ (0.7.0)
- [x] ~~Ventana de Configuración~~ (0.7.0)
- [x] ~~Avisos dentro de la app en vez de los del sistema~~ (0.7.0)
- [x] ~~"Abrir ejemplos", con Monte Tláloc (ficticio)~~ (0.7.0)
- [x] ~~Configuración, Ayuda y "Abrir ejemplos" en el menú del programa~~ (0.8.0)
- [x] ~~Ayuda por temas, con buscador, "Abrir este ejemplo" y "?" en cada vista~~ (0.9.0)
- [ ] Temas propios: importar un JSON de colores; después, un editor con vista previa
- [x] ~~Recordar la última carpeta usada~~ (0.9.0)
- [ ] Recordar los archivos recientes y guardar sin preguntar dónde
- [ ] Más idiomas

## Módulos y plugins

- [x] ~~Registro de módulos, con el primer importador~~ (0.8.0)
- [ ] Pasar a módulos: exportadores, vistas, capas y análisis
- [ ] Plugins de datos (idiomas, temas, ejemplos) desde una carpeta del usuario
- [ ] Plugins de terceros con código, aislados y con permiso
- [ ] Python como plugin opcional
- [ ] Módulo de arte rupestre: paneles con relaciones topológicas, no matriz de
  Harris. Cada polígono es un panel y al hacer clic se captura lo que contiene
- [ ] Geología y edafología
- [ ] Captura en campo: app web ligera, sin internet, con fotos y GPS

## Por dentro

- [x] ~~Librerías y fuentes incluidas; la app funciona sin internet~~ (0.7.0)
- [x] ~~Prueba de arranque automática al compilar~~ (0.7.0)
- [x] ~~Aislamiento de la ventana (sandbox) activado~~ (0.8.0)
- [x] ~~Listas y tablas largas más ligeras~~ (0.8.0)
- [x] ~~Actualizar Electron de la 36 a la 43, la última para macOS 12~~ (0.9.0)
- [ ] Pasar a Electron 44 o posterior, cuando se pueda dejar macOS 12
- [x] ~~Ninguna conexión salvo el fondo del mapa; sin corrector ortográfico de Google~~ (0.9.0)
- [ ] Incluir solo los idiomas de Chromium que se usan (unos 40 MB menos instalada)
- [ ] Guardar en un archivo temporal y renombrar, para no dañar el proyecto si se
  corta la luz al guardar
- [ ] Política de seguridad de contenido (CSP)
- [x] ~~Pruebas dentro del repositorio, automáticas en GitHub~~ (0.9.0)
- [ ] Firmar los instaladores
- [?] Cambiar Electron por Tauri (Rust). Ver "Por qué JavaScript y Electron" en
  docs/ARQUITECTURA.md
- [-] Reescribir en Flask, Python o con SQLAlchemy

## Hacia la 1.0

- [ ] Nombre EchM y logo HM en todo el programa (0.14.0)
- [ ] Artículo de lanzamiento, con ArchEd y Harris Matrix Composer como antecedentes
- [ ] Revisar las licencias de lo incluido y los datos personales del repositorio (0.15.0)
- [ ] Reservar usuarios y dominio
- [ ] Versión para Linux
