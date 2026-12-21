// eslint-disable-next-line import/no-extraneous-dependencies
import { test, expect } from '@playwright/test';

const PAGE = '/src/plugins/locatorcc/test/playwright/ol/locatorcc-ol.html';
const WAIT = { timeout: 30000 };
// URL del REST Geocoder de desarrollo: cambiarla por la de producción
const GEOCODER = 'https://cnig-geoloc.desarrollo.guadaltel.es/geocoder/api/v1/geocoder';
const OVC_URL = 'https://ovc.catastro.meh.es/ovcservweb/OVCSWLocalizacionRC';
const CORS = { 'access-control-allow-origin': '*' };
const INPUT = '#m-ignsearchlocatorcc-search-input';
const RESULTS = '#m-ignsearchlocatorcc-results-list li';
const NO_RESULTS = '.m-ignsearchlocatorcc-noresults';
const FILTERS = {
  autonomousCommunityCode: '01',
  provinceCode: '41',
  municipalityCode: '41091',
  localityId: '100020164',
  postalCode: '41003',
};

// Respuestas simuladas del REST Geocoder v2, con el formato de su Swagger
const CATALOGS = {
  'get-type': [
    { type: 'street', name: 'Calle', index: 'thoroughfare' },
    { type: 'address', name: 'Portal', index: 'address' },
    { type: 'municipality', name: 'Municipio', index: 'municipality' },
    { type: 'postalCode', name: 'Código postal', index: 'postal_code' },
  ],
  'autonomous-communities': [
    { autonomousCommunityCode: '01', name: 'Andalucía' },
    { autonomousCommunityCode: '13', name: 'Comunidad de Madrid' },
  ],
  'provinces-by-community': [
    { provinceCode: '29', name: 'Málaga' },
    { provinceCode: '41', name: 'Sevilla' },
  ],
  'municipalities-by-province': [
    { municipalityCode: '41004', name: 'Alcalá de Guadaíra' },
    { municipalityCode: '41091', name: 'Sevilla' },
  ],
  'localities-by-municipality': [
    { localityCode: '100014433', name: 'Aeropuerto San Pablo' },
    { localityCode: '100020164', name: 'Sevilla' },
  ],
};
const ENTITIES = {
  street: {
    id: '1',
    type: 'street',
    name: 'Calle Sierpes, Sevilla',
    municipality: 'Sevilla',
    province: 'Sevilla',
    lng: -5.9946,
    lat: 37.3908,
    geom: 'LINESTRING(-5.99437 37.3898,-5.9947 37.3908,-5.99495 37.3925)',
  },
  address: {
    id: '2',
    type: 'address',
    name: 'Calle Sierpes 10, Sevilla',
    municipality: 'Sevilla',
    province: 'Sevilla',
    lng: -5.99488,
    lat: 37.392091,
    geom: 'POINT(-5.99488 37.392091)',
  },
  municipality: {
    id: '3',
    type: 'municipality',
    name: 'Sevilla',
    municipality: 'Sevilla',
    province: 'Sevilla',
    lng: -5.975,
    lat: 37.39,
    geom: 'MULTIPOLYGON(((-6.05 37.33,-5.9 37.33,-5.9 37.45,-6.05 37.45,-6.05 37.33)))',
  },
  postalCode: {
    id: '41003',
    type: 'postalCode',
    name: '41003',
    municipality: 'Sevilla',
    province: 'Sevilla',
    lng: -5.98638,
    lat: 37.39426,
    geom: null,
  },
};
const CANDIDATES = Object.values(ENTITIES).map(({ id, type, name }) => ({ id, type, name }));
const REVERSE = {
  id: '01.41.MUN_410910466675',
  type: 'address',
  name: 'CALLE ALFALFA 8, Sevilla',
  municipality: 'Sevilla',
  province: 'Sevilla',
  geom: 'POINT(-5.99000440941561 37.3899698032415)',
};

