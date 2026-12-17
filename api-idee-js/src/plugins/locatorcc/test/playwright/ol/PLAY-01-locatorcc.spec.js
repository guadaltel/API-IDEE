// eslint-disable-next-line import/no-extraneous-dependencies
import { test, expect } from '@playwright/test';

const PAGE = '/src/plugins/locatorcc/test/playwright/ol/locatorcc-ol.html';
// URL del REST Geocoder de desarrollo: cambiarla por la de producción cuando se conozca
const GEOCODER = 'https://cnig-geoloc.desarrollo.guadaltel.es/geocoder/api/v1/geocoder';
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
const CANDIDATES = [
  { id: '1', type: 'street', name: 'Calle Feria, Sevilla' },
  { id: '2', type: 'address', name: 'Calle Feria 10, Sevilla' },
  { id: '3', type: 'street', name: 'Avenida de la Feria, Sevilla' },
];
const REVERSE = {
  id: '01.41.MUN_410910466675',
  type: 'address',
  name: 'CALLE ALFALFA 8, Sevilla',
  municipality: 'Sevilla',
  province: 'Sevilla',
  geom: 'POINT(-5.99000440941561 37.3899698032415)',
};

// Respuestas simuladas de los servicios de Catastro, de la parcela 1 del polígono 1 de
// Alcalá de Guadaíra (Sevilla), referencia catastral 41004A00100001
const OVC_URL = 'https://ovc.catastro.meh.es/ovcservweb/OVCSWLocalizacionRC';
const RC = '41004A00100001';
const X = -661559.216140596;
const Y = 4490339.4807636;
const DESCRIPTION = 'Polígono 1 Parcela 1 PALMETE. ALCALA DE GUADAIRA (SEVILLA)';
const XML = '<?xml version="1.0" encoding="utf-8"?>';
const NS = 'xmlns="http://www.catastro.meh.es/"';
const COORD = `<coord><pc><pc1>41004A0</pc1><pc2>0100001</pc2></pc>
  <geo><xcen>${X}</xcen><ycen>${Y}</ycen><srs>EPSG:3857</srs></geo><ldt>${DESCRIPTION}</ldt></coord>`;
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
 * Simula el servicio Geocoder y guarda los parámetros de cada petición a candidates.
 * @param {import('@playwright/test').Page} page Página.
 * @param {Number} [status] Código de respuesta de candidates.
 * @returns {Array<URLSearchParams>} Parámetros de las peticiones a candidates.
 */
