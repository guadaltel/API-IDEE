// Formulario común de dev_ol.html y dev_cesium.html (se inserta antes de este script,
// antes de cargar main.js)
document.currentScript.insertAdjacentHTML('beforebegin', `
<div class="m-api-idee-test-form-frame">
    <div class="m-test-form">
        <div>
            <label for="selectPosicion" title="Posición del plugin sobre el mapa">Posición del plugin "position"</label>
            <select name="position" id="selectPosicion">
                <option value="left">left — barra lateral izquierda</option>
                <option value="right">right — barra lateral derecha</option>
            </select>
        </div>
        <div>
            <label for="selectCollapsed" title="Indica si el panel empieza cerrado">Panel cerrado "collapsed"</label>
            <select name="collapsed" id="selectCollapsed">
                <option value="false">false</option>
                <option value="true">true</option>
            </select>
        </div>
        <div>
            <label for="selectCollapsible" title="Indica si el panel se puede cerrar">Panel plegable "collapsible"</label>
            <select name="collapsible" id="selectCollapsible">
                <option value="true">true</option>
                <option value="false">false</option>
            </select>
        </div>
        <div>
            <label for="inputOrder" title="Orden del botón entre los controles y plugins">Orden entre controles / plugins "order"</label>
            <input type="number" name="order" id="inputOrder" value="0">
        </div>
        <div>
            <label for="inputTooltip" title="Texto que se muestra al pasar el ratón sobre el botón del plugin">Título de la herramienta "tooltip"</label>
            <input type="text" name="tooltip" id="inputTooltip" value="LocatorCC">
        </div>
        <div>
            <label for="inputZoom" title="Zoom al mostrar un resultado de tipo puntual">Zoom "zoom"</label>
            <input type="number" name="zoom" id="inputZoom" value="16">
        </div>
        <div>
            <label for="selectPointStyle" title="Icono de los resultados de tipo puntual">Marcador "pointStyle"</label>
            <select name="pointStyle" id="selectPointStyle">
                <option value="pinAzul">pinAzul</option>
                <option value="pinRojo">pinRojo</option>
                <option value="pinMorado">pinMorado</option>
            </select>
        </div>
        <div>
            <label for="inputPlace" title="Búsqueda de direcciones y lugares: true, false o un objeto JSON con sus opciones">Direcciones y lugares "byPlaceAddressPostal"</label>
            <textarea name="byPlaceAddressPostal" id="inputPlace" rows="4">{
                "maxResults": 35,
                "process": "",
                "autonomousCommunityCode": "",
                "provinceCode": "",
                "municipalityCode": "",
                "localityId": "",
                "postalCode": "",
                "reverse": true,
                "resultVisibility": true,
                "geocoderCoords": [],
                "requestStreet": ""
            }</textarea>
        </div>
        <div>
            <label for="inputParcel" title="Localización por parcela y referencia catastral: true, false o un objeto JSON con sus opciones">Catastro "byParcelCadastre"</label>
            <textarea name="byParcelCadastre" id="inputParcel" rows="4">{
                "cadastreWMS": "https://ovc.catastro.meh.es/ovcservweb/OVCSWLocalizacionRC/OVCCoordenadas.asmx/Consulta_RCCOOR",
                "CMC_url": "https://ovc.catastro.meh.es/ovcservweb/OVCSWLocalizacionRC/OVCCallejeroCodigos.asmx/ConsultaMunicipioCodigos",
                "DNPPP_url": "https://ovc.catastro.meh.es/ovcservweb/OVCSWLocalizacionRC/OVCCallejeroCodigos.asmx/Consulta_DNPPP_Codigos",
                "CPMRC_url": "https://ovc.catastro.meh.es/ovcservweb/OVCSWLocalizacionRC/OVCCoordenadas.asmx/Consulta_CPMRC"
                }</textarea>
                        </div>
                        <div>
                            <label for="inputCoordinates" title="Localización por coordenadas: true, false o un objeto JSON con sus opciones">Coordenadas "byCoordinates"</label>
                            <textarea name="byCoordinates" id="inputCoordinates" rows="4">{
                "projections": [
                    { "title": "ETRS89 geographic (4258) dd", "code": "EPSG:4258", "units": "d" },
                    { "title": "ETRS89 geographic (4258) dms", "code": "EPSG:4258", "units": "dms" },
                    { "title": "ETRS89 UTM zone 30N (25830)", "code": "EPSG:25830", "units": "m" }
                ],
                "help": "https://epsg.io/"
            }</textarea>
        </div>
        <input type="hidden" id="buttonAPI" value="API Rest" />
    </div>
    <div class="m-test-buttons">
        <button name="eliminar" class="m-test-button" id="botonEliminar">Eliminar Plugin</button>
    </div>
</div>
`);