// Respuestas simuladas de los servicios de Catastro, de la parcela 1 del polígono 1 de
// Alcalá de Guadaíra (Sevilla), referencia catastral 41004A00100001. En 2D se piden en
// la proyección del mapa.
const RC = '41004A00100001';
const SRS = 'EPSG:3857';
const X = -661559.216140596;
const Y = 4490339.4807636;
const LON = -5.942887552092274;
const LAT = 37.36666743135229;
const DESCRIPTION = 'Polígono 1 Parcela 1 PALMETE. ALCALA DE GUADAIRA (SEVILLA)';
const XML = '<?xml version="1.0" encoding="utf-8"?>';
const NS = 'xmlns="http://www.catastro.meh.es/"';
const COORD = `<coord><pc><pc1>41004A0</pc1><pc2>0100001</pc2></pc>
  <geo><xcen>${X}</xcen><ycen>${Y}</ycen><srs>${SRS}</srs></geo><ldt>${DESCRIPTION}</ldt></coord>`;
const CATASTRO = {
  ConsultaMunicipioCodigos: `${XML}<consulta_municipiero ${NS}>
    <control><cumun>2</cumun></control><municipiero>
    <muni><nm>AGUADULCE</nm><locat><cd>41</cd><cmc>1</cmc></locat></muni>
    <muni><nm>ALCALA DE GUADAIRA</nm><locat><cd>41</cd><cmc>4</cmc></locat></muni>
    </municipiero></consulta_municipiero>`,
  Consulta_DNPPP_Codigos: `${XML}<consulta_dnp ${NS}>
    <control><cudnp>1</cudnp><cucul>1</cucul></control>
    <bico><bi><idbi><cn>RU</cn><rc><pc1>41004A0</pc1><pc2>0100001</pc2><car>0000</car>
    <cc1>I</cc1><cc2>Q</cc2></rc></idbi><ldt>${DESCRIPTION}</ldt></bi></bico></consulta_dnp>`,
  Consulta_CPMRC: `${XML}<consulta_coordenadas ${NS}>
    <control><cucoor>1</cucoor><cuerr>0</cuerr></control>
    <coordenadas>${COORD}</coordenadas></consulta_coordenadas>`,
  Consulta_RCCOOR: `${XML}<consulta_coordenadas ${NS}>
    <control><cucoor>1</cucoor><cuerr>0</cuerr></control>
    <coordenadas>${COORD}</coordenadas></consulta_coordenadas>`,
};
const CATASTRO_ERROR = `${XML}<consulta_coordenadas ${NS}>
  <control><cucoor>0</cucoor><cuerr>1</cuerr></control>
  <lerr><err><cod>9</cod><des>LA REFERENCIA CATASTRAL NO EXISTE</des></err></lerr>
</consulta_coordenadas>`;

/**
 * Simula el servicio Geocoder y guarda los parámetros de cada petición.
 * @param {import('@playwright/test').Page} page Página.
 * @param {Number} [status] Código de respuesta de candidates.
 * @returns {Object<String, Array<URLSearchParams>>} Parámetros de las peticiones, por operación.
 */
const mockGeocoder = async (page, status = 200) => {
  const requests = { candidates: [], 'reverse-geocode': [] };
  await page.route(`${GEOCODER}/**`, (route) => {
    const url = new URL(route.request().url());
    const operation = url.pathname.split('/').pop();
    if (operation === 'candidates') {
      requests.candidates.push(url.searchParams);
      return status === 200
        ? route.fulfill({ headers: CORS, json: { data: CANDIDATES, meta: {} } })
        : route.fulfill({ status, headers: CORS, json: { status, title: 'Not Found' } });
    }
    if (operation === 'find') {
      const entity = Object.values(ENTITIES).find(({ id }) => id === url.searchParams.get('id'));
      return route.fulfill({ headers: CORS, json: { data: entity } });
    }
    if (operation === 'reverse-geocode') {
      requests['reverse-geocode'].push(url.searchParams);
      return route.fulfill({ headers: CORS, json: { data: REVERSE } });
    }
    return route.fulfill({ headers: CORS, json: CATALOGS[operation] || [] });
  });
  return requests;
};

