/**
* Empresa desarrolladora: GUADALTEL S.A.
*
* Autor: IGN
*
* Derechos de explotación propiedad de la Junta de Andalucía.
*
* Este programa es software libre: usted tiene derecho a redistribuirlo y/o modificarlo bajo los
* términos de la
*
* Licencia EUPL European Public License publicada por el organismo IDABC de la Comisión Europea, en
* su versión 1.0. o posteriores.
*
* Este programa se distribuye de buena fe, pero SIN NINGUNA GARANTÍA, incluso sin las presuntas
* garantías implícitas de USABILIDAD o ADECUACIÓN A PROPÓSITO CONCRETO. Para mas información
* consulte la Licencia EUPL European Public License.
*
* Usted recibe una copia de la Licencia EUPL European Public License junto con este programa, si
* por algún motivo no le es posible visualizarla, puede consultarla en la siguiente URL:
* http://ec.europa.eu/idabc/servlets/Doc?id=31099
*
* You should have received a copy of the EUPL European Public License along with this program. If
* not, see http://ec.europa.eu/idabc/servlets/Doc?id=31096
*
* Vous devez avoir reçu une copie de la EUPL European Public License avec ce programme. Si non,
* voir http://ec.europa.eu/idabc/servlets/Doc?id=30194
*
* Sie sollten eine Kopie der EUPL European Public License zusammen mit diesem Programm. Wenn nicht,
* finden Sie da http://ec.europa.eu/idabc/servlets/Doc?id=29919
*/
/******************************************************************
* Filename: ProxyRedirect.java Document Type: Java servlet Purpose: This servlet will write the
* body content of a request to a file. The file name is returned as the response. Set the output
* directory as servlet init-param in web.xml
*
* License: LGPL as per: http://www.gnu.org/copyleft/lesser.html $Id: ProxyRedirect.java 3650
* 2007-11-28 00:26:06Z rdewit $
*
* MAMP* Realizadas las modificaciones indicadas por el parche de la página para que funcione con el
* encoding UTF-8
* http://jira.codehaus.org/browse/MAP-547?page=com.atlassian.jira.plugin.system.issuetabpanels
* :all-tabpanel http://jira.codehaus.org/secure/attachment/35062/ProxyRedirect.patch Realizadas las
* modificaciones indicadas en la página para que funcione con redirecciones
* http://www.discursive.com/books/cjcook/reference/http-webdav-sect-handle-redirect.html
**************************************************************************/
package es.api_idee.proxy;

import java.util.concurrent.atomic.AtomicBoolean;
import java.util.MissingResourceException;
import java.util.ResourceBundle;
import java.io.ByteArrayOutputStream;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.PrintWriter;
import java.io.UnsupportedEncodingException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Enumeration;
import java.util.Map;
import java.util.regex.Pattern;
import java.net.URI;
import java.net.URLDecoder;
import java.util.List;
import java.net.HttpURLConnection;
import java.net.URL;

import javax.servlet.ServletConfig;
import javax.servlet.ServletContext;
import javax.servlet.ServletException;
import javax.servlet.ServletOutputStream;
import javax.servlet.http.HttpServlet;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;

import org.apache.commons.io.IOUtils;
import org.apache.http.Header;
import org.apache.http.HttpEntity;
import org.apache.http.HttpRequest;
import org.apache.http.HttpResponse;
import org.apache.http.HttpStatus;
import org.apache.http.ProtocolException;
import org.apache.http.auth.AuthScope;
import org.apache.http.auth.Credentials;
import org.apache.http.auth.UsernamePasswordCredentials;
import org.apache.http.client.CredentialsProvider;
import org.apache.http.client.HttpClient;
import org.apache.http.client.ResponseHandler;
import org.apache.http.client.config.RequestConfig;
import org.apache.http.client.methods.HttpGet;
import org.apache.http.client.methods.HttpPost;
import org.apache.http.entity.ByteArrayEntity;
import org.apache.http.entity.StringEntity;
import org.apache.http.impl.client.BasicCredentialsProvider;
import org.apache.http.impl.client.BasicResponseHandler;
import org.apache.http.impl.client.DefaultHttpRequestRetryHandler;
import org.apache.http.impl.client.DefaultRedirectStrategy;
import org.apache.http.impl.client.HttpClientBuilder;
import org.apache.http.protocol.HTTP;
import org.apache.http.protocol.HttpContext;
import org.apache.log4j.Logger;

