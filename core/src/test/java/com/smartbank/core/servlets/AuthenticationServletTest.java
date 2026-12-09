package com.smartbank.core.servlets;

import java.io.IOException;
import java.io.PrintWriter;
import java.io.StringWriter;
import javax.servlet.http.HttpSession;

import com.smartbank.core.services.AuthenticationService;
import org.apache.sling.api.SlingHttpServletRequest;
import org.apache.sling.api.SlingHttpServletResponse;
import org.apache.sling.testing.mock.osgi.MockOsgi;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AuthenticationServletTest {
    private final AuthenticationService service = mock(AuthenticationService.class);
    private final SlingHttpServletRequest request = mock(SlingHttpServletRequest.class);
    private final SlingHttpServletResponse response = mock(SlingHttpServletResponse.class);
    private final AuthenticationServlet servlet = new AuthenticationServlet();
    private final StringWriter body = new StringWriter();

    @BeforeEach
    void setUp() throws IOException {
        org.osgi.framework.BundleContext context = MockOsgi.newBundleContext();
        context.registerService(AuthenticationService.class, service, null);
        MockOsgi.injectServices(servlet, context);
        when(response.getWriter()).thenReturn(new PrintWriter(body));
        when(request.getHeader("Origin")).thenReturn("http://localhost:4502");
        when(request.getRequestURL()).thenReturn(new StringBuffer("http://localhost:4502/content/login.auth.json"));
        when(request.getParameter("action")).thenReturn("login");
        when(request.getParameter("username")).thenReturn("test-user");
        when(request.getParameter("password")).thenReturn("test-password");
    }

    @Test
    void rotatesSessionAfterSuccessfulLoginWithoutExposingTokens() throws Exception {
        HttpSession oldSession = mock(HttpSession.class);
        HttpSession newSession = mock(HttpSession.class);
        when(request.getSession(false)).thenReturn(oldSession);
        when(request.getSession(true)).thenReturn(newSession);
        when(service.authenticate("test-user", "test-password"))
                .thenReturn(new AuthenticationService.Customer(1, "Test Customer", "customer@example.test"));
        servlet.doPost(request, response);
        verify(oldSession).invalidate();
        verify(newSession).setMaxInactiveInterval(1800);
        assertTrue(body.toString().contains("Test Customer"));
        assertFalse(body.toString().contains("Token"));
        verify(response).setHeader("Cache-Control", "no-store, private");
    }

    @Test
    void blocksCrossOriginLoginBeforeCallingApi() throws Exception {
        when(request.getHeader("Origin")).thenReturn("https://other.example");
        servlet.doPost(request, response);
        verify(response).setStatus(403);
        verifyNoInteractions(service);
    }

    @Test
    void rejectsMissingOrMalformedOrigin() throws Exception {
        when(request.getHeader("Origin")).thenReturn(null);
        servlet.doPost(request, response);
        when(request.getHeader("Origin")).thenReturn("//localhost:4502");
        servlet.doPost(request, response);
        verify(response, times(2)).setStatus(403);
        verifyNoInteractions(service);
    }

    @Test
    void readsProfileFromSessionAndEnforcesAbsoluteExpiration() throws Exception {
        HttpSession session = mock(HttpSession.class);
        java.util.Map<String, Object> attributes = new java.util.HashMap<>();
        doAnswer(invocation -> {
            attributes.put(invocation.getArgument(0), invocation.getArgument(1));
            return null;
        }).when(session).setAttribute(anyString(), any());
        when(session.getAttribute(anyString())).thenAnswer(invocation -> attributes.get(invocation.getArgument(0)));
        when(request.getSession(true)).thenReturn(session);
        when(service.authenticate("test-user", "test-password"))
                .thenReturn(new AuthenticationService.Customer(1, "Test Customer", "customer@example.test"));
        servlet.doPost(request, response);
        when(request.getSession(false)).thenReturn(session);
        body.getBuffer().setLength(0);
        servlet.doGet(request, response);
        assertTrue(body.toString().contains("customer@example.test"));
        verify(service, times(1)).authenticate(anyString(), anyString());
        attributes.put(AuthenticationServlet.class.getName() + ".expires", 0L);
        body.getBuffer().setLength(0);
        servlet.doGet(request, response);
        verify(response).setStatus(401);
        verify(session).invalidate();
        assertFalse(body.toString().contains("customer@example.test"));
    }

    @Test
    void rejectsMissingCredentialsAndInvalidCredentials() throws Exception {
        when(request.getParameter("password")).thenReturn("");
        servlet.doPost(request, response);
        verify(response).setStatus(400);
        verifyNoInteractions(service);
        when(request.getParameter("password")).thenReturn("test-password");
        when(service.authenticate("test-user", "test-password"))
                .thenThrow(new AuthenticationService.InvalidCredentialsException());
        servlet.doPost(request, response);
        verify(response).setStatus(401);
        verify(request, never()).getSession(true);
    }

    @Test
    void reportsUpstreamOutageWithoutCreatingSession() throws Exception {
        when(service.authenticate("test-user", "test-password")).thenThrow(new IOException("provider-diagnostic"));
        servlet.doPost(request, response);
        verify(response).setStatus(502);
        verify(request, never()).getSession(true);
        assertFalse(body.toString().contains("provider-diagnostic"));
    }

    @Test
    void deniesAnonymousProfileAndLogsOutExistingSession() throws Exception {
        servlet.doGet(request, response);
        verify(response).setStatus(401);
        HttpSession session = mock(HttpSession.class);
        when(request.getSession(false)).thenReturn(session);
        when(request.getParameter("action")).thenReturn("logout");
        servlet.doPost(request, response);
        verify(session).invalidate();
        verifyNoInteractions(service);
    }
}