const mockGeocoder = async (page, status = 200) => {
  const requests = [];
  await page.route(`${GEOCODER}/**`, (route) => {
    const url = new URL(route.request().url());
    const operation = url.pathname.split('/').pop();
    if (operation === 'candidates') {
      requests.push(url.searchParams);
      return status === 200
        ? route.fulfill({ headers: CORS, json: { data: CANDIDATES, meta: {} } })
        : route.fulfill({ status, headers: CORS, json: { status, title: 'Not Found' } });
    }
    if (operation === 'reverse-geocode') {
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
 * Abre el mapa y añade el plugin con las opciones indicadas.
 * @param {import('@playwright/test').Page} page Página.
 * @param {Object} options Opciones del plugin.
 */
const addPlugin = async (page, options) => {
  await page.goto(PAGE, { waitUntil: 'domcontentloaded' });
  await page.evaluate((pluginOptions) => {
    IDEE.config.baseLayer = [];
    window.mapjs = IDEE.map({
      container: 'mapjs',
      controls: [],
      layers: [],
      center: [-667000, 4500000],
      zoom: 6,
    });
    window.mp = new IDEE.plugin.LocatorCC(pluginOptions);
    window.mapjs.addPlugin(window.mp);
  }, options);
};

const search = async (page, text) => {
  await page.fill(INPUT, text);
  await page.press(INPUT, 'Enter');
};

test('Test Plugin LocatorCC', async ({ page }) => {
  await addPlugin(page, {});

  const isAddedToMap = await page.evaluate(() => {
    return window.mapjs.getPlugins(window.mp.name).length === 1;
  });

  expect(isAddedToMap).toBe(true);
});

test('Muestra solo las herramientas indicadas', async ({ page }) => {
  await mockGeocoder(page);
  await addPlugin(page, {
    collapsed: false,
    useProxy: false,
    byParcelCadastre: false,
    byPlaceAddressPostal: { urlGeocoder: GEOCODER },
  });

  await expect(page.locator('#m-locatorcc-ignsearch')).toHaveCount(1);
  await expect(page.locator('#m-locatorcc-xylocator')).toHaveCount(1);
  await expect(page.locator('#m-locatorcc-infocatastro')).toHaveCount(0);
});

test('Envía al servicio los tipos y los 5 filtros territoriales combinados', async ({ page }) => {
  const requests = await mockGeocoder(page);
  await addPlugin(page, {
    collapsed: false,
    useProxy: false,
    byParcelCadastre: false,
    byCoordinates: false,
    byPlaceAddressPostal: {
      urlGeocoder: GEOCODER,
      maxResults: 20,
      process: 'street,address',
      ...FILTERS,
    },
  });
  await search(page, 'feria');

  // Se muestran todos los candidatos del REST, sin filtrar ni reordenar en el cliente
  await expect(page.locator(RESULTS)).toHaveCount(CANDIDATES.length);
  await expect(page.locator(`${RESULTS} .m-ignsearchlocatorcc-result-name`))
    .toHaveText(CANDIDATES.map(({ name }) => name));

  expect(requests).toHaveLength(1);
  const params = requests[0];
  expect(params.get('q')).toBe('feria');
  expect(params.get('limit')).toBe('20');
  expect(params.get('process')).toBe('street,address');
  Object.entries(FILTERS).forEach(([key, value]) => {
    expect(params.get(key)).toBe(value);
  });
});

test('Muestra los filtros de las opciones ya seleccionados en el panel', async ({ page }) => {
  await mockGeocoder(page);
  await addPlugin(page, {
    collapsed: false,
    useProxy: false,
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
});

test('Al cambiar la provincia se quitan los niveles inferiores de la búsqueda', async ({ page }) => {
  const requests = await mockGeocoder(page);
  await addPlugin(page, {
    collapsed: false,
    useProxy: false,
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
  await page.fill(INPUT, 'feria');
  await page.click('[aria-controls="m-ignsearchlocatorcc-territory"]');
  await page.selectOption('#m-ignsearchlocatorcc-provinceCode', '29');
  await expect(page.locator(RESULTS)).toHaveCount(CANDIDATES.length);

  const params = requests[requests.length - 1];
  expect(params.get('autonomousCommunityCode')).toBe('01');
  expect(params.get('provinceCode')).toBe('29');
  expect(params.has('municipalityCode')).toBe(false);
  expect(params.has('localityId')).toBe(false);
  await expect(page.locator('#m-ignsearchlocatorcc-municipalityCode')).toHaveValue('');
  await expect(page.locator('#m-ignsearchlocatorcc-localityId')).toBeDisabled();
});

test('Sin candidatos (404) muestra que no hay resultados', async ({ page }) => {
  await mockGeocoder(page, 404);
  await addPlugin(page, {
    collapsed: false,
    useProxy: false,
    byParcelCadastre: false,
    byCoordinates: false,
    byPlaceAddressPostal: {
      urlGeocoder: GEOCODER,
      provinceCode: '28',
      municipalityCode: '41091',
    },
  });
  await search(page, 'feria');

  await expect(page.locator(NO_RESULTS)).toBeVisible();
  await expect(page.locator(RESULTS)).toHaveCount(0);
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
});

test('Obtiene la dirección de un punto del mapa (geocodificación inversa)', async ({ page }) => {
  await mockGeocoder(page);
  await addPlugin(page, {
    collapsed: false,
    useProxy: false,
    byParcelCadastre: false,
    byCoordinates: false,
    byPlaceAddressPostal: { urlGeocoder: GEOCODER },
  });
  await page.click('#m-ignsearchlocatorcc-locate-button');
  const reverse = page.waitForRequest((req) => req.url().startsWith(`${GEOCODER}/reverse-geocode?`));
  const map = await page.locator('#mapjs').boundingBox();
  const pixel = [Math.round(map.width / 2), Math.round(map.height / 2)];
  // Longitud y latitud del punto pulsado, antes de que el popup pueda mover el mapa
  const lonLat = await page.evaluate((px) => {
    return ol.proj.toLonLat(window.mapjs.getMapImpl().getCoordinateFromPixel(px));
  }, pixel);
  await page.mouse.click(map.x + pixel[0], map.y + pixel[1]);

  const params = new URL((await reverse).url()).searchParams;
  expect(Number(params.get('lon'))).toBeCloseTo(lonLat[0], 5);
  expect(Number(params.get('lat'))).toBeCloseTo(lonLat[1], 5);
  await expect(page.locator('.m-popup')).toContainText('CALLE ALFALFA 8');
});

test('Localiza unas coordenadas y lanza xylocatorcc:locationCentered', async ({ page }) => {
  await addPlugin(page, {
    collapsed: false,
    zoom: 14,
    byParcelCadastre: false,
    byPlaceAddressPostal: false,
  });
  const event = page.evaluate(() => new Promise((resolve) => {
    window.mp.on('xylocatorcc:locationCentered', (data) => resolve(data));
  }));
  await page.click('#m-locatorcc-xylocator');
  await page.selectOption('#m-xylocatorcc-srs', { index: 1 });
  await page.fill('#m-xylocatorcc-lon', '-5.98');
  await page.fill('#m-xylocatorcc-lat', '37.39');
  await page.click('#m-xylocatorcc-locate');

  const data = await event;
  expect(data.zoom).toBe(14);
  const lonLat = await page.evaluate((center) => ol.proj.toLonLat(center), data.center);
  expect(lonLat[0]).toBeCloseTo(-5.98, 5);
  expect(lonLat[1]).toBeCloseTo(37.39, 5);
});

test('Localiza una parcela por polígono y parcela y lanza infocatastrocc:locationCentered', async ({ page }) => {
  const requests = await mockCatastro(page);
  await addPlugin(page, {
    collapsed: false, zoom: 17, byCoordinates: false, byPlaceAddressPostal: false,
  });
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
  expect(requests.Consulta_CPMRC.get('SRS')).toBe('EPSG:3857');
  expect(data.zoom).toBe(17);
  expect(data.center[0]).toBeCloseTo(X, 3);
  expect(data.center[1]).toBeCloseTo(Y, 3);
});

test('Localiza una referencia catastral y lanza infocatastrocc:locationCentered', async ({ page }) => {
  const requests = await mockCatastro(page);
  await addPlugin(page, {
    collapsed: false, zoom: 17, byCoordinates: false, byPlaceAddressPostal: false,
  });
  const event = page.evaluate(() => new Promise((resolve) => {
    window.mp.on('infocatastrocc:locationCentered', (data) => resolve(data));
  }));
  await page.click('#m-locatorcc-infocatastro');
  await page.check('#m-infocatastrocc-radio-cadastre');
  await page.fill('#m-infocatastrocc-rc', RC);
  await page.click('#m-infocatastrocc-search-rc');

  const data = await event;
  expect(requests.Consulta_CPMRC.get('RC')).toBe(RC);
  expect(requests.Consulta_CPMRC.get('SRS')).toBe('EPSG:3857');
  expect(data.zoom).toBe(17);
  expect(data.center[0]).toBeCloseTo(X, 3);
  expect(data.center[1]).toBeCloseTo(Y, 3);
  await expect(page.locator('.m-popup')).toContainText(DESCRIPTION);
});

test('Muestra el mensaje de Catastro si la referencia catastral no existe', async ({ page }) => {
  await mockCatastro(page, { Consulta_CPMRC: CATASTRO_ERROR });
  await addPlugin(page, {
    collapsed: false, byCoordinates: false, byPlaceAddressPostal: false,
  });
  await page.click('#m-locatorcc-infocatastro');
  await page.check('#m-infocatastrocc-radio-cadastre');
  await page.fill('#m-infocatastrocc-rc', '0000000AA0000A');
  await page.click('#m-infocatastrocc-search-rc');

  await expect(page.getByText('LA REFERENCIA CATASTRAL NO EXISTE')).toBeVisible();
  await expect(page.locator('.m-popup')).toHaveCount(0);
});

test('Consulta la referencia catastral de un punto del mapa', async ({ page }) => {
  const requests = await mockCatastro(page);
  await addPlugin(page, {
    collapsed: false, byCoordinates: false, byPlaceAddressPostal: false,
  });
  await page.click('#m-locatorcc-infocatastro');
  await page.check('#m-infocatastrocc-radio-cadastre');
  await page.click('#m-infocatastrocc-consult-rc');
  const map = await page.locator('#mapjs').boundingBox();
  const pixel = [Math.round(map.width / 2), Math.round(map.height / 2)];
  // Coordenadas del punto pulsado, antes de que el popup pueda mover el mapa
  const coord = await page.evaluate((px) => {
    return window.mapjs.getMapImpl().getCoordinateFromPixel(px);
  }, pixel);
  await page.mouse.click(map.x + pixel[0], map.y + pixel[1]);

  await expect(page.locator('.m-popup')).toContainText(RC);
  await expect(page.locator('.m-popup')).toContainText(DESCRIPTION);
  const rccoor = requests.Consulta_RCCOOR;
  expect(rccoor.get('SRS')).toBe('EPSG:3857');
  expect(Number(rccoor.get('Coordenada_X'))).toBeCloseTo(coord[0], 0);
  expect(Number(rccoor.get('Coordenada_Y'))).toBeCloseTo(coord[1], 0);
});
