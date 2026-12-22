// eslint-disable-next-line import/no-extraneous-dependencies
import { test, expect } from '@playwright/test';

// URL del REST Geocoder de desarrollo: cambiarla por la de producción cuando se conozca
const GEOCODER = 'https://cnig-geoloc.desarrollo.guadaltel.es/geocoder/api/v1/geocoder';
const WAIT = { timeout: 30000 };
const INPUT = '#m-ignsearchlocatorcc-search-input';
const RESULTS = '#m-ignsearchlocatorcc-results-list li';
const NO_RESULTS = '.m-ignsearchlocatorcc-noresults';
const FILTERS_TITLE = '.m-ignsearchlocatorcc-filters-title';
const TOGGLE_FILTERS = '#m-ignsearchlocatorcc-toggle-filters';
const FILTERS_BODY = '#m-ignsearchlocatorcc-filters-body';
const CLEAR_FILTERS = '#m-ignsearchlocatorcc-clear-filters';
const TERRITORY = '[aria-controls="m-ignsearchlocatorcc-territory"]';
const FILTERS = {
  autonomousCommunityCode: '01',
  provinceCode: '41',
  municipalityCode: '41091',
  localityId: '100020164',
  postalCode: '41004',
};

// Lugares del servicio: texto buscado, resultado que se elige y texto de su popup
const PLACES = {
  address: {
    text: 'calle sierpes 10, sevilla',
    name: 'CALLE SIERPES 10, Sevilla',
    popup: 'CALLE SIERPES 10, Sevilla, Sevilla',
  },
  street: {
    text: 'calle sierpes, sevilla',
    name: 'CALLE SIERPES, Sevilla',
    popup: 'CALLE SIERPES, SEVILLA, SEVILLA',
  },
  municipality: {
    text: 'espinosa de henares',
    name: 'Espinosa de Henares, Guadalajara',
    popup: 'Espinosa de Henares (Municipio)',
  },
  locality: {
    text: 'carrascosa de henares',
    name: 'Carrascosa de Henares (Espinosa de Henares)',
    popup: 'Carrascosa de Henares (Entidad de población)',
  },
  postalCode: {
    text: '19247',
    name: '19247',
    popup: '19247 (Código postal)',
  },
  refcatastral: {
    text: '9775609VK3797F',
    name: '9775609VK3797F',
    popup: '9775609VK3797F (Referencia catastral)',
  },
};

// Parcela 1 del polígono 1 de Alcalá de Guadaíra (Sevilla)
const PARCEL = {
  rc: '41004A00100001',
  description: 'Polígono 1 Parcela 1 PALMETE. ALCALA DE GUADAIRA (SEVILLA)',
  lonLat: [-5.942887, 37.366667],
};

// Diferencias entre implementaciones: opciones del mapa, sistema de referencia de las
// consultas a Catastro, paso a longitud y latitud, y desplazamiento del popup
const IMPLEMENTATIONS = {
  ol: {
    timeout: 60000,
    center: [-667000, 4500000],
    srs: 'EPSG:3857',
    toLonLat: (page, coordinate) => page.evaluate((c) => ol.proj.toLonLat(c), coordinate),
    popupOffset: (page) => page.evaluate(() => window.mapjs.getPopup().getImpl().getOffset()),
  },
  cesium: {
    timeout: 120000,
    center: [-5.99, 37.39],
    // Catastro no admite la proyección del mapa (EPSG:4979)
    srs: 'EPSG:4326',
    toLonLat: async (page, coordinate) => coordinate.slice(0, 2),
    popupOffset: (page) => page.evaluate(() => {
      const { transform } = window.mapjs.getPopup().getImpl().container.style;
      return transform.match(/-?[\d.]+/g).map(Number);
    }),
  },
};

/**
 * Busca un texto y espera la respuesta del servicio.
 * @param {import('@playwright/test').Page} page Página.
 * @param {String} text Texto buscado.
 * @returns {Object} Parámetros de la petición (params) y candidatos (candidates).
 */
const search = async (page, text) => {
  const [response] = await Promise.all([
    page.waitForResponse((res) => res.url().startsWith(`${GEOCODER}/candidates`), WAIT),
    page.fill(INPUT, text),
  ]);
  const { data } = await response.json();
  return { params: new URL(response.url()).searchParams, candidates: data || [] };
};

