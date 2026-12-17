/**
 * @module IDEE/plugin/LocatorCC/utils
 */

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
 * Desplazamiento del popup sobre cada marcador de createPointStyle. Lo usan las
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
 * Marcador de los resultados puntuales según la opción pointStyle del plugin.
 * Lo usan las herramientas de búsqueda, de catastro y de coordenadas.
 * @function
 * @param {String} pointStyle Estilo del marcador: 'pinAzul', 'pinRojo' o 'pinMorado'.
 * @returns {IDEE.style.Point|null} Estilo del marcador, o null si no es ninguno de ellos.
 */
const createPointStyle = (pointStyle) => {
  const url = `${IDEE.config.STATIC_RESOURCES_URL}/Simbologia/svg/marcadores`;
  if (pointStyle === 'pinAzul') {
    return new IDEE.style.Point({
      radius: 5,
      icon: {
        src: `${url}/marker.svg`,
        scale: 1.4,
        fill: { color: '#71a7d3' },
        stroke: { width: 30, color: 'white' },
        anchor: [0.5, 1],
      },
    });
  }
  if (pointStyle === 'pinRojo') {
    return new IDEE.style.Point({
      radius: 5,
      icon: { src: `${url}/pinign.svg`, anchor: [0.5, 1] },
    });
  }
  if (pointStyle === 'pinMorado') {
    return new IDEE.style.Point({
      radius: 5,
      icon: { src: `${url}/m-pin-24.svg`, anchor: [0.5, 1] },
    });
  }
  return null;
};

export default createPointStyle;
