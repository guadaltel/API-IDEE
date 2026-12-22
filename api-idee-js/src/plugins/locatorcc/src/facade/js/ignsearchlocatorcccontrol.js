/**
 * @module IDEE/control/IGNSearchLocatorCCControl
 */
import template from 'templates/ignsearchlocatorcc';
import results from 'templates/ignsearchlocatorcc-results';
import IGNSearchLocatorCCImpl from 'impl/ignsearchlocatorcccontrol';
import { TERRITORIAL_FILTERS } from './geocoder/geocoderservice';
import { getValue } from './i18n/language';
import applyPointStyle, { POPUP_OFFSETS } from './utils';

const ID_IGN_SEARCH = '#m-locatorcc-ignsearch';
const ID_IGNSEARCH_PANEL = '#m-ignsearchlocatorcc-panel';
const ID_IGNSEARCH_INPUT = '#m-ignsearchlocatorcc-search-input';
const ID_IGNSEARCH_REMOVE_BUTTON = '#m-ignsearchlocatorcc-remove-button';
const ID_IGNSEARCH_RESULTS = '#m-ignsearchlocatorcc-results';
const ID_TYPES = '#m-ignsearchlocatorcc-types';
const ID_POSTAL_CODE = '#m-ignsearchlocatorcc-postalCode';
const ID_CLEAR_FILTERS = '#m-ignsearchlocatorcc-clear-filters';
const ID_TOGGLE_FILTERS = '#m-ignsearchlocatorcc-toggle-filters';
const ID_FILTERS_BODY = '#m-ignsearchlocatorcc-filters-body';
const ID_LOCATE_BUTTON = '#m-ignsearchlocatorcc-locate-button';
const CLASS_FILTERS_TITLE = '.m-ignsearchlocatorcc-filters-title';
const CLASS_FILTER_CARET = '.m-ignsearchlocatorcc-filter-caret';
const CLASS_FILTER_COUNT = '.m-ignsearchlocatorcc-filter-count';
const CLASS_EYE_OPEN = 'g-cartografia-btn-layerswitcher-ver';
const CLASS_EYE_CLOSED = 'g-cartografia-btn-layerswitcher-ocultar';
const CLASS_CARET_OPEN = 'g-cartografia-btn-layerswitcher-caret-close';

const RECENTS_KEY = 'locatorcc_recents';
const MAX_RECENTS = 5;
const MIN_SEARCH_LENGTH = 3;
const TYPING_DELAY = 500;

// Icono por categoría (index de get-type): chincheta para lugares y topónimos, globo para
// la red viaria y las direcciones.
const CATEGORY_ICONS = {
  administrative_division: 'g-cartografia-pin',
  toponym_poi: 'g-cartografia-pin',
  address: 'g-cartografia-mundo',
  thoroughfare: 'g-cartografia-mundo',
  postal_code: 'g-cartografia-mundo',
};
const DEFAULT_ICON = 'g-cartografia-pin';
const POSTAL_CODE = /^\d{5}$/;
// Capa del resultado seleccionado
const RESULT_LAYER_NAME = 'searchresult';
const RESULT_Z_INDEX = 9999999999999;
// Tipos cuyo popup muestra un dato del lugar y, entre paréntesis, su tipo.
const POPUP_LABELS = {
  municipality: { field: 'municipality', label: 'municipality' },
  locality: { field: 'locality', label: 'locality' },
  refcatastral: { field: 'name', label: 'cadastral_reference' },
  postalCode: { field: 'name', label: 'postal_code' },
};
// Tipos con popup
const POPUP_TYPES = ['street', 'address', ...Object.keys(POPUP_LABELS)];
const POPUP_DELAY = 300;

// Niveles de ámbito territorial, de mayor a menor.
const TERRITORIAL_LEVELS = [
  {
    filter: 'autonomousCommunityCode',
    codeKey: 'autonomousCommunityCode',
    load: 'getAutonomousCommunities',
  },
  {
    filter: 'provinceCode',
    codeKey: 'provinceCode',
    load: 'getProvinces',
  },
  {
    filter: 'municipalityCode',
    codeKey: 'municipalityCode',
    load: 'getMunicipalities',
  },
  {
    filter: 'localityId',
    codeKey: 'localityCode',
    load: 'getLocalities',
  },
];

/**
 * @classdesc
 * Herramienta de búsqueda de direcciones y lugares en el REST Geocoder de
 * CartoCiudad v2. Muestra los candidatos con el icono, la denominación y el subtipo de su
 * tipo, y guarda las búsquedas recientes.
 *
 * @api
 * @extends {IDEE.Control}
 */
