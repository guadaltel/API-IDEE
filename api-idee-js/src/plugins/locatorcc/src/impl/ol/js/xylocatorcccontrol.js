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
    const originProj = ol.proj.get(origin);
    const destProj = ol.proj.get(this.facadeMap_.getProjection().code);
    let coordinatesTransform = ol.proj.transform(coordinates, originProj, destProj);
    coordinatesTransform = [this.normalizeNumber(coordinates[0], coordinatesTransform[0]),
      this.normalizeNumber(coordinates[1], coordinatesTransform[1])];
    return coordinatesTransform;
  }

  /**
   * Redondea a 9 decimales una coordenada transformada. Si la de origen es 0,
   * devuelve 0: la transformación da restos como -7e-10, que el centro del mapa
   * no admite.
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
