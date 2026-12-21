/**
 * @module IDEE/plugin/LocatorCC
 */
import '../assets/css/locatorcc';
import '../assets/css/fonts';
import api from '../../api';
import LocatorCCControl from './locatorcccontrol';
import { getValue } from './i18n/language';
import myhelp from '../../templates/myhelp';

import es from './i18n/es';
import en from './i18n/en';
import ca from './i18n/ca';

/**
 * Icono del botón del panel.
 * @const
 * @type {String}
 */
const SVG_PATH = 'https://componentes.idee.es/estaticos/Simbologia/svg/icons_cota/icn_locator.svg';

/**
 * Normaliza la opción de una herramienta: false la oculta; un objeto es su
 * configuración; true o sin indicar la activa con su configuración por defecto.
 * @param {Boolean|Object} value Valor de la opción.
 * @returns {Object|false} Configuración de la herramienta o false.
 */
const toToolOptions = (value) => {
  if (value === false || value === 'false') {
    return false;
  }
  return IDEE.utils.isObject(value) ? value : {};
};

/**
 * @classdesc
 * Muestra en un panel lateral un buscador de localizaciones que permite localizar
 * por coordenadas, por parcela catastral y por dirección o lugar. Se pueden
 * configurar los controles que se quieren mostrar y sus parámetros.
 *
 * @api
 * @extends {IDEE.Plugin}
 */
