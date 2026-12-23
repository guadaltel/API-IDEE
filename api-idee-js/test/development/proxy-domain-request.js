// Prueba manual del proxy con lista blanca y del aviso de dominio no permitido.
// Los dominios se lanzan con mapjs.addWMS(...), desde la consola.
import { map as Mmap, proxy } from 'IDEE/api-idee';

const PROXY_BASE = 'http://localhost:8080/api-idee';

window.IDEE.config('PROXY_URL', `${PROXY_BASE}/api/proxy`);
window.IDEE.config('PROXY_POST_URL', `${PROXY_BASE}/proxyPost`);
window.IDEE.config('DOMAIN_REQUEST', true);
window.IDEE.config('API_IDEE_URL', `${PROXY_BASE}/`);
proxy(true);

window.mapjs = Mmap({ container: 'map' });