export default class IGNSearchLocatorCCControl extends IDEE.Control {
  /**
   * @constructor
   * @param {IDEE.Map} map Mapa.
   * @param {Number} zoom Nivel de zoom al centrar un resultado puntual.
   * @param {String} pointStyle Estilo del marcador de los resultados puntuales.
   * @param {Object} options Configuración de la herramienta (byPlaceAddressPostal).
   * @param {GeocoderService} geocoder Acceso al REST Geocoder.
   * @api
   */
  constructor(map, zoom, pointStyle, options, geocoder) {
    if (IDEE.utils.isUndefined(IGNSearchLocatorCCImpl)
      || (IDEE.utils.isObject(IGNSearchLocatorCCImpl)
      && IDEE.utils.isNullOrEmpty(Object.keys(IGNSearchLocatorCCImpl)))) {
      IDEE.exception(getValue('exception.impl_ignsearchlocatorcc'));
    }
    const impl = new IGNSearchLocatorCCImpl(map);
    super('IGNSearchLocatorCCImpl', impl);

    /**
     * Mapa.
     * @public
     * @type {IDEE.Map}
     */
    this.map = map;

    /**
     * Nivel de zoom al centrar un resultado puntual.
     * @public
     * @type {Number}
     */
    this.zoom = zoom;

    /**
     * Estilo del marcador de los resultados puntuales.
     * @public
     * @type {String}
     */
    this.pointStyle = pointStyle;

    /**
     * Acceso al REST Geocoder.
     * @private
     * @type {GeocoderService}
     */
    this.geocoder_ = geocoder;

    /**
     * Vista del control principal.
     * @private
     * @type {HTMLElement|null}
     */
    this.html_ = null;

    /**
     * Temporizador de la búsqueda mientras se escribe.
     * @private
     * @type {Number|null}
     */
    this.typingTimer_ = null;

    /**
     * Número de la última búsqueda lanzada: las respuestas de
     * búsquedas anteriores se descartan.
     * @private
     * @type {Number}
     */
    this.searchId_ = 0;

    /**
     * Tipos de información seleccionados (parámetro process).
     * @private
     * @type {Array<String>}
     */
    this.process_ = options.process
      ? options.process.split(',').map((type) => type.trim())
      : [];

    /**
     * Filtros territoriales seleccionados.
     * @private
     * @type {Object<String, String>}
     */
    this.filters_ = {};
    TERRITORIAL_FILTERS.forEach((key) => {
      if (options[key]) {
        this.filters_[key] = options[key];
      }
    });

    /**
     * Campo de texto del buscador.
     * @private
     * @type {HTMLInputElement|null}
     */
    this.input_ = null;

    /**
     * Botón que vacía el buscador.
     * @private
     * @type {HTMLButtonElement|null}
     */
    this.removeButton_ = null;

    /**
     * Contenedor de la lista de resultados.
     * @private
     * @type {HTMLElement|null}
     */
    this.resultsBox_ = null;

    /**
     * Lista de casillas de tipos de información.
     * @private
     * @type {HTMLUListElement|null}
     */
    this.typesList_ = null;

    /**
     * Desplegables de ámbito territorial, de mayor a menor nivel.
     * @private
     * @type {Array<HTMLSelectElement>}
     */
    this.selects_ = [];

    /**
     * Campo del código postal.
     * @private
     * @type {HTMLInputElement|null}
     */
    this.postalCodeInput_ = null;

    /**
     * Botón que quita todos los filtros.
     * @private
     * @type {HTMLButtonElement|null}
     */
    this.clearFiltersButton_ = null;

    /**
     * Indica si se dibuja la geometría del resultado seleccionado.
     * @private
     * @type {Boolean}
     */
    this.resultVisibility_ = !(options.resultVisibility === false
      || options.resultVisibility === 'false');

    /**
     * Capa con el resultado seleccionado.
     * @private
     * @type {IDEE.layer.Vector|null}
     */
    this.resultLayer_ = null;

    /**
     * Número de la última petición find lanzada: las respuestas de
     * selecciones anteriores se descartan.
     * @private
     * @type {Number}
     */
    this.findId_ = 0;

    /**
     * Popup del resultado seleccionado.
     * @private
     * @type {IDEE.Popup|null}
     */
    this.popup_ = null;

    /**
     * Indica si se muestra el botón para obtener la dirección de un punto del mapa.
     * @private
     * @type {Boolean}
     */
    this.reverse_ = !(options.reverse === false || options.reverse === 'false');

    /**
     * Indica si está activa la obtención de la dirección al pulsar en el mapa.
     * @private
     * @type {Boolean}
     */
    this.reverseActivated_ = false;

    /**
     * Indica si el resultado del mapa es de la obtención de la dirección de un punto,
     * para quitarlo al desactivarla.
     * @private
     * @type {Boolean}
     */
    this.reverseResult_ = false;

    /**
     * Botón para obtener la dirección de un punto del mapa.
     * @private
     * @type {HTMLButtonElement|null}
     */
    this.locateButton_ = null;

    /**
     * Escucha de los clics en el mapa mientras está activa la obtención de la dirección.
     * @private
     * @type {Function}
     */
    this.onMapClick_ = (evt) => this.reverseAt_(evt.coord);

    /**
     * Escucha de la tecla Esc, que desactiva la obtención de la dirección.
     * @private
     * @type {Function}
     */
    this.onEscKey_ = (evt) => {
      if (evt.key === 'Escape') {
        this.setReverse_(false);
      }
    };

    /**
     * URL de find del REST Geocoder con un resultado que se dibuja al iniciar. Admite ^
     * en lugar de &, para poder pasarla en la URL de la API.
     * @private
     * @type {String}
     */
    this.requestStreet_ = (options.requestStreet || '').replace(/\^/g, '&');

    /**
     * Longitud y latitud (EPSG:4326) cuya dirección se muestra al iniciar.
     * @private
     * @type {Array<Number>}
     */
    this.geocoderCoords_ = IDEE.utils.isString(options.geocoderCoords)
      ? options.geocoderCoords.split(',').map(Number.parseFloat)
      : options.geocoderCoords || [];
  }

