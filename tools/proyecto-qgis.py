"""Crea renderer/qgis/matriz.qgs, el proyecto de QGIS que la app mete en el GeoPackage.

No forma parte de la app: se ejecuta a mano, con el Python de QGIS, si cambia el modelo.

    python tools/proyecto-qgis.py exportado.gpkg

El proyecto lo escribe QGIS, para no inventar su formato. Este programa solo quita lo que
depende del equipo y pone marcas {{…}}, que la app rellena al exportar (js/qgis.js).
"""
import os, re, shutil, sys, tempfile
import xml.etree.ElementTree as ET
from qgis.core import *
from qgis.PyQt.QtGui import QColor, QFont

SALIDA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'renderer', 'qgis', 'matriz.qgs')
TIPOS = {'Estrato': 'estrato', 'Corte': 'corte', 'Relleno': 'relleno', 'Derrumbe': 'derrumbe', 'Muro': 'muro', 'Piso': 'piso',
         'Columna': 'columna', 'Fosa': 'fosa', 'Superficie': 'superficie', 'Roca madre': 'roca', 'Otro': 'otro'}
RELACIONES = ['Sobre', 'Corta', 'Contemporánea', 'Igual a', 'Sin contacto', 'Anterior a']
COMPOSICIONES = ['Arcillosa', 'Arenosa', 'Limosa', 'Arcillo-limosa', 'Areno-arcillosa', 'Limo-arenosa', 'Gravas', 'Antrópica', 'Otra']

# tabla: (nombre visible, [(columna, etiqueta)]). Una columna que no está aquí queda oculta.
TABLAS = {
    'puntos': ('{{qg_points}}', [('nombre', '{{sec_name}}'), ('ref_id', '{{qg_sec}}')]),
    'unidades_excavacion': ('{{tl_sec}}', [('nombre', '{{sec_name}}'), ('proyecto_id', '{{project}}'), ('lat', '{{lat}}'), ('lon', '{{lon}}'), ('notas', '{{notes}}')]),
    'ue': ('{{tl_ue}}', [('nombre', '{{name_num}}'), ('unidad_excavacion_id', '{{qg_sec}}'), ('tipo', '{{type}}'), ('etiqueta', '{{label}}'),
                         ('descripcion', '{{description}}'), ('munsell', '{{munsell}}'), ('munsell_nombre', '{{qg_munsell}}'), ('color', '{{color}}'),
                         ('composicion', '{{composition}}'), ('inclusiones', '{{inclusions}}')]),
    'relaciones': ('{{stat_rels}}', [('ue1_id', '{{ue_origin}}'), ('tipo', '{{relation}}'), ('ue2_id', '{{ue_dest}}')]),
    'muestras': ('{{samples}}', [('codigo', '{{sample_code}}'), ('ue_id', '{{ue_col}}'), ('id_completo', '{{qg_full}}'), ('c14_bp', '{{bp}}'), ('error', '{{bp_err}}'),
                                 ('cal', '{{cal}}'), ('fecha_rel', '{{rel_date}}'), ('material', '{{material}}'), ('x', 'x'), ('y', 'y'), ('z', 'z'),
                                 ('fecha_nominal_aprox', '{{nominal_col}}')]),
    'proyecto': ('{{project}}', [('nombre', '{{site_name}}'), ('director', '{{director}}'), ('temporada', '{{season}}'), ('fecha', '{{qg_date}}')]),
}
CALCULADAS = {('muestras', 'id_completo'), ('muestras', 'fecha_nominal_aprox'), ('puntos', 'nombre'), ('puntos', 'ref_id')}
# id: (tabla de arriba, su columna, tabla de abajo, su columna, nombre)
UNIONES = {
    'proyecto_secciones': ('proyecto', 'id', 'unidades_excavacion', 'proyecto_id', '{{tl_sec}}'),
    'seccion_punto': ('unidades_excavacion', 'id', 'puntos', 'ref_id', '{{qg_points}}'),
    'seccion_ue': ('unidades_excavacion', 'id', 'ue', 'unidad_excavacion_id', '{{tl_ue}}'),
    'punto_ue': ('puntos', 'ref_id', 'ue', 'unidad_excavacion_id', '{{tl_ue}}'),
    'ue_muestras': ('ue', 'id', 'muestras', 'ue_id', '{{samples}}'),
    'ue_origen': ('ue', 'id', 'relaciones', 'ue1_id', '{{qg_from}}'),
    'ue_destino': ('ue', 'id', 'relaciones', 'ue2_id', '{{qg_to}}'),
}
ENLACES = {('unidades_excavacion', 'proyecto_id'): 'proyecto_secciones', ('puntos', 'ref_id'): 'seccion_punto', ('ue', 'unidad_excavacion_id'): 'seccion_ue',
           ('muestras', 'ue_id'): 'ue_muestras', ('relaciones', 'ue1_id'): 'ue_origen', ('relaciones', 'ue2_id'): 'ue_destino'}

