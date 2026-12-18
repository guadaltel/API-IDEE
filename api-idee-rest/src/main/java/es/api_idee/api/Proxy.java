package es.api_idee.api;

// Log4J
import org.apache.commons.logging.Log;
import org.apache.commons.logging.LogFactory;

import java.io.ByteArrayOutputStream;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.UnsupportedEncodingException;
import java.net.HttpURLConnection;
import java.net.URI;
import java.net.URL;
import java.net.URLDecoder;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.MissingResourceException;
import java.util.ResourceBundle;
import java.util.regex.Pattern;

import javax.servlet.ServletContext;
import javax.ws.rs.DefaultValue;
import javax.ws.rs.GET;
import javax.ws.rs.Path;
import javax.ws.rs.Produces;
import javax.ws.rs.QueryParam;
import javax.ws.rs.core.Response;
import javax.ws.rs.core.Response.Status;

import org.apache.commons.io.IOUtils;
import org.apache.http.Header;
import org.apache.http.HttpHost;
import org.apache.http.HttpStatus;
import org.apache.http.client.methods.CloseableHttpResponse;
import org.apache.http.client.methods.HttpGet;
import org.apache.http.client.config.RequestConfig;
import org.apache.http.impl.client.CloseableHttpClient;
import org.apache.http.impl.client.HttpClients;
import org.apache.http.client.CredentialsProvider;
import org.apache.http.client.HttpClient;
import org.apache.http.HttpException;
import org.apache.http.HttpRequest;
import org.apache.http.HttpResponse;
import org.apache.http.ProtocolException;
import org.apache.http.auth.AuthScope;
import org.apache.http.auth.Credentials;
import org.apache.http.auth.UsernamePasswordCredentials;
import org.apache.http.impl.client.BasicCredentialsProvider;
import org.apache.http.impl.client.DefaultRedirectStrategy;
import org.apache.http.impl.client.HttpClientBuilder;
import org.apache.http.protocol.HttpContext;

import es.api_idee.bean.ProxyResponse;
import es.api_idee.builder.JSBuilder;
import es.api_idee.exception.InvalidResponseException;
import es.api_idee.proxy.ProxyRedirect;

/**
 * This class manages the request from api-idee and it acts as proxy to check
 * security and to skip the CORS limitation
 * 
 * @author Guadaltel S.A.
 */
@Path("/proxy")
@Produces("application/javascript")
public class Proxy {

	// Ticket
	private static final String AUTHORIZATION = "Authorization";
	public ServletContext context_ = null;
	private static ResourceBundle configProperties = ResourceBundle.getBundle("configuration");
	private static final String THEME_URL = configProperties.getString("api-idee.theme.url");
	private static final String LEGEND_ERROR = "${api-idee.static_resources.url}/imagenes/leyenda/legend-error.png";
	private static final int IMAGE_MAX_BYTE_SIZE = Integer.parseInt(configProperties.getString("max.image.size"));

	// Log4J
	private static final Log LOG = LogFactory.getLog(Proxy.class);

	/**
	 * Proxy to execute a request to specified URL using JSONP protocol to avoid the
	 * Cross-Domain restriction.
	 * 
	 * @param url        URL of the request
	 * @param ticket     user ticket
	 * @param method     GET or POST
	 * @param callbackFn function to execute as callback
	 * 
	 * @return the javascript code
	 */
	@GET
	public String proxy(@QueryParam("url") String url,
			@QueryParam("ticket") String ticket,
			@DefaultValue("GET") @QueryParam("method") String method,
			@QueryParam("callback") String callbackFn) {
		String response;
		ProxyResponse proxyResponse;
		try {
			this.checkRequest(url);
			if (method.equalsIgnoreCase("GET")) {
				proxyResponse = this.get(url, ticket);
			} else if (method.equalsIgnoreCase("POST")) {
				proxyResponse = this.post(url);
			} else {
				proxyResponse = this.error(url, "Method ".concat(method).concat(" not supported"));
			}
			this.checkResponse(proxyResponse, url);
		} catch (IOException e) {
			// TODO Auto-generated catch block
			LOG.error(e);
			proxyResponse = this.error(url, e);
		} catch (HttpException e) {
			// TODO Auto-generated catch block
			proxyResponse = this.error(url, e);
		}
		response = JSBuilder.wrapCallback(proxyResponse.toJSON(), callbackFn);

		return response;
	}

