package com.smartbank.core.services;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.net.HttpURLConnection;
import java.nio.charset.StandardCharsets;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AuthenticationServiceTest {
    private final HttpURLConnection connection = mock(HttpURLConnection.class);
    private final ByteArrayOutputStream sent = new ByteArrayOutputStream();
    private final AuthenticationService service = new AuthenticationService() {
        @Override
        HttpURLConnection openConnection() {
            return connection;
        }
    };

    @BeforeEach
    void setUp() throws IOException {
        when(connection.getOutputStream()).thenReturn(sent);
    }

    @Test
    void authenticatesAndReturnsOnlyCustomerProfile() throws Exception {
        respond(200, "{\"id\":1,\"firstName\":\"Test\",\"lastName\":\"Customer\","
                + "\"email\":\"customer@example.test\",\"accessToken\":\"example-token\"}");
        AuthenticationService.Customer customer = service.authenticate("test-user", "test-password");
        assertEquals("Test Customer", customer.getName());
        assertEquals("customer@example.test", customer.getEmail());
        String payload = sent.toString(StandardCharsets.UTF_8.name());
        assertTrue(payload.contains("\"username\":\"test-user\""));
        assertTrue(payload.contains("\"expiresInMins\":30"));
        verify(connection).setInstanceFollowRedirects(false);
        verify(connection).setConnectTimeout(5000);
        verify(connection).disconnect();
    }

    @Test
    void rejectsIncorrectCredentials() throws Exception {
        respond(400, "{}");
        assertThrows(AuthenticationService.InvalidCredentialsException.class,
                () -> service.authenticate("test-user", "wrong"));
        verify(connection).disconnect();
    }

    @Test
    void rejectsUpstreamFailuresAndMalformedSuccess() throws Exception {
        respond(503, "{}");
        assertThrows(IOException.class, () -> service.authenticate("test-user", "test-password"));
        respond(200, "{\"id\":1}");
        assertThrows(IOException.class, () -> service.authenticate("test-user", "test-password"));
        respond(200, "not json");
        assertThrows(IOException.class, () -> service.authenticate("test-user", "test-password"));
    }

    @Test
    void rejectsOversizedResponsesAndDisconnectsOnNetworkFailure() throws Exception {
        respond(200, " ".repeat(65537));
        assertThrows(IOException.class, () -> service.authenticate("test-user", "test-password"));
        when(connection.getOutputStream()).thenThrow(new java.net.SocketTimeoutException());
        assertThrows(IOException.class, () -> service.authenticate("test-user", "test-password"));
        verify(connection, times(2)).disconnect();
    }

    private void respond(int status, String body) throws IOException {
        when(connection.getResponseCode()).thenReturn(status);
        when(connection.getInputStream()).thenReturn(
                new ByteArrayInputStream(body.getBytes(StandardCharsets.UTF_8)));
    }
}