  /**
   * Activa la herramienta: muestra su panel.
   *
   * @public
   * @function
   * @param {HTMLElement} html Vista del control principal.
   * @api
   */
  active(html) {
    this.html_ = html;
    const tab = this.html_.querySelector(ID_IGN_SEARCH);
    if (!tab.classList.contains('activated')) {
      tab.classList.add('activated');
      const panel = IDEE.template.compileSync(template, {
        vars: {
          placeholder: getValue('search_direction'),
          reverse: this.reverse_,
          translations: {
            remove: getValue('remove'),
            locate: getValue('locate'),
            types: getValue('types'),
            territory: getValue('territory'),
            autonomous_community: getValue('autonomous_community'),
            province: getValue('province'),
            municipality: getValue('municipality'),
            locality: getValue('locality'),
            postal_code: getValue('postal_code'),
            filter: getValue('filter'),
            clear_filters: getValue('clear_filters'),
            hide_filters: getValue('hide_filters'),
          },
        },
      });
      html.appendChild(panel);
      this.input_ = panel.querySelector(ID_IGNSEARCH_INPUT);
      this.removeButton_ = panel.querySelector(ID_IGNSEARCH_REMOVE_BUTTON);
      this.resultsBox_ = panel.querySelector(ID_IGNSEARCH_RESULTS);
      this.addEvents_();

      if (this.reverse_) {
        this.locateButton_ = panel.querySelector(ID_LOCATE_BUTTON);
        this.locateButton_.addEventListener('click', () => this.setReverse_(!this.reverseActivated_));
      }
      this.initFilters_(panel);
    }
  }

  /**
   * Desactiva la herramienta: quita su panel y descarta las búsquedas pendientes.
   *
   * @public
   * @function
   * @api
   */
  deactive() {
    if (this.html_) {
      clearTimeout(this.typingTimer_);
      this.searchId_ += 1;
      this.clearResult_();
      this.setReverse_(false);
      this.html_.querySelector(ID_IGN_SEARCH).classList.remove('activated');
      const panel = this.html_.querySelector(ID_IGNSEARCH_PANEL);
      if (panel) {
        panel.remove();
      }
    }
  }

  /**
   * Muestra al iniciar el resultado de requestStreet y la dirección de geocoderCoords,
   * si se han indicado.
   *
   * @public
   * @function
   * @api
   */
  initializeAddress() {
    let street = Promise.resolve();
    if (this.requestStreet_) {
      street = this.drawFound_(this.geocoder_.findUrl(this.requestStreet_));
    }
    if (this.geocoderCoords_.length === 2) {
      const coord = this.getImpl()
        .reprojectReverse(this.geocoderCoords_, 'EPSG:4326', this.map.getProjection().code);
      street.then(() => this.reverseAt_(coord, false));
    }
  }

  /**
   * Añade los eventos del panel.
   * @private
   */
  addEvents_() {
    this.input_.addEventListener('input', () => this.onInput_());
    this.input_.addEventListener('keydown', ({ key }) => {
      if (key === 'Enter') {
        this.search_();
      }
    });
    this.input_.addEventListener('click', () => this.showRecents_());
    this.removeButton_.addEventListener('click', () => this.clearSearch_());
  }

  /**
   * Lanza la búsqueda cuando se deja de escribir.
   * @private
   */
  onInput_() {
    this.removeButton_.hidden = this.input_.value.length === 0;
    this.scheduleSearch_();
  }

  /**
   * Programa una búsqueda tras la espera de escritura.
   * @private
   */
  scheduleSearch_() {
    clearTimeout(this.typingTimer_);
    this.typingTimer_ = setTimeout(() => this.search_(), TYPING_DELAY);
  }

  /**
   * Busca candidatos para el texto del buscador y los muestra.
   * @private
   */
  search_() {
    clearTimeout(this.typingTimer_);
    this.searchId_ += 1;
    const searchId = this.searchId_;
    const value = this.input_.value.trim();
    this.resultsBox_.innerHTML = '';
    if (value.length >= MIN_SEARCH_LENGTH) {
      Promise.all([this.geocoder_.candidates(
        value,
        { process: this.process_, filters: this.filters_ },
      ), this.getTypes_()])
        .then(([candidates, types]) => {
          if (searchId === this.searchId_) {
            this.showResults_(candidates, types);
          }
        })
        .catch(() => {
          if (searchId === this.searchId_) {
            IDEE.dialog.error(getValue('errors.candidates'));
          }
        });
    }
  }