export default class LocatorCC extends IDEE.Plugin {
  /**
   * @constructor
   * @param {Object} [options] Opciones del plugin.
   * @param {String} [options.position] Posición del panel: 'left' o 'right' (por
   * defecto).
   * @param {Boolean} [options.collapsed] Indica si el panel empieza cerrado (por
   * defecto, true).
   * @param {Boolean} [options.collapsible] Indica si el panel se puede cerrar (por
   * defecto, true).
   * @param {String} [options.tooltip] Texto del botón.
   * @param {Number} [options.order] Orden del botón entre los del mapa.
   * @param {String} [options.svgPath] URL del icono del botón. Por defecto, el icono
   * de localización de IDEE.
   * @param {Number} [options.zoom] Nivel de zoom al centrar un resultado puntual (por
   * defecto, 16).
   * @param {String} [options.pointStyle] Estilo del marcador de los resultados
   * puntuales (por defecto, 'pinAzul').
   * @param {Boolean|Object} [options.byPlaceAddressPostal] Herramienta de búsqueda de
   * direcciones y lugares en el REST Geocoder de CartoCiudad v2. Con false no se muestra;
   * con un objeto se configura. Por defecto, activa. Opciones del objeto:
   * - urlGeocoder {String}: URL base del servicio.
   * - maxResults {Number}: número máximo de candidatos.
   * - process {String}: tipos de información en los que buscar (valores type de
   *   get-type), separados por comas.
   * - autonomousCommunityCode, provinceCode, municipalityCode, localityId, postalCode
   *   {String}: filtros territoriales del REST Geocoder, un código cada uno. Se
   *   combinan entre sí y aparecen ya seleccionados en el panel.
   * - resultVisibility {Boolean}: indica si se dibuja la geometría del resultado
   *   seleccionado. Por defecto, true.
   * - reverse {Boolean}: indica si se muestra el botón para obtener la dirección de
   *   un punto del mapa. Por defecto, true.
   * - requestStreet {String}: URL de find del REST Geocoder con un resultado que se
   *   dibuja al iniciar (se puede usar ^ en lugar de &). Por defecto, ''.
   * - geocoderCoords {Array<Number>|String}: longitud y latitud (EPSG:4326) cuya
   *   dirección se muestra al iniciar, en lista o como 'lon,lat'. Por defecto, [].
   * @param {Boolean|Object} [options.byParcelCadastre] Herramienta de localización por
   * parcela y referencia catastral, con los servicios de la Sede Electrónica del
   * Catastro. Con false no se muestra; con un objeto se configura. Por defecto, activa.
   * Opciones del objeto, las mismas que en el Locator:
   * - CMC_url {String}: URL de la consulta de municipios de una provincia.
   * - DNPPP_url {String}: URL de la consulta de un inmueble por polígono y parcela.
   * - CPMRC_url {String}: URL de la consulta de coordenadas por referencia catastral.
   * - cadastreWMS {String}: URL de la consulta de la referencia catastral de unas
   *   coordenadas.
   * @param {Boolean|Object} [options.byCoordinates] Herramienta de localización por
   * coordenadas. Con false no se muestra; con un objeto se configura. Por defecto,
   * activa. Opciones del objeto:
   * - projections {Array<Object>}: sistemas de referencia que se pueden elegir, como
   *   { title: 'ETRS89 UTM huso 30N (25830)', code: 'EPSG:25830', units: 'm' }, con
   *   units 'd' (grados decimales), 'dms' (grados, minutos y segundos) o 'm'
   *   (metros). Por defecto, los mismos que en el Locator.
   * - help {String}: URL de ayuda sobre los sistemas de referencia. Por defecto, ''.
   * @param {Boolean} [options.useProxy] Indica si las peticiones al REST Geocoder pasan por
   * el proxy de la API. Por defecto, la configuración de la API (IDEE.useproxy).
   * @api
   */
  constructor(options = {}) {
    super('locatorcc', {
      position: options.position ?? 'right',
      tooltip: options.tooltip ?? getValue('tooltip'),
      order: options.order,
      svgPath: options.svgPath ?? SVG_PATH,
      collapsible: !(options.collapsible === false || options.collapsible === 'false'),
    });

    /**
     * Parámetros del plugin.
     * @public
     * @type {object}
     */
    this.options = options;

    /**
     * Indica si el panel empieza cerrado.
     * @private
     * @type {Boolean}
     */
    this.collapsed_ = !(options.collapsed === false || options.collapsed === 'false');

    /**
     * Nivel de zoom al centrar un resultado puntual.
     * @private
     * @type {Number}
     */
    this.zoom_ = IDEE.utils.isNumber(options.zoom) ? options.zoom : 16;

    /**
     * Tipo de icono a mostrar cuando se encuentra un resultado de tipo puntual.
     * @private
     * @type {string}
     */
    this.pointStyle_ = IDEE.utils.isString(options.pointStyle) ? options.pointStyle : 'pinAzul';

    /**
     * Indica si las peticiones al REST Geocoder pasan por el proxy de la API.
     * @private
     * @type {Boolean}
     */
    this.useProxy_ = IDEE.utils.isUndefined(options.useProxy)
      ? IDEE.useproxy
      : options.useProxy === true || options.useProxy === 'true';

    /**
     * Configuración de cada herramienta, o false si no se muestra.
     * @private
     * @type {{byPlaceAddressPostal: (Object|false), byParcelCadastre: (Object|false),
     *   byCoordinates: (Object|false)}}
     */
    this.tools_ = {
      byPlaceAddressPostal: toToolOptions(options.byPlaceAddressPostal),
      byParcelCadastre: toToolOptions(options.byParcelCadastre),
      byCoordinates: toToolOptions(options.byCoordinates),
    };

    /**
     * Metadatos de api.json.
     * @private
     * @type {Object}
     */
    this.metadata_ = api.metadata;

    /**
     * Control del plugin.
     * @private
     * @type {LocatorCCControl|null}
     */
    this.control_ = null;
  }

  /**
   * Traducciones del plugin.
   *
   * @public
   * @function
   * @param {string} lang Idioma.
   * @returns {Object} Traducciones.
   * @api
   */
  static getJSONTranslations(lang) {
    let translations;
    if (lang === 'en' || lang === 'es' || lang === 'ca') {
      translations = { en, es, ca }[lang];
    } else {
      translations = IDEE.language.getTranslation(lang).locatorcc;
    }
    return translations;
  }