// PATCH import org.apache.log4j.PropertyConfigurator;
@SuppressWarnings("serial")
// PATCH
public class ProxyRedirect extends HttpServlet {

  private final static Logger log = Logger.getLogger(ProxyRedirect.class);
  private static final Pattern GETINFO_PLAIN_REGEX = Pattern.compile(".*INFO_FORMAT=TEXT(\\/|\\%2F)PLAIN.*",
      Pattern.CASE_INSENSITIVE);
  private static final Pattern GETINFO_GML_REGEX = Pattern
      .compile(".*INFO_FORMAT=APPLICATION(\\/|%2F)VND\\.OGC\\.GML.*", Pattern.CASE_INSENSITIVE);
  private static final Pattern GETINFO_HTML_REGEX = Pattern.compile(".*INFO_FORMAT=TEXT(\\/|\\%2F)HTML.*",
      Pattern.CASE_INSENSITIVE);
  private static final String WWW_AUTHENTICATE = "WWW-Authenticate"; // PATH
  private static final String AUTHORIZATION = "Authorization"; // PATH
  public ServletContext context_ = null;
  private String errorType = "";
  private Integer numMaxRedirects = 5;

  /***************************************************************************
   * Initialize variables called when context is initialized
   ****************************************************************************/
  public void init(ServletConfig config) throws ServletException {
    super.init(config);
    context_ = config.getServletContext();
    log.info("proxysig.ProxyRedirect: context initialized to: " + context_.getServletContextName());
  }

  /***************************************************************************
   * Process the HTTP Get request
   ***************************************************************************/
  public void doGet(HttpServletRequest request, HttpServletResponse response) throws ServletException {
    String serverUrl = request.getParameter("url");
    // only used to set the response content type
    boolean isGeoprint = serverUrl.toLowerCase().contains("apiideeop=geoprint");
    boolean isGetCapabilities = serverUrl.toLowerCase().contains("getcapabilities");
    String strErrorMessage = "";
    serverUrl = normalizeUrl(serverUrl);
    if (!serverUrl.equals("ERROR")) {
      String url = serverUrl;

      HttpClient client = HttpClientBuilder.create().setRedirectStrategy(new SafeRedirectStrategy()).build();
      HttpGet httpget = null;

      try {
        httpget = new HttpGet(url);
        httpget.setConfig(RequestConfig.custom().setMaxRedirects(numMaxRedirects).build());

        HttpResponse httpResponse = client.execute(httpget);

        if (httpResponse.getStatusLine().getStatusCode() == HttpStatus.SC_OK) {
          // PATH_SECURITY_PROXY - AG
          Header[] respHeaders = httpResponse.getAllHeaders();
          int compSize = (int) httpResponse.getEntity().getContentLength();
          ArrayList<Header> headerList = new ArrayList<Header>(Arrays.asList(respHeaders));
          String headersString = headerList.toString();
          boolean checkedContent = checkContent(headersString, compSize, serverUrl);
          // FIN_PATH_SECURITY_PROXY
          if (checkedContent) {
            if (request.getProtocol().compareTo("HTTP/1.0") == 0) {
              response.setHeader("Pragma", "no-cache");
            } else if (request.getProtocol().compareTo("HTTP/1.1") == 0) {
              response.setHeader("Cache-Control", "no-cache");
            }
            response.setDateHeader("Expires", -1);
            // set content-type headers
            if (isGeoprint) {
              response.setContentType("application/json");
            } else if (isGetCapabilities) {
              response.setContentType("text/xml");
            }
            /*
             * checks if it has requested an getfeatureinfo to modify the response content
             * type.
             */
            String requesteredUrl = request.getParameter("url");
            if (GETINFO_PLAIN_REGEX.matcher(requesteredUrl).matches()) {
              response.setContentType("text/plain");
            } else if (GETINFO_GML_REGEX.matcher(requesteredUrl).matches()) {
              response.setContentType("application/gml+xml");
            } else if (GETINFO_HTML_REGEX.matcher(requesteredUrl).matches()) {
              response.setContentType("text/html");
            }
            InputStream st = httpResponse.getEntity().getContent();
            ServletOutputStream sos = response.getOutputStream();
            IOUtils.copy(st, sos);
          } else {
            strErrorMessage += errorType;
            log.error(strErrorMessage);
          }
        } else {
          strErrorMessage = "Unexpected failure: " + httpResponse.getStatusLine().toString();
          log.error(strErrorMessage);
        }
      } catch (Exception e) {
        log.error("Error al tratar el contenido de la peticion: " + e.getMessage(), e);
        if (isRedirectRejection(e)) {
          writeError(response, REDIRECT_NOT_ALLOWED);
        }
      } finally {
        if (httpget != null) {
          httpget.releaseConnection();
        }
      }
    } else {
      // String errorXML = strErrorMessage;
      String errorXML = "<?xml version=\"1.0\" encoding=\"UTF-8\"?><error><descripcion>" + urlErrorMessage() + "</descripcion></error>";
      response.setContentType("text/xml");
      try {
        PrintWriter out = response.getWriter();
        out.print(errorXML);
        response.flushBuffer();
      } catch (Exception e) {
        log.error(e);
      }
    }
  }

