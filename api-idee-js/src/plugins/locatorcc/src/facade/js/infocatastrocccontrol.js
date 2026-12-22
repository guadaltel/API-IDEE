/**
 * @module IDEE/control/InfoCatastroCCControl
 */
import template from 'templates/infocatastrocc';
import InfoCatastroCCImpl from 'impl/infocatastrocccontrol';
import { getValue } from './i18n/language';
import applyPointStyle, { DEFAULT_POINT_STYLE, POPUP_OFFSETS } from './utils';

const ID_INFOCATASTRO = '#m-locatorcc-infocatastro';
const ID_INFOCATASTRO_PANEL = '#m-infocatastrocc-panel';
const ID_PARCEL_PANEL = '#m-infocatastrocc-parcel-panel';
const ID_CADASTRE_PANEL = '#m-infocatastrocc-cadastre-panel';
const ID_SEARCH_PARCEL = '#m-infocatastrocc-search-parcel';
const ID_CLEAR_PARCEL = '#m-infocatastrocc-clear-parcel';
const ID_SEARCH_RC = '#m-infocatastrocc-search-rc';
const ID_CONSULT_RC = '#m-infocatastrocc-consult-rc';
const ID_CLEAR_RC = '#m-infocatastrocc-clear-rc';
const ID_SELECT_PROVINCE = '#m-infocatastrocc-province';
const ID_SELECT_MUNICIPALITY = '#m-infocatastrocc-municipality';
const ID_INPUT_POLYGON = '#m-infocatastrocc-polygon';
const ID_INPUT_PARCEL = '#m-infocatastrocc-parcel';
const ID_INPUT_RC = '#m-infocatastrocc-rc';
const RADIO_MODE = 'input[name="m-infocatastrocc-mode"]';

// Servicios de la Sede Electrónica del Catastro, los mismos que en el Locator
const OVC_URL = 'https://ovc.catastro.meh.es/ovcservweb/OVCSWLocalizacionRC';
const DEFAULT_CMC_URL = `${OVC_URL}/OVCCallejeroCodigos.asmx/ConsultaMunicipioCodigos`;
const DEFAULT_DNPPP_URL = `${OVC_URL}/OVCCallejeroCodigos.asmx/Consulta_DNPPP_Codigos`;
const DEFAULT_CPMRC_URL = `${OVC_URL}/OVCCoordenadas.asmx/Consulta_CPMRC`;
const DEFAULT_RCCOOR_URL = `${OVC_URL}/OVCCoordenadas.asmx/Consulta_RCCOOR`;
const SEDE_URL = 'https://www1.sedecatastro.gob.es/CYCBienInmueble/OVCListaBienes.aspx';

// Capas del resultado, con los nombres del Locator
const LAYER_PARCEL = 'coordinateparcel';
const LAYER_CADASTRE = 'coordinatecatastro';

/**
 * Texto de un nodo hijo de un elemento XML.
 * @function
 * @param {Element} element Elemento.
 * @param {String} tag Nombre del nodo.
 * @returns {String} Texto del nodo, o '' si no existe.
 */
const xmlValue = (element, tag) => {
  const node = element.getElementsByTagName(tag)[0];
  return node ? node.textContent : '';
};

/**
 * @classdesc
 * Herramienta de localización por parcela (provincia, municipio, polígono y
 * parcela) y por referencia catastral, y de consulta de la referencia catastral
 * de un punto del mapa, con los servicios de la Sede Electrónica del Catastro.
 *
 * @api
 * @extends {IDEE.Control}
 */