  /**
   * Tipos de información del servicio, por su valor type.
   * @private
   * @returns {Promise<Map<String, {type: String, name: String, index: String}>>} Tipos
   * (vacío si el servicio no responde).
   */
  getTypes_() {
    return this.geocoder_.getTypes()
      .then((types) => new Map(types.map((type) => [type.type, type])))
      .catch(() => new Map());
  }

  /**
   * Prepara los desplegables de tipos y de ámbito territorial con la selección actual.
   * @private
   * @param {HTMLElement} panel Panel de la herramienta.
   */
  initFilters_(panel) {
    panel.querySelectorAll(CLASS_FILTER_CARET).forEach((caret) => {
      caret.addEventListener('click', () => this.toggleFilter_(caret));
    });
    panel.querySelector(ID_TOGGLE_FILTERS).addEventListener('click', (evt) => this.toggleFilters_(evt.currentTarget));

    this.typesList_ = panel.querySelector(ID_TYPES);
    this.loadTypes_();

    this.selects_ = TERRITORIAL_LEVELS.map(({ filter }) => panel.querySelector(`#m-ignsearchlocatorcc-${filter}`));
    this.selects_.forEach((select, index) => {
      select.addEventListener('change', () => this.onTerritoryChange_(index));
      this.resetSelect_(index);
    });
    this.loadTerritory_().catch(() => IDEE.dialog.error(getValue('errors.territory')));

    this.postalCodeInput_ = panel.querySelector(ID_POSTAL_CODE);
    this.postalCodeInput_.value = this.filters_.postalCode || '';
    this.postalCodeInput_.addEventListener('input', () => this.onPostalCodeChange_());

    this.clearFiltersButton_ = panel.querySelector(ID_CLEAR_FILTERS);
    this.clearFiltersButton_.addEventListener('click', () => this.clearFilters_());

    this.updateCounts_();
  }

  /**
   * Abre o cierra un desplegable de filtros.
   * @private
   * @param {HTMLElement} caret Botón del desplegable.
   */
  toggleFilter_(caret) {
    const group = this.html_.querySelector(`#${caret.getAttribute('aria-controls')}`);
    const open = group.classList.toggle('active');
    caret.classList.toggle(CLASS_CARET_OPEN, open);
    caret.setAttribute('aria-expanded', String(open));
  }

  /**
   * Muestra u oculta el apartado de filtros. Los filtros elegidos se mantienen.
   * @private
   * @param {HTMLElement} button Botón de ocultar o mostrar.
   */
  toggleFilters_(button) {
    const open = this.html_.querySelector(ID_FILTERS_BODY).classList.toggle('active');
    button.classList.toggle(CLASS_EYE_OPEN, open);
    button.classList.toggle(CLASS_EYE_CLOSED, !open);
    button.setAttribute('title', getValue(open ? 'hide_filters' : 'show_filters'));
    button.setAttribute('aria-expanded', String(open));
  }

  /**
   * Muestra una casilla por cada tipo de información del servicio.
   * @private
   */
  loadTypes_() {
    const list = this.typesList_;
    this.geocoder_.getTypes()
      .then((types) => {
        // Si el panel se ha quitado mientras llegaba la respuesta, se descarta
        if (!this.html_.contains(list)) {
          return;
        }
        const serviceTypes = types.map(({ type }) => type);
        this.process_ = this.process_.filter((process) => serviceTypes.includes(process));
        this.updateCounts_();
        types.forEach(({ type, name }) => {
          const id = `m-ignsearchlocatorcc-type-${type}`;
          const checkbox = document.createElement('input');
          checkbox.type = 'checkbox';
          checkbox.id = id;
          checkbox.value = type;
          checkbox.checked = this.process_.includes(type);
          checkbox.addEventListener('change', () => this.onTypesChange_());
          const label = document.createElement('label');
          label.htmlFor = id;
          label.textContent = name;
          const item = document.createElement('li');
          item.append(checkbox, label);
          this.typesList_.appendChild(item);
        });
      })
      .catch(() => IDEE.dialog.error(getValue('errors.types')));
  }

  /**
   * Actualiza los tipos seleccionados y repite la búsqueda.
   * @private
   */
  onTypesChange_() {
    this.process_ = Array.from(this.typesList_.querySelectorAll('input:checked'))
      .map((checkbox) => checkbox.value);
    this.updateCounts_();
    this.search_();
  }

  /**
   * Carga en cascada los desplegables de ámbito territorial, desde el nivel indicado
   * mientras el nivel anterior tenga un valor seleccionado.
   * @private
   * @param {Number} [index] Nivel desde el que se carga.
   * @returns {Promise} Se resuelve al terminar la carga.
   */
  loadTerritory_(index = 0) {
    return this.loadLevel_(index).then(() => {
      const next = index + 1;
      if (next < TERRITORIAL_LEVELS.length && this.filters_[TERRITORIAL_LEVELS[index].filter]) {
        return this.loadTerritory_(next);
      }
      return undefined;
    });
  }

