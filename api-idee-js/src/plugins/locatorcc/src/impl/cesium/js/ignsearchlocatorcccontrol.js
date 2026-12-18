/**
 * @module IDEE/impl/control/IGNSearchLocatorCCControl
 */
export default class IGNSearchLocatorCCControl extends IDEE.impl.Control {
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
   * Crea un objeto geográfico de fachada a partir de una geometría WKT en EPSG:4326.
   * En Cesium el objeto geográfico se carga de forma asíncrona.
   *
   * @public
   * @function
   * @param {String} wkt Geometría en WKT.
   * @param {Object} properties Propiedades del objeto geográfico.
   * @returns {Promise<IDEE.Feature>} Objeto geográfico en la proyección del mapa.
   * @api
   */
  readFromWKT(wkt, properties) {
    const feature = new IDEE.format.WKT().read(wkt, {
      id: `f${new Date().getTime()}`,
      dataProjection: 'EPSG:4326',
      featureProjection: this.facadeMap_.getProjection().code,
    });
    // eslint-disable-next-line no-underscore-dangle
    return feature.getImpl().isLoadCesiumFeature_.then(() => {
      feature.setAttributes(properties);
      return feature;
    });
  }

  /**
   * Extensión de un objeto geográfico, en la proyección del mapa.
   *
   * @public
   * @function
   * @param {IDEE.Feature} feature Objeto geográfico.
   * @returns {Array<Number>} Extensión [minX, minY, maxX, maxY].
   * @api
   */
  getFeatureExtent(feature) {
    return IDEE.impl.utils.getFeaturesExtent([feature], this.facadeMap_.getProjection().code);
  }

  /**
   * Comprueba si una extensión está dentro de la vista del mapa.
   *
   * @public
   * @function
   * @param {Array<Number>} extent Extensión.
   * @returns {Boolean} Verdadero si está dentro.
   * @api
   */
  containsExtentView(extent) {
    const { x, y } = this.facadeMap_.getBbox();
    return x.min <= extent[0] && y.min <= extent[1] && extent[2] <= x.max && extent[3] <= y.max;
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
