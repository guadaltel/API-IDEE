<p align="center">
  <img src="https://componentes.idee.es/estaticos/imagenes/logos/API_IDEE/API_2/API_2.svg" height="152" />
</p>
<h1 align="center"><strong>API IDEE</strong> <small>🔌 IDEE.plugin.LocatorCC</small></h1>

# Descripción

Plugin que permite utilizar diferentes herramientas para la localización:
- Búsqueda de direcciones y lugares en el REST Geocoder de CartoCiudad v2.
Se puede filtrar por tipo de información y por ámbito territorial (comunidad autónoma, provincia, municipio, población y código postal). Los filtros se combinan entre sí.
- Obtener la dirección de un punto del mapa (geocodificación inversa).
- Localizar coordenadas en varios SRS.
- Buscar por polígono y parcela.
- Buscar por referencia catastral.
- Consultar la referencia catastral de un punto del mapa.

![Imagen1](img/locatorCC-01.png)

Esta extensión es una fachada del servicio Geocoder de CartoCiudad v2. La documentación de sus operaciones está en el Swagger del servicio:
[URL_SWAGGER_PROD]


# Dependencias

Para uso de implementación OpenLayers:
- **locatorcc.ol.min.js**
- **locatorcc.ol.min.css**

Para uso de implementación Cesium:
- **locatorcc.cesium.min.js**
- **locatorcc.cesium.min.css**

```html
 <link href="https://componentes.idee.es/api-idee/plugins/locatorcc/locatorcc.ol.min.css" rel="stylesheet" />
 <script type="text/javascript" src="https://componentes.idee.es/api-idee/plugins/locatorcc/locatorcc.ol.min.js"></script>
```

# Uso del histórico de versiones

