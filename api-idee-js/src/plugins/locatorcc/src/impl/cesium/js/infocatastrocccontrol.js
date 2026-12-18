/**
 * @module IDEE/impl/control/InfoCatastroCCControl
 */
export default class InfoCatastroCCControl extends IDEE.impl.Control {
  /**
   * @constructor
   * @param {IDEE.Map} map Mapa de fachada.
   */
  constructor(map) {
    super();

    /**
     * Mapa de fachada.
     * @private
     * @type {IDEE.Map}
     */
    this.facadeMap_ = map;
  }

  /**
   * Sistema de referencia en el que se piden las coordenadas al Catastro. El
   * Catastro no admite EPSG:4979, la proyección del mapa en 3D: se piden en
   * EPSG:4326, que tiene la misma longitud y latitud.
   *
   * @public
   * @function
   * @returns {String} Código del sistema de referencia.
   * @api
   */
  getCatastroSRS() {
    return 'EPSG:4326';
  }

  /**
   * Transforma unas coordenadas de una proyección a otra.
   *
   * @public
   * @function
   * @param {Array<Number>} coordinates Coordenadas [x, y].
   * @param {String} source Proyección de origen.
   * @param {String} destiny Proyección de destino.
   * @returns {Array<Number>} Coordenadas transformadas.
   * @api
   */
  reprojectReverse(coordinates, source, destiny) {
    return proj4(source, destiny, [coordinates[0], coordinates[1]]);
  }

  /**
   * Desplaza un popup para que quede sobre el marcador del resultado.
   *
   * @public
   * @function
   * @param {IDEE.Popup} popup Popup.
   * @param {Array<Number>} offset Desplazamiento [x, y] en píxeles.
   * @api
   */
  setPopupOffset(popup, offset) {
    const { container } = popup.getImpl();
    container.style.transform = `translate(${offset[0]}px, ${offset[1]}px)`;
  }
}