QgsApplication.setPrefixPath(os.environ.get('QGIS_PREFIX_PATH') or sys.prefix, True)
app = QgsApplication([], False)
app.initQgis()
tmp = tempfile.mkdtemp()
gpkg = os.path.join(tmp, 'ARCHIVO.gpkg')
shutil.copy(sys.argv[1], gpkg)

p = QgsProject.instance()
p.setCrs(QgsCoordinateReferenceSystem('EPSG:4326'))
p.setTitle('{{@title}}')
capas = {}
grupo = p.layerTreeRoot().addGroup('{{qg_tables}}')
for tabla, (nombre, _) in TABLAS.items():
    c = capas[tabla] = QgsVectorLayer(f'{gpkg}|layername={tabla}', nombre, 'ogr')
    assert c.isValid(), tabla
    p.addMapLayer(c, False)
    (p.layerTreeRoot().insertLayer(0, c) if tabla == 'puntos' else grupo.addLayer(c)).setExpanded(False)

for i, (a, ca, b, cb, nombre) in UNIONES.items():
    r = QgsRelation()
    r.setId(i); r.setName(nombre)
    r.setReferencedLayer(capas[a].id()); r.setReferencingLayer(capas[b].id())
    r.addFieldPair(cb, ca)
    assert r.isValid(), i
    p.relationManager().addRelation(r)

lista = lambda m: QgsEditorWidgetSetup('ValueMap', {'map': [{v: k} for k, v in m.items()]})
for tabla, c in capas.items():
    visibles = dict(TABLAS[tabla][1])
    f = c.editFormConfig()
    f.setLayout(Qgis.AttributeFormLayout.DragAndDrop)
    f.clearTabs()
    raiz = f.invisibleRootContainer()
    ficha = QgsAttributeEditorContainer(TABLAS[tabla][0], raiz)
    ficha.setType(Qgis.AttributeEditorContainerType.Tab)
    raiz.addChildElement(ficha)
    for n, campo in enumerate(c.fields()):
        k = campo.name()
        if k not in visibles:
            c.setEditorWidgetSetup(n, QgsEditorWidgetSetup('Hidden', {}))
            if k == 'id':
                c.setDefaultValueDefinition(n, QgsDefaultValue("uuid('WithoutBraces')"))
            continue
        c.setFieldAlias(n, visibles[k])
        f.setReadOnly(n, (tabla, k) in CALCULADAS)
        if (tabla, k) in ENLACES:
            c.setEditorWidgetSetup(n, QgsEditorWidgetSetup('RelationReference', {'Relation': ENLACES[tabla, k], 'AllowNULL': False, 'ShowForm': False, 'ShowOpenFormButton': True, 'OrderByValue': True}))
        elif (tabla, k) == ('ue', 'tipo'):
            c.setEditorWidgetSetup(n, lista({t: '{{type_%s}}' % v for t, v in TIPOS.items()}))
        elif (tabla, k) == ('ue', 'composicion'):
            c.setEditorWidgetSetup(n, lista({'': '-', **{t: '{{comp:%s}}' % t for t in COMPOSICIONES}}))
        elif (tabla, k) == ('ue', 'color'):
            c.setEditorWidgetSetup(n, QgsEditorWidgetSetup('Color', {}))
        elif (tabla, k) == ('relaciones', 'tipo'):
            c.setEditorWidgetSetup(n, lista({t: '{{rel:%s}}' % t for t in RELACIONES}))
        elif k in ('notas', 'descripcion'):
            c.setEditorWidgetSetup(n, QgsEditorWidgetSetup('TextEdit', {'IsMultiline': True}))
        elif campo.isNumeric():
            c.setEditorWidgetSetup(n, QgsEditorWidgetSetup('TextEdit', {}))
    for k in visibles:
        ficha.addChildElement(QgsAttributeEditorField(k, c.fields().indexOf(k), ficha))
        if (tabla, k) == ('ue', 'color'):
            # El botón de color se ve gris si la capa no se está editando
            x = QgsAttributeEditorTextElement('{{qg_swatch}}', ficha)
            x.setText('<span style="background-color:[% "color" %]">' + '&nbsp;' * 24 + '</span>')
            ficha.addChildElement(x)
    for i, (a, *_r, nombre) in UNIONES.items():
        if a == tabla and i != 'seccion_punto':
            t = QgsAttributeEditorContainer(nombre, raiz)
            t.setType(Qgis.AttributeEditorContainerType.Tab)
            e = QgsAttributeEditorRelation(i, p.relationManager().relation(i), t)
            e.setShowLabel(False)
            t.addChildElement(e)
            raiz.addChildElement(t)
    c.setEditFormConfig(f)
    cfg = c.attributeTableConfig()
    cfg.update(c.fields())
    orden = list(visibles) + [x.name() for x in c.fields() if x.name() not in visibles]
    cols = []
    for k in orden:
        q = QgsAttributeTableConfig.ColumnConfig()
        q.name = k; q.type = QgsAttributeTableConfig.Type.Field; q.hidden = k not in visibles
        cols.append(q)
    cfg.setColumns(cols)
    c.setAttributeTableConfig(cfg)