export default class InfoCatastroCCControl extends IDEE.Control {
  /**
   * @constructor
   * @param {IDEE.Map} map Mapa.
   * @param {Number} zoom Nivel de zoom al centrar el resultado.
   * @param {String} pointStyle Estilo del marcador del resultado.
   * @param {Object} options Opciones de byParcelCadastre.
   * @param {String} [options.CMC_url] URL de la consulta de municipios de una provincia.
   * @param {String} [options.DNPPP_url] URL de la consulta de un inmueble por polígono y
   * parcela.
   * @param {String} [options.CPMRC_url] URL de la consulta de coordenadas por referencia
   * catastral.
   * @param {String} [options.cadastreWMS] URL de la consulta de la referencia catastral
   * de unas coordenadas.
   * @api
   */
  constructor(map, zoom, pointStyle, options) {
    if (IDEE.utils.isUndefined(InfoCatastroCCImpl) || (IDEE.utils.isObject(InfoCatastroCCImpl)
      && IDEE.utils.isNullOrEmpty(Object.keys(InfoCatastroCCImpl)))) {
      IDEE.exception(getValue('exception.impl_infocatastrocc'));
    }
    const impl = new InfoCatastroCCImpl(map);
    super('InfoCatastroCCImpl', impl);

    /**
     * Mapa.
     * @public
     * @type {IDEE.Map}
     */
    this.map = map;

    /**
     * Nivel de zoom al centrar el resultado.
     * @public
     * @type {Number}
     */
    this.zoom = zoom;

    /**
     * Estilo del marcador del resultado.
     * @public
     * @type {String}
     */
    this.pointStyle = pointStyle;

    /**
     * URL de la consulta de municipios de una provincia.
     * @public
     * @type {String}
     */
    this.CMC_url = options.CMC_url || DEFAULT_CMC_URL;

    /**
     * URL de la consulta de un inmueble por polígono y parcela.
     * @public
     * @type {String}
     */
    this.DNPPP_url = options.DNPPP_url || DEFAULT_DNPPP_URL;

    /**
     * URL de la consulta de coordenadas por referencia catastral.
     * @public
     * @type {String}
     */
    this.CPMRC_url = options.CPMRC_url || DEFAULT_CPMRC_URL;

    /**
     * URL de la consulta de la referencia catastral de unas coordenadas.
     * @public
     * @type {String}
     */
    this.cadastreWMS = options.cadastreWMS || DEFAULT_RCCOOR_URL;

    /**
     * Vista principal del control.
     * @private
     * @type {HTMLElement|null}
     */
    this.html_ = null;

    /**
     * Desplegable de provincias.
     * @public
     * @type {HTMLSelectElement|null}
     */
    this.selectProvince = null;

    /**
     * Desplegable de municipios.
     * @public
     * @type {HTMLSelectElement|null}
     */
    this.selectMunicipality = null;

    /**
     * Campo del polígono.
     * @public
     * @type {HTMLInputElement|null}
     */
    this.inputPolygon = null;

    /**
     * Campo de la parcela.
     * @public
     * @type {HTMLInputElement|null}
     */
    this.inputParcel = null;

    /**
     * Campo de la referencia catastral.
     * @public
     * @type {HTMLInputElement|null}
     */
    this.inputCadastralReference = null;

    /**
     * Botones de opción de búsqueda por parcela o por referencia catastral.
     * @public
     * @type {NodeList|null}
     */
    this.radioInputs = null;

    /**
     * Capa del resultado.
     * @public
     * @type {IDEE.layer.Vector|null}
     */
    this.coordinatesLayer = null;

    /**
     * Popup del resultado.
     * @public
     * @type {IDEE.Popup|null}
     */
    this.popup = null;

    /**
     * Indica si está activa la consulta de la referencia catastral de un punto.
     * @private
     * @type {Boolean}
     */
    this.consultActivated_ = false;

    /**
     * Número de la petición vigente. Se incrementa al limpiar los resultados para
     * descartar las respuestas que lleguen después.
     * @private
     * @type {Number}
     */
    this.requestId_ = 0;

    /**
     * Manejador del clic en el mapa al consultar la referencia catastral.
     * @private
     * @type {Function}
     */
    this.onMapClick_ = (evt) => this.buildUrl_(evt);

    /**
     * Manejador de la tecla Esc al consultar la referencia catastral.
     * @private
     * @type {Function}
     */
    this.onEscKey_ = (evt) => this.deactivateRCConsult(evt);
  }

