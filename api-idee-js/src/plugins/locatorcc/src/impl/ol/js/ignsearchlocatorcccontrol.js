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
   *
   * @public
   * @function
   * @param {String} wkt Geometría en WKT.
   * @param {Object} properties Propiedades del objeto geográfico.
   * @returns {Promise<IDEE.Feature>} Objeto geográfico en la proyección del mapa.
   * @api
   */
  readFromWKT(wkt, properties) {
    const format = new ol.format.WKT();
    const feature = format.readFeature(wkt, {
      dataProjection: 'EPSG:4326',
      featureProjection: this.facadeMap_.getProjection().code,
    });
    feature.setId(`f${new Date().getTime()}`);
    feature.setProperties(properties);
    this.wrapComplexFeature_(feature);
    return Promise.resolve(IDEE.impl.Feature.feature2Facade(feature));
  }

  /**
   * Añade a los polígonos su punto interior, para marcar su posición.
   *
   * @private
   * @function
   * @param {ol.Feature} feature Objeto geográfico.
   */
  wrapComplexFeature_(feature) {
    const geometry = feature.getGeometry();
    const type = geometry.getType();
    if (type === IDEE.geom.wkt.type.POLYGON || type === IDEE.geom.wkt.type.MULTI_POLYGON) {
      const centroid = type === IDEE.geom.wkt.type.POLYGON
        ? geometry.getInteriorPoint()
        : geometry.getInteriorPoints();

      const geometryCollection = new ol.geom.GeometryCollection([centroid, geometry]);
      feature.setGeometry(geometryCollection);
    }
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
    const olMap = this.facadeMap_.getMapImpl();
    const viewExtent = olMap.getView().calculateExtent(olMap.getSize());
    return ol.extent.containsExtent(viewExtent, extent);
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
    popup.getImpl().setOffset(offset);
  }
}