  /**
   * Carga la lista de un nivel a partir del valor seleccionado en el anterior. Si la
   * selección ha cambiado mientras llegaba la respuesta, la lista se descarta.
   * @private
   * @param {Number} index Nivel.
   * @returns {Promise} Se resuelve al terminar la carga.
   */
  loadLevel_(index) {
    const parentFilter = index > 0 ? TERRITORIAL_LEVELS[index - 1].filter : null;
    const parent = parentFilter ? this.filters_[parentFilter] : undefined;
    return this.geocoder_[TERRITORIAL_LEVELS[index].load](parent).then((items) => {
      if (!parentFilter || this.filters_[parentFilter] === parent) {
        this.fillSelect_(index, items);
      }
    });
  }

  /**
   * Rellena el desplegable de un nivel: muestra los nombres y guarda los códigos.
   * @private
   * @param {Number} index Nivel.
   * @param {Array<Object>} items Lista del servicio.
   */
  fillSelect_(index, items) {
    const { filter, codeKey } = TERRITORIAL_LEVELS[index];
    const select = this.selects_[index];
    select.replaceChildren(
      new window.Option(getValue('select'), ''),
      ...items.map((item) => new window.Option(item.name, item[codeKey])),
    );
    select.value = this.filters_[filter] || '';
    select.disabled = false;
  }

  /**
   * Vacía y desactiva el desplegable de un nivel.
   * @private
   * @param {Number} index Nivel.
   */
  resetSelect_(index) {
    const select = this.selects_[index];
    select.replaceChildren(new window.Option(getValue('select'), ''));
    select.disabled = true;
  }

  /**
   * Aplica el ámbito elegido en un nivel: vacía los niveles inferiores, carga el
   * siguiente y repite la búsqueda.
   * @private
   * @param {Number} index Nivel cambiado.
   */
  onTerritoryChange_(index) {
    const { value } = this.selects_[index];
    TERRITORIAL_LEVELS.slice(index).forEach(({ filter }) => {
      delete this.filters_[filter];
    });
    for (let lower = index + 1; lower < TERRITORIAL_LEVELS.length; lower += 1) {
      this.resetSelect_(lower);
    }
    if (value) {
      this.filters_[TERRITORIAL_LEVELS[index].filter] = value;
      if (index + 1 < TERRITORIAL_LEVELS.length) {
        this.loadLevel_(index + 1)
          .catch(() => IDEE.dialog.error(getValue('errors.territory')));
      }
    }
    this.updateCounts_();
    this.search_();
  }

  /**
   * Aplica el código postal cuando está completo (5 dígitos); si no, lo quita.
   * @private
   */
  onPostalCodeChange_() {
    const value = this.postalCodeInput_.value.trim();
    if (POSTAL_CODE.test(value)) {
      this.filters_.postalCode = value;
    } else {
      delete this.filters_.postalCode;
    }
    this.updateCounts_();
    this.scheduleSearch_();
  }

  /**
   * Quita todos los filtros (tipos, ámbito territorial y código postal) y repite la
   * búsqueda.
   * @private
   */
  clearFilters_() {
    this.process_ = [];
    this.filters_ = {};
    this.typesList_.querySelectorAll('input:checked').forEach((checkbox) => {
      checkbox.checked = false; // eslint-disable-line no-param-reassign
    });
    this.selects_[0].value = '';
    for (let index = 1; index < TERRITORIAL_LEVELS.length; index += 1) {
      this.resetSelect_(index);
    }
    this.postalCodeInput_.value = '';
    this.updateCounts_();
    this.search_();
    this.input_.focus();
  }

  /**
   * Muestra en el apartado de filtros y en cada desplegable cuántos filtros hay activos, y
   * el botón de limpiar filtros solo si hay alguno.
   * @private
   */
  updateCounts_() {
    const types = this.process_.length;
    const territory = Object.keys(this.filters_).length;
    const counts = {
      [CLASS_FILTERS_TITLE]: types + territory,
      '[aria-controls="m-ignsearchlocatorcc-types"]': types,
      '[aria-controls="m-ignsearchlocatorcc-territory"]': territory,
    };
    Object.entries(counts).forEach(([selector, count]) => {
      const counter = this.html_.querySelector(`${selector} ${CLASS_FILTER_COUNT}`);
      counter.textContent = count > 0 ? ` (${count})` : '';
    });
    this.clearFiltersButton_.hidden = types + territory === 0;
  }

  /**
   * Muestra una lista de lugares con el icono, la denominación y el subtipo de su tipo.
   * @private
   * @param {Array<Object>} places Candidatos o búsquedas recientes.
   * @param {Map<String, Object>} types Tipos de información por su valor type.
   */
  showResults_(places, types) {
    const list = IDEE.template.compileSync(results, {
      vars: {
        noresults: places.length === 0,
        places: places.map((place) => {
          const type = types.get(place.type) || {};
          // Nombre de los tipos con popup que no estén en get-type
          const popupLabel = POPUP_LABELS[place.type];
          return {
            name: place.name,
            subtype: place.subtype,
            typeLabel: type.name || (popupLabel && getValue(popupLabel.label)),
            category: type.index,
            icon: CATEGORY_ICONS[type.index] || DEFAULT_ICON,
          };
        }),
        translations: {
          no_results: getValue('no_results'),
        },
      },
    });
    list.querySelectorAll('li').forEach((li) => {
      const place = places[Number(li.dataset.index)];
      li.addEventListener('click', () => this.selectPlace_(place));
      li.addEventListener('keydown', ({ key }) => {
        if (key === 'Enter') {
          this.selectPlace_(place);
        }
      });
    });
    this.resultsBox_.innerHTML = '';
    this.resultsBox_.appendChild(list);
  }