/**
 * Simula los servicios de Catastro y guarda los parámetros de cada petición.
 * @param {import('@playwright/test').Page} page Página.
 * @param {Object} [responses] Respuestas que sustituyen a las de CATASTRO, por consulta.
 * @returns {Object<String, URLSearchParams>} Parámetros de la última petición, por consulta.
 */
const mockCatastro = async (page, responses = {}) => {
  const requests = {};
  await page.route(`${OVC_URL}/**`, (route) => {
    const url = new URL(route.request().url());
    const operation = url.pathname.split('/').pop();
    requests[operation] = url.searchParams;
    return route.fulfill({
      headers: CORS,
      contentType: 'text/xml; charset=utf-8',
      body: responses[operation] || CATASTRO[operation],
    });
  });
  return requests;
};

/**
 * Abre el mapa, sin capa base, y añade el plugin. Salvo que se indique otra cosa, el
 * plugin se abre desplegado y usa el Geocoder simulado.
 * @param {import('@playwright/test').Page} page Página.
 * @param {Object} options Opciones del plugin.
 */
const addPlugin = async (page, options) => {
  await page.goto(PAGE, { waitUntil: 'domcontentloaded' });
  await page.evaluate(([pluginOptions, urlGeocoder]) => {
    IDEE.config.baseLayer = [];
    window.mapjs = IDEE.map({
      container: 'mapjs',
      controls: [],
      layers: [],
      center: [-667000, 4500000],
      zoom: 12,
    });
    window.mp = new IDEE.plugin.LocatorCC({
      collapsed: false,
      useProxy: false,
      byPlaceAddressPostal: { urlGeocoder },
      ...pluginOptions,
    });
    window.mapjs.addPlugin(window.mp);
  }, [options, GEOCODER]);
};

/**
 * Busca un texto en el Geocoder.
 * @param {import('@playwright/test').Page} page Página.
 * @param {String} text Texto buscado.
 */
const search = async (page, text) => {
  await page.fill(INPUT, text);
  await page.press(INPUT, 'Enter');
};

/**
 * Busca y selecciona uno de los lugares simulados.
 * @param {import('@playwright/test').Page} page Página.
 * @param {String} type Tipo del lugar en ENTITIES.
 */
const selectResult = async (page, type) => {
  await search(page, 'sierpes');
  await page.locator(RESULTS).filter({
    has: page.getByText(ENTITIES[type].name, { exact: true }),
  }).click();
};

/**
 * Pasa unas coordenadas de la proyección del mapa a longitud y latitud.
 * @param {import('@playwright/test').Page} page Página.
 * @param {Array<Number>} coordinate Coordenadas en la proyección del mapa.
 * @returns {Array<Number>} Longitud y latitud.
 */
const toLonLat = (page, coordinate) => page.evaluate((c) => ol.proj.toLonLat(c), coordinate);

/**
 * Pulsa en el centro del mapa.
 * @param {import('@playwright/test').Page} page Página.
 * @returns {Object} Punto pulsado, tal como lo recibe el plugin en el evento click del
 * mapa: coordinate en la proyección del mapa y lonLat en EPSG:4326.
 */
const clickMap = async (page) => {
  const box = await page.locator('#mapjs').boundingBox();
  await page.evaluate(() => {
    window.clickedCoord = new Promise((resolve) => {
      window.mapjs.once(IDEE.evt.CLICK, ({ coord }) => resolve(coord));
    });
  });
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  const coordinate = await page.evaluate(() => window.clickedCoord);
  return { coordinate, lonLat: await toLonLat(page, coordinate) };
};

/**
 * Centro del mapa, en longitud y latitud.
 * @param {import('@playwright/test').Page} page Página.
 * @returns {Array<Number>} Longitud y latitud.
 */
const center = async (page) => {
  const { x, y } = await page.evaluate(() => window.mapjs.getCenter());
  return toLonLat(page, [x, y]);
};

/**
 * Desplazamiento del popup sobre el marcador.
 * @param {import('@playwright/test').Page} page Página.
 * @returns {Array<Number>} Desplazamiento en píxeles.
 */
const popupOffset = (page) => page.evaluate(() => window.mapjs.getPopup().getImpl().getOffset());