  /**
   * Activa la herramienta: añade su panel a la vista del control principal.
   *
   * @public
   * @function
   * @param {HTMLElement} html Vista del control principal.
   * @api
   */
  active(html) {
    this.html_ = html;
    const tab = this.html_.querySelector(ID_INFOCATASTRO);
    if (!tab.classList.contains('activated')) {
      tab.classList.add('activated');
      const panel = IDEE.template.compileSync(template, {
        vars: {
          translations: {
            plot_search: getValue('plot_search'),
            cadastre_search: getValue('cadastre_search'),
            province: getValue('province'),
            municipality: getValue('municipality'),
            select_province: getValue('select_province'),
            select_municipality: getValue('select_municipality'),
            polygon: getValue('polygon'),
            parcel: getValue('parcel'),
            search: getValue('search'),
            remove: getValue('remove'),
            cadastral_reference: getValue('cadastral_reference'),
            cadastral_note: getValue('cadastral_note'),
            consult_reference: getValue('consult_reference'),
          },
        },
      });
      html.appendChild(panel);
      this.initParams();
      this.radioInputs.forEach((radio) => {
        radio.addEventListener('change', (evt) => {
          this.setActivePanel(evt.target.value);
        });
      });
      this.selectProvince.addEventListener('change', () => this.onProvinceSelect());
      panel.querySelector(ID_SEARCH_PARCEL).addEventListener('click', () => this.onParamsSearch());
      panel.querySelector(ID_CLEAR_PARCEL).addEventListener('click', () => this.clearResults(true, false));
      panel.querySelector(ID_SEARCH_RC).addEventListener('click', () => this.onRCSearch());
      panel.querySelector(ID_CONSULT_RC).addEventListener('click', () => this.onRCConsult());
      panel.querySelector(ID_CLEAR_RC).addEventListener('click', () => this.clearResults(false, true));
    }
  }

  /**
   * Muestra el panel de búsqueda por parcela o el de búsqueda por referencia
   * catastral, y limpia el otro.
   *
   * @public
   * @function
   * @param {String} value Panel: 'parcel' o 'cadastre'.
   * @api
   */
  setActivePanel(value) {
    const isParcel = value === 'parcel';
    this.html_.querySelector(ID_PARCEL_PANEL).hidden = !isParcel;
    this.html_.querySelector(ID_CADASTRE_PANEL).hidden = isParcel;
    if (isParcel) {
      this.setConsult_(false);
      this.clearResults(false, true);
    } else {
      this.clearResults(true, false);
    }
  }

  /**
   * Desactiva la herramienta: quita el resultado, el popup y el panel.
   *
   * @public
   * @function
   * @api
   */
  deactive() {
    if (this.html_) {
      this.setConsult_(false);
      this.html_.querySelector(ID_INFOCATASTRO).classList.remove('activated');
      const panel = this.html_.querySelector(ID_INFOCATASTRO_PANEL);
      if (panel) {
        this.clearResults(true, true);
        panel.remove();
      }
    }
  }

  /**
   * Guarda los elementos del panel que usa la herramienta.
   *
   * @public
   * @function
   * @api
   */
  initParams() {
    this.radioInputs = this.html_.querySelectorAll(RADIO_MODE);
    this.selectProvince = this.html_.querySelector(ID_SELECT_PROVINCE);
    this.selectMunicipality = this.html_.querySelector(ID_SELECT_MUNICIPALITY);
    this.inputPolygon = this.html_.querySelector(ID_INPUT_POLYGON);
    this.inputParcel = this.html_.querySelector(ID_INPUT_PARCEL);
    this.inputCadastralReference = this.html_.querySelector(ID_INPUT_RC);
  }

  /**
   * Limpia los campos y el resultado de la búsqueda por parcela, de la búsqueda
   * por referencia catastral o de las dos.
   *
   * @public
   * @function
   * @param {Boolean} [clearParcel] Limpia la búsqueda por parcela. Por defecto, true.
   * @param {Boolean} [clearCadastre] Limpia la búsqueda por referencia catastral y
   * la consulta de un punto. Por defecto, true.
   * @api
   */
  clearResults(clearParcel = true, clearCadastre = true) {
    // Se descartan las respuestas pendientes del Catastro.
    this.requestId_ += 1;
    if (clearParcel) {
      this.selectProvince.value = '0';
      this.clearMunicipalitySelect();
      this.inputPolygon.value = null;
      this.inputParcel.value = null;
      this.removeLayer_(LAYER_PARCEL);
    }
    if (clearCadastre) {
      this.inputCadastralReference.value = '';
      this.removeLayer_(LAYER_CADASTRE);
      this.removePopup_();
    }
  }