  /**
   * Selecciona un lugar de la lista.
   * @private
   * @param {Object} place Candidato.
   */
  selectPlace_(place) {
    this.input_.value = place.name;
    this.removeButton_.hidden = false;
    this.resultsBox_.innerHTML = '';
    this.addRecent_(place);
    this.findPlace_(place);
  }

  /**
   * Pide al servicio la geometría de un lugar y la dibuja.
   * @private
   * @param {Object} place Candidato o búsqueda reciente.
   * @returns {Promise} Se resuelve al terminar la petición.
   */
  findPlace_(place) {
    return this.drawFound_(this.geocoder_.find(place.type, place.id));
  }

  /**
   * Dibuja el lugar que devuelve una petición find. Si mientras tanto se ha lanzado
   * otra, la respuesta se descarta.
   * @private
   * @param {Promise<Object|null>} request Petición find.
   * @returns {Promise} Se resuelve al terminar la petición.
   */
  drawFound_(request) {
    this.findId_ += 1;
    const findId = this.findId_;
    return request
      .then((entity) => {
        if (findId === this.findId_) {
          const geom = this.getGeom_(entity);
          if (geom) {
            return this.drawResult_({ ...entity, geom }, findId);
          }
          IDEE.dialog.error(getValue('errors.find'));
        }
        return null;
      })
      .catch(() => {
        if (findId === this.findId_) {
          IDEE.dialog.error(getValue('errors.find'));
        }
      });
  }

  /**
   * Geometría de un lugar. Si el servicio no la devuelve (códigos postales), se usa el
   * punto de su longitud y latitud.
   * @private
   * @param {Object|null} entity Respuesta de find.
   * @returns {String|null} Geometría en WKT, o null si no hay geometría ni coordenadas.
   */
  getGeom_(entity) {
    if (!entity) {
      return null;
    }
    const { geom, lng, lat } = entity;
    return geom || (lng && lat ? `POINT(${lng} ${lat})` : null);
  }

  /**
   * Lee la geometría del lugar y, si no se ha lanzado otra petición mientras
   * tanto, la dibuja.
   * @private
   * @param {Object} entity Respuesta de find.
   * @param {Number} findId Número de la petición find.
   * @returns {Promise} Se resuelve al dibujar el resultado.
   */
  drawResult_(entity, findId) {
    const { geom, ...properties } = entity;
    return this.getImpl().readFromWKT(geom, properties).then((feature) => {
      if (findId === this.findId_) {
        this.addResult_(entity, feature);
      }
    });
  }

  /**
   * Sustituye la capa del resultado por una con el lugar y centra el mapa en él.
   * @private
   * @param {Object} entity Respuesta de find.
   * @param {IDEE.Feature} feature Objeto geográfico del lugar.
   */
  addResult_(entity, feature) {
    this.reverseResult_ = false;
    const type = feature.getGeometry().type;
    const layer = this.setResultLayer_(feature);
    this.zoomToResult_(this.getImpl().getFeatureExtent(feature), type);

    if (POPUP_TYPES.includes(entity.type)) {
      setTimeout(() => {
        if (this.resultLayer_ === layer) {
          this.showResultPopup_(entity);
        }
      }, POPUP_DELAY);
    } else {
      this.removePopup_();
    }
  }

  /**
   * Sustituye la capa del resultado por una con el objeto geográfico indicado.
   * @private
   * @param {IDEE.Feature} feature Objeto geográfico del resultado.
   * @returns {IDEE.layer.Vector} Capa del resultado.
   */
  setResultLayer_(feature) {
    if (this.resultLayer_) {
      this.map.removeLayers(this.resultLayer_);
    }
    const layer = new IDEE.layer.Vector(
      { name: RESULT_LAYER_NAME },
      { displayInLayerSwitcher: false },
    );
    layer.addFeatures([feature]);
    this.setResultStyle_(layer, feature);
    layer.setZIndex(RESULT_Z_INDEX);
    this.map.addLayers(layer);
    this.resultLayer_ = layer;
    return layer;
  }

  /**
   * Pone a la capa del resultado el estilo según su geometría: marcador para los
   * puntos y contorno azul para las líneas y los polígonos. Si el
   * resultado no se debe ver, un estilo transparente.
   * @private
   * @param {IDEE.layer.Vector} layer Capa del resultado.
   * @param {IDEE.Feature} feature Objeto geográfico del resultado.
   */
  setResultStyle_(layer, feature) {
    const { type } = feature.getGeometry();
    if (!this.resultVisibility_) {
      const transparent = { color: 'black', opacity: 0 };
      layer.setStyle(new IDEE.style.Generic({
        point: { fill: transparent },
        line: { stroke: transparent },
        polygon: { fill: transparent },
      }));
    } else if (type === 'Point') {
      applyPointStyle(layer, feature, this.pointStyle);
    } else {
      layer.setStyle(new IDEE.style.Generic({
        line: { stroke: { color: '#3399CC', width: 2 } },
        polygon: {
          fill: { color: '#3399CC', opacity: 0 },
          stroke: { color: '#3399CC', width: 2 },
        },
      }));
    }
  }

