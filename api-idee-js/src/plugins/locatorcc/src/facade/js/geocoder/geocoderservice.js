/**
 * Acceso al REST Geocoder de CartoCiudad v2: tipos de información, ámbitos territoriales,
 * candidatos y geocodificación directa e inversa. Los catálogos
 * (tipos y ámbitos territoriales) se guardan en memoria para no repetir peticiones.
 */

/** URL base por defecto del servicio. */
export const DEFAULT_GEOCODER_URL = 'https://cnig-geoloc.desarrollo.guadaltel.es/geocoder/api/v1/geocoder';

/** Filtros territoriales de candidates, del ámbito más amplio al más concreto. */
export const TERRITORIAL_FILTERS = [
  'autonomousCommunityCode',
  'provinceCode',
  'municipalityCode',
  'localityId',
  'postalCode',
];

const MIN_LIMIT = 1;
const MAX_LIMIT = 100;
const NOT_FOUND = 404;

const parseJSON = (text) => {
  try {
    return JSON.parse(text);
  } catch (err) {
    return null;
  }
};

const isEmpty = (value) => value === undefined || value === null || value === '';

/**
 * Construye la URL de un endpoint. Los parámetros vacíos no se envían.
 * @param {String} base URL base del servicio.
 * @param {String} path Endpoint.
 * @param {Object} [params] Parámetros.
 * @returns {String} URL.
 */
const buildUrl = (base, path, params = {}) => {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (!isEmpty(value)) {
      query.append(key, value);
    }
  });
  const qs = query.toString();
  return qs ? `${base}/${path}?${qs}` : `${base}/${path}`;
};

export default class GeocoderService {
  /**
   * @param {Object} [options] Opciones.
   * @param {String} [options.url] URL base del servicio.
   * @param {Boolean} [options.useProxy] Usar el proxy de la API. Por defecto, IDEE.useproxy.
   * @param {Number} [options.limit] Número máximo de candidatos (de 1 a 100, por defecto 35).
   */
  constructor({ url = DEFAULT_GEOCODER_URL, useProxy = IDEE.useproxy, limit = 35 } = {}) {
    /**
     * URL base del servicio, sin barra final.
     * @private
     * @type {String}
     */
    this.url_ = url.replace(/\/+$/, '');

    /**
     * Indica si las peticiones pasar por el proxy de la API.
     * @private
     * @type {Boolean}
     */
    this.useProxy_ = useProxy;

    /**
     * Número máximo de candidatos.
     * @private
     * @type {Number}
     */
    this.limit_ = Math.min(Math.max(limit, MIN_LIMIT), MAX_LIMIT);

    /**
     * Catálogos ya pedidos, por clave.
     * @private
     * @type {Map<String, Promise>}
     */
    this.cache_ = new Map();
  }

  /**
   * Hace una petición a un endpoint del servicio.
   * @private
   * @param {String} path Endpoint.
   * @param {Object} [params] Parámetros.
   * @returns {Promise<Object|null>} JSON de la respuesta, o null si no hay resultados (404).
   * Se rechaza si el servicio responde con error o no responde.
   */
  request_(path, params) {
    return this.get_(buildUrl(this.url_, path, params), path);
  }

  /**
   * Hace una petición a una URL completa.
   * @private
   * @param {String} url URL.
   * @param {String} label Nombre de la petición, para el mensaje de error.
   * @returns {Promise<Object|null>} JSON de la respuesta, o null si no hay resultados (404).
   * Se rechaza si el servicio responde con error o no responde.
   */
  get_(url, label) {
    // El Geocoder v2 no admite JSONP: con proxy, la petición pasa por el proxy de la API sin JSONP.
    return IDEE.remote.get(url, null, { useProxy: this.useProxy_, jsonp: false })
      .catch(() => ({ code: 0 }))
      .then((response) => {
        if (response.code === NOT_FOUND) {
          return null;
        }
        const json = parseJSON(response.text);
        if (response.code !== 200 || json == null) {
          throw new Error(`${label}: ${response.code}`);
        }
        return json;
      });
  }