  /**
   * Carga los municipios de la provincia elegida.
   *
   * @public
   * @function
   * @api
   */
  onProvinceSelect() {
    const provinceCode = this.selectProvince.value;
    this.clearMunicipalitySelect();
    if (provinceCode !== '0') {
      IDEE.remote.get(this.CMC_url, {
        CodigoProvincia: provinceCode,
        CodigoMunicipio: '',
        CodigoMunicipioIne: '',
      }).then((response) => {
        // Si se ha cambiado de provincia o se ha limpiado mientras tanto, se descarta respuesta.
        if (this.selectProvince.value === provinceCode) {
          this.loadMunicipalitySelect(response);
        }
      }).catch(() => {
        if (this.selectProvince.value === provinceCode) {
          IDEE.dialog.error(getValue('errors.cadastre'));
        }
      });
    }
  }

  /**
   * Deja el desplegable de municipios solo con la opción de seleccionar municipio.
   *
   * @public
   * @function
   * @api
   */
  clearMunicipalitySelect() {
    this.selectMunicipality.replaceChildren(new window.Option(getValue('select_municipality'), '0'));
  }

  /**
   * Rellena el desplegable de municipios con la respuesta de la consulta de
   * municipios. Los valores son los códigos de municipio del Catastro.
   *
   * @public
   * @function
   * @param {Object} response Respuesta de la consulta.
   * @api
   */
  loadMunicipalitySelect(response) {
    if (response.code !== 200 || response.error || !response.xml) {
      IDEE.dialog.error(getValue('errors.cadastre'));
      return;
    }
    Array.from(response.xml.getElementsByTagName('muni')).forEach((muni) => {
      const locat = muni.getElementsByTagName('locat')[0];
      this.selectMunicipality.appendChild(new window.Option(xmlValue(muni, 'nm'), xmlValue(locat, 'cmc')));
    });
  }

  /**
   * Busca el inmueble de la provincia, municipio, polígono y parcela
   * introducidos, y centra el mapa en él.
   *
   * @public
   * @function
   * @api
   */
  onParamsSearch() {
    this.clearResults(false, true);
    const checks = [
      [this.selectProvince.value === '0', 'errors.no_province'],
      [this.selectMunicipality.value === '0', 'errors.no_municipality'],
      [IDEE.utils.isNullOrEmpty(this.inputPolygon.value), 'errors.no_polygon'],
      [IDEE.utils.isNullOrEmpty(this.inputParcel.value), 'errors.no_parcel'],
    ];
    const failed = checks.find(([fails]) => fails);
    if (failed) {
      IDEE.dialog.info(getValue(failed[1]));
      return;
    }
    const request = this.requestId_;
    IDEE.remote.get(this.DNPPP_url, {
      CodigoProvincia: this.selectProvince.value,
      CodigoMunicipio: this.selectMunicipality.value,
      CodigoMunicipioINE: '',
      Poligono: this.inputPolygon.value.trim(),
      Parcela: this.inputParcel.value.trim(),
    }).then((response) => {
      if (request === this.requestId_ && this.acceptOVCSW(response)) {
        return this.parseDNPPPResults_(response.xml, request);
      }
      return null;
    }).catch(() => {
      if (request === this.requestId_) {
        IDEE.dialog.error(getValue('errors.cadastre'));
      }
    });
  }

  /**
   * Comprueba la respuesta de un servicio del Catastro. Si es un error del
   * servicio, muestra su mensaje; si no se ha podido hacer la consulta, el error
   * de conexión.
   *
   * @public
   * @function
   * @param {Object} response Respuesta del servicio.
   * @returns {Boolean} Verdadero si la respuesta es correcta.
   * @api
   */
  acceptOVCSW(response) {
    if (response.code !== 200 || response.error || !response.xml) {
      IDEE.dialog.error(getValue('errors.cadastre'));
      return false;
    }
    const control = response.xml.getElementsByTagName('control')[0];
    if (control && xmlValue(control, 'cuerr') === '1') {
      IDEE.dialog.info(xmlValue(response.xml.getElementsByTagName('err')[0], 'des'));
      return false;
    }
    return true;
  }