  /**
   * Añade el plugin al mapa: botón, panel y control.
   *
   * @public
   * @function
   * @param {IDEE.Map} map Mapa.
   * @api
   */
  addTo(map) {
    this.map = map;
    this.button = new IDEE.ui.buttons.SidePanelButton(this.name, {
      position: this.position,
      tooltip: this.tooltip,
      svgPath: this.svgPath,
      order: this.order,
    });
    map.addButtons(this.button);

    this.panel = new IDEE.ui.panels.PluginSidePanel(this.name, {
      tooltip: this.tooltip,
      position: this.position,
      minWidth: this.minPanelWidth,
      maxWidth: this.maxPanelWidth,
      className: 'm-plugin-locatorcc',
      collapsed: this.collapsed_,
      collapsible: this.collapsible,
      order: this.order,
    });

    if (!this.tools_.byPlaceAddressPostal && !this.tools_.byParcelCadastre
        && !this.tools_.byCoordinates) {
      IDEE.dialog.error(getValue('exception.no_controls'));
    }

    this.control_ = new LocatorCCControl({
      zoom: this.zoom_,
      pointStyle: this.pointStyle_,
      tools: this.tools_,
      order: this.order,
      useProxy: this.useProxy_,
    });
    this.controls.push(this.control_);
    this.control_.on(IDEE.evt.ADDED_TO_MAP, () => this.fire(IDEE.evt.ADDED_TO_MAP));
    this.control_.on('ignsearchlocatorcc:entityFound', (extent) => {
      this.fire('ignsearchlocatorcc:entityFound', [extent]);
    });
    this.control_.on('xylocatorcc:locationCentered', (data) => {
      this.fire('xylocatorcc:locationCentered', data);
    });
    this.control_.on('infocatastrocc:locationCentered', (data) => {
      this.fire('infocatastrocc:locationCentered', data);
    });
    this.panel.addControls(this.controls);

    this.button.panel = this.panel;
    this.panel.button = this.button;
    map.addPanels(this.panel);
  }

  /**
   * Quita el plugin: quita el botón y el panel.
   *
   * @public
   * @function
   * @api
   */
  destroy() {
    if (this.control_) {
      this.control_.destroy();
    }
    this.control_ = null;
    this.map.removeButton(this.button);
    this.map.removePanel(this.panel);
  }

  /**
   * Indica si el plugin recibido es una instancia de LocatorCC.
   *
   * @public
   * @function
   * @param {Object} plugin Plugin.
   * @returns {Boolean} Verdadero si lo es.
   * @api
   */
  equals(plugin) {
    return plugin instanceof LocatorCC;
  }

  /**
   * Metadatos del plugin.
   *
   * @public
   * @function
   * @returns {Object} Metadatos.
   * @api
   */
  getMetadata() {
    return this.metadata_;
  }

  /**
   * Cadena API-REST del plugin.
   *
   * @public
   * @function
   * @returns {String} Cadena.
   * @api
   */
  getAPIRest() {
    return `${this.name}=${IDEE.utils.serializeUrlParams(this.options)}`;
  }

  /**
   * Cadena API-REST del plugin en base64.
   *
   * @public
   * @function
   * @returns {String} Cadena.
   * @api
   */
  getAPIRestBase64() {
    return `${this.name}=base64=${IDEE.utils.encodeBase64(this.options)}`;
  }

  /**
   * Ayuda del plugin.
   *
   * @public
   * @function
   * @returns {Object} Título y contenido.
   * @api
   */
  getHelp() {
    const { version } = this.getMetadata();
    const screenshots = [1, 2, 3, 4, 5, 6, 7].map((number) => ({
      // eslint-disable-next-line global-require, import/no-dynamic-require
      image: require(`assets/images/${version}/locatorCC-0${number}.png`),
      alt: getValue(`textHelp.screenshot${number}Alt`),
      description: getValue(`textHelp.screenshot${number}Description`),
    }));

    return {
      title: getValue('textHelp.squemaTitle'),
      content: new Promise((resolve) => {
        const html = IDEE.template.compileSync(myhelp, {
          vars: {
            title: getValue('textHelp.title'),
            urlIcon: this.svgPath,
            screenshots,
            translations: {
              paragraph1: getValue('textHelp.paragraph1'),
              paragraph2: getValue('textHelp.paragraph2'),
            },
          },
        });
        resolve(html);
      }),
    };
  }
}