  /**
   * Centra el mapa en el resultado: aplica el zoom configurado y, si el
   * resultado no cabe en la vista, se ajusta a su extensión. A los puntos no se les ajusta,
   * porque su extensión es un margen añadido. Después avisa con el evento
   * ignsearchlocatorcc:entityFound.
   * @private
   * @param {Array<Number>} extent Extensión del resultado.
   * @param {String} type Tipo de geometría.
   */
  zoomToResult_(extent, type) {
    this.map.setBbox(extent);
    this.map.setZoom(this.zoom);
    if (type !== 'Point' && !this.getImpl().containsExtentView(extent)) {
      this.map.setBbox(extent);
    }
    this.fire('ignsearchlocatorcc:entityFound', [extent]);
  }

  /**
   * Texto de un lugar del servicio para el popup, según su tipo: nombre y provincia en las
   * direcciones; dato y tipo en los de POPUP_LABELS; y nombre (sin el municipio), municipio
   * y provincia en el resto.
   * @private
   * @param {Object} entity Respuesta de find o de reverse.
   * @returns {String} Texto del popup.
   */
  getAddress_(entity) {
    const popupLabel = POPUP_LABELS[entity.type];
    if (popupLabel) {
      return `${entity[popupLabel.field]} (${getValue(popupLabel.label)})`;
    }
    if (entity.type === 'address') {
      return [entity.name, entity.province].filter((part) => part).join(', ');
    }
    return [
      entity.name.split(',')[0],
      (entity.municipality || '').toUpperCase(),
      (entity.province || '').toUpperCase(),
    ].filter((part) => part !== '').join(', ');
  }

  /**
   * Muestra el popup del resultado seleccionado, sobre su marcador.
   * @private
   * @param {Object} entity Respuesta de find.
   */
  showResultPopup_(entity) {
    const lonLat = [Number(entity.lng), Number(entity.lat)];
    const coordinates = this.getImpl()
      .reprojectReverse(lonLat, 'EPSG:4326', this.map.getProjection().code);
    const keepView = POPUP_LABELS[entity.type] !== undefined;
    // Con MOVE_MAP_EXTRACT la API centra el mapa en cada popup que se añade
    const moveMap = IDEE.config.MOVE_MAP_EXTRACT;
    if (keepView) {
      IDEE.config('MOVE_MAP_EXTRACT', false);
    }
    this.showPopup_(this.getAddress_(entity), coordinates, lonLat, true, !keepView);
    IDEE.config('MOVE_MAP_EXTRACT', moveMap);
  }

  /**
   * Muestra un popup con una dirección y unas coordenadas.
   * @private
   * @param {String} address Dirección.
   * @param {Array<Number>} coordinates Posición en la proyección del mapa.
   * @param {Array<Number>} lonLat Longitud y latitud en EPSG:4326.
   * @param {Boolean} hasOffset Indica si se desplaza sobre el marcador.
   * @param {Boolean} [panMap] Indica si se mueve el mapa para que se vea el popup (por
   * defecto, true).
   */
  showPopup_(address, coordinates, lonLat, hasOffset, panMap = true) {
    const [lon, lat] = lonLat;
    this.removePopup_();
    const popup = new IDEE.Popup({ panMapIfOutOfView: panMap });
    popup.addTab({
      title: '',
      content: `<div><b>${address}</b></div><br/>
        <div class='m-ignsearchlocatorcc-popup'><b>Lon: </b>${lon.toFixed(6)}</div>
        <div class='m-ignsearchlocatorcc-popup'><b>Lat: </b>${lat.toFixed(6)}</div>`,
    });
    this.map.addPopup(popup, coordinates);
    const offset = POPUP_OFFSETS[this.pointStyle];
    if (hasOffset && offset) {
      this.getImpl().setPopupOffset(popup, offset);
    }
    this.popup_ = popup;
  }

  /**
   * Quita el popup del resultado.
   * @private
   */
  removePopup_() {
    if (this.popup_) {
      this.map.removePopup(this.popup_);
      this.popup_ = null;
    }
  }

  /**
   * Activa o desactiva la obtención de la dirección al pulsar en el mapa: botón,
   * cursor, clics en el mapa y tecla Esc.
   * @private
   * @param {Boolean} active Verdadero para activarla.
   */
  setReverse_(active) {
    if (active === this.reverseActivated_) {
      return;
    }
    if (active) {
      // Esc desactiva las herramientas de otros plugins antes de activar esta.
      document.dispatchEvent(new window.KeyboardEvent('keyup', { key: 'Escape' }));
      this.map.on(IDEE.evt.CLICK, this.onMapClick_);
      document.addEventListener('keyup', this.onEscKey_);
      document.body.style.cursor = `url(${IDEE.config.STATIC_RESOURCES_URL}/Simbologia/svg/marcadores/pushpin.svg) 0 20, auto`;
    } else {
      if (this.reverseResult_) {
        this.clearResult_();
      }
      this.map.un(IDEE.evt.CLICK, this.onMapClick_);
      document.removeEventListener('keyup', this.onEscKey_);
      document.body.style.cursor = 'auto';
    }
    this.reverseActivated_ = active;
    this.locateButton_.classList.toggle('activated', active);
  }