  /**
   * Obtiene la referencia catastral de la respuesta de la consulta por polígono y
   * parcela, pide sus coordenadas y centra el mapa en ellas.
   * @private
   * @param {XMLDocument} xml Respuesta de la consulta por polígono y parcela.
   * @param {Number} Número de la petición de la búsqueda.
   * @returns {Promise} Petición de las coordenadas.
   */
  parseDNPPPResults_(xml, request) {
    const rc = xml.getElementsByTagName('rc')[0];
    const refcatastral = `${xmlValue(rc, 'pc1')}${xmlValue(rc, 'pc2')}`;
    return IDEE.remote.get(this.CPMRC_url, {
      Provincia: '',
      Municipio: '',
      SRS: this.getImpl().getCatastroSRS(),
      RC: refcatastral,
    }).then((response) => {
      if (request === this.requestId_ && this.acceptOVCSW(response)) {
        const result = this.parseCPMRCResults(response.xml);
        this.locator_([result.x, result.y], 'parcel');
      }
    });
  }

  /**
   * Lee la respuesta de la consulta de coordenadas por referencia catastral.
   *
   * @public
   * @function
   * @param {XMLDocument} xml Respuesta de la consulta.
   * @returns {Object} Referencia catastral (rc), descripción (description) y
   * coordenadas en la proyección del mapa (x, y).
   * @api
   */
  parseCPMRCResults(xml) {
    const coord = xml.getElementsByTagName('coord')[0];
    return {
      rc: `${xmlValue(coord, 'pc1')}${xmlValue(coord, 'pc2')}`,
      description: xmlValue(coord, 'ldt'),
      x: parseFloat(xmlValue(coord, 'xcen')),
      y: parseFloat(xmlValue(coord, 'ycen')),
    };
  }

  /**
   * Centra el mapa en el resultado, lo marca y lanza el evento
   * infocatastrocc:locationCentered.
   * @private
   * @param {Array<Number>} coords Coordenadas en la proyección del mapa.
   * @param {String} [type] Tipo de búsqueda: 'parcel' o 'cadastre' (por defecto).
   */
  locator_(coords, type = 'cadastre') {
    const [x, y] = coords;
    this.removeLayer_(LAYER_PARCEL);
    this.removeLayer_(LAYER_CADASTRE);
    if (Number.isNaN(x) || Number.isNaN(y)) {
      IDEE.dialog.error(getValue('errors.cadastre'));
      return;
    }
    this.map.setCenter(`${x},${y}*false`);
    this.map.setZoom(this.zoom);
    this.fire('infocatastrocc:locationCentered', [{ zoom: this.zoom, center: [x, y] }]);

    this.coordinatesLayer = new IDEE.layer.Vector({
      name: type === 'cadastre' ? LAYER_CADASTRE : LAYER_PARCEL,
    }, { displayInLayerSwitcher: false });
    const feature = new IDEE.Feature('localizacion', {
      type: 'Feature',
      properties: {},
      geometry: { type: 'Point', coordinates: [x, y] },
    });
    this.coordinatesLayer.addFeatures([feature]);
    this.createGeometryStyles(feature);
  }

  /**
   * Crea el estilo del resultado según la opción pointStyle y añade su capa al
   * mapa.
   *
   * @public
   * @function
   * @param {IDEE.Feature} feature Objeto geográfico del resultado.
   * @api
   */
  createGeometryStyles(feature) {
    applyPointStyle(this.coordinatesLayer, feature, this.pointStyle, DEFAULT_POINT_STYLE);
    this.coordinatesLayer.setZIndex(999999999999999);
    this.map.addLayers(this.coordinatesLayer);
  }

  /**
   * Busca la referencia catastral introducida, centra el mapa en ella y muestra
   * su popup.
   *
   * @public
   * @function
   * @api
   */
  onRCSearch() {
    this.clearResults(true, false);
    const refcatastral = this.inputCadastralReference.value.trim().slice(0, 14);
    if (IDEE.utils.isNullOrEmpty(refcatastral)) {
      IDEE.dialog.info(getValue('errors.no_cadastral_reference'));
      return;
    }
    const request = this.requestId_;
    IDEE.remote.get(this.CPMRC_url, {
      Provincia: '',
      Municipio: '',
      SRS: this.getImpl().getCatastroSRS(),
      RC: refcatastral,
    }).then((response) => {
      if (request === this.requestId_ && this.acceptOVCSW(response)) {
        this.drawGeocoderResultRC(this.parseCPMRCResults(response.xml));
      }
    }).catch(() => {
      if (request === this.requestId_) {
        IDEE.dialog.error(getValue('errors.cadastre'));
      }
    });
  }

