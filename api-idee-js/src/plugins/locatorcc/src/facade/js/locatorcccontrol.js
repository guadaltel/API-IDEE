/**
 * @module IDEE/control/LocatorCCControl
 */
import LocatorCCImpl from 'impl/locatorcccontrol';
import template from 'templates/locatorcc';
import { getValue } from './i18n/language';
import IGNSearchLocatorCCControl from './ignsearchlocatorcccontrol';
import XYLocatorCCControl from './xylocatorcccontrol';
import InfoCatastroCCControl from './infocatastrocccontrol';
import GeocoderService from './geocoder/geocoderservice';

/**
 * Selector de la lista de pestañas.
 * @const
 * @type {String}
 */
const ID_LOCATORCC_PREVIEWS = '#m-locatorcc-previews';

/**
 * Selector de la pestaña de búsqueda de direcciones y lugares.
 * @const
 * @type {String}
 */
const ID_LOCATORCC_IGNSEARCH = '#m-locatorcc-ignsearch';

/**
 * Selector de la pestaña de localización por coordenadas.
 * @const
 * @type {String}
 */
const ID_LOCATORCC_XYLOCATOR = '#m-locatorcc-xylocator';

/**
 * Selector de la pestaña de parcela y referencia catastral.
 * @const
 * @type {String}
 */
const ID_LOCATORCC_INFOCATASTRO = '#m-locatorcc-infocatastro';

/**
 * @classdesc
 * Control principal de LocatorCC: muestra una pestaña por cada herramienta
 * activa y delega en el subcontrol de cada herramienta.
 *
 * @api
 * @extends {IDEE.Control}
 */
export default class LocatorCCControl extends IDEE.Control {
  /**
   * @constructor
   * @param {Object} options Opciones del control.
   * @param {Number} options.zoom Nivel de zoom al centrar un resultado puntual.
   * @param {String} options.pointStyle Estilo del marcador de los resultados puntuales.
   * @param {Object} options.tools Configuración de cada herramienta
   * (byPlaceAddressPostal, byParcelCadastre, byCoordinates), o false si no se muestra.
   * @param {Number} options.order Orden de tabulación de los elementos del control.
   * @param {Boolean} options.useProxy Indica si las peticiones pasan por el proxy de la API.
   * @api
   */
  constructor({
    zoom, pointStyle, tools = {}, order, useProxy,
  }) {
    if (IDEE.utils.isUndefined(LocatorCCImpl) || (IDEE.utils.isObject(LocatorCCImpl)
      && IDEE.utils.isNullOrEmpty(Object.keys(LocatorCCImpl)))) {
      IDEE.exception(getValue('exception.impl'));
    }
    const impl = new LocatorCCImpl();
    super('LocatorCC', impl);

    /**
     * Configuración de la herramienta de búsqueda por lugares.
     * @private
     * @type {Object|false}
     */
    this.byPlaceAddressPostal_ = tools.byPlaceAddressPostal;

    /**
     * Configuración de la herramienta de parcela y catastro.
     * @private
     * @type {Object|false}
     */
    this.byParcelCadastre_ = tools.byParcelCadastre;

    /**
     * Configuración de la herramienta de coordenadas.
     * @private
     * @type {Object|false}
     */
    this.byCoordinates_ = tools.byCoordinates;

    /**
     * Nivel de zoom al centrar un resultado puntual.
     * @private
     * @type {Number}
     */
    this.zoom_ = zoom;

    /**
     * Estilo del marcador de los resultados puntuales.
     * @private
     * @type {String}
     */
    this.pointStyle_ = pointStyle;

    /**
     * Indica si las peticiones pasan por el proxy de la API.
     * @private
     * @type {Boolean}
     */
    this.useProxy_ = useProxy;

    /**
     * Orden del plugin.
     * @public
     * @type {Number}
     */
    this.order = order;

    /**
     * Subcontrol de la herramienta activa.
     * @public
     * @type {IDEE.Control|null}
     */
    this.control = null;
  }