  /***************************************************************************
   * Process the HTTP Post request
   ***************************************************************************/
  public void doPost(HttpServletRequest request, HttpServletResponse response) throws ServletException {
    boolean checkedContent = false;
    boolean legend = false;
    String strErrorMessage = "";
    String serverUrl = request.getParameter("url");
    log.info("POST param serverUrl: " + serverUrl);
    if (serverUrl.startsWith("legend")) {
      serverUrl = serverUrl.replace("legend", "");
      serverUrl = serverUrl.replace("?", "&");
      serverUrl = serverUrl.replaceFirst("&", "?");
      legend = true;
    }

    serverUrl = normalizeUrl(serverUrl);
    if (!serverUrl.equals("ERROR")) {
      if (serverUrl.startsWith("http://") || serverUrl.startsWith("https://")) {
        if (!serverUrl.contains("/processes/")) {
          HttpPost httppost = null;
          try {
            String host = System.getProperty("https.proxyHost");
            HttpClientBuilder clientBuilder = HttpClientBuilder.create();
            clientBuilder.setRetryHandler(new DefaultHttpRequestRetryHandler(3, false));
            clientBuilder.setRedirectStrategy(new SafeRedirectStrategy());
            if (host != null) {
              Integer port = Integer.parseInt(System.getProperty("https.proxyPort"));
              clientBuilder.useSystemProperties();
              String user = System.getProperty("https.proxyUser");
              if (user != null) {
                Credentials credentials = new UsernamePasswordCredentials(user,
                    System.getProperty("https.proxyPassword"));
                AuthScope authScope = new AuthScope(host, port);
                CredentialsProvider credsProvider = new BasicCredentialsProvider();
                credsProvider.setCredentials(authScope, credentials);
                clientBuilder.setDefaultCredentialsProvider(credsProvider);
              }
            }
            HttpClient client = clientBuilder.build();
            httppost = new HttpPost(serverUrl);

            // PATH_apiideeDITA_SECURITY - AP
            // PATCH_TICKET_MJM-20112405-POST
            String authorizationValue = request.getHeader(AUTHORIZATION); // ADD_SECURITY_20091210
            if (authorizationValue == null) {
              String user = (String) request.getSession().getAttribute("user");
              String pass = (String) request.getSession().getAttribute("pass");
              if (user != null && pass != null) {
                String userAndPass = user + ":" + pass;
                String encodedLogin = new String(
                    org.apache.commons.codec.binary.Base64.encodeBase64(userAndPass.getBytes()));
                httppost.addHeader(AUTHORIZATION, "Basic " + encodedLogin);
              } else {
                String ticketParameter = request.getParameter("ticket");
                if (ticketParameter != null) {
                  ticketParameter = ticketParameter.trim();
                  if (!ticketParameter.isEmpty()) {
                    try {
                      httppost.addHeader("Authorization", "Bearer " + ticketParameter);
                    } catch (Exception e) {
                      log.info("-------------------------------------------");
                      log.info("EXCEPCTION THROWED BY PROXYREDIRECT CLASS");
                      log.info("METHOD: doPost");
                      log.info("TICKET VALUE: " + ticketParameter);
                      log.info("-------------------------------------------");
                    }
                  }
                }
              }
            } else {
              httppost.addHeader(AUTHORIZATION, authorizationValue);
            }
            // FIN_PATH_TICKET_MJM-20112405-POST
            // FIN_PATH_apiideeDITA_SECURITY - AP

            // Build POST entity
            String body = inputStreamAsString(request.getInputStream());
            HttpEntity bodyEntity = new ByteArrayEntity(body.getBytes("UTF-8"));
            httppost.setEntity(bodyEntity); // PATCH

            if (!legend)
              request.setCharacterEncoding("UTF-8");

            HttpResponse httpResponse = client.execute(httppost);

            // PATH_FOLLOW_REDIRECT_POST
            int j = 0;
            boolean redirectRejected = false;
            String redirectLocation;
            Header[] locationHeader = httpResponse.getHeaders("location");
            while (locationHeader.length != 0 && j < numMaxRedirects) {
              redirectLocation = locationHeader[0].getValue();
              try {
                // Una Location relativa se resuelve contra la URL de la peticion actual
                redirectLocation = httppost.getURI().resolve(redirectLocation.trim()).toString();
              } catch (IllegalArgumentException e) {
                // Se deja tal cual: rejection la rechazara
              }
              if (rejection(redirectLocation.trim()) != null) {
                log.warn("ProxyRedirect - Redirect rejected: " + withoutQuery(redirectLocation));
                redirectRejected = true;
                break;
              }
              StringEntity bodyEntityPost = new StringEntity(body);
              httppost.releaseConnection();
              httppost = new HttpPost(redirectLocation);
              // AGG 20110912 Añadidas cabeceras petición SOAP
              if (redirectLocation.toLowerCase().contains("wsdl")) {
                redirectLocation = serverUrl.replace("?wsdl", "");
                httppost.setHeader("SOAPAction", redirectLocation);
                httppost.setHeader("Content-type", "text/xml");
              }
              httppost.setEntity(bodyEntityPost);
              httpResponse = client.execute(httppost);
              locationHeader = httpResponse.getHeaders("location");
              j++;
            }
            log.info("Number of followed redirections: " + j);
            if (locationHeader.length != 0 && j == numMaxRedirects) {
              log.error("The maximum number of redirects (" + numMaxRedirects + ") is exceed.");
            }
            // FIN_PATH_FOLLOW_REDIRECT_POST
            if (log.isDebugEnabled()) {
              Header[] responseHeaders = httpResponse.getAllHeaders();
              for (int i = 0; i < responseHeaders.length; ++i) {
                String headerName = responseHeaders[i].getName();
                String headerValue = responseHeaders[i].getValue();
                log.debug("responseHeaders:" + headerName + "=" + headerValue);
              }
            }
            if (redirectRejected) {
              strErrorMessage = REDIRECT_NOT_ALLOWED;
            } else if (httpResponse.getStatusLine().getStatusCode() == HttpStatus.SC_OK) {
              // PATH_SECURITY_PROXY - AG
              final Header[] respHeaders = httpResponse.getAllHeaders();
              final ResponseHandler<String> handler = new BasicResponseHandler();
              final String responseBody = handler.handleResponse(httpResponse);
              final int compSize = responseBody.length();
              final ArrayList<Header> headerList = new ArrayList<Header>(Arrays.asList(respHeaders));
              final String headersString = headerList.toString();
              checkedContent = checkContent(headersString, compSize, serverUrl);
              // FIN_PATH_SECURITY_PROXY - AG
              if (checkedContent == true) {
                String requesteredUrl = request.getParameter("url");
                if (GETINFO_PLAIN_REGEX.matcher(requesteredUrl).matches()) {
                  response.setContentType("text/plain");
                } else if (GETINFO_GML_REGEX.matcher(requesteredUrl).matches()) {
                  response.setContentType("application/gml+xml");
                } else if (GETINFO_HTML_REGEX.matcher(requesteredUrl).matches()) {
                  response.setContentType("text/html");
                } else if (requesteredUrl.toLowerCase().contains("apiideeop=geosearch")
                    || requesteredUrl.toLowerCase().contains("apiideeop=geoprint")) {
                  response.setContentType("application/json");
                } else {
                  response.setContentType("text/xml");
                }
                if (legend) {
                  if (responseBody.contains("ServiceExceptionReport")
                      && serverUrl.contains("LegendGraphic")) {
                    response.sendRedirect("Componente/img/blank.gif");
                  } else {
                    response.setContentLength(responseBody.length());
                    final PrintWriter out = response.getWriter();
                    out.print(responseBody);
                    response.flushBuffer();
                  }
                } else {
                  // Patch_AGG 20112505 Prevents IE cache
                  if (request.getProtocol().compareTo("HTTP/1.0") == 0) {
                    response.setHeader("Pragma", "no-cache");
                  } else if (request.getProtocol().compareTo("HTTP/1.1") == 0) {
                    response.setHeader("Cache-Control", "no-cache");
                  }
                  response.setDateHeader("Expires", -1);
                  // END patch
                  // Copy response to output
                  final PrintWriter out = response.getWriter();
                  out.print(responseBody);
                  response.flushBuffer();
                }
              } else {
                strErrorMessage += errorType.toString();
                log.error(strErrorMessage);
              }
            } else if (httpResponse.getStatusLine().getStatusCode() == HttpStatus.SC_UNAUTHORIZED) {
              response.setStatus(HttpStatus.SC_UNAUTHORIZED);
              response.setHeader(WWW_AUTHENTICATE, httpResponse.getAllHeaders()[0].getName());
            } else {
              strErrorMessage = "Unexpected failure: " + httpResponse.getStatusLine().getStatusCode()
                  + "".concat(" ") + httppost.getEntity().getContent();
              log.error("Unexpected failure: " + httpResponse.getStatusLine().getStatusCode());
            }
            httppost.releaseConnection();
          } catch (Exception e) {
            log.error("Error al tratar el contenido de la peticion: " + e.getMessage(), e);
            if (isRedirectRejection(e)) {
              strErrorMessage = REDIRECT_NOT_ALLOWED;
            }
          } finally {
            httppost.releaseConnection();
          }
        } else {
          String outputBody;
          HttpClient client = null;
          HttpResponse pmResp = null;
          HttpPost pm = null;

          try {
            pm = new HttpPost(serverUrl);
            outputBody = inputStreamAsString(request.getInputStream());
            StringEntity requestEntity = new StringEntity(outputBody, "application/json", "UTF-8");
            pm.setEntity(requestEntity);
            pm.addHeader("Content-Type", "application/json");

            client = HttpClientBuilder.create().setRedirectStrategy(new SafeRedirectStrategy()).build();
            pmResp = client.execute(pm);
            int status = pmResp.getStatusLine().getStatusCode();
            if (status == HttpStatus.SC_OK) {
              response.setContentType("application/json");
              InputStream st = pmResp.getEntity().getContent();
              final ServletOutputStream sos = response.getOutputStream();
              IOUtils.copy(st, sos);
            } else if (status == HttpStatus.SC_UNAUTHORIZED) {
              response.setStatus(HttpStatus.SC_UNAUTHORIZED);
              Header wh = pmResp.getFirstHeader(WWW_AUTHENTICATE);
              if (wh != null) {
                response.addHeader(WWW_AUTHENTICATE, wh.getValue());
              }
            } else {
              String failBody = IOUtils.toString(pmResp.getEntity().getContent(), "UTF-8");
              strErrorMessage = "Unexpected failure: ".concat(pmResp.getStatusLine().toString())
                  .concat(" ").concat(failBody);
              log.error("Unexpected failure: " + pmResp.getStatusLine().toString());
            }
          } catch (IOException e) {
            log.error("Error al tratar el contenido de la peticion: " + e.getMessage(), e);
            if (isRedirectRejection(e)) {
              strErrorMessage = REDIRECT_NOT_ALLOWED;
            }
          } finally {
            if (pm != null) {
              pm.releaseConnection();
            }
          }
        }
      } else {
        strErrorMessage += "Only HTTP(S) protocol supported";
        log.error("Only HTTP(S) protocol supported");
        // throw new
        // ServletException("only HTTP(S) protocol supported");
      }
    }
    // There are errors.
    if (!strErrorMessage.equals("") || serverUrl.equals("ERROR")) {
      if (strErrorMessage.equals("")) {
        strErrorMessage = urlErrorMessage();
      }
      String errorXML = "<?xml version=\"1.0\" encoding=\"UTF-8\"?><error><descripcion>" + strErrorMessage
          + "</descripcion></error>";
      response.setContentType("text/xml");
      try {
        PrintWriter out = response.getWriter();
        out.print(errorXML);
        response.flushBuffer();
      } catch (Exception e) {
        log.error(e);
      }
    }
    log.info("-------- End POST method --------");
  }