  /**
   * Centra el mapa en el resultado de la búsqueda por referencia catastral y
   * muestra su popup.
   *
   * @public
   * @function
   * @param {Object} result Resultado leído con parseCPMRCResults.
   * @api
   */
  drawGeocoderResultRC(result) {
    const coords = [result.x, result.y];
    this.locator_(coords);
    const lonLat = this.getImpl().reprojectReverse(coords, this.getImpl().getCatastroSRS(), 'EPSG:4326');
    this.showPopUp(result.description, coords, lonLat, getValue('exact_address'));
    // Al añadir el popup la API puede mover el mapa: se vuelve a centrar.
    this.map.setCenter(`${coords[0]},${coords[1]}*false`);
  }

  /**
   * Muestra un popup con la descripción y las coordenadas del resultado.
   *
   * @public
   * @function
   * @param {String} fullAddress Descripción del inmueble.
   * @param {Array<Number>} mapCoords Coordenadas en la proyección del mapa.
   * @param {Array<Number>} featureCoordinates Longitud y latitud (EPSG:4326).
   * @param {String} [exitState] Texto que indica si la dirección es exacta.
   * @api
   */
  showPopUp(fullAddress, mapCoords, featureCoordinates, exitState = null) {
    const [lon, lat] = featureCoordinates;
    this.removePopup_();
    const popup = new IDEE.Popup({ panMapIfOutOfView: false });
    const state = exitState !== null ? `<div><b>${exitState}</b></div>` : '';
    popup.addTab({
      title: '',
      content: `${state}<div><b>${fullAddress || '-'}</b></div><br/>
        <div class='m-infocatastrocc-popup'><b>Lon: </b>${lon.toFixed(6)}</div>
        <div class='m-infocatastrocc-popup'><b>Lat: </b>${lat.toFixed(6)}</div>`,
    });
    this.map.addPopup(popup, mapCoords);
    const offset = POPUP_OFFSETS[this.pointStyle];
    if (offset) {
      this.getImpl().setPopupOffset(popup, offset);
    }
    this.popup = popup;
  }

  /**
   * Activa o desactiva la consulta de la referencia catastral de un punto del
   * mapa.
   *
   * @public
   * @function
   * @api
   */
  onRCConsult() {
    if (!this.consultActivated_) {
      this.clearResults(true, true);
    }
    this.setConsult_(!this.consultActivated_);
  }

  /**
   * Desactiva la consulta de la referencia catastral de un punto al pulsar Esc.
   *
   * @public
   * @function
   * @param {KeyboardEvent} evt Evento de teclado.
   * @api
   */
  deactivateRCConsult(evt) {
    if (evt.key === 'Escape') {
      this.setConsult_(false);
    }
  }

  /**
   * Activa o desactiva la consulta de la referencia catastral de un punto: el
   * clic en el mapa, la tecla Esc, el cursor y el botón.
   * @private
   * @param {Boolean} active Verdadero para activarla.
   */
  setConsult_(active) {
    if (active === this.consultActivated_) {
      return;
    }
    if (active) {
      // Esc desactiva las herramientas de otros plugins antes de activar esta.
      document.dispatchEvent(new window.KeyboardEvent('keyup', { key: 'Escape' }));
      this.map.on(IDEE.evt.CLICK, this.onMapClick_);
      document.addEventListener('keyup', this.onEscKey_);
      document.body.style.cursor = 'crosshair';
    } else {
      this.map.un(IDEE.evt.CLICK, this.onMapClick_);
      document.removeEventListener('keyup', this.onEscKey_);
      document.body.style.cursor = '';
    }
    this.consultActivated_ = active;
    this.html_.querySelector(ID_CONSULT_RC).classList.toggle('activated', active);
  }

