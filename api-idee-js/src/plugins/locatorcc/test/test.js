import LocatorCC from 'facade/locatorcc';

window.IDEE.plugin.LocatorCC = LocatorCC;

IDEE.language.setLang('es');
// IDEE.language.setLang('en');

const is3D = IDEE.impl.Map.prototype.getImplementation() === 'cesium';

let map = IDEE.map({
  container: 'mapjs',
  zoom: 5,
  ...(is3D
    ? { maxZoom: 20, minZoom: 4, center: [-4.1957, 39.43] }
    : { maxZoom: 20, minZoom: 4, center: [-467062.8225, 4783459.6216] }),
  controls: ['implementationswitcher'],
});
window.map = map;

let plugin = new LocatorCC({
  position: 'right',
  // position: 'left',
  collapsed: false,
  // collapsed: true,
  // pointStyle: 'pinMorado',
  // pointStyle: 'pinRojo',
  byPlaceAddressPostal: {
    // process: 'street, address',
    // process: 'street,portal',
    // autonomousCommunityCode: '01',
    // provinceCode: '41',
    // municipalityCode: '41091',
    // localityId: '100014433',
    // postalCode: '41003',
    // resultVisibility: false,
    // reverse: false,
    // requestStreet: 'https://cnig-geoloc.desarrollo.guadaltel.es/geocoder/api/v1/geocoder/find?type=province&id=41',
    // requestStreet: 'https://cnig-geoloc.desarrollo.guadaltel.es/geocoder/api/v1/geocoder/find?type=address^id=01.41.MUN_410910599845',
    // requestStreet: 'https://www.cartociudad.es/geocoder/api/geocoder/findJsonp?q=Sevilla&type=provincia&id=41',
    // geocoderCoords: [-5.99115, 37.39617],
  },
  // byPlaceAddresPostal: false,
  // byParcelCadastre: false,
  byParcelCadastre: {
    // CMC_url: 'https://noexiste.es',
  },
  byCoordinates: true,
  // byCoordinates: false,
  // byCoordinates: {
  //   projections: [
  //     { title: 'UTM 30N', code: 'EPSG:25830', units: 'm' },
  //   ],
  //   help: 'https://epsg.io',
  // },
});
map.addPlugin(plugin);
window.plugin = plugin;

window.addEventListener('idee:implementationchange', ({ detail }) => {
  map = detail.map;
  window.map = map;
  plugin = map.getPlugins().find((p) => p.name === 'locatorcc') || null;
  window.plugin = plugin;
});