  /***************************************************************************
   * inputStreamAsString
   **************************************************************************/
  public static String inputStreamAsString(InputStream stream) throws IOException {
    BufferedReader br = new BufferedReader(new InputStreamReader(stream));
    // BufferedReader br = new BufferedReader(new InputStreamReader(stream,
    // StandardCharsets.UTF_8));
    StringBuilder sb = new StringBuilder();
    String line = null;
    while ((line = br.readLine()) != null) {
      sb.append(line + "\n");
    }
    br.close();
    return sb.toString();
  }

  /*************************************************************************************
   * checkContentMethodPost - Check content's type and content's length for post
   * request
   *************************************************************************************/
  private boolean checkContent(String headersString, int compSize, String serverUrl) {
    boolean resp;
    serverUrl = serverUrl.toUpperCase();
    // Check content's type is xml
    headersString = headersString.toLowerCase();
    if (headersString.contains("content-type") && (headersString.contains("xml")
        || headersString.contains("image/png") || headersString.contains("gml")
        || headersString.contains("plain") || headersString.contains("html") || headersString.contains("json")
        || headersString.contains("wms_xml"))) {
      resp = true;
    } else if (serverUrl.contains("KML")) {
      // KML
      String[] tokens = serverUrl.split("\\&");
      int numTokens = tokens.length;
      if (numTokens == 1) {
        // Check if the beginning is http
        String protocol = serverUrl.toUpperCase().substring(0, 4);
        // Check if the ending is kml
        String extension = serverUrl.toUpperCase().substring(serverUrl.length() - 3, serverUrl.length());
        if (!protocol.equals("HTTP") || !extension.equals("KML")) {
          errorType = "Error en el parametro url de entrada";
          resp = false;
        } else {
          resp = true;
        }
      } else {
        errorType = "Error en el parametro url de entrada";
        resp = false;
      }
    } else {
      errorType = "Error en el contentType de la respuesta";
      resp = false;
    }
    return resp;
  }