  /**
   * Consulta la referencia catastral del punto pulsado y la muestra en un popup.
   * La consulta se desactiva tras el clic.
   * @private
   * @param {Object} evt Evento de clic en el mapa.
   */
  buildUrl_(evt) {
    const coordinates = evt.coord;
    this.setConsult_(false);
    const request = this.requestId_;
    IDEE.remote.get(this.cadastreWMS, {
      SRS: this.getImpl().getCatastroSRS(),
      Coordenada_X: coordinates[0],
      Coordenada_Y: coordinates[1],
    }).then((response) => {
      if (request === this.requestId_) {
        this.showInfoFromURL_(response, coordinates);
      }
    }).catch(() => {
      if (request === this.requestId_) {
        IDEE.dialog.error(getValue('errors.cadastre'));
      }
    });
  }

  /**
   * Muestra en un popup la información catastral del punto pulsado.
   * @private
   * @param {Object} response Respuesta de la consulta.
   * @param {Array<Number>} coordinates Coordenadas del punto pulsado.
   */
  showInfoFromURL_(response, coordinates) {
    if (response.code !== 200 || response.error || !response.xml) {
      IDEE.dialog.error(getValue('errors.cadastre'));
      return;
    }
    this.removePopup_();
    const popup = new IDEE.Popup();
    popup.addTab({ title: '', content: this.formatInfo_(response.xml) });
    this.map.addPopup(popup, coordinates);
    this.popup = popup;
  }

  /**
   * Contenido del popup de información catastral: la referencia, con un enlace a
   * la Sede Electrónica del Catastro, y la descripción del inmueble; o el mensaje
   * del servicio si no hay referencia en ese punto.
   * @private
   * @param {XMLDocument} xml Respuesta de la consulta.
   * @returns {String} HTML del contenido.
   */
  formatInfo_(xml) {
    const title = IDEE.utils.beautifyAttribute(getValue('cadastral_information'));
    const control = xml.getElementsByTagName('control')[0];
    if (control && xmlValue(control, 'cuerr') === '1') {
      const message = xmlValue(xml.getElementsByTagName('err')[0], 'des');
      return `${title}
        <div class='divinfo'><table class='api-idee-table'><tbody>
        <tr><td class='header' colspan='4'></td></tr>
        <tr><td class='key' colspan='4'><b>${message}</b></td></tr>
        </tbody></table></div>`;
    }
    const coord = xml.getElementsByTagName('coord')[0];
    const pc1 = xmlValue(coord, 'pc1');
    const pc2 = xmlValue(coord, 'pc2');
    const link = `${SEDE_URL}?rc1=${pc1}&rc2=${pc2}`;
    return `${title}
      <div class='divinfo'><table class='api-idee-table'><tbody>
      <tr><td class='header' colspan='4'></td></tr>
      <tr><td class='key'><b>${IDEE.utils.beautifyAttribute(getValue('cadastral_reference'))}</b></td>
      <td class='value'><a href='${link}' target='_blank'>${pc1}${pc2}</a></td></tr>
      <tr><td class='key'><b>${IDEE.utils.beautifyAttribute(getValue('description'))}</b></td>
      <td class='value'>${xmlValue(coord, 'ldt')}</td></tr>
      </tbody></table></div>`;
  }

  /**
   * Quita del mapa la capa del resultado si es del tipo indicado.
   * @private
   * @param {String} name Nombre de la capa: coordinateparcel o coordinatecatastro.
   */
  removeLayer_(name) {
    if (this.coordinatesLayer && this.coordinatesLayer.name === name) {
      this.map.removeLayers(this.coordinatesLayer);
      this.coordinatesLayer = null;
    }
  }

  /**
   * Quita el popup del resultado.
   * @private
   */
  removePopup_() {
    if (this.popup) {
      this.map.removePopup(this.popup);
      this.popup = null;
    }
  }

  /**
   * Compara si el control es de la misma clase que otro.
   *
   * @public
   * @function
   * @param {IDEE.Control} control Control a comparar.
   * @returns {Boolean} Verdadero si lo es.
   * @api
   */
  equals(control) {
    return control instanceof InfoCatastroCCControl;
  }

  /**
   * Destruye el control.
   *
   * @public
   * @function
   * @api
   */
  destroy() {
    this.deactive();
  }
}