  /**
   * Crea la vista del control.
   *
   * @public
   * @function
   * @param {IDEE.Map} map Mapa.
   * @returns {Promise<HTMLElement>} Vista del control.
   * @api
   */
  createView(map) {
    this.map_ = map;
    return new Promise((success) => {
      const html = IDEE.template.compileSync(template, {
        vars: {
          byPlaceAddressPostal: !!this.byPlaceAddressPostal_,
          byParcelCadastre: !!this.byParcelCadastre_,
          byCoordinates: !!this.byCoordinates_,
          translations: {
            ignsearch: getValue('ignsearch'),
            infocatastro: getValue('infocatastro'),
            xylocator: getValue('xylocator'),
          },
        },
      });
      this.html = html;

      if (this.byPlaceAddressPostal_) {
        const geocoder = new GeocoderService({
          url: this.byPlaceAddressPostal_.urlGeocoder,
          limit: this.byPlaceAddressPostal_.maxResults,
          useProxy: this.useProxy_,
        });
        this.ignsearchControl = new IGNSearchLocatorCCControl(
          this.map_,
          this.zoom_,
          this.pointStyle_,
          this.byPlaceAddressPostal_,
          geocoder,
        );
        const tab = html.querySelector(ID_LOCATORCC_IGNSEARCH);
        const activate = () => {
          this.deactive(html, 'ignsearch');
          this.ignsearchControl.active(html);
          this.control = this.ignsearchControl;
        };
        tab.addEventListener('click', activate);
        tab.addEventListener('keydown', ({ key }) => {
          if (key === 'Enter') {
            activate();
          }
        });
        this.on(IDEE.evt.ADDED_TO_MAP, () => {
          tab.click();
          this.ignsearchControl.initializeAddress();
        });
        this.ignsearchControl.on('ignsearchlocatorcc:entityFound', (extent) => {
          this.fire('ignsearchlocatorcc:entityFound', [extent]);
        });
      }

      if (this.byParcelCadastre_) {
        this.infocatastroControl = new InfoCatastroCCControl(
          this.map_,
          this.zoom_,
          this.pointStyle_,
          this.byParcelCadastre_,
        );
        const tab = html.querySelector(ID_LOCATORCC_INFOCATASTRO);
        const activate = () => {
          this.deactive(html, 'infocatastro');
          this.infocatastroControl.active(html);
          this.control = this.infocatastroControl;
        };
        tab.addEventListener('click', activate);
        tab.addEventListener('keydown', ({ key }) => {
          if (key === 'Enter') {
            activate();
          }
        });
        this.infocatastroControl.on('infocatastrocc:locationCentered', (data) => {
          this.fire('infocatastrocc:locationCentered', data);
        });
      }

      if (this.byCoordinates_) {
        this.xylocatorControl = new XYLocatorCCControl(
          this.map_,
          this.zoom_,
          this.pointStyle_,
          this.byCoordinates_,
        );
        const tab = html.querySelector(ID_LOCATORCC_XYLOCATOR);
        const activate = () => {
          this.deactive(html, 'xylocator');
          this.xylocatorControl.active(html);
          this.control = this.xylocatorControl;
        };
        tab.addEventListener('click', activate);
        tab.addEventListener('keydown', ({ key }) => {
          if (key === 'Enter') {
            activate();
          }
        });
        this.xylocatorControl.on('xylocatorcc:locationCentered', (data) => {
          this.fire('xylocatorcc:locationCentered', data);
        });
      }

      this.accessibilityTab(html);
      success(html);
    });
  }

  /**
   * Desactiva la herramienta activa antes de activar otra.
   *
   * @public
   * @function
   * @param {HTMLElement} html Vista del control.
   * @param {String} control Herramienta que se va a activar.
   * @api
   */
  deactive(html, control) {
    const active = this.getControlActive(html);
    if (active && active.id !== `m-locatorcc-${control}`) {
      if (this.control) {
        this.control.deactive();
      }
      active.classList.remove('activated');
    }
  }

  /**
   * Devuelve la pestaña activa.
   *
   * @public
   * @function
   * @param {HTMLElement} html Vista del control.
   * @returns {HTMLElement|false} Pestaña activa o false.
   * @api
   */
  getControlActive(html) {
    return html.querySelector(`${ID_LOCATORCC_PREVIEWS} .activated`) || false;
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
    return control instanceof LocatorCCControl;
  }

  /**
   * Cambia el número de tabindex de los elementos del control.
   *
   * @public
   * @function
   * @param {HTMLElement} html Vista del control.
   * @api
   */
  accessibilityTab(html) {
    html.querySelectorAll('[tabindex="0"]').forEach((el) => el.setAttribute('tabindex', this.order));
  }

  /**
   * Destruye los subcontroles.
   *
   * @public
   * @function
   * @api
   */
  destroy() {
    [this.ignsearchControl, this.infocatastroControl, this.xylocatorControl]
      .filter((control) => !IDEE.utils.isNullOrEmpty(control))
      .forEach((control) => control.destroy());
  }
}