  /**
   * Devuelve un catálogo guardado o lo pide al servicio. Si la petición falla, no se
   * guarda, para poder reintentarla.
   * @private
   * @param {String} key Clave del catálogo.
   * @param {String} path Endpoint.
   * @param {Object} [params] Parámetros.
   * @returns {Promise<Array<Object>>} Catálogo.
   */
  catalog_(key, path, params) {
    if (!this.cache_.has(key)) {
      const promise = this.request_(path, params)
        .then((json) => json || [])
        .catch((err) => {
          this.cache_.delete(key);
          throw err;
        });
      this.cache_.set(key, promise);
    }
    return this.cache_.get(key);
  }

  /**
   * Tipos de información disponibles para process.
   * @returns {Promise<Array<{type: String, name: String}>>}
   */
  getTypes() {
    return this.catalog_('types', 'get-type');
  }

  /**
   * Comunidades y ciudades autónomas.
   * @returns {Promise<Array<{autonomousCommunityCode: String, name: String}>>}
   */
  getAutonomousCommunities() {
    return this.catalog_('communities', 'autonomous-communities');
  }

  /**
   * Provincias de una comunidad autónoma.
   * @param {String} autonomousCommunityCode Código INE de la comunidad.
   * @returns {Promise<Array<{provinceCode: String, name: String}>>}
   */
  getProvinces(autonomousCommunityCode) {
    return this.catalog_(`provinces:${autonomousCommunityCode}`, 'provinces-by-community', { autonomousCommunityCode });
  }

  /**
   * Municipios de una provincia.
   * @param {String} provinceCode Código INE de la provincia.
   * @returns {Promise<Array<{municipalityCode: String, name: String}>>}
   */
  getMunicipalities(provinceCode) {
    return this.catalog_(`municipalities:${provinceCode}`, 'municipalities-by-province', { provinceCode });
  }

  /**
   * Entidades de población de un municipio. Su localityCode es el valor del filtro
   * localityId de candidates.
   * @param {String} municipalityCode Código INE del municipio.
   * @returns {Promise<Array<{localityCode: String, name: String}>>}
   */
  getLocalities(municipalityCode) {
    return this.catalog_(`localities:${municipalityCode}`, 'localities-by-municipality', { municipalityCode });
  }

  /**
   * Busca candidatos combinando tipos de información y filtros territoriales.
   * @param {String} q Texto de búsqueda.
   * @param {Object} [options] Opciones.
   * @param {Array<String>} [options.process] Tipos (valor type de getTypes).
   * @param {Object} [options.filters] Códigos territoriales, con las claves de
   * TERRITORIAL_FILTERS.
   * @returns {Promise<Array<Object>>} Candidatos (lista vacía si no hay).
   */
  candidates(q, { process = [], filters = {} } = {}) {
    const params = { q, limit: this.limit_, process: process.join(',') };
    TERRITORIAL_FILTERS.forEach((key) => {
      params[key] = filters[key];
    });
    return this.request_('candidates', params).then((json) => (json ? json.data : []));
  }

  /**
   * Entidad completa, con su geometría en WKT (EPSG:4326).
   * @param {String} type Tipo de la entidad (type del candidato).
   * @param {String} id Identificador de la entidad (id del candidato).
   * @returns {Promise<Object|null>} Entidad, o null si no existe.
   */
  find(type, id) {
    return this.request_('find', { type, id }).then((json) => (json ? json.data : null));
  }

  /**
   * Pide un resultado de find a una URL completa, de este servicio o de otro con la
   * misma respuesta (opción requestStreet).
   * @param {String} url URL de find.
   * @returns {Promise<Object|null>} Lugar, o null si no existe.
   */
  findUrl(url) {
    return this.get_(url, 'find').then((json) => (json ? json.data : null));
  }

  /**
   * Entidad más cercana a un punto.
   * @param {Number} lon Longitud (EPSG:4326).
   * @param {Number} lat Latitud (EPSG:4326).
   * @returns {Promise<Object|null>} Entidad, o null si no hay ninguna en el radio
   * de búsqueda.
   */
  reverse(lon, lat) {
    return this.request_('reverse-geocode', { lon, lat }).then((json) => (json ? json.data : null));
  }
}
