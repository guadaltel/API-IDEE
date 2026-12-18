/**
 * Este modulo ofrece al usuario solicitar por correo la inclusion de un dominio
 * que el proxy ha rechazado por no estar en su lista blanca.
 * @module IDEE/domainrequest
 */
import * as Dialog from '../dialog';
import * as Toast from '../toast';
import { getValue } from '../i18n/language';

/** Respuesta del proxy: "DOMAIN_NOT_ALLOWED: dominio" (tambien dentro del texto del servlet). */
const DOMAIN_NOT_ALLOWED = /DOMAIN_NOT_ALLOWED:\s*([a-z0-9.-]+)/i;

/** Dominios ya avisados en esta sesion: solo se avisa una vez por dominio. */
const notified = new Set();

/**
 * Si el texto es un rechazo de dominio del proxy, muestra un aviso (toast) con un enlace que abre
 * un formulario con comentario; al enviarlo, el servicio de correo de api-idee manda la solicitud.
 * No hace nada si no hay correo configurado (DOMAIN_REQUEST_EMAIL).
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
  const email = String(IDEE.config.DOMAIN_REQUEST_EMAIL || '').trim();
  if (email === '' || email.includes('${') || notified.has(domain)) {
    return true;
  }
  notified.add(domain);

  const texts = getValue('domain_request');
  const body = `${texts.body_domain}: ${domain}\n${texts.body_page}: ${window.location.href}\n\n`;
  Toast.info(`${texts.message.replace('{domain}', domain)}<br>`
    + `<a style="color:inherit;text-decoration:underline" href="#" data-domain-request="${domain}">`
    + `${texts.send}</a>`, undefined, 20000);

  const link = document.querySelector(`a[data-domain-request="${domain}"]`);
  if (link !== null) {
    link.addEventListener('click', (evt) => {
      evt.preventDefault();
      // el aviso se cierra con su boton (cancela su temporizador) para que no tape el formulario
      link.closest('.m-toast').querySelector('button.m-toast-button').click();
      Dialog.info(`<div style="width:100%"><p>${texts.dialog_message.replace('{domain}', domain)}</p>`
        + `<label>${texts.comment}<br><textarea class="m-domain-request-comment" rows="3" `
        + 'style="width:100%;box-sizing:border-box"></textarea></label></div>', texts.title, undefined, {
        actions: [{
          id: 'm-domain-request-send',
          label: texts.send,
          onClick: (e, dialog) => {
            const formData = new FormData();
            formData.append('subject', `${texts.subject}: ${domain}`);
            formData.append('mailto', email);
            formData.append('body', body + dialog.querySelector('.m-domain-request-comment').value);
            const xhr = new XMLHttpRequest();
            xhr.open('POST', `${IDEE.config.API_IDEE_URL}api/email`);
            xhr.onload = () => {
              let sent = false;
              try {
                sent = JSON.parse(xhr.responseText).message.indexOf('Email enviado correctamente') > -1;
              } catch (err) {
                // respuesta no valida: se trata como error
              }
              Toast[sent ? 'success' : 'error'](sent ? texts.sent : texts.send_error);
            };
            xhr.onerror = () => Toast.error(texts.send_error);
            xhr.send(formData);
            dialog.remove();
          },
        }],
      });
    });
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
