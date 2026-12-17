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
}
