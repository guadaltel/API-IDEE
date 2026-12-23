/**
 * Este modulo ofrece al usuario solicitar por correo la inclusion de los dominios
 * que el proxy ha rechazado por no estar en su lista blanca.
 * @module IDEE/domainrequest
 */
import * as Dialog from '../dialog';
import * as Toast from '../toast';
import { getValue } from '../i18n/language';
import { post } from './Remote';

/**
 * Rechazo de dominio con el formato de error del proxy: mensaje JSONP, XML del servlet
 * (proxyPost) o JSON de api/proxy. No vale el mismo texto dentro del contenido de un servicio.
 */
const DOMAIN_NOT_ALLOWED = /(?:^|^<\?xml[^>]*><error><descripcion>Dominio no permitido \(|"message":")DOMAIN_NOT_ALLOWED:\s*([a-z0-9.-]+)/i;

/** Dominios ya avisados desde que se cargo la pagina (se reinicia al recargar). */
const notified = new Set();

/**
 * Dialogo de solicitud abierto. Los rechazos que llegan mientras sigue abierto se anaden
 * a su lista en lugar de abrir otro (por ejemplo, al cargar varias capas a la vez).
 */
let openDialog = null;

/**
 * Casilla (marcada) de un dominio para la lista del dialogo.
 * @param {String} domain Dominio rechazado.
 * @returns {HTMLElement} Etiqueta con la casilla.
 */
const checkboxFor = (domain) => {
  const label = document.createElement('label');
  label.style.overflowWrap = 'anywhere';
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.checked = true;
  input.value = domain;
  label.appendChild(input);
  label.appendChild(document.createTextNode(` ${domain}`));
  return label;
};

/**
 * Envia en un unico correo los dominios marcados en el dialogo y lo cierra.
 * Si no hay ninguno marcado no envia nada y el dialogo sigue abierto.
 * @param {HTMLElement} dialog Dialogo de solicitud.
 * @param {Object} texts Textos de domain_request.
 */
const send = (dialog, texts) => {
  const domains = Array.prototype.map.call(
    dialog.querySelectorAll('.m-domain-request-list input:checked'),
    (input) => input.value,
  );
  if (domains.length > 0) {
    const list = domains.join(', ');
    const comment = dialog.querySelector('.m-domain-request-comment').value;
    const formData = new FormData();
    // Sin mailto: el servidor lo envia al correo configurado (proxy.domain_request_email)
    formData.append('subject', `${texts.subject}: ${list}`);
    formData.append('body', `${texts.body_domain}: ${list}\n${texts.body_page}: ${window.location.href}\n\n${comment}`);
    // Sin proxy: es el propio servicio de api-idee
    post(`${IDEE.config.API_IDEE_URL}api/email`, formData, { useProxy: false })
      .then((response) => {
        const sent = JSON.parse(response.text).message.indexOf('Email enviado correctamente') > -1;
        Toast[sent ? 'success' : 'error'](sent ? texts.sent : texts.send_error);
      })
      .catch(() => Toast.error(texts.send_error));
    dialog.remove();
  }
};

/**
 * Si el texto es un rechazo de dominio del proxy, ofrece solicitarlo en un dialogo con la lista
 * de dominios rechazados (con casillas) y un comentario; al enviarlo, el servicio de correo de
 * api-idee manda una unica solicitud con los dominios marcados.
 * Si el dialogo ya esta abierto, el dominio se anade a su lista en lugar de abrir otro.
 * No hace nada si la solicitud no esta activada (DOMAIN_REQUEST).
 * El destinatario no lo envia el cliente: lo pone el servidor.
 *
 * @function
 * @param {String} text Respuesta o mensaje de error del proxy.
 * @returns {Boolean} true si el texto era un rechazo de dominio.
 * @api
 */
export const notifyDomainNotAllowed = (text) => {
  const found = DOMAIN_NOT_ALLOWED.exec(typeof text === 'string' ? text : '');
  if (found === null) {
    return false;
  }
  const domain = found[1].toLowerCase();
  const enabled = IDEE.config.DOMAIN_REQUEST === true || IDEE.config.DOMAIN_REQUEST === 'true';
  if (enabled && !notified.has(domain)) {
    notified.add(domain);
    // isConnected: false si el dialogo anterior ya se cerro (OK o envio)
    if (openDialog === null || !openDialog.isConnected) {
      const texts = getValue('domain_request');
      openDialog = Dialog.info(`<div style="width:100%"><p>${texts.dialog_message}</p>`
        + '<div class="m-domain-request-list" style="display:grid;'
        + 'grid-template-columns:repeat(3,minmax(0,1fr));gap:4px 16px;margin:8px 0 16px"></div>'
        + `<label>${texts.comment}<br><textarea class="m-domain-request-comment" rows="3" `
        + 'style="width:100%;box-sizing:border-box"></textarea></label></div>', texts.title, undefined, {
        actions: [{
          id: 'm-domain-request-send',
          label: texts.send,
          onClick: (e, dialog) => send(dialog, texts),
        }],
      });
    }
    openDialog.querySelector('.m-domain-request-list').appendChild(checkboxFor(domain));
  }
  return true;
};

/**
 * Este comentario no se verá, es necesario incluir
 * una exportación por defecto para que el compilador
 * muestre las funciones.
 * @api stable
 */
export default {};
