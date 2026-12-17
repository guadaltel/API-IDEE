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
    const transformFunc = ol.proj.getTransform(source, destiny);
    return transformFunc(coordinates);
  }
}