Existe un histórico de versiones de todos los plugins de API-IDEE en [api-idee-legacy](https://github.com/Desarrollos-IDEE/API-IDEE/tree/master/api-idee-legacy/plugins) para hacer uso de versiones anteriores.
Ejemplo:
```html
 <link href="https://componentes.idee.es/api-idee/plugins/locatorcc/locatorcc-1.0.0.ol.min.css" rel="stylesheet" />
 <script type="text/javascript" src="https://componentes.idee.es/api-idee/plugins/locatorcc/locatorcc-1.0.0.ol.min.js"></script>
```

# Parámetros

Si no se indica ningún atributo, el plugin se añade con los valores por defecto: las tres herramientas, a la derecha y plegado.

```javascript
const mp = new IDEE.plugin.LocatorCC();
```

El constructor se inicializa con un JSON con los siguientes atributos:

- **position**: Ubicación del plugin sobre el mapa (por defecto <code>right</code>).
  - 'left' (<code>LEFT</code>) - A la izquierda.
  - 'right' (<code>RIGHT</code>) - A la derecha.
- **collapsed**: Indica si el plugin viene colapsado de entrada (<code>true</code>/<code>false</code>). Por defecto: <code>true</code>.
- **collapsible**: Indica si el plugin se puede colapsar (<code>true</code>/<code>false</code>). Por defecto: <code>true</code>.
- **order**: Determina la prioridad visual dentro del contenedor. Un valor más alto desplaza el botón hacia el final del flujo.
- **tooltip**: Texto que se muestra al dejar el ratón encima del plugin. Por defecto: <code>Localización</code>.
- **svgPath**: URL del icono del botón del plugin. Por defecto: el icono de localización de IDEE.
- **zoom**: Zoom que aplicará al mostrar un resultado de tipo puntual. Por defecto: <code>16</code>.
- **useProxy**: Indica si las peticiones al REST Geocoder pasan por el proxy de la API (<code>true</code>/<code>false</code>). Por defecto: la configuración de la API (IDEE.useproxy).
  - Nota: solo afecta a las peticiones de la búsqueda de direcciones y lugares. Las peticiones a Catastro se hacen directamente al servicio.
- **pointStyle**: Tipo de icono a mostrar cuando se encuentra un resultado de tipo puntual.
  - <code>'pinAzul'</code> (por defecto)
  - <code>'pinRojo'</code>
  - <code>'pinMorado'</code>
- **byParcelCadastre**: Indica si el control de localización por parcela y referencia catastral se añade al plugin (<code>true</code>/<code>false</code>/<code>Object</code>). Por defecto: <code>true</code>. Para modificar los valores por defecto de este control se seguirá el siguiente formato:
  - **cadastreWMS**: URL del servicio para la consulta por referencia catastral. Por defecto: 'https://ovc.catastro.meh.es/ovcservweb/OVCSWLocalizacionRC/OVCCoordenadas.asmx/Consulta_RCCOOR'.
  - **CMC_url**: URL del servicio para la consulta de municipios de una provincia. Por defecto: 'https://ovc.catastro.meh.es/ovcservweb/OVCSWLocalizacionRC/OVCCallejeroCodigos.asmx/ConsultaMunicipioCodigos'.
  - **DNPPP_url**: URL del servicio para la consulta de datos no protegidos para un inmueble por su polígono parcela. Por defecto: 'https://ovc.catastro.meh.es/ovcservweb/OVCSWLocalizacionRC/OVCCallejeroCodigos.asmx/Consulta_DNPPP_Codigos'.
  - **CPMRC_url**: URL del servicio para consulta de coordenadas por provincia, municipio y referencia catastral. Por defecto: 'https://ovc.catastro.meh.es/ovcservweb/OVCSWLocalizacionRC/OVCCoordenadas.asmx/Consulta_CPMRC'.

  ```javascript
  byParcelCadastre: {
    cadastreWMS: 'https://ovc.catastro.meh.es/ovcservweb/OVCSWLocalizacionRC/OVCCoordenadas.asmx/Consulta_RCCOOR',
    CMC_url: 'https://ovc.catastro.meh.es/ovcservweb/OVCSWLocalizacionRC/OVCCallejeroCodigos.asmx/ConsultaMunicipioCodigos',
    DNPPP_url: 'https://ovc.catastro.meh.es/ovcservweb/OVCSWLocalizacionRC/OVCCallejeroCodigos.asmx/Consulta_DNPPP_Codigos',
    CPMRC_url: 'https://ovc.catastro.meh.es/ovcservweb/OVCSWLocalizacionRC/OVCCoordenadas.asmx/Consulta_CPMRC'
  }
  ```
  (Válido solo para la creación del plugin por JS y API-REST en base64).

  ```javascript
  // Ejemplo con solo la búsqueda por parcela catastral, con el panel a la izquierda, abierto y sin posibilidad de plegarse:
  const mp = new IDEE.plugin.LocatorCC({
    position: 'left',
    collapsed: false,
    collapsible: false,
    byCoordinates: false,
    byPlaceAddressPostal: false,
  });
  ```
- **byCoordinates**: Indica si el control de localización por coordenadas se añade al plugin (<code>true</code>/<code>false</code>/<code>Object</code>). Por defecto: <code>true</code>. Para modificar los valores por defecto de este control se seguirá el siguiente formato:
  - **projections**: Proyecciones de origen que se mostrarán para seleccionar las coordenadas a localizar. Cada una tiene title, code y units ('d' grados decimales, 'dms' grados, minutos y segundos, 'm' metros). Por defecto:
  ```javascript
  [
    { title: 'ETRS89 geographic (4258) dd', code: 'EPSG:4258', units: 'd' },
    { title: 'WGS84 geographic (4326) dd', code: 'EPSG:4326', units: 'd' },
    { title: 'ETRS89 geographic (4258) dms', code: 'EPSG:4258', units: 'dms' },
    { title: 'WGS84 geographic (4326) dms', code: 'EPSG:4326', units: 'dms' },
    { title: 'WGS84 Pseudo Mercator (3857)', code: 'EPSG:3857', units: 'm' },
    { title: 'ETRS89 UTM zone 31N (25831)', code: 'EPSG:25831', units: 'm' },
    { title: 'ETRS89 UTM zone 30N (25830)', code: 'EPSG:25830', units: 'm' },
    { title: 'ETRS89 UTM zone 29N (25829)', code: 'EPSG:25829', units: 'm' },
    { title: 'ETRS89 UTM zone 28N (25828)', code: 'EPSG:25828', units: 'm' },
  ]
  ```
  - **help**: URL de ayuda sobre los sistemas de referencia. Por defecto: ''.

  ```javascript
  byCoordinates: {
    projections: [
      { title: 'ETRS89 geographic (4258) dd', code: 'EPSG:4258', units: 'd' },
      { title: 'ETRS89 geographic (4258) dms', code: 'EPSG:4258', units: 'dms' },
      { title: 'ETRS89 UTM zone 31N (25831)', code: 'EPSG:25831', units: 'm' },
    ],
    help: 'https://epsg.io/'
  }
  ```
  (Válido solo para la creación del plugin por JS y API-REST en base64).

  ```javascript
  // Ejemplo con solo la localización por coordenadas, con dos sistemas de referencia, el marcador rojo y zoom 14:
  const mp = new IDEE.plugin.LocatorCC({
    collapsed: false,
    zoom: 14,
    pointStyle: 'pinRojo',
    byParcelCadastre: false,
    byPlaceAddressPostal: false,
    byCoordinates: {
      projections: [
        { title: 'WGS84 geographic (4326) dd', code: 'EPSG:4326', units: 'd' },
        { title: 'ETRS89 UTM zone 31N (25831)', code: 'EPSG:25831', units: 'm' },
      ],
      help: 'https://epsg.io/',
    },
  });
  ```
- **byPlaceAddressPostal**: Indica si el control de búsqueda de direcciones y lugares se añade al plugin (<code>true</code>/<code>false</code>/<code>Object</code>). Por defecto: <code>true</code>. Para modificar los valores por defecto de este control se seguirá el siguiente formato:
  - **urlGeocoder**: URL base del REST Geocoder de CartoCiudad v2. Por defecto: '[URL_GEOCODER_PROD]'.
  - **maxResults**: Número máximo de resultados de la búsqueda, de 1 a 100. Por defecto: <code>35</code>.
  - **process**: Tipos de información en los que se busca, separados por comas (ver la tabla de tipos de información). Aparecen ya marcados en el panel. Por defecto: '' (se busca en todos).
  - **autonomousCommunityCode**: Código INE de la comunidad autónoma. Por defecto: ''.
  - **provinceCode**: Código INE de la provincia. Por defecto: ''.
  - **municipalityCode**: Código INE del municipio. Por defecto: ''.
  - **localityId**: Identificador de la población. Es el valor localityCode que devuelve la operación localities-by-municipality del servicio Geocoder. Por defecto: ''.
  - **postalCode**: Código postal. Por defecto: ''.
  - **reverse**: Indica si se muestra el botón para obtener la dirección de un punto del mapa (<code>true</code>/<code>false</code>). La dirección se muestra con un marcador en la posición del lugar que devuelve el servicio y un popup sobre él. Por defecto: <code>true</code>.
  - **resultVisibility**: Indica si se muestra o no la geometría del elemento localizado (<code>true</code>/<code>false</code>). Por defecto: <code>true</code>.
  - **geocoderCoords**: Longitud y latitud (EPSG:4326) cuya dirección se muestra al iniciar el plugin, mediante geocodificación inversa. Se puede indicar como lista o como texto 'lon,lat'. Por defecto: [].
  - **requestStreet**: URL de la operación find del servicio Geocoder con un resultado que aparece cargado al inicio. Se puede usar ^ en lugar de &. Por defecto: ''.

  Los filtros territoriales (autonomousCommunityCode, provinceCode, municipalityCode, localityId y postalCode) tienen el mismo nombre que los parámetros de la operación candidates del servicio Geocoder y se envían tal cual.
  Se combinan entre sí y con los tipos de información: solo se obtienen los resultados que cumplen todos los filtros.
  Si los filtros no son coherentes entre sí (por ejemplo, un municipio que no pertenece a la provincia indicada), la búsqueda no devuelve resultados.
  Los filtros indicados aparecen ya seleccionados en el panel, donde el ámbito territorial se elige por su nombre (ver Limitaciones).

  Limitaciones:
  - Los desplegables de comunidad autónoma, provincia, municipio y entidad de población dependen del nivel anterior. Si se indica un filtro sin todos sus niveles superiores (por ejemplo, provinceCode sin autonomousCommunityCode), se aplica en la búsqueda, pero su desplegable aparece desactivado y sin valor seleccionado.
  - El código postal no depende de ningún otro nivel.

  ```javascript
  byPlaceAddressPostal: {
    maxResults: 20,
    process: 'street,address',
    autonomousCommunityCode: '01',
    provinceCode: '41',
    municipalityCode: '41091',
    localityId: '100020164',
    postalCode: '41003',
    reverse: true,
    resultVisibility: true,
    geocoderCoords: [-5.741757, 41.512058]
  }
  ```
  (Válido solo para la creación del plugin por JS y API-REST en base64).

  ```javascript
  // Solo la búsqueda de direcciones y lugares. Se buscan calles y portales en el municipio de Sevilla, con la comunidad autónoma, la provincia y el municipio ya seleccionados en el panel:
  
  const mp = new IDEE.plugin.LocatorCC({
    collapsed: false,
    byParcelCadastre: false,
    byCoordinates: false,
    byPlaceAddressPostal: {
      process: 'street,address',
      autonomousCommunityCode: '01',
      provinceCode: '41',
      municipalityCode: '41091',
    },
  });
  ```

  ```javascript
  // Búsqueda limitada a un código postal, con un máximo de 10 resultados y sin el botón de geocodificación inversa:

  const mp = new IDEE.plugin.LocatorCC({
    collapsed: false,
    byPlaceAddressPostal: {
      postalCode: '41004',
      maxResults: 10,
      reverse: false,
    },
  });
  ```

  ```javascript
  // Dirección de unas coordenadas al iniciar el plugin. geocoderCoords no centra el mapa, así que el centro y el zoom se indican en el propio mapa:

  const map = IDEE.map({
    container: 'map',
    center: [-412283, 4926270],
    zoom: 17,
  });

  const mp = new IDEE.plugin.LocatorCC({
    collapsed: false,
    byPlaceAddressPostal: {
      geocoderCoords: [-3.703583, 40.416705],
    },
  });

  map.addPlugin(mp);
  ```

  ```javascript
  // Búsqueda sin dibujar el resultado en el mapa. Se puede usar el evento ignsearchlocatorcc:entityFound para saber cuándo se ha encontrado:

  const mp = new IDEE.plugin.LocatorCC({
    collapsed: false,
    byPlaceAddressPostal: {
      resultVisibility: false,
    },
  });

  mp.on('ignsearchlocatorcc:entityFound', (extent) => {
    console.log('Resultado encontrado', extent);
  });
  ```

### Tipos de información (process)

Son los valores type de la operación get-type del servicio Geocoder. La descripción es la que devuelve el servicio y la que se muestra en el panel.
Estos son los tipos disponibles:

<table>
  <tr>
    <td>process</td>
    <td>Descripción</td>
  </tr>
  <tr>
    <td>autonomousCommunity</td>
    <td>Comunidad/ciudad autónoma</td>
  </tr>
  <tr>
    <td>province</td>
    <td>Provincia/ciudad autónoma</td>
  </tr>
  <tr>
    <td>municipality</td>
    <td>Municipio</td>
  </tr>
  <tr>
    <td>locality</td>
    <td>Entidad de población</td>
  </tr>
  <tr>
    <td>postalCode</td>
    <td>Código postal</td>
  </tr>
  <tr>
    <td>street</td>
    <td>Calle</td>
  </tr>
  <tr>
    <td>address</td>
    <td>Dirección</td>
  </tr>
  <tr>
    <td>road</td>
    <td>Carretera</td>
  </tr>
  <tr>
    <td>toponymPoi</td>
    <td>Topónimo/poi</td>
  </tr>
  <tr>
    <td>ngbe</td>
    <td>NGBE</td>
  </tr>
  <tr>
    <td>tobaccoShop</td>
    <td>Expendeduría</td>
  </tr>
  <tr>
    <td>electricChargingPoint</td>
    <td>Punto de recarga eléctrica</td>
  </tr>
</table>

# Implementación Cesium (3D)

- Las herramientas y los parámetros son los mismos que en 2D.
- La dirección y la referencia catastral de un punto solo se consultan al pulsar sobre el globo. Al pulsar sobre el cielo no se hace ninguna consulta.
- Las consultas a Catastro se hacen en EPSG:4326, debido a que Catastro no admite el sistema de referencia del mapa 3D (EPSG:4979).
- Los resultados se dibujan sobre el terreno.
- **zoom** se aplica con la tabla de niveles de zoom del mapa 3D. La escala es aproximada y no coincide exactamente con la del mismo zoom en OpenLayers.
- En los eventos, **center** y **extent** se expresan en longitud y latitud:
  - EPSG:4326 en **infocatastrocc:locationCentered**.
  - EPSG:4979 en **xylocatorcc:locationCentered** e **ignsearchlocatorcc:entityFound**. 
  
  En OpenLayers se expresan en la proyección del mapa.

# API-REST

```javascript
URL_API?locatorcc=position*collapsed*order*tooltip*zoom*pointStyle*byParcelCadastre*byCoordinates*byPlaceAddressPostal*useProxy*collapsible
```
Los parámetros con separador son posicionales: para indicar uno hay que rellenar las posiciones anteriores.

<table>
  <tr>
    <td>Parámetros</td>
    <td>Opciones/Descripción</td>
    <td>Disponibilidad</td>
  </tr>
  <tr>
    <td>position</td>
    <td>left/right</td>
    <td>Base64 ✔️ | Separador ✔️</td>
  </tr>
  <tr>
    <td>collapsed</td>
    <td>true/false</td>
    <td>Base64 ✔️ | Separador ✔️</td>
  </tr>
  <tr>
    <td>order</td>
    <td>Número entero positivo</td>
    <td>Base64 ✔️  | Separador ✔️ </td>
  </tr>
  <tr>
    <td>tooltip</td>
    <td>Texto del tooltip del botón del plugin</td>
    <td>Base64 ✔️ | Separador ✔️</td>
  </tr>
  <tr>
    <td>zoom</td>
    <td>Número entero positivo</td>
    <td>Base64 ✔️ | Separador ✔️</td>
  </tr>
  <tr>
    <td>pointStyle</td>
    <td>pinAzul/pinRojo/pinMorado</td>
    <td>Base64 ✔️ | Separador ✔️</td>
  </tr>
  <tr>
    <td>byParcelCadastre (*)</td>
    <td>true/false</td>
    <td>Base64 ✔️ | Separador ✔️</td>
  </tr>
  <tr>
    <td>byCoordinates (*)</td>
    <td>true/false</td>
    <td>Base64 ✔️ | Separador ✔️</td>
  </tr>
  <tr>
    <td>byPlaceAddressPostal (*)</td>
    <td>true/false</td>
    <td>Base64 ✔️ | Separador ✔️</td>
  </tr>
  <tr>
    <td>useProxy</td>
    <td>true/false</td>
    <td>Base64 ✔️ | Separador ✔️</td>
  </tr>
  <tr>
    <td>collapsible</td>
    <td>true/false</td>
    <td>Base64 ✔️ | Separador ✔️</td>
  </tr>
  <tr>
    <td>svgPath</td>
    <td>URL del icono del botón</td>
    <td>Base64 ✔️ | Separador ❌</td>
  </tr>
</table>
(*) Estos parámetros podrán ser enviados por API-REST con los valores true o false. Si es true indicará al plugin que se añada el control con los valores por defecto. Los valores por defecto (entre ellos los tipos de información y los filtros territoriales) se modificarán únicamente mediante API-REST en base64.

### Ejemplos de uso API-REST

```
https://componentes.idee.es/api-idee?locatorcc=left*false*1*Localización*16
```

```
https://componentes.idee.es/api-idee?locatorcc=left*false*1*Localización*16*pinRojo*false*true*true
```

También se pueden indicar los parámetros por nombre, separados por punto y coma. Un objeto se indica codificado en base64 con el prefijo base64~:

```
https://componentes.idee.es/api-idee?locatorcc=position=left;collapsed=false;byParcelCadastre=false;byPlaceAddressPostal=base64~eyJtYXhSZXN1bHRzIjoyMCwicHJvY2VzcyI6InN0cmVldCxhZGRyZXNzIiwicHJvdmluY2VDb2RlIjoiNDEifQ==
```

### Ejemplo de uso API-REST en base64

Para la codificación en base64 del objeto con los parámetros del plugin podemos hacer uso de la utilidad IDEE.utils.encodeBase64.
Ejemplo:
```javascript
IDEE.utils.encodeBase64(obj_params);
```

```
Ejemplo de constructor del plugin: {position: 'left', collapsed: false, byParcelCadastre: false, byPlaceAddressPostal: {maxResults: 20, process: 'street,address', provinceCode: '41'}}

https://componentes.idee.es/api-idee?locatorcc=base64=eyJwb3NpdGlvbiI6ImxlZnQiLCJjb2xsYXBzZWQiOmZhbHNlLCJieVBhcmNlbENhZGFzdHJlIjpmYWxzZSwiYnlQbGFjZUFkZHJlc3NQb3N0YWwiOnsibWF4UmVzdWx0cyI6MjAsInByb2Nlc3MiOiJzdHJlZXQsYWRkcmVzcyIsInByb3ZpbmNlQ29kZSI6IjQxIn19
```

# Eventos

- **infocatastrocc:locationCentered**
  - Evento que se dispara cuando se ha localizado la búsqueda por parcela o referencia catastral sobre el mapa.
  - Expone, como parámetro devuelto, el **zoom** y el **punto** (center) de la búsqueda.

```javascript
mp.on('infocatastrocc:locationCentered', (data) => {
   window.alert(`zoom: ${data.zoom}
   center: ${data.center[0].toFixed(2)}, ${data.center[1].toFixed(2)}`);
});
```

- **xylocatorcc:locationCentered**
  - Evento que se dispara cuando se ha localizado la búsqueda por coordenadas sobre el mapa.
  - Expone, como parámetro devuelto, el **zoom** y el **punto** (center) de la búsqueda.

```javascript
mp.on('xylocatorcc:locationCentered', (data) => {
   window.alert(`zoom: ${data.zoom}
   center: ${data.center[0].toFixed(2)}, ${data.center[1].toFixed(2)}`);
});
```

- **ignsearchlocatorcc:entityFound**
  - Evento que se dispara cuando se ha localizado el resultado de la búsqueda de direcciones y lugares sobre el mapa.
  - Expone, como parámetro devuelto, el **extent** del resultado.

```javascript
mp.on('ignsearchlocatorcc:entityFound', (extent) => {
  // eslint-disable-next-line no-alert
  window.alert('Encontrado');
});
```

# Ejemplo de uso

```javascript
const map = IDEE.map({
  container: 'map'
});

const mp = new IDEE.plugin.LocatorCC({
  position: 'right',
  collapsed: true,
  order: 1,
  zoom: 16,
  pointStyle: 'pinMorado',
  byParcelCadastre: false,
  byCoordinates: true,
  byPlaceAddressPostal: {
    maxResults: 20,
    process: 'street,address,locality',
    provinceCode: '41',
    reverse: false,
    geocoderCoords: [-5.741757, 41.512058],
  },
});

map.addPlugin(mp);
```

# 👨‍💻 Desarrollo

Para el stack de desarrollo de este componente se ha utilizado

* NodeJS Version: 14.16
* NPM Version: 6.14.11
* Entorno Windows.

## 📐 Configuración del stack de desarrollo / *Work setup*


### 🐑 Clonar el repositorio / *Cloning repository*

Para descargar el repositorio en otro equipo lo clonamos:

```bash
git clone [URL del repositorio]
```

### 1️⃣ Instalación de dependencias / *Install Dependencies*

```bash
npm i
```

### 2️⃣ Arranque del servidor de desarrollo / *Run Application*

```bash
npm run start:ol
npm run start:cesium
```

## 📂 Estructura del código / *Code scaffolding*

```any
/
├── src 📦                  # Código fuente
├── task 📁                 # EndPoints
├── test 📁                 # Testing
├── webpack-config 📁       # Webpack configs
└── ...
```
## 📌 Metodologías y pautas de desarrollo / *Methodologies and Guidelines*

Metodologías y herramientas usadas en el proyecto para garantizar el Quality Assurance Code (QAC)

* ESLint
  * [NPM ESLint](https://www.npmjs.com/package/eslint) \
  * [NPM ESLint | Airbnb](https://www.npmjs.com/package/eslint-config-airbnb)

## ⛽️ Revisión e instalación de dependencias / *Review and Update Dependencies*

Para la revisión y actualización de las dependencias de los paquetes npm es necesario instalar de manera global el paquete/ módulo "npm-check-updates".

```bash
# Install and Run
$npm i -g npm-check-updates
$ncu
```

## Tabla de compatibilidad de versiones   
[Consulta el api resourcePlugin](https://componentes.idee.es/api-idee/api/actions/resourcesPlugins?name=locatorcc)