/**
 * Objetos geográficos de una capa del mapa.
 * @param {import('@playwright/test').Page} page Página.
 * @param {String} name Nombre de la capa.
 * @returns {Number} Número de objetos geográficos, o -1 si no está la capa.
 */
const featureCount = (page, name) => page.evaluate((layerName) => {
  const layer = window.mapjs.getLayers().find((l) => l.name === layerName);
  return layer ? layer.getFeatures().length : -1;
}, name);

test('Test Plugin LocatorCC', async ({ page }) => {
  await addPlugin(page, {});

  const isAddedToMap = await page.evaluate(() => {
    return window.mapjs.getPlugins(window.mp.name).length === 1;
  });

  expect(isAddedToMap).toBe(true);
});

test.describe('LocatorCC en OpenLayers', () => {
  let errors;

  test.beforeEach(async ({ page }) => {
    errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
  });

  test('muestra solo las herramientas indicadas', async ({ page }) => {
    await mockGeocoder(page);
    await addPlugin(page, {
      byParcelCadastre: false,
    });

    await expect(page.locator('#m-locatorcc-ignsearch')).toHaveCount(1);
    await expect(page.locator('#m-locatorcc-xylocator')).toHaveCount(1);
    await expect(page.locator('#m-locatorcc-infocatastro')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('dibuja el portal seleccionado, centra el mapa y pone el popup sobre el marcador', async ({ page }) => {
    await mockGeocoder(page);
    await addPlugin(page, { byParcelCadastre: false, byCoordinates: false });
    await selectResult(page, 'address');

    await expect.poll(() => featureCount(page, 'searchresult'), WAIT).toBe(1);
    await expect.poll(async () => (await center(page))[0], WAIT).toBeCloseTo(-5.99488, 4);
    expect((await center(page))[1]).toBeCloseTo(37.392091, 4);
    await expect(page.locator('.m-popup')).toContainText('Calle Sierpes 10', WAIT);
    await expect(page.locator('.m-popup')).toContainText('Lat: 37.392091');
    expect(await popupOffset(page)).toEqual([0, -30]);
    expect(errors).toEqual([]);
  });

  test('dibuja líneas y polígonos y encuadra su extensión', async ({ page }) => {
    await mockGeocoder(page);
    await addPlugin(page, { byParcelCadastre: false, byCoordinates: false });

    await selectResult(page, 'street');
    await expect.poll(() => featureCount(page, 'searchresult'), WAIT).toBe(1);
    await expect.poll(async () => (await center(page))[1], WAIT).toBeCloseTo(37.3912, 3);
    expect((await center(page))[0]).toBeCloseTo(-5.9947, 3);

    await selectResult(page, 'municipality');
    await expect.poll(async () => (await center(page))[0], WAIT).toBeCloseTo(-5.975, 3);
    expect((await center(page))[1]).toBeCloseTo(37.39, 3);
    expect(await featureCount(page, 'searchresult')).toBe(1);
    expect(errors).toEqual([]);
  });

  test('localiza un código postal sin geometría por su longitud y latitud', async ({ page }) => {
    await mockGeocoder(page);
    await addPlugin(page, { byParcelCadastre: false, byCoordinates: false });
    await selectResult(page, 'postalCode');

    await expect.poll(() => featureCount(page, 'searchresult'), WAIT).toBe(1);
    await expect.poll(async () => (await center(page))[0], WAIT).toBeCloseTo(-5.98638, 4);
    expect((await center(page))[1]).toBeCloseTo(37.39426, 4);
    await expect(page.locator('.m-dialog')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('obtiene la dirección del punto pulsado (geocodificación inversa)', async ({ page }) => {
    const requests = await mockGeocoder(page);
    await addPlugin(page, { byParcelCadastre: false, byCoordinates: false });
    await page.click('#m-ignsearchlocatorcc-locate-button');
    const { lonLat } = await clickMap(page);

    await expect(page.locator('.m-popup')).toContainText('CALLE ALFALFA 8', WAIT);
    const params = requests['reverse-geocode'][0];
    expect(Number(params.get('lon'))).toBeCloseTo(lonLat[0], 5);
    expect(Number(params.get('lat'))).toBeCloseTo(lonLat[1], 5);
    expect(errors).toEqual([]);
  });

  test('localiza unas coordenadas en EPSG:25830 y lanza xylocatorcc:locationCentered', async ({ page }) => {
    await addPlugin(page, { zoom: 14, byParcelCadastre: false, byPlaceAddressPostal: false });
    const event = page.evaluate(() => new Promise((resolve) => {
      window.mp.on('xylocatorcc:locationCentered', (data) => resolve(data));
    }));
    await page.click('#m-locatorcc-xylocator');
    await page.selectOption('#m-xylocatorcc-srs', 'EPSG:25830');
    await page.fill('#m-xylocatorcc-x', '235000');
    await page.fill('#m-xylocatorcc-y', '4142000');
    await page.click('#m-xylocatorcc-locate');

    const data = await event;
    const expected = await page.evaluate(() => proj4('EPSG:25830', 'EPSG:4326', [235000, 4142000]));
    const lonLat = await toLonLat(page, data.center);
    expect(data.zoom).toBe(14);
    expect(lonLat[0]).toBeCloseTo(expected[0], 6);
    expect(lonLat[1]).toBeCloseTo(expected[1], 6);
    expect(await featureCount(page, 'coordinatexylocator')).toBe(1);
    expect(errors).toEqual([]);
  });

  test('localiza una parcela por polígono y parcela y lanza infocatastrocc:locationCentered', async ({ page }) => {
    const requests = await mockCatastro(page);
    await addPlugin(page, { zoom: 17, byCoordinates: false, byPlaceAddressPostal: false });
    const event = page.evaluate(() => new Promise((resolve) => {
      window.mp.on('infocatastrocc:locationCentered', (data) => resolve(data));
    }));
    await page.click('#m-locatorcc-infocatastro');
    await page.check('#m-infocatastrocc-radio-parcel');
    await page.selectOption('#m-infocatastrocc-province', '41');
    await expect(page.locator('#m-infocatastrocc-municipality option')).toHaveText([
      /.+/, 'AGUADULCE', 'ALCALA DE GUADAIRA',
    ]);
    await page.selectOption('#m-infocatastrocc-municipality', '4');
    await page.fill('#m-infocatastrocc-polygon', '1');
    await page.fill('#m-infocatastrocc-parcel', '1');
    await page.click('#m-infocatastrocc-search-parcel');

    const data = await event;
    expect(requests.ConsultaMunicipioCodigos.get('CodigoProvincia')).toBe('41');
    const dnppp = requests.Consulta_DNPPP_Codigos;
    expect(dnppp.get('CodigoProvincia')).toBe('41');
    expect(dnppp.get('CodigoMunicipio')).toBe('4');
    expect(dnppp.get('Poligono')).toBe('1');
    expect(dnppp.get('Parcela')).toBe('1');
    // La referencia de la parcela se localiza con la consulta de coordenadas
    expect(requests.Consulta_CPMRC.get('RC')).toBe(RC);
    expect(requests.Consulta_CPMRC.get('SRS')).toBe(SRS);
    expect(data.zoom).toBe(17);
    expect(data.center).toEqual([X, Y]);
    expect(errors).toEqual([]);
  });

  test('localiza una referencia catastral y lanza infocatastrocc:locationCentered', async ({ page }) => {
    const requests = await mockCatastro(page);
    await addPlugin(page, { zoom: 17, byCoordinates: false, byPlaceAddressPostal: false });
    const event = page.evaluate(() => new Promise((resolve) => {
      window.mp.on('infocatastrocc:locationCentered', (data) => resolve(data));
    }));
    await page.click('#m-locatorcc-infocatastro');
    await page.check('#m-infocatastrocc-radio-cadastre');
    await page.fill('#m-infocatastrocc-rc', RC);
    await page.click('#m-infocatastrocc-search-rc');

    const data = await event;
    expect(requests.Consulta_CPMRC.get('RC')).toBe(RC);
    expect(requests.Consulta_CPMRC.get('SRS')).toBe(SRS);
    expect(data.zoom).toBe(17);
    expect(data.center).toEqual([X, Y]);
    await expect(page.locator('.m-popup')).toContainText(DESCRIPTION);
    await expect(page.locator('.m-popup')).toContainText(`Lon: ${LON.toFixed(6)}`);
    await expect(page.locator('.m-popup')).toContainText(`Lat: ${LAT.toFixed(6)}`);
    expect(await popupOffset(page)).toEqual([0, -30]);
    expect(errors).toEqual([]);
  });

  test('consulta la referencia catastral del punto pulsado', async ({ page }) => {
    const requests = await mockCatastro(page);
    await addPlugin(page, { byCoordinates: false, byPlaceAddressPostal: false });
    await page.click('#m-locatorcc-infocatastro');
    await page.check('#m-infocatastrocc-radio-cadastre');
    await page.click('#m-infocatastrocc-consult-rc');
    const { coordinate } = await clickMap(page);

    await expect(page.locator('.m-popup')).toContainText(RC, WAIT);
    await expect(page.locator('.m-popup')).toContainText(DESCRIPTION);
    const rccoor = requests.Consulta_RCCOOR;
    expect(rccoor.get('SRS')).toBe(SRS);
    expect(Number(rccoor.get('Coordenada_X'))).toBeCloseTo(coordinate[0], 5);
    expect(Number(rccoor.get('Coordenada_Y'))).toBeCloseTo(coordinate[1], 5);
    expect(errors).toEqual([]);
  });

  test('al eliminar el plugin quita sus capas y no quedan errores', async ({ page }) => {
    await mockGeocoder(page);
    await addPlugin(page, { byParcelCadastre: false, byCoordinates: false });
    await selectResult(page, 'address');
    await expect.poll(() => featureCount(page, 'searchresult'), WAIT).toBe(1);

    await page.evaluate(() => window.mapjs.removePlugins(window.mp));
    await expect(page.locator('#m-locatorcc-ignsearch')).toHaveCount(0);
    await expect.poll(() => featureCount(page, 'searchresult'), WAIT).toBe(-1);
    await page.waitForTimeout(500);
    expect(errors).toEqual([]);
  });

  // La lógica de la búsqueda y de Catastro es de la fachada: se prueba solo en 2D

  test('envía al servicio los tipos y los 5 filtros territoriales combinados', async ({ page }) => {
    const requests = await mockGeocoder(page);
    await addPlugin(page, {
      byParcelCadastre: false,
      byCoordinates: false,
      byPlaceAddressPostal: {
        urlGeocoder: GEOCODER,
        maxResults: 20,
        process: 'street,address',
        ...FILTERS,
      },
    });
    await search(page, 'sierpes');

    // Se muestran todos los candidatos del servicio, sin filtrar ni reordenar en el cliente
    await expect(page.locator(RESULTS)).toHaveCount(CANDIDATES.length);
    await expect(page.locator(`${RESULTS} .m-ignsearchlocatorcc-result-name`))
      .toHaveText(CANDIDATES.map(({ name }) => name));

    expect(requests.candidates).toHaveLength(1);
    const params = requests.candidates[0];
    expect(params.get('q')).toBe('sierpes');
    expect(params.get('limit')).toBe('20');
    expect(params.get('process')).toBe('street,address');
    Object.entries(FILTERS).forEach(([key, value]) => {
      expect(params.get(key)).toBe(value);
    });
    expect(errors).toEqual([]);
  });

  test('muestra los filtros de las opciones ya seleccionados en el panel', async ({ page }) => {
    await mockGeocoder(page);
    await addPlugin(page, {
      byParcelCadastre: false,
      byCoordinates: false,
      byPlaceAddressPostal: {
        urlGeocoder: GEOCODER,
        process: 'street',
        ...FILTERS,
      },
    });

    await expect(page.locator('#m-ignsearchlocatorcc-autonomousCommunityCode')).toHaveValue('01');
    await expect(page.locator('#m-ignsearchlocatorcc-provinceCode')).toHaveValue('41');
    await expect(page.locator('#m-ignsearchlocatorcc-municipalityCode')).toHaveValue('41091');
    await expect(page.locator('#m-ignsearchlocatorcc-localityId')).toHaveValue('100020164');
    await expect(page.locator('#m-ignsearchlocatorcc-postalCode')).toHaveValue('41003');
    await expect(page.locator('#m-ignsearchlocatorcc-type-street')).toBeChecked();
    await expect(page.locator('#m-ignsearchlocatorcc-type-address')).not.toBeChecked();
    expect(errors).toEqual([]);
  });

  test('al cambiar la provincia se quitan los niveles inferiores de la búsqueda', async ({ page }) => {
    const requests = await mockGeocoder(page);
    await addPlugin(page, {
      byParcelCadastre: false,
      byCoordinates: false,
      byPlaceAddressPostal: {
        urlGeocoder: GEOCODER,
        autonomousCommunityCode: '01',
        provinceCode: '41',
        municipalityCode: '41091',
        localityId: '100020164',
      },
    });
    await expect(page.locator('#m-ignsearchlocatorcc-localityId')).toHaveValue('100020164');
    await page.fill(INPUT, 'sierpes');
    await page.click('[aria-controls="m-ignsearchlocatorcc-territory"]');
    await page.selectOption('#m-ignsearchlocatorcc-provinceCode', '29');
    await expect(page.locator(RESULTS)).toHaveCount(CANDIDATES.length);

    const params = requests.candidates[requests.candidates.length - 1];
    expect(params.get('autonomousCommunityCode')).toBe('01');
    expect(params.get('provinceCode')).toBe('29');
    expect(params.has('municipalityCode')).toBe(false);
    expect(params.has('localityId')).toBe(false);
    await expect(page.locator('#m-ignsearchlocatorcc-municipalityCode')).toHaveValue('');
    await expect(page.locator('#m-ignsearchlocatorcc-localityId')).toBeDisabled();
    expect(errors).toEqual([]);
  });

  test('sin candidatos (404) muestra que no hay resultados', async ({ page }) => {
    await mockGeocoder(page, 404);
    await addPlugin(page, {
      byParcelCadastre: false,
      byCoordinates: false,
      byPlaceAddressPostal: {
        urlGeocoder: GEOCODER,
        provinceCode: '28',
        municipalityCode: '41091',
      },
    });
    await search(page, 'sierpes');

    await expect(page.locator(NO_RESULTS)).toBeVisible();
    await expect(page.locator(RESULTS)).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('getAPIRest incluye los tipos y los filtros territoriales', async ({ page }) => {
    await mockGeocoder(page);
    const byPlaceAddressPostal = {
      urlGeocoder: GEOCODER,
      process: 'street,address',
      ...FILTERS,
    };
    await addPlugin(page, {
      position: 'left',
      byPlaceAddressPostal,
    });

    const options = await page.evaluate(() => {
      const params = window.mp.getAPIRest().replace(`${window.mp.name}=`, '');
      const value = params.split(';').find((param) => param.startsWith('byPlaceAddressPostal='));
      return {
        position: params.split(';').find((param) => param.startsWith('position=')),
        byPlaceAddressPostal: IDEE.utils.decodeBase64(value.replace('byPlaceAddressPostal=base64~', '')),
      };
    });

    expect(options.position).toBe('position=left');
    expect(options.byPlaceAddressPostal).toEqual(byPlaceAddressPostal);
    expect(errors).toEqual([]);
  });

  test('muestra el mensaje de Catastro si la referencia catastral no existe', async ({ page }) => {
    await mockCatastro(page, { Consulta_CPMRC: CATASTRO_ERROR });
    await addPlugin(page, { byCoordinates: false, byPlaceAddressPostal: false });
    await page.click('#m-locatorcc-infocatastro');
    await page.check('#m-infocatastrocc-radio-cadastre');
    await page.fill('#m-infocatastrocc-rc', '0000000AA0000A');
    await page.click('#m-infocatastrocc-search-rc');

    await expect(page.getByText('LA REFERENCIA CATASTRAL NO EXISTE')).toBeVisible();
    await expect(page.locator('.m-popup')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});
