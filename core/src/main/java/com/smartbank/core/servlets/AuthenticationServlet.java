package com.smartbank.core.servlets;

import java.io.IOException;
import java.net.URI;
import javax.servlet.Servlet;
import javax.servlet.http.HttpSession;

import com.google.gson.Gson;
import com.google.gson.JsonObject;
import com.smartbank.core.services.AuthenticationService;
import com.smartbank.core.services.AuthenticationService.Customer;
import com.smartbank.core.services.AuthenticationService.InvalidCredentialsException;
import org.apache.sling.api.SlingHttpServletRequest;
import org.apache.sling.api.SlingHttpServletResponse;
import org.apache.sling.api.servlets.SlingAllMethodsServlet;
import org.apache.sling.servlets.annotations.SlingServletResourceTypes;
import org.osgi.service.component.annotations.Component;
import org.osgi.service.component.annotations.Reference;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

@Component(service = Servlet.class)
@SlingServletResourceTypes(
        resourceTypes = {"smartbank/components/login", "smartbank/components/dashboard"},
        selectors = "auth", extensions = "json", methods = {"GET", "POST"})
public class AuthenticationServlet extends SlingAllMethodsServlet {
    private static final long serialVersionUID = 1L;
    private static final String CUSTOMER = AuthenticationServlet.class.getName() + ".customer";
    private static final String EXPIRES = AuthenticationServlet.class.getName() + ".expires";
    private static final Gson GSON = new Gson();
    private static final Logger LOG = LoggerFactory.getLogger(AuthenticationServlet.class);

    @Reference
    private AuthenticationService authenticationService;

    @Override
    protected void doGet(SlingHttpServletRequest request, SlingHttpServletResponse response) throws IOException {
        prepare(response);
        HttpSession session = request.getSession(false);
        if (session != null) {
            Object customer = session.getAttribute(CUSTOMER);
            Object expires = session.getAttribute(EXPIRES);
            if (customer instanceof Customer && expires instanceof Long
                    && (Long) expires > System.currentTimeMillis()) {
                writeCustomer(response, (Customer) customer);
                return;
            }
            if (customer != null) {
                session.invalidate();
            }
        }
        error(response, 401, "Please log in to view your dashboard.");
    }

    @Override
    protected void doPost(SlingHttpServletRequest request, SlingHttpServletResponse response) throws IOException {
        prepare(response);
        if (!sameOrigin(request)) {
            error(response, 403, "A same-origin request is required.");
            return;
        }
        String action = request.getParameter("action");
        if ("logout".equals(action)) {
            invalidate(request);
            response.getWriter().write("{\"success\":true}");
            return;
        }
        if (!"login".equals(action)) {
            error(response, 400, "Unknown authentication action.");
            return;
        }
        String username = request.getParameter("username");
        String password = request.getParameter("password");
        if (username == null || username.trim().isEmpty() || username.length() > 254
                || password == null || password.isEmpty() || password.length() > 1024) {
            error(response, 400, "Enter a username and password within the allowed length.");
            return;
        }
        try {
            Customer customer = authenticationService.authenticate(username.trim(), password);
            invalidate(request);
            HttpSession session = request.getSession(true);
            session.setMaxInactiveInterval(1800);
            session.setAttribute(CUSTOMER, customer);
            session.setAttribute(EXPIRES, System.currentTimeMillis() + 1800000L);
            writeCustomer(response, customer);
        } catch (InvalidCredentialsException e) {
            error(response, 401, "The username or password is incorrect.");
        } catch (IOException e) {
            LOG.warn("Customer authentication provider request failed ({})", e.getClass().getSimpleName());
            error(response, 502, "Login is temporarily unavailable. Please try again later.");
        }
    }

    private static void prepare(SlingHttpServletResponse response) {
        response.setContentType("application/json");
        response.setCharacterEncoding("UTF-8");
        response.setHeader("Cache-Control", "no-store, private");
        response.setHeader("Pragma", "no-cache");
        response.setHeader("Vary", "Cookie");
        response.setHeader("X-Content-Type-Options", "nosniff");
    }

    private static void invalidate(SlingHttpServletRequest request) {
        HttpSession session = request.getSession(false);
        if (session != null) {
            session.invalidate();
        }
    }

    private static boolean sameOrigin(SlingHttpServletRequest request) {
        String origin = request.getHeader("Origin");
        if (origin == null) {
            return false;
        }
        try {
            URI source = URI.create(origin);
            URI target = URI.create(request.getRequestURL().toString());
            return source.getScheme() != null && source.getHost() != null && source.getUserInfo() == null
                    && source.getRawQuery() == null && source.getRawFragment() == null
                    && (source.getRawPath() == null || source.getRawPath().isEmpty())
                    && source.getScheme().equalsIgnoreCase(target.getScheme())
                    && source.getHost().equalsIgnoreCase(target.getHost())
                    && port(source) == port(target);
        } catch (IllegalArgumentException e) {
            return false;
        }
    }

    private static int port(URI uri) {
        return uri.getPort() != -1 ? uri.getPort() : ("https".equalsIgnoreCase(uri.getScheme()) ? 443 : 80);
    }

    private static void writeCustomer(SlingHttpServletResponse response, Customer customer) throws IOException {
        JsonObject result = new JsonObject();
        result.addProperty("success", true);
        result.add("customer", GSON.toJsonTree(customer));
        response.getWriter().write(result.toString());
    }

    private static void error(SlingHttpServletResponse response, int status, String message) throws IOException {
        response.setStatus(status);
        JsonObject result = new JsonObject();
        result.addProperty("success", false);
        result.addProperty("message", message);
        response.getWriter().write(result.toString());
    }
}