/**
 * Busca un lugar, lo elige en la lista y espera su geometría.
 * @param {import('@playwright/test').Page} page Página.
 * @param {String} type Tipo del lugar en PLACES.
 * @returns {Object} Lugar devuelto por el servicio.
 */
const selectResult = async (page, type) => {
  const { text, name } = PLACES[type];
  await search(page, text);
  const [response] = await Promise.all([
    page.waitForResponse((res) => res.url().startsWith(`${GEOCODER}/find`), WAIT),
    page.locator(RESULTS).filter({ has: page.getByText(name, { exact: true }) }).first().click(),
  ]);
  return (await response.json()).data;
};

/**
 * Pulsa en el centro del mapa.
 * @param {import('@playwright/test').Page} page Página.
 * @returns {Array<Number>} Coordenadas del punto en la proyección del mapa, tal como las
 * recibe el plugin en el evento click.
 */
const clickMap = async (page) => {
  const box = await page.locator('#mapjs').boundingBox();
  await page.evaluate(() => {
    window.clickedCoord = new Promise((resolve) => {
      window.mapjs.once(IDEE.evt.CLICK, ({ coord }) => resolve(coord));
    });
  });
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  return page.evaluate(() => window.clickedCoord);
};

/**
 * Número de objetos geográficos de una capa, o -1 si no está en el mapa.
 * @param {import('@playwright/test').Page} page Página.
 * @param {String} name Nombre de la capa.
 * @returns {Number} Número de objetos geográficos.
 */
const featureCount = (page, name) => page.evaluate((layerName) => {
  const layer = window.mapjs.getLayers().find((l) => l.name === layerName);
  return layer ? layer.getFeatures().length : -1;
}, name);

/**
 * Datos del próximo evento del plugin.
 * @param {import('@playwright/test').Page} page Página.
 * @param {String} name Nombre del evento.
 * @returns {Promise<Object>} Datos del evento.
 */
const nextEvent = (page, name) => page.evaluate((eventName) => new Promise((resolve) => {
  window.mp.on(eventName, (data) => resolve(data));
}), name);

/**
 * Extensión que expone el evento ignsearchlocatorcc:entityFound.
 * @param {Array} data Datos del evento.
 * @returns {Array<Number>} Extensión, en la proyección del mapa.
 */
const getExtent = (data) => (Array.isArray(data[0]) ? data[0] : data);

/**
 * Registra los tests de LocatorCC para una implementación. Usan el REST Geocoder de
 * desarrollo y los servicios de Catastro, sin simularlos.
 *
 * @param {String} impl 'ol' | 'cesium'
 */
