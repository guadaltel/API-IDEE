/**
 * @module IDEE/impl/style/LocatorCCMarkerStyle
 */

/**
 * Pone a una capa de puntos el estilo de un marcador, con la punta sobre el punto.
 * En Cesium el estilo genérico no admite la opción anchor del icono (detiene el
 * renderizado), así que la punta se coloca en el icono ya creado.
 * @function
 * @param {IDEE.layer.Vector} layer Capa con el punto.
 * @param {IDEE.Feature} feature Objeto geográfico del punto.
 * @param {Object} icon Opciones del icono: src, scale, fill y stroke.
 */
const setMarkerStyle = (layer, feature, icon) => {
  feature.on(IDEE.evt.COMPLETED_CHANGE_STYLE_FEATURE, () => {
    const { billboard } = feature.getImpl().getFeature();
    if (billboard) {
      billboard.verticalOrigin = Cesium.VerticalOrigin.BOTTOM;
    }
  });
  layer.setStyle(new IDEE.style.Generic({ point: { radius: 5, icon } }));
};

export default setMarkerStyle;