  /** Codigo de rechazo de un dominio fuera de la lista. */
  private static final String DOMAIN_NOT_ALLOWED = "DOMAIN_NOT_ALLOWED";

  /** Motivo del rechazo de la url de este hilo; null si vale. */
  private static final ThreadLocal<String> REJECTION = new ThreadLocal<String>();

  /** Mensaje de error de la url rechazada. */
  private static String urlErrorMessage() {
    String reason = REJECTION.get();
    return reason != null && reason.startsWith(DOMAIN_NOT_ALLOWED) ? "Dominio no permitido (" + reason + ")"
        : "Error en el parametro url de entrada";
  }

  /** Quita el parametro apiideeop y comprueba la url; devuelve "ERROR" si no vale. */
  private String normalizeUrl(String serverUrl) {
    String url = serverUrl.replaceAll("(?i)\\&?\\??apiideeop=[a-z]+", "");
    String reason = rejection(url);
    REJECTION.set(reason);
    return reason == null ? url : "ERROR";
  }

  /** Motivo del rechazo de la url, o null si vale. Dominio fuera de la lista: "DOMAIN_NOT_ALLOWED: dominio" (el cliente lo usa para ofrecer solicitarlo). */
  private static String rejection(String url) {
    if (url == null || !url.matches("(?is)https?://.*")) {
      return "URL not valid";
    }
    if (isDangerousUrl(url)) {
      log.warn("Url rejected (dangerous keywords or IP/localhost): " + withoutQuery(url));
      return "URL not allowed";
    }
    if (isHostAllowed(url)) {
      return null;
    }
    log.warn("Url rejected (domain not allowed): " + withoutQuery(url));
    String host = hostOf(url);
    // si la lista no se pudo cargar no se ofrece solicitar el dominio
    return allowed != null && host != null && DOMAIN_FORMAT.matcher(host).matches() ? DOMAIN_NOT_ALLOWED + ": " + host
        : "URL not allowed";
  }

