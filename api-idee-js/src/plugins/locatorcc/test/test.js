import LocatorCC from 'facade/locatorcc';

IDEE.language.setLang(window.localStorage.getItem('language') || 'es');

const map = IDEE.map({
  container: 'mapjs',
});
window.map = map;

let mp;

const createPlugin = (options) => {
  mp = new LocatorCC(options);
  window.mp = mp;
  map.addPlugin(mp);
};

const removePlugin = () => {
  if (mp) {
    map.removePlugins(mp);
    mp = null;
  }
};

const botonEliminar = document.getElementById('botonEliminar');
botonEliminar.addEventListener('click', () => { removePlugin(); });

const selectPosicion = document.getElementById('selectPosicion');
const selectCollapsed = document.getElementById('selectCollapsed');
const selectCollapsible = document.getElementById('selectCollapsible');
const inputOrder = document.getElementById('inputOrder');
const inputTooltip = document.getElementById('inputTooltip');
const inputZoom = document.getElementById('inputZoom');
const selectPointStyle = document.getElementById('selectPointStyle');
const inputPlace = document.getElementById('inputPlace');
const inputParcel = document.getElementById('inputParcel');
const inputCoordinates = document.getElementById('inputCoordinates');
const buttonAPI = document.getElementById('buttonAPI');

const getOptions = () => ({
  position: selectPosicion.value,
  collapsed: selectCollapsed.value === 'true',
  collapsible: selectCollapsible.value === 'true',
  order: Number(inputOrder.value),
  tooltip: inputTooltip.value,
  zoom: Number(inputZoom.value),
  pointStyle: selectPointStyle.value,
  // true, false o un objeto JSON
  byPlaceAddressPostal: JSON.parse(inputPlace.value),
  byParcelCadastre: JSON.parse(inputParcel.value),
  byCoordinates: JSON.parse(inputCoordinates.value),
});

const updatePlugin = () => {
  let options;
  try {
    options = getOptions();
  } catch (err) {
    IDEE.dialog.error(`Las herramientas deben ser true, false o un objeto JSON: ${err.message}`);
    return;
  }

  removePlugin();
  createPlugin(options);
};

[
  selectPosicion,
  selectCollapsed,
  selectCollapsible,
  inputOrder,
  inputTooltip,
  inputZoom,
  selectPointStyle,
  inputPlace,
  inputParcel,
  inputCoordinates,
].forEach((ctrl) => {
  ctrl.addEventListener('change', updatePlugin);
});

buttonAPI.addEventListener('click', () => {
  window.location.href = `${window.location.href.substring(0, window.location.href.indexOf('api-idee'))}api-idee/?${mp.getAPIRestBase64()}`;
});

updatePlugin();

try {
  map.addPlugin(new IDEE.plugin.Help({}));
} catch (err) {
  // Help puede fallar en algunos entornos sin afectar al plugin
}
