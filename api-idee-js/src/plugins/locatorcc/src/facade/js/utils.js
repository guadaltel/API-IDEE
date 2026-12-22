/**
 * @module IDEE/plugin/LocatorCC/utils
 */

import setMarkerStyle from 'impl/locatorccmarkerstyle';

/**
 * Estilo del punto si pointStyle no es ninguno de los marcadores. Lo usan las herramientas
 * de coordenadas y de catastro.
 * @const
 * @type {Object}
 */
export const DEFAULT_POINT_STYLE = {
  radius: 8,
  fill: { color: '#f00', opacity: 0.5 },
  stroke: { color: '#f00', opacity: 1, width: 3 },
};

/**
 * Desplazamiento del popup sobre cada marcador de applyPointStyle. Lo usan las
 * herramientas de búsqueda y de catastro.
 * @const
 * @type {Object<String, Array<Number>>}
 */
export const POPUP_OFFSETS = {
  pinAzul: [0, -30],
  pinRojo: [2, -30],
  pinMorado: [1, -20],
};

/**
 * Icono de cada marcador según la opción pointStyle del plugin.
 * @function
 * @param {String} pointStyle Estilo del marcador: 'pinAzul', 'pinRojo' o 'pinMorado'.
 * @returns {Object|null} Opciones del icono, o null si no es ninguno de ellos.
 */
const getMarkerIcon = (pointStyle) => {
  const url = `${IDEE.config.STATIC_RESOURCES_URL}/Simbologia/svg/marcadores`;
  if (pointStyle === 'pinAzul') {
    return {
      src: `${url}/marker.svg`,
      scale: 1.4,
      fill: { color: '#71a7d3' },
      stroke: { width: 30, color: 'white' },
    };
  }
  if (pointStyle === 'pinRojo') {
    return { src: `${url}/pinign.svg` };
  }
  if (pointStyle === 'pinMorado') {
    return { src: `${url}/m-pin-24.svg` };
  }
  return null;
};

/**
 * Pone a la capa de un resultado puntual el marcador de la opción pointStyle del plugin.
 * Lo usan las herramientas de búsqueda, de catastro y de coordenadas.
 * @function
 * @param {IDEE.layer.Vector} layer Capa con el punto.
 * @param {IDEE.Feature} feature Objeto geográfico del punto.
 * @param {String} pointStyle Estilo del marcador: 'pinAzul', 'pinRojo', o 'pinMorado'.
 * @param {Object} [defaultStyle] Estilo del punto si pointStyle no es ninguno de ellos.
 * Sin él se queda el estilo por defecto de la capa.
 */
const applyPointStyle = (layer, feature, pointStyle, defaultStyle) => {
  const icon = getMarkerIcon(pointStyle);
  if (icon) {
    setMarkerStyle(layer, feature, icon);
  } else if (defaultStyle) {
    layer.setStyle(new IDEE.style.Generic({ point: defaultStyle }));
  }
};

export default applyPointStyle;