  /** Palabras peligrosas de Mapea e IPv4 tras "//". Una extension no cuenta si sigue una letra o digito (.shp, .aspx). */
  private static final Pattern DANGEROUS = Pattern.compile("localhost|wget|\\||%7c|`|%60|\\$\\(|%24%28"
      + "|\\.(?:sh|exe|bat|php|py|jar|run|pl|jsp|asp|bash)(?![\\p{L}\\p{Nd}])" + "|(?://|%2f)(?:\\d{1,3}\\.){3}\\d{1,3}");

  /** Host local, IPv6, o IP numerica o hexadecimal. */
  private static final Pattern LOCAL_OR_IP_HOST = Pattern
      .compile("\\[.*|localhost|.*\\.localhost|\\d+(?:\\.\\d+){0,3}|0x[0-9a-f]+(?:\\.(?:0x)?[0-9a-f]+){0,3}");

  /** Peligrosa si el host es local o IP, o tiene palabras peligrosas (tal cual o descodificada). */
  private static boolean isDangerousUrl(String url) {
    if (url == null) {
      return true;
    }
    String raw = url.toLowerCase();
    String decoded;
    try {
      decoded = URLDecoder.decode(raw.replace("+", "%2b"), "UTF-8").toLowerCase();
    } catch (IllegalArgumentException | UnsupportedEncodingException e) {
      decoded = raw;
    }
    for (String candidate : new String[] { raw, decoded }) {
      String host = hostOf(candidate);
      if (DANGEROUS.matcher(candidate).find() || (host != null && LOCAL_OR_IP_HOST.matcher(host).matches())) {
        return true;
      }
    }
    return false;
  }