	/**
	 * Lista blanca cargada en memoria.
	 * 
	 * @param callbackFn the name of the javascript function to execute as callback
	 * @return the javascript code
	 */
	@GET
	@Path("/whitelist")
	public String showWhitelist(@QueryParam("callback") String callbackFn) {
		String[] domains = ALLOWED_URL.isEmpty() ? NONE : allowedNow();
		return JSBuilder.wrapCallback("{\"enabled\":" + !ALLOWED_URL.isEmpty() + ",\"count\":" + domains.length + ",\"domains\":["
				+ (domains.length == 0 ? "" : "\"" + String.join("\",\"", domains) + "\"") + "]}", callbackFn);
	}

	/**
	 * Recarga la lista blanca de los dos proxys.
	 * 
	 * @param callbackFn the name of the javascript function to execute as callback
	 * @return the javascript code
	 */
	@GET
	@Path("/reload")
	public String reloadDomainLists(@QueryParam("callback") String callbackFn) {
		String proxy = reloadDomains();
		String proxyPost = ProxyRedirect.reloadDomains();
		boolean success = proxy.contains("\"success\":true") && proxyPost.contains("\"success\":true");
		return JSBuilder.wrapCallback(
				"{\"success\":" + success + ",\"proxy\":" + proxy + ",\"proxyPost\":" + proxyPost + "}", callbackFn);
	}

	/**
	 * Proxy to execute a request to specified URL using JSONP protocol to avoid the
	 * Cross-Domain restriction.
	 * 
	 * @param url        URL of the request
	 * @param op         type of api-idee operation
	 * @param callbackFn function to execute as callback
	 * 
	 * @return the javascript code
	 */
	@GET
	@Path("/image")
	public Response proxyImage(@QueryParam("url") String url) {
		Response response;
		byte[] data;
		ProxyResponse proxyResponse;

		try {
			this.checkRequest(url);
			proxyResponse = this.get(url, null);
			this.checkResponseImage(proxyResponse);
			data = proxyResponse.getData();
			Header[] headers = proxyResponse.getHeaders();
			String contentType = null;
			for (Header header : headers) {
				String headerName = header.getName();
				if (headerName.equalsIgnoreCase("content-type")) {
					contentType = header.getValue().toLowerCase();
					break;
				}
			}
			response = Response.ok(new ByteArrayInputStream(data), contentType).build();
		} catch (IOException e) {
			LOG.error(e);
			response = Response.status(Status.BAD_REQUEST).build();
		} catch (InvalidResponseException e) {
			LOG.error(e);
			response = Response.ok(e.getLocalizedMessage()).status(Status.BAD_REQUEST).build();
		} catch (HttpException e) {
			response = Response.status(Status.BAD_REQUEST).build();
		}

		return response;
	}

        /**
         * Devuelve KMZ sin convertir sus bytes a texto/JSON.
         * La ruta original del proxy mantiene su contrato JSONP.
         */
        @GET
        @Path("/kmz")
        @Produces("application/vnd.google-earth.kmz")
        public Response proxyKMZ(@QueryParam("url") String url,
                                 @QueryParam("ticket") String ticket) {
                if (url == null || !url.matches("(?i)^https?://.+")) {
                        return Response.status(Status.BAD_REQUEST).build();
                }
                try {
                        this.checkRequest(url);
                        // get() usa la URL tal cual (ya descodificada por @QueryParam).
                        ProxyResponse result = this.get(url, ticket);
                        int status = result.getStatusCode();
                        if (status != HttpStatus.SC_OK) {
                                return Response.status(status >= 400 && status < 600 ? status : 502).build();
                        }
                        byte[] data = result.getData();
                        if (data == null || data.length < 4 || data.length > 100 * 1024 * 1024
                                || data[0] != 'P' || data[1] != 'K'
                                || !((data[2] == 3 && data[3] == 4) || (data[2] == 5 && data[3] == 6))) {
                                return Response.status(Status.BAD_REQUEST).build();
                        }
                        return Response.ok(new ByteArrayInputStream(data),
                                "application/vnd.google-earth.kmz").build();
                } catch (IOException | HttpException | IllegalArgumentException e) {
                        LOG.error("No se ha podido obtener el KMZ", e);
                        return Response.status(502).build();
                }
        }

