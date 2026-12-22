/**
 * @module IDEE/impl/style/LocatorCCMarkerStyle
 */

/**
 * Pone a una capa de puntos el estilo de un marcador, con la punta sobre el punto.
 * @function
 * @param {IDEE.layer.Vector} layer Capa con el punto.
 * @param {IDEE.Feature} feature Objeto geográfico del punto.
 * @param {Object} icon Opciones del icono: src, scale, fill y stroke.
 */
const setMarkerStyle = (layer, feature, icon) => {
  layer.setStyle(new IDEE.style.Generic({
    point: { radius: 5, icon: { ...icon, anchor: [0.5, 1] } },
  }));
};

export default setMarkerStyle;