  /** Host en minusculas, sin usuario ni puerto; null si no hay. */
  private static String hostOf(String url) {
    int schemeEnd = url.indexOf("://");
    if (schemeEnd < 0) {
      return null;
    }
    String authority = url.substring(schemeEnd + 3).split("[/?#\\\\]", 2)[0];
    authority = authority.substring(authority.lastIndexOf('@') + 1);
    return (authority.startsWith("[") ? authority : authority.split(":", 2)[0].replaceAll("\\.+$", "")).toLowerCase();
  }

  /** URL sin parametros, para el log. */
  private static String withoutQuery(String url) {
    return url == null ? "null" : url.split("\\?", 2)[0];
  }

  /** Mensaje de la excepcion de redireccion rechazada. */
  private static final String REDIRECT_REJECTED = "Redirect to a forbidden url";

  /** Comprueba cada destino de redireccion con rejection. */
  private static class SafeRedirectStrategy extends DefaultRedirectStrategy {
    @Override
    public URI getLocationURI(HttpRequest request, HttpResponse response, HttpContext context)
        throws ProtocolException {
      URI uri = super.getLocationURI(request, response, context);
      if (rejection(uri.toString().trim()) != null) {
        log.warn("Redirect rejected: " + withoutQuery(uri.toString()));
        throw new ProtocolException(REDIRECT_REJECTED);
      }
      return uri;
    }
  }

  /* Lista blanca: URL en proxy.allowed.domains.url, un dominio por linea; sin URL esta desactivada. */
  private static final String ALLOWED_URL;
  private static final long REFRESH_MILLIS = 10 * 60 * 1000L;
  private static final long RETRY_MILLIS = 60 * 1000L;
  private static final int TIMEOUT_MILLIS = 5000;
  private static final String[] NONE = new String[0];
  private static final int MAX_LIST_BYTES = 512 * 1024;
  private static final long MIN_RELOAD_MILLIS = 10 * 1000L;
  private static final Object LOCK = new Object();
  private static final AtomicBoolean REFRESHING = new AtomicBoolean(false);
  private static volatile long lastReload = 0L;

  /** Dominio valido: etiquetas separadas por puntos. */
  private static final Pattern DOMAIN_FORMAT = Pattern
      .compile("[a-z0-9]([a-z0-9-]*[a-z0-9])?(\\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+");

  /** Ultima lista cargada; null si nunca se pudo cargar. */
  private static volatile String[] allowed = null;
  private static volatile long nextRefresh = 0L;

  /** URL de la lista en configuration.properties; vacia si no esta. */
  static {
    String url;
    try {
      url = ResourceBundle.getBundle("configuration").getString("proxy.allowed.domains.url").trim();
    } catch (MissingResourceException e) {
      url = "";
    }
    if (url.contains("${")) {
      url = "";
    }
    if (url.isEmpty()) {
      log.warn("proxy.allowed.domains.url not set: domain whitelist DISABLED, any public domain is allowed");
    }
    ALLOWED_URL = url;
  }

  /** Dominio permitido o subdominio suyo (evilign.es no vale). */
  private static boolean isHostAllowed(String url) {
    String host = hostOf(url);
    if (host == null || host.isEmpty()) {
      return false;
    }
    if (ALLOWED_URL.isEmpty()) {
      return true;
    }
    for (String domain : allowedNow()) {
      if (host.equals(domain) || host.endsWith("." + domain)) {
        return true;
      }
    }
    return false;
  }