ue = capas['ue'].id()
quien = lambda k: f"attribute(get_feature('{ue}','id',\"{k}\"),'nombre')"
capas['relaciones'].setDisplayExpression(f"concat({quien('ue1_id')},' · ',represent_value(\"tipo\"),' · ',{quien('ue2_id')})")
capas['muestras'].setDisplayExpression('"id_completo"')
capas['ue'].setDisplayExpression("concat(\"nombre\",' · ',represent_value(\"tipo\"))")
for k in ('puntos', 'unidades_excavacion', 'proyecto'):
    capas[k].setDisplayExpression('"nombre"')

# Los puntos, con el color de la app
pts = capas['puntos']
pts.setRenderer(QgsSingleSymbolRenderer(QgsMarkerSymbol.createSimple({'name': 'circle', 'color': '#7D1E42', 'outline_color': '#ffffff', 'outline_width': '0.5', 'size': '4'})))
tx = QgsTextFormat()
tx.setSize(10); tx.setColor(QColor('#2A3B65'))
b = QgsTextBufferSettings()
b.setEnabled(True); b.setSize(1); b.setColor(QColor('#ffffff'))
tx.setBuffer(b)
lb = QgsPalLayerSettings()
lb.fieldName = 'nombre'; lb.setFormat(tx); lb.placement = Qgis.LabelPlacement.OrderedPositionsAroundPoint; lb.dist = 1.5
pts.setLabeling(QgsVectorLayerSimpleLabeling(lb))
pts.setLabelsEnabled(True)
p.viewSettings().setDefaultViewExtent(QgsReferencedRectangle(QgsRectangle(1, 2, 3, 4), p.crs()))

qgs = os.path.join(tmp, 'modelo.qgs')
assert p.write(qgs), p.error()
s = open(qgs, encoding='utf8').read()
for tabla, c in capas.items():
    s = s.replace(c.id(), 'echm_tabla_' + tabla)  # QGIS cambia los de menos de 10 letras
s = s.replace('./ARCHIVO.gpkg', './{{@file}}')
r = ET.fromstring(s.split('>', 1)[1] if s.startswith('<!DOCTYPE') else s)
for k in ('saveUser', 'saveUserFull', 'saveDateTime'):
    r.set(k, '')
fuera = lambda e, *ks: [e.remove(x) for k in ks for x in e.findall(k)]
fuera(r, 'main-annotation-layer', 'elevation-shading-renderer', 'ProjectGpsSettings', 'projectMetadata', 'ElevationProperties', 'legend')
for m in r.find('projectlayers'):
    fuera(m, 'elevation', 'extent', 'wgs84extent', 'resourceMetadata', 'temporal')
lienzo = r.find('mapcanvas')
if lienzo is not None:
    r.remove(lienzo)
# Sin ventana, QGIS no escribe la vista del mapa
crs = ET.tostring(r.find('projectCrs/spatialrefsys'), 'unicode')
r.insert(list(r).index(r.find('relations')), ET.fromstring('<mapcanvas annotationsVisible="1" name="theMapCanvas"><units>degrees</units><extent>'
         + ''.join('<%s>{{@%s}}</%s>' % (k, k, k) for k in ('xmin', 'ymin', 'xmax', 'ymax'))
         + '</extent><rotation>0</rotation><destinationsrs>' + crs + '</destinationsrs><rendermaptile>0</rendermaptile></mapcanvas>'))
vista = r.find('ProjectViewSettings/DefaultViewExtent')
for k in ('xmin', 'ymin', 'xmax', 'ymax'):
    vista.set(k, '{{@%s}}' % k)
s = "<!DOCTYPE qgis PUBLIC 'http://mrcc.com/qgis.dtd' 'SYSTEM'>\n" + re.sub(r'>\s+<', '>\n<', ET.tostring(r, 'unicode')) + '\n'
for malo in (tmp, '/home', 'Users', '/tmp'):
    assert malo not in s, malo
open(SALIDA, 'w', encoding='utf8', newline='\n').write(s)
print(len(s), sorted(set(re.findall(r'\{\{(.*?)\}\}', s))))
