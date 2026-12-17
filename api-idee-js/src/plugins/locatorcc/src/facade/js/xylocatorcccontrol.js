/**
 * @module IDEE/control/XYLocatorCCControl
 */

import template from 'templates/xylocatorcc';
import XYLocatorCCImpl from 'impl/xylocatorcccontrol';
import { getValue } from './i18n/language';
import createPointStyle, { DEFAULT_POINT_STYLE } from './utils';

const ID_XYLOCATOR = '#m-locatorcc-xylocator';
const ID_XYLOCATOR_PANEL = '#m-xylocatorcc-panel';
const ID_SRS = '#m-xylocatorcc-srs';
const ID_LOCATE_BUTTON = '#m-xylocatorcc-locate';
const ID_CLEAR_BUTTON = '#m-xylocatorcc-clear';
const ID_X = '#m-xylocatorcc-x';
const ID_Y = '#m-xylocatorcc-y';
const ID_LON = '#m-xylocatorcc-lon';
const ID_LAT = '#m-xylocatorcc-lat';
const CLASS_FIELDS = '.m-xylocatorcc-fields';

// Capa del punto localizado
const LAYER_NAME = 'coordinatexylocator';

/**
 * Sistemas de referencia por defecto.
 * @function
 * @returns {Array<Object>} Sistemas de referencia {title, code, units}.
 */
const getDefaultProjections = () => {
  const geographic = getValue('geographic');
  const zone = getValue('zone');
  return [
    { title: `ETRS89 ${geographic} (4258) ${getValue('dd')}`, code: 'EPSG:4258', units: 'd' },
    { title: `WGS84 ${geographic} (4326) ${getValue('dd')}`, code: 'EPSG:4326', units: 'd' },
    { title: `ETRS89 ${geographic} (4258) ${getValue('dms')}`, code: 'EPSG:4258', units: 'dms' },
    { title: `WGS84 ${geographic} (4326) ${getValue('dms')}`, code: 'EPSG:4326', units: 'dms' },
    { title: 'WGS84 Pseudo Mercator (3857)', code: 'EPSG:3857', units: 'm' },
    { title: `ETRS89 UTM ${zone} 31N (25831)`, code: 'EPSG:25831', units: 'm' },
    { title: `ETRS89 UTM ${zone} 30N (25830)`, code: 'EPSG:25830', units: 'm' },
    { title: `ETRS89 UTM ${zone} 29N (25829)`, code: 'EPSG:25829', units: 'm' },
    { title: `ETRS89 UTM ${zone} 28N (25828)`, code: 'EPSG:25828', units: 'm' },
  ];
};

/**
 * @classdesc
 * Herramienta de localización por coordenadas: centra el mapa en el punto
 * introducido en el sistema de referencia elegido y lo marca.
 *
 * @api
 * @extends {IDEE.Control}
 */