  /**
   * Muestra la dirección más cercana a un punto: un marcador en la posición del lugar
   * que devuelve el servicio y un popup sobre él. Si el servicio no devuelve ningún
   * lugar, solo el popup en el punto pulsado.
   * @private
   * @param {Array<Number>} coord Punto, en la proyección del mapa.
   * @param {Boolean} [panMap] Indica si se mueve el mapa para que se vea el popup (por
   * defecto, true; false para geocoderCoords, como en el Locator).
   */
  reverseAt_(coord, panMap = true) {
    this.findId_ += 1;
    const findId = this.findId_;
    const lonLat = this.getImpl()
      .reprojectReverse(coord, this.map.getProjection().code, 'EPSG:4326');
    this.geocoder_.reverse(lonLat[0], lonLat[1])
      .then((entity) => {
        if (findId !== this.findId_) {
          return null;
        }
        this.reverseResult_ = this.reverseActivated_;
        if (!entity || !entity.lng || !entity.lat) {
          this.showPopup_(entity ? this.getAddress_(entity) : '-', coord, lonLat, false, panMap);
          return null;
        }
        return this.drawReverse_(entity, findId, panMap);
      })
      .catch(() => {
        if (findId === this.findId_) {
          IDEE.dialog.error(getValue('errors.reverse'));
        }
      });
  }

  /**
   * Dibuja el marcador del lugar que devuelve la geocodificación inversa, en su
   * longitud y latitud, y muestra su popup sobre él. Si mientras tanto se ha lanzado
   * otra petición, no se dibuja.
   * @private
   * @param {Object} entity Respuesta de reverse-geocode.
   * @param {Number} findId Número de la petición.
   * @param {Boolean} panMap Indica si se mueve el mapa para que se vea el popup.
   * @returns {Promise} Se resuelve al dibujar el marcador.
   */
  drawReverse_(entity, findId, panMap) {
    // La geometría del lugar no se guarda como atributo
    const properties = { ...entity };
    delete properties.geom;
    const lonLat = [Number(entity.lng), Number(entity.lat)];
    return this.getImpl().readFromWKT(`POINT(${lonLat[0]} ${lonLat[1]})`, properties)
      .then((feature) => {
        if (findId === this.findId_) {
          this.setResultLayer_(feature);
          const coordinates = this.getImpl()
            .reprojectReverse(lonLat, 'EPSG:4326', this.map.getProjection().code);
          this.showPopup_(this.getAddress_(entity), coordinates, lonLat, true, panMap);
        }
      });
  }

  /**
   * Quita el resultado del mapa y descarta las peticiones find pendientes.
   * @private
   */
  clearResult_() {
    this.findId_ += 1;
    this.reverseResult_ = false;
    if (this.resultLayer_) {
      this.map.removeLayers(this.resultLayer_);
      this.resultLayer_ = null;
    }
    this.removePopup_();
  }

  /**
   * Muestra las búsquedas recientes si el buscador está vacío.
   * @private
   */
  showRecents_() {
    const recents = this.getRecents_();
    if (this.input_.value === '' && recents.length > 0) {
      this.getTypes_().then((types) => this.showResults_(recents, types));
    }
  }

  /**
   * Búsquedas recientes guardadas.
   * @private
   * @returns {Array<Object>} Candidatos, del más reciente al más antiguo.
   */
  getRecents_() {
    try {
      const recents = JSON.parse(window.localStorage.getItem(RECENTS_KEY));
      return Array.isArray(recents) ? recents : [];
    } catch (err) {
      return [];
    }
  }

  /**
   * Guarda un candidato como la búsqueda más reciente, sin repetirlo.
   * @private
   * @param {Object} place Candidato.
   */
  addRecent_(place) {
    const recents = this.getRecents_()
      .filter((recent) => !(recent.type === place.type && recent.id === place.id));
    recents.unshift(place);
    window.localStorage.setItem(RECENTS_KEY, JSON.stringify(recents.slice(0, MAX_RECENTS)));
  }

  /**
   * Vacía el buscador y la lista.
   * @private
   */
  clearSearch_() {
    clearTimeout(this.typingTimer_);
    this.searchId_ += 1;
    this.input_.value = '';
    this.removeButton_.hidden = true;
    this.resultsBox_.innerHTML = '';
    this.clearResult_();
    this.setReverse_(false);
    this.input_.focus();
  }

  /**
   * Compara si el control es de la misma clase que otro.
   *
   * @public
   * @function
   * @param {IDEE.Control} control Control a comparar.
   * @returns {Boolean} Verdadero si lo es.
   * @api
   */
  equals(control) {
    return control instanceof IGNSearchLocatorCCControl;
  }

  /**
   * Destruye el control.
   *
   * @public
   * @function
   * @api
   */
  destroy() {
    this.deactive();
  }
}
