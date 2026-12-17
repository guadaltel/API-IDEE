/**
 * @module IDEE/impl/control/LocatorCCControl
 */
export default class LocatorCCControl extends IDEE.impl.Control {
  /**
   * Añade el control al mapa.
   * @public
   * @function
   * @param {IDEE.Map} map Mapa de fachada.
   * @param {HTMLElement} html Vista del control.
   * @api
   */
  addTo(map, html) {
    this.facadeMap_ = map;
    super.addTo(map, html);
  }
}
