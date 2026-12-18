/**
 * @module IDEE/impl/control/XYLocatorCCControl
 */
export default class XYLocatorCCControl extends IDEE.impl.Control {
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
   * Transforma unas coordenadas a la proyección del mapa.
   *
   * @public
   * @function
   * @param {String} origin Proyección de origen: EPSG:25830, EPSG:4326...
   * @param {Array<Number>} coordinates Coordenadas [x, y].
   * @returns {Array<Number>} Coordenadas en la proyección del mapa.
   * @api
   */
  reproject(origin, coordinates) {
    const coordinatesTransform = proj4(origin, this.facadeMap_.getProjection().code, coordinates);

    return [this.normalizeNumber(coordinates[0], coordinatesTransform[0]),
      this.normalizeNumber(coordinates[1], coordinatesTransform[1])];
  }

  /**
   * Redondea a 9 decimales una coordenada transformada.
   *
   * @public
   * @function
   * @param {Number} origin Coordenada de origen.
   * @param {Number} calculated Coordenada transformada.
   * @returns {Number} Coordenada redondeada.
   * @api
   */
  normalizeNumber(origin, calculated) {
    let res = origin;
    if (origin !== 0) {
      res = parseFloat(calculated.toFixed(9));
    }
    return res;
  }
}