  /** Lista en memoria, renovada cada REFRESH_MILLIS; vacia (rechaza todo) si nunca cargo. */
  private static String[] allowedNow() {
    if (!ALLOWED_URL.isEmpty() && System.currentTimeMillis() >= nextRefresh) {
      if (allowed == null) {
        // sin lista: todos esperan a la primera carga
        synchronized (LOCK) {
          if (System.currentTimeMillis() >= nextRefresh) {
            refresh();
          }
        }
      } else if (REFRESHING.compareAndSet(false, true)) {
        // con lista: solo una peticion recarga; el resto sigue con la actual
        try {
          refresh();
        } finally {
          REFRESHING.set(false);
        }
      }
    }
    return allowed == null ? NONE : allowed;
  }

  /** Carga la lista (un dominio por linea, "#" comenta); si falla conserva la anterior. Devuelve true si cargo. */
  private static boolean refresh() {
    synchronized (LOCK) {
    return load();
    }
  }

  /** Descarga y analiza la lista (un dominio por linea, "#" comenta). */
  private static boolean load() {
    try {
      HttpURLConnection connection = (HttpURLConnection) new URL(ALLOWED_URL).openConnection();
      connection.setConnectTimeout(TIMEOUT_MILLIS);
      connection.setReadTimeout(TIMEOUT_MILLIS);
      connection.setInstanceFollowRedirects(false);
      String text;
      try {
        if (connection.getResponseCode() != HttpURLConnection.HTTP_OK) {
          throw new IOException("HTTP status " + connection.getResponseCode());
        }
        InputStream in = connection.getInputStream();
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buffer = new byte[8192];
        for (int read = in.read(buffer); read > 0; read = in.read(buffer)) {
          out.write(buffer, 0, read);
          if (out.size() > MAX_LIST_BYTES) {
            throw new IOException("list too large");
          }
        }
        text = out.toString("UTF-8").replace("\uFEFF", "");
      } finally {
        connection.disconnect();
      }
      List<String> domains = new ArrayList<String>();
      for (String line : text.split("\\r?\\n")) {
        for (String entry : line.split("#", 2)[0].toLowerCase().split("[\\s,\"\\[\\]]+")) {
          if (DOMAIN_FORMAT.matcher(entry).matches()) {
            domains.add(entry);
          } else if (!entry.isEmpty()) {
            log.warn("Invalid domain ignored: " + entry);
          }
        }
      }
      if (domains.isEmpty()) {
        throw new IOException("no valid allowed domains in the response");
      }
      allowed = domains.toArray(NONE);
    } catch (IOException | RuntimeException e) {
      nextRefresh = System.currentTimeMillis() + RETRY_MILLIS;
      log.warn("Could not load the domain whitelist (" + (allowed == null ? "ALL external urls will be rejected" : "keeping the last one")
          + "): " + withoutQuery(ALLOWED_URL) + " - " + e.getMessage());
      return false;
    }
    nextRefresh = System.currentTimeMillis() + REFRESH_MILLIS;
    log.info("Domain lists loaded: " + allowed.length + " allowed (" + withoutQuery(ALLOWED_URL) + ")");
    return true;
  }

  /** Fuerza la recarga de la lista; devuelve el resultado en JSON. */
  public static String reloadDomains() {
    if (ALLOWED_URL.isEmpty()) {
      return "{\"success\":true,\"allowed\":0}";
    }
    synchronized (LOCK) {
      if (System.currentTimeMillis() < lastReload + MIN_RELOAD_MILLIS) {
        return "{\"success\":false,\"message\":\"Recarga demasiado reciente; espere unos segundos\"}";
      }
      lastReload = System.currentTimeMillis();
    }
    log.info("Manual reload of the domain lists requested");
    return refresh() ? "{\"success\":true,\"allowed\":" + allowed.length + "}"
        : "{\"success\":false,\"message\":\"No se pudo recargar la lista blanca; se conserva la anterior\"}";
  }

  private static final String REDIRECT_NOT_ALLOWED = "Redirect not allowed";

  /** La excepcion es una redireccion rechazada. */
  private static boolean isRedirectRejection(Exception e) {
    return REDIRECT_REJECTED.equals(e.getMessage()) || (e.getCause() != null && REDIRECT_REJECTED.equals(e.getCause().getMessage()));
  }

  /** Escribe el error en XML. */
  private void writeError(HttpServletResponse response, String message) {
    String errorXML = "<?xml version=\"1.0\" encoding=\"UTF-8\"?><error><descripcion>" + message
        + "</descripcion></error>";
    response.setContentType("text/xml");
    try {
      PrintWriter out = response.getWriter();
      out.print(errorXML);
      response.flushBuffer();
    } catch (Exception e) {
      log.error(e);
    }
  }
}