const defineLocatorCCTests = (impl) => {
  const {
    timeout, center: mapCenter, srs, toLonLat, popupOffset,
  } = IMPLEMENTATIONS[impl];

  // Abre el mapa, sin capa base ni relieve, y añade el plugin desplegado
  const addPlugin = async (page, { byPlaceAddressPostal = {}, ...options } = {}) => {
    await page.goto(`/src/plugins/locatorcc/test/playwright/${impl}/locatorcc-${impl}.html`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(([center, pluginOptions]) => {
      IDEE.config.baseLayer = [];
      if (IDEE.config.terrain) {
        IDEE.config.terrain.default = [];
      }
      window.mapjs = IDEE.map({
        container: 'mapjs', controls: [], layers: [], center, zoom: 12,
      });
      window.mp = new IDEE.plugin.LocatorCC({
        collapsed: false, useProxy: false, ...pluginOptions,
      });
      window.mapjs.addPlugin(window.mp);
    }, [mapCenter, {
      ...options,
      byPlaceAddressPostal: byPlaceAddressPostal && {
        urlGeocoder: GEOCODER, ...byPlaceAddressPostal,
      },
    }]);
  };

  // Centro del mapa, en longitud y latitud
  const getCenter = async (page) => {
    const { x, y } = await page.evaluate(() => window.mapjs.getCenter());
    return toLonLat(page, [x, y]);
  };

  test.describe(`LocatorCC (${impl})`, () => {
    test.describe.configure({ timeout });

    let errors;

    test.beforeEach(async ({ page }) => {
      errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
    });

    test.afterEach(() => {
      expect(errors, 'No debe haber errores de JavaScript').toEqual([]);
    });

    test('se añade al mapa y muestra solo las herramientas indicadas', async ({ page }) => {
      await addPlugin(page, { byParcelCadastre: false });

      expect(await page.evaluate(() => window.mapjs.getPlugins(window.mp.name).length)).toBe(1);
      await expect(page.locator('#m-locatorcc-ignsearch')).toHaveCount(1);
      await expect(page.locator('#m-locatorcc-xylocator')).toHaveCount(1);
      await expect(page.locator('#m-locatorcc-infocatastro')).toHaveCount(0);
    });

    test('la ayuda del plugin tiene su título y sus imágenes', async ({ page }) => {
      await addPlugin(page);
      const help = await page.evaluate(async () => {
        const { title, content } = window.mp.getHelp();
        const html = await content;
        const images = Array.from(html.querySelectorAll('figure img'));
        await Promise.all(images.map((image) => image.decode()));
        return { title, images: images.length };
      });

      expect(help).toEqual({ title: 'locatorcc', images: 7 });
    });

    test('localiza la dirección elegida y pone el popup sobre el marcador', async ({ page }) => {
      await addPlugin(page);
      const event = nextEvent(page, 'ignsearchlocatorcc:entityFound');
      const { lng, lat } = await selectResult(page, 'address');
      // La extensión de un punto tiene un margen a su alrededor
      const [minX, minY, maxX, maxY] = getExtent(await event);
      const lonLat = await toLonLat(page, [(minX + maxX) / 2, (minY + maxY) / 2]);

      await expect(page.locator('.m-popup b').first()).toHaveText(PLACES.address.popup, WAIT);
      await expect(page.locator('.m-popup')).toContainText(`Lat: ${lat.toFixed(6)}`);
      expect(await featureCount(page, 'searchresult')).toBe(1);
      expect(lonLat[0]).toBeCloseTo(lng, 5);
      expect(lonLat[1]).toBeCloseTo(lat, 5);
      // La API mueve el mapa para mostrar el popup, así que no está justo en el centro
      const center = await getCenter(page);
      expect(center[0]).toBeCloseTo(lng, 1);
      expect(center[1]).toBeCloseTo(lat, 1);
      expect(await popupOffset(page)).toEqual([0, -30]);
    });

    Object.entries(PLACES).forEach(([type, { popup }]) => {
      test(`muestra en el popup el texto del tipo ${type}`, async ({ page }) => {
        await addPlugin(page);
        await selectResult(page, type);

        await expect(page.locator('.m-popup b').first()).toHaveText(popup, WAIT);
        await expect(page.locator('.m-popup')).toHaveCount(1);
        expect(await featureCount(page, 'searchresult')).toBe(1);
      });
    });

    test('aplica el zoom configurado a una dirección también en pantalla de móvil', async ({ page }) => {
      await page.setViewportSize({ width: 393, height: 727 });
      await addPlugin(page, { zoom: 17 });
      await selectResult(page, 'address');
      await expect.poll(() => page.evaluate(() => window.mapjs.getZoom()), WAIT).toBeCloseTo(17, 1);
    });

    test('encuadra el municipio y el popup no mueve el mapa', async ({ page }) => {
      await addPlugin(page);
      const event = nextEvent(page, 'ignsearchlocatorcc:entityFound');
      await selectResult(page, 'municipality');
      const [minX, minY, maxX, maxY] = getExtent(await event);
      await expect(page.locator('.m-popup')).toBeVisible(WAIT);
      // Margen para la animación con la que la API centra el mapa en los popups
      await page.waitForTimeout(1500);

      const { x, y } = await page.evaluate(() => window.mapjs.getCenter());
      expect(Math.abs(x - (minX + maxX) / 2) / (maxX - minX)).toBeLessThan(0.05);
      expect(Math.abs(y - (minY + maxY) / 2) / (maxY - minY)).toBeLessThan(0.05);
    });

    test('obtiene la dirección del punto pulsado (geocodificación inversa)', async ({ page }) => {
      await addPlugin(page);
      await page.click('#m-ignsearchlocatorcc-locate-button');
      const [response, coordinate] = await Promise.all([
        page.waitForResponse((res) => res.url().startsWith(`${GEOCODER}/reverse-geocode`), WAIT),
        clickMap(page),
      ]);
      const { data } = await response.json();
      const params = new URL(response.url()).searchParams;
      const lonLat = await toLonLat(page, coordinate);

      expect(Number(params.get('lon'))).toBeCloseTo(lonLat[0], 5);
      expect(Number(params.get('lat'))).toBeCloseTo(lonLat[1], 5);
      await expect(page.locator('.m-popup')).toContainText(data.name.split(',')[0], WAIT);
      // Marcador y popup en la posición del lugar devuelto, no en la del punto pulsado
      await expect.poll(() => featureCount(page, 'searchresult'), WAIT).toBe(1);
      await expect(page.locator('.m-popup')).toContainText(Number(data.lng).toFixed(6));
      await expect(page.locator('.m-popup')).toContainText(Number(data.lat).toFixed(6));

      // Al desactivar la obtención de la dirección se quitan el marcador y el popup
      await page.click('#m-ignsearchlocatorcc-locate-button');
      await expect.poll(() => featureCount(page, 'searchresult'), WAIT).toBe(-1);
      await expect(page.locator('.m-popup')).toHaveCount(0);
    });

    test('envía al servicio los tipos y los 5 filtros territoriales combinados', async ({ page }) => {
      await addPlugin(page, {
        byPlaceAddressPostal: { maxResults: 20, process: 'street,address', ...FILTERS },
      });
      const { params, candidates } = await search(page, 'calle sierpes 10');

      expect(Object.fromEntries(params)).toEqual({
        q: 'calle sierpes 10', limit: '20', process: 'street,address', ...FILTERS,
      });
      // Se muestran todos los candidatos del servicio, sin filtrar ni reordenar en el cliente
      expect(candidates.length).toBeGreaterThan(0);
      await expect(page.locator(`${RESULTS} .m-ignsearchlocatorcc-result-name`))
        .toHaveText(candidates.map(({ name }) => name));
    });

    test('muestra los filtros de las opciones ya seleccionados en el panel', async ({ page }) => {
      await addPlugin(page, { byPlaceAddressPostal: { process: 'street', ...FILTERS } });

      await Object.entries(FILTERS).reduce((previous, [filter, value]) => previous.then(
        () => expect(page.locator(`#m-ignsearchlocatorcc-${filter}`)).toHaveValue(value, WAIT),
      ), Promise.resolve());
      await expect(page.locator('#m-ignsearchlocatorcc-type-street')).toBeChecked();
      await expect(page.locator('#m-ignsearchlocatorcc-type-address')).not.toBeChecked();
      await expect(page.locator(FILTERS_TITLE)).toContainText('(6)');
    });

    test('un filtro sin su nivel superior se aplica, pero no se ve en su desplegable', async ({ page }) => {
      await addPlugin(page, { byPlaceAddressPostal: { provinceCode: '41' } });
      const { params } = await search(page, 'calle sierpes');

      expect(params.get('provinceCode')).toBe('41');
      await expect(page.locator('#m-ignsearchlocatorcc-autonomousCommunityCode')).toHaveValue('');
      await expect(page.locator('#m-ignsearchlocatorcc-provinceCode')).toHaveValue('');
      await expect(page.locator('#m-ignsearchlocatorcc-provinceCode')).toBeDisabled();
    });

    test('al cambiar la provincia se quitan los niveles inferiores de la búsqueda', async ({ page }) => {
      await addPlugin(page, { byPlaceAddressPostal: FILTERS });
      await expect(page.locator('#m-ignsearchlocatorcc-localityId')).toHaveValue(FILTERS.localityId, WAIT);
      await search(page, 'calle sierpes');
      await page.click(TERRITORY);
      const [request] = await Promise.all([
        page.waitForRequest((req) => req.url().startsWith(`${GEOCODER}/candidates`), WAIT),
        page.selectOption('#m-ignsearchlocatorcc-provinceCode', '29'),
      ]);

      const params = new URL(request.url()).searchParams;
      expect(params.get('autonomousCommunityCode')).toBe('01');
      expect(params.get('provinceCode')).toBe('29');
      expect(params.get('postalCode')).toBe(FILTERS.postalCode);
      expect(params.has('municipalityCode')).toBe(false);
      expect(params.has('localityId')).toBe(false);
      await expect(page.locator('#m-ignsearchlocatorcc-municipalityCode')).toHaveValue('');
      await expect(page.locator('#m-ignsearchlocatorcc-localityId')).toBeDisabled();
    });

    test('oculta el apartado de filtros y los limpia', async ({ page }) => {
      await addPlugin(page, {
        byPlaceAddressPostal: { process: 'street', autonomousCommunityCode: '01' },
      });
      await expect(page.locator(FILTERS_TITLE)).toContainText('(2)');
      await page.click(TOGGLE_FILTERS);
      await expect(page.locator(FILTERS_BODY)).toBeHidden();
      await page.click(TOGGLE_FILTERS);
      await expect(page.locator(FILTERS_BODY)).toBeVisible();

      await page.click(CLEAR_FILTERS);
      await expect(page.locator(CLEAR_FILTERS)).toBeHidden();
      await expect(page.locator(FILTERS_TITLE)).not.toContainText('(');
      const { params } = await search(page, 'calle sierpes');
      expect(params.has('process')).toBe(false);
      expect(params.has('autonomousCommunityCode')).toBe(false);
    });

    test('si los filtros no son coherentes muestra que no hay resultados', async ({ page }) => {
      await addPlugin(page, {
        byPlaceAddressPostal: { provinceCode: '28', municipalityCode: '41091' },
      });
      await search(page, 'calle sierpes');

      await expect(page.locator(NO_RESULTS)).toBeVisible();
      await expect(page.locator(RESULTS)).toHaveCount(0);
    });

    test('getAPIRest incluye los tipos y los filtros territoriales', async ({ page }) => {
      const byPlaceAddressPostal = { process: 'street,address', ...FILTERS };
      await addPlugin(page, { position: 'left', byPlaceAddressPostal });
      const options = await page.evaluate(() => {
        const params = window.mp.getAPIRest().replace(`${window.mp.name}=`, '').split(';');
        const value = params.find((param) => param.startsWith('byPlaceAddressPostal='));
        return {
          position: params.find((param) => param.startsWith('position=')),
          byPlaceAddressPostal: IDEE.utils.decodeBase64(value.replace('byPlaceAddressPostal=base64~', '')),
        };
      });

      expect(options.position).toBe('position=left');
      expect(options.byPlaceAddressPostal)
        .toEqual({ urlGeocoder: GEOCODER, ...byPlaceAddressPostal });
    });

    test('localiza unas coordenadas en EPSG:25830 y lanza xylocatorcc:locationCentered', async ({ page }) => {
      await addPlugin(page, { zoom: 14, byPlaceAddressPostal: false });
      const event = nextEvent(page, 'xylocatorcc:locationCentered');
      await page.click('#m-locatorcc-xylocator');
      await page.selectOption('#m-xylocatorcc-srs', 'EPSG:25830');
      await page.fill('#m-xylocatorcc-x', '235000');
      await page.fill('#m-xylocatorcc-y', '4142000');
      await page.click('#m-xylocatorcc-locate');

      const { zoom, center } = await event;
      const expected = await page.evaluate(() => proj4('EPSG:25830', 'EPSG:4326', [235000, 4142000]));
      const lonLat = await toLonLat(page, center);
      expect(zoom).toBe(14);
      expect(lonLat[0]).toBeCloseTo(expected[0], 6);
      expect(lonLat[1]).toBeCloseTo(expected[1], 6);
      expect(await featureCount(page, 'coordinatexylocator')).toBe(1);
    });

    test('localiza una parcela por polígono y parcela y lanza infocatastrocc:locationCentered', async ({ page }) => {
      await addPlugin(page, { zoom: 17, byPlaceAddressPostal: false });
      const event = nextEvent(page, 'infocatastrocc:locationCentered');
      await page.click('#m-locatorcc-infocatastro');
      await page.check('#m-infocatastrocc-radio-parcel');
      await page.selectOption('#m-infocatastrocc-province', '41');
      await page.selectOption('#m-infocatastrocc-municipality', { label: 'ALCALA DE GUADAIRA' }, WAIT);
      await page.fill('#m-infocatastrocc-polygon', '1');
      await page.fill('#m-infocatastrocc-parcel', '1');
      await page.click('#m-infocatastrocc-search-parcel');

      const { zoom, center } = await event;
      const lonLat = await toLonLat(page, center);
      expect(zoom).toBe(17);
      expect(lonLat[0]).toBeCloseTo(PARCEL.lonLat[0], 4);
      expect(lonLat[1]).toBeCloseTo(PARCEL.lonLat[1], 4);
    });

    test('localiza una referencia catastral y muestra su popup', async ({ page }) => {
      await addPlugin(page, { zoom: 17, byPlaceAddressPostal: false });
      const event = nextEvent(page, 'infocatastrocc:locationCentered');
      await page.click('#m-locatorcc-infocatastro');
      await page.check('#m-infocatastrocc-radio-cadastre');
      await page.fill('#m-infocatastrocc-rc', PARCEL.rc);
      const [request] = await Promise.all([
        page.waitForRequest(/Consulta_CPMRC/, WAIT),
        page.click('#m-infocatastrocc-search-rc'),
      ]);

      expect(new URL(request.url()).searchParams.get('SRS')).toBe(srs);
      const lonLat = await toLonLat(page, (await event).center);
      expect(lonLat[0]).toBeCloseTo(PARCEL.lonLat[0], 4);
      expect(lonLat[1]).toBeCloseTo(PARCEL.lonLat[1], 4);
      await expect(page.locator('.m-popup')).toContainText(PARCEL.description);
      expect(await popupOffset(page)).toEqual([0, -30]);
    });

    test('consulta la referencia catastral del punto pulsado', async ({ page }) => {
      await addPlugin(page, { byPlaceAddressPostal: false });
      // Sobre la parcela: en una calle, Catastro no devuelve referencia
      await page.evaluate(async (rc) => {
        document.querySelector('#m-locatorcc-infocatastro').click();
        document.querySelector('#m-infocatastrocc-radio-cadastre').click();
        document.querySelector('#m-infocatastrocc-rc').value = rc;
        const centered = new Promise((resolve) => {
          window.mp.on('infocatastrocc:locationCentered', () => resolve());
        });
        document.querySelector('#m-infocatastrocc-search-rc').click();
        await centered;
      }, PARCEL.rc);
      await expect(page.locator('.m-popup')).toContainText(PARCEL.description, WAIT);
      await page.click('#m-infocatastrocc-clear-rc');
      await expect(page.locator('.m-popup')).toHaveCount(0);

      await page.click('#m-infocatastrocc-consult-rc');
      const [response, coordinate] = await Promise.all([
        page.waitForResponse(/Consulta_RCCOOR/, WAIT),
        clickMap(page),
      ]);
      const params = new URL(response.url()).searchParams;
      const body = await response.text();
      const rc = `${body.match(/<pc1>(.*)<\/pc1>/)[1]}${body.match(/<pc2>(.*)<\/pc2>/)[1]}`;
      expect(params.get('SRS')).toBe(srs);
      expect(Number(params.get('Coordenada_X'))).toBeCloseTo(coordinate[0], 5);
      expect(Number(params.get('Coordenada_Y'))).toBeCloseTo(coordinate[1], 5);
      await expect(page.locator('.m-popup')).toContainText(rc, WAIT);
    });

    test('muestra el mensaje de Catastro si la referencia catastral no existe', async ({ page }) => {
      await addPlugin(page, { byPlaceAddressPostal: false });
      await page.click('#m-locatorcc-infocatastro');
      await page.check('#m-infocatastrocc-radio-cadastre');
      await page.fill('#m-infocatastrocc-rc', '0000000AA0000A');
      await page.click('#m-infocatastrocc-search-rc');

      await expect(page.getByText('LA REFERENCIA CATASTRAL NO EXISTE')).toBeVisible(WAIT);
      await expect(page.locator('.m-popup')).toHaveCount(0);
    });

    test('si se elimina antes de cargar los tipos no muestra ningún error', async ({ page }) => {
      const types = page.waitForResponse((res) => res.url().startsWith(`${GEOCODER}/get-type`), WAIT);
      await addPlugin(page);
      await page.evaluate(() => {
        window.mapjs.removePlugins(window.mp);
        window.mapjs.addPlugin(new IDEE.plugin.LocatorCC({ byPlaceAddressPostal: false }));
      });
      await types;
      await page.waitForTimeout(500);

      await expect(page.locator('.m-dialog')).toHaveCount(0);
    });

    test('al eliminar el plugin quita su panel y sus capas', async ({ page }) => {
      await addPlugin(page);
      await selectResult(page, 'address');
      await expect.poll(() => featureCount(page, 'searchresult'), WAIT).toBe(1);

      // Con llaves, para no devolver el mapa: Playwright intentaría serializarlo
      await page.evaluate(() => {
        window.mapjs.removePlugins(window.mp);
      });
      await expect(page.locator('#m-locatorcc-ignsearch')).toHaveCount(0);
      await expect.poll(() => featureCount(page, 'searchresult'), WAIT).toBe(-1);
      // Margen para el popup pendiente, que no debe dar errores
      await page.waitForTimeout(500);
    });
  });
};

export default defineLocatorCCTests;