export default class XYLocatorCCControl extends IDEE.Control {
  /**
   * @constructor
   * @param {IDEE.Map} map Mapa.
   * @param {Number} zoom Nivel de zoom al centrar el punto.
   * @param {String} pointStyle Estilo del marcador del punto.
   * @param {Object} options Opciones de byCoordinates.
   * @param {Array<Object>} [options.projections] Sistemas de referencia que se pueden
   * elegir: {title, code, units}.
   * @param {String} [options.help] URL de ayuda sobre los sistemas de referencia.
   * @api
   */
  constructor(map, zoom, pointStyle, options) {
    if (IDEE.utils.isUndefined(XYLocatorCCImpl) || (IDEE.utils.isObject(XYLocatorCCImpl)
      && IDEE.utils.isNullOrEmpty(Object.keys(XYLocatorCCImpl)))) {
      IDEE.exception(getValue('exception.impl_xylocatorcc'));
    }
    const impl = new XYLocatorCCImpl(map);
    super('XYLocatorCCImpl', impl);

    /**
     * Mapa.
     * @public
     * @type {IDEE.Map}
     */
    this.map = map;

    /**
     * Nivel de zoom al centrar al mapa.
     * @public
     * @type {Number}
     */
    this.zoom = zoom;

    /**
     * Estilo del marcador del punto.
     * @public
     * @type {String}
     */
    this.pointStyle = pointStyle;

    /**
     * Sistemas de referencia que se pueden elegir.
     * @private
     * @type {Array<Object>}
     */
    this.projections_ = IDEE.utils.isNullOrEmpty(options.projections)
      ? getDefaultProjections()
      : options.projections;

    /**
     * URL de ayuda sobre los sistemas de referencia.
     * @private
     * @type {String}
     */
    this.help_ = IDEE.utils.isUrl(options.help) ? options.help : '';

    /**
     * Vista del control principal.
     * @private
     * @type {HTMLElement|null}
     */
    this.html_ = null;

    /**
     * Panel de la herramienta.
     * @private
     * @type {HTMLElement|null}
     */
    this.panel_ = null;

    /**
     * Desplegable del sistema de referencia.
     * @private
     * @type {HTMLSelectElement|null}
     */
    this.srsSelect_ = null;

    /**
     * Capa del punto localizado.
     * @private
     * @type {IDEE.layer.Vector|null}
     */
    this.layer_ = null;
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
    const tab = this.html_.querySelector(ID_XYLOCATOR);
    if (!tab.classList.contains('activated')) {
      tab.classList.add('activated');
      this.panel_ = IDEE.template.compileSync(template, {
        vars: {
          helpUrl: this.help_,
          projections: this.projections_,
          translations: {
            srs: getValue('srs'),
            longitude: getValue('longitude'),
            latitude: getValue('latitude'),
            east: getValue('east'),
            west: getValue('west'),
            north: getValue('north'),
            south: getValue('south'),
            locate: getValue('locate'),
            remove: getValue('remove'),
          },
        },
      });
      html.appendChild(this.panel_);
      this.srsSelect_ = this.panel_.querySelector(ID_SRS);
      this.srsSelect_.addEventListener('change', () => this.manageInputs_());
      this.panel_.querySelector(ID_LOCATE_BUTTON).addEventListener('click', () => this.calculate_());
      this.panel_.querySelector(ID_CLEAR_BUTTON).addEventListener('click', () => this.clearResults());
      this.manageInputs_();
    }
  }

  /**
   * Desactiva la herramienta: quita el punto y el panel.
   *
   * @public
   * @function
   * @api
   */
  deactive() {
    if (this.html_) {
      this.removeLayer_();
      this.html_.querySelector(ID_XYLOCATOR).classList.remove('activated');
      const panel = this.html_.querySelector(ID_XYLOCATOR_PANEL);
      if (panel) {
        panel.remove();
      }
      this.panel_ = null;
    }
  }

  /**
   * Unidades del sistema de referencia elegido: 'd', 'dms' o 'm' (por defecto).
   * @private
   * @returns {String} Unidades.
   */
  getUnits_() {
    const option = this.srsSelect_.options[this.srsSelect_.selectedIndex];
    const units = option.getAttribute('data-units');
    return units === 'd' || units === 'dms' ? units : 'm';
  }

  /**
   * Muestra solo los campos de las unidades del sistema de referencia elegido.
   * @private
   */
  manageInputs_() {
    const units = this.getUnits_();
    this.panel_.querySelectorAll(CLASS_FIELDS).forEach((fields) => {
      fields.hidden = fields.getAttribute('data-units') !== units; // eslint-disable-line no-param-reassign
    });
  }

  /**
   * Lee las coordenadas introducidas, las transforma a la proyección del mapa y
   * centra el mapa en ellas.
   * @private
   */
  calculate_() {
    const coordinates = this.readCoordinates_();
    if (coordinates) {
      let transformed;
      try {
        transformed = this.getImpl().reproject(this.srsSelect_.value, coordinates);
      } catch (error) {
        IDEE.dialog.error(getValue('errors.transforming'));
        return;
      }
      this.locator_(transformed);
    }
  }