	/**
	 * Sends a GET operation request to the URL and gets its response.
	 * 
	 * @param url             URL of the request
	 * @param op              type of idee operation
	 * @param ticketParameter user ticket
	 *
	 * @return the response of the request
	 */
	private ProxyResponse get(String url, String ticketParameter) throws HttpException, IOException {
		ProxyResponse response = new ProxyResponse();
		String proxyHost = configProperties.getString("proxy.host");
		String proxPort = configProperties.getString("proxy.port");
		String host = System.getProperty("https.proxyHost");
		HttpClientBuilder clientBuilder = HttpClientBuilder.create();

		if (proxyHost.length() > 0 && proxPort.length() > 0) {
			HttpHost proxy = new HttpHost(proxyHost, Integer.parseInt(proxPort));
			clientBuilder = HttpClients.custom();
			clientBuilder.setProxy(proxy);
		} else if (host != null) {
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

		clientBuilder.setRedirectStrategy(new SafeRedirectStrategy());
		HttpClient client = clientBuilder.build();
		HttpGet httpget = new HttpGet(url);

		// sets ticket if the user specified one
		if (ticketParameter != null) {
			ticketParameter = ticketParameter.trim();
			if (!ticketParameter.isEmpty()) {
				try {
					httpget.setHeader("Authorization", "Bearer " + ticketParameter);
				} catch (Exception e) {
					System.out.println("-------------------------------------------");
					System.out.println("EXCEPCTION THROWED BY PROXYREDIRECT CLASS");
					System.out.println("METHOD: doPost");
					System.out.println("TICKET VALUE: " + ticketParameter);
					System.out.println("-------------------------------------------");
				}
			}
		}

		HttpResponse httpResponse = client.execute(httpget);

		int statusCode = httpResponse.getStatusLine().getStatusCode();
		response.setStatusCode(statusCode);
		if (statusCode == HttpStatus.SC_OK) {
			String encoding = this.getResponseEncoding(httpget);
			if (encoding == null) {
				encoding = "UTF-8";
			}
			InputStream responseStream = httpResponse.getEntity().getContent();
			byte[] data = IOUtils.toByteArray(responseStream);
			response.setData(data);
			String responseContent = new String(data, encoding);
			response.setContent(responseContent);
		}
		response.setHeaders(httpResponse.getAllHeaders());
		return response;
	}

	/**
	 * Sends a POST operation request to the URL and gets its response.
	 * 
	 * @param url URL of the request
	 * @param op  type of api-idee operation
	 *
	 * @return the response of the request
	 */
	private ProxyResponse post(String url) {
		// TODO Auto-generated method stub
		return null;
	}

	/**
	 * Checks if the request and the operation are valid.
	 * 
	 * @param url URL of the request
	 * @param op  type of api-idee operation
	 */
	private void checkRequest(String url) throws HttpException {
		String rejection = rejection(url);
		if (rejection != null) {
			throw new HttpException(rejection);
		}
	}

	/**
	 * Checks if the response is valid for tthe operation and the URL.
	 * 
	 * @param proxyResponse response got from the request
	 * @param url           URL of the request
	 * @param op            type of api-idee operation
	 */
	private void checkResponse(ProxyResponse proxyResponse, String url) {
		// TODO Auto-generated method stub
	}

	/**
	 * Checks if the response image is valid .
	 * 
	 * @param proxyResponse response got from the request
	 * @throws InvalidResponseException
	 */
	private void checkResponseImage(ProxyResponse proxyResponse) throws InvalidResponseException {
		Header[] headers = proxyResponse.getHeaders();
		String contentType = null;
		Integer contentLength = null;

		for (Header header : headers) {
			String headerName = header.getName();
			if (headerName.equalsIgnoreCase("content-type")) {
				contentType = header.getValue().toLowerCase();
			}
			if (headerName.equalsIgnoreCase("content-length")) {
				contentLength = Integer.parseInt(header.getValue());
			}
		}

		if (contentType == null) {
			LOG.error("El content-type está vacío.");
			throw new InvalidResponseException("El content-type está vacío.");
		}

		if (!contentType.startsWith("image/")) {
			LOG.error("El recurso no es de tipo imagen.");
			throw new InvalidResponseException("El recurso no es de tipo imagen.");
		}

		if (contentLength == null) {
			LOG.error("El content-length está vacío.");
			throw new InvalidResponseException("El content-length está vacío.");
		}
		if (Proxy.IMAGE_MAX_BYTE_SIZE < contentLength) {
			LOG.error("El recurso excede el tamaño permitido");
			throw new InvalidResponseException("El recurso excede el tamaño permitido");
		}

	}

	/**
	 * Creates a response error using the specified message.
	 * 
	 * @param url     URL of the request
	 * @param message message of the error
	 */
	private ProxyResponse error(String url, String message) {
		ProxyResponse proxyResponse = new ProxyResponse();
		proxyResponse.setError(true);
		proxyResponse.setErrorMessage(message);
		LOG.error(message);
		return proxyResponse;
	}

	/**
	 * Creates a response error using the specified exception.
	 * 
	 * @param url       URL of the request
	 * @param exception Exception object
	 */
	private ProxyResponse error(String url, Exception exception) {
		LOG.error(exception.getLocalizedMessage());
		return error(url, exception.getLocalizedMessage());
	}

	/**
	 * Gets the encoding of a response
	 */
	private String getResponseEncoding(HttpGet httpget) {
		String regexp = ".*charset\\=([^;]+).*";
		Boolean isCharset = null;
		String encoding = null;
		Header[] headerResponse = httpget.getHeaders("Content-Type");
		for (Header header : headerResponse) {
			String contentType = header.getValue();
			if (!contentType.isEmpty()) {
				isCharset = Pattern.matches(regexp, contentType);
				if (isCharset) {
					encoding = contentType.replaceAll(regexp, "$1");
					break;
				}
			}
		}
		return encoding;
	}

	/** Codigo de rechazo de un dominio fuera de la lista. */
	private static final String DOMAIN_NOT_ALLOWED = "DOMAIN_NOT_ALLOWED";

	/** Motivo del rechazo de la url, o null si vale. Dominio fuera de la lista: "DOMAIN_NOT_ALLOWED: dominio" (el cliente lo usa para ofrecer solicitarlo). */
	private static String rejection(String url) {
		if (url == null || !url.matches("(?is)https?://.*")) {
			return "URL not valid";
		}
		if (isDangerousUrl(url)) {
			LOG.warn("Url rejected (dangerous keywords or IP/localhost): " + withoutQuery(url));
			return "URL not allowed";
		}
		if (isHostAllowed(url)) {
			return null;
		}
		LOG.warn("Url rejected (domain not allowed): " + withoutQuery(url));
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
				LOG.warn("Redirect rejected: " + withoutQuery(uri.toString()));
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
			LOG.warn("proxy.allowed.domains.url not set: domain whitelist DISABLED, any public domain is allowed");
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
						LOG.warn("Invalid domain ignored: " + entry);
					}
				}
			}
			if (domains.isEmpty()) {
				throw new IOException("no valid allowed domains in the response");
			}
			allowed = domains.toArray(NONE);
		} catch (IOException | RuntimeException e) {
			nextRefresh = System.currentTimeMillis() + RETRY_MILLIS;
			LOG.warn("Could not load the domain whitelist (" + (allowed == null ? "ALL external urls will be rejected" : "keeping the last one")
					+ "): " + withoutQuery(ALLOWED_URL) + " - " + e.getMessage());
			return false;
		}
		nextRefresh = System.currentTimeMillis() + REFRESH_MILLIS;
		LOG.info("Domain lists loaded: " + allowed.length + " allowed (" + withoutQuery(ALLOWED_URL) + ")");
		return true;
	}

	/** Fuerza la recarga de la lista; devuelve el resultado en JSON. */
	private static String reloadDomains() {
		if (ALLOWED_URL.isEmpty()) {
			return "{\"success\":true,\"allowed\":0}";
		}
		synchronized (LOCK) {
			if (System.currentTimeMillis() < lastReload + MIN_RELOAD_MILLIS) {
				return "{\"success\":false,\"message\":\"Recarga demasiado reciente; espere unos segundos\"}";
			}
			lastReload = System.currentTimeMillis();
		}
		LOG.info("Manual reload of the domain lists requested");
		return refresh() ? "{\"success\":true,\"allowed\":" + allowed.length + "}"
				: "{\"success\":false,\"message\":\"No se pudo recargar la lista blanca; se conserva la anterior\"}";
	}
}
