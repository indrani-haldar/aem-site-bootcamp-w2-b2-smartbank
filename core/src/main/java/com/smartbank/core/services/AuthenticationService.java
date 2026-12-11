package com.smartbank.core.services;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.Serializable;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParseException;
import com.google.gson.JsonParser;
import org.osgi.service.component.annotations.Component;

@Component(service = AuthenticationService.class)
public class AuthenticationService {
    public Customer authenticate(String username, String password)
            throws IOException, InvalidCredentialsException {
        HttpURLConnection connection = openConnection();
        try {
            connection.setRequestMethod("POST");
            connection.setConnectTimeout(5000);
            connection.setReadTimeout(5000);
            connection.setInstanceFollowRedirects(false);
            connection.setDoOutput(true);
            connection.setRequestProperty("Content-Type", "application/json");
            connection.setRequestProperty("Accept", "application/json");
            JsonObject payload = new JsonObject();
            payload.addProperty("username", username);
            payload.addProperty("password", password);
            payload.addProperty("expiresInMins", 30);
            try (OutputStream output = connection.getOutputStream()) {
                output.write(payload.toString().getBytes(StandardCharsets.UTF_8));
            }
            int status = connection.getResponseCode();
            if (status == 400 || status == 401) {
                throw new InvalidCredentialsException();
            }
            if (status != 200) {
                throw new IOException("Authentication provider returned HTTP " + status);
            }
            try (InputStream input = connection.getInputStream()) {
                byte[] bytes = input.readNBytes(65537);
                if (bytes.length > 65536) {
                    throw new IOException("Authentication response exceeded size limit");
                }
                JsonObject result = JsonParser.parseString(new String(bytes, StandardCharsets.UTF_8))
                        .getAsJsonObject();
                if (!result.has("id") || !result.get("id").isJsonPrimitive()
                        || !result.getAsJsonPrimitive("id").isNumber()
                        || result.get("id").getAsInt() <= 0) {
                    throw new IOException("Authentication response has no customer ID");
                }
                requiredString(result, "accessToken");
                return new Customer(result.get("id").getAsInt(),
                        requiredString(result, "firstName") + " " + requiredString(result, "lastName"),
                        requiredString(result, "email"));
            } catch (JsonParseException | IllegalStateException | NumberFormatException e) {
                throw new IOException("Invalid authentication response");
            }
        } finally {
            connection.disconnect();
        }
    }

    HttpURLConnection openConnection() throws IOException {
        return (HttpURLConnection) new URL("https://dummyjson.com/auth/login").openConnection();
    }

    private static String requiredString(JsonObject result, String key) throws IOException {
        JsonElement value = result.get(key);
        if (value == null || !value.isJsonPrimitive() || !value.getAsJsonPrimitive().isString()
                || value.getAsString().trim().isEmpty()) {
            throw new IOException("Authentication response is missing " + key);
        }
        return value.getAsString();
    }

    public static final class Customer implements Serializable {
        private static final long serialVersionUID = 1L;
        private final int id;
        private final String name;
        private final String email;

        public Customer(int id, String name, String email) {
            this.id = id;
            this.name = name;
            this.email = email;
        }

        public String getName() {
            return name;
        }

        public String getEmail() {
            return email;
        }
    }

    public static final class InvalidCredentialsException extends Exception {
        private static final long serialVersionUID = 1L;
    }
}