  /**
   * Coordenadas introducidas, en el sistema de referencia elegido. Si no son
   * correctas, muestra el error.
   * @private
   * @returns {Array<Number>|null} Coordenadas [x, y], o null si no son correctas.
   */
  readCoordinates_() {
    const units = this.getUnits_();
    if (units === 'dms') {
      return this.readDMS_();
    }
    const [xSelector, ySelector] = units === 'd' ? [ID_LON, ID_LAT] : [ID_X, ID_Y];
    const x = parseFloat(this.panel_.querySelector(xSelector).value.replace(',', '.'));
    const y = parseFloat(this.panel_.querySelector(ySelector).value.replace(',', '.'));
    const outOfRange = units === 'd' && (Math.abs(x) > 180 || Math.abs(y) > 90);
    if (Number.isNaN(x) || Number.isNaN(y) || outOfRange) {
      IDEE.dialog.error(getValue('errors.wrong_coords'));
      return null;
    }
    return [x, y];
  }

  /**
   * Coordenadas en grados decimales a partir de los grados, minutos, segundos y
   * hemisferio introducidos. Si no son correctos, muestra el error.
   * @private
   * @returns {Array<Number>|null} Coordenadas [lon, lat], o null si no son correctas.
   */
  readDMS_() {
    const lon = this.readDegrees_('lon', 180, 'west');
    const lat = this.readDegrees_('lat', 90, 'south');
    if (lon === null || lat === null) {
      IDEE.dialog.error(getValue('errors.wrong_values'));
      return null;
    }
    return [lon, lat];
  }

  /**
   * Grados decimales de una coordenada en grados, minutos y segundos.
   * @private
   * @param {String} axis Coordenada: 'lon' o 'lat'.
   * @param {Number} maxDegrees Máximo de grados.
   * @param {String} negative Hemisferio con valores negativos: 'west' o 'south'.
   * @returns {Number|null} Grados decimales, o null si algún valor no es correcto.
   */
  readDegrees_(axis, maxDegrees, negative) {
    const value = (part) => parseFloat(this.panel_.querySelector(`#m-xylocatorcc-${axis}-${part}`).value);
    const degrees = value('deg');
    const minutes = value('min');
    const seconds = value('sec');
    const isMinSec = (num) => num >= 0 && num < 60;
    if (!(degrees >= 0 && degrees <= maxDegrees) || !isMinSec(minutes) || !isMinSec(seconds)) {
      return null;
    }
    const decimal = degrees + (minutes / 60) + (seconds / 3600);
    const direction = this.panel_.querySelector(`input[name="m-xylocatorcc-${axis}-dir"]:checked`).value;
    return direction === negative ? -decimal : decimal;
  }

  /**
   * Centra el mapa en el punto, lo marca y lanza el evento
   * xylocatorcc:locationCentered.
   * @private
   * @param {Array<Number>} coordinates Coordenadas en la proyección del mapa.
   */
  locator_([x, y]) {
    this.removeLayer_();
    this.map.setCenter(`${x},${y}*false`);
    this.map.setZoom(this.zoom);
    this.fire('xylocatorcc:locationCentered', [{ zoom: this.zoom, center: [x, y] }]);

    this.layer_ = new IDEE.layer.Vector({ name: LAYER_NAME }, { displayInLayerSwitcher: false });
    this.layer_.addFeatures([new IDEE.Feature('localizacion', {
      type: 'Feature',
      properties: {},
      geometry: { type: 'Point', coordinates: [x, y] },
    })]);
    this.layer_.setStyle(createPointStyle(this.pointStyle)
      || new IDEE.style.Point(DEFAULT_POINT_STYLE));
    this.map.addLayers(this.layer_);
  }

  /**
   * Vacía los campos y quita el punto del mapa.
   *
   * @public
   * @function
   * @api
   */
  clearResults() {
    this.panel_.querySelectorAll('input').forEach((input) => {
      input.value = input.defaultValue; // eslint-disable-line no-param-reassign
      input.checked = input.defaultChecked; // eslint-disable-line no-param-reassign
    });
    this.removeLayer_();
  }

  /**
   * Quita del mapa la capa del punto localizado.
   * @private
   */
  removeLayer_() {
    if (this.layer_) {
      this.map.removeLayers(this.layer_);
      this.layer_ = null;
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
    return control instanceof XYLocatorCCControl;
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
