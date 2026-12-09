(function () {
    "use strict";

    async function send(endpoint, fields) {
        var options = { credentials: "same-origin", cache: "no-store" };
        if (fields) {
            var csrfResponse = await fetch("/libs/granite/csrf/token.json", options);
            if (!csrfResponse.ok) {
                throw new Error("Unable to prepare a secure request. Please reload and try again.");
            }
            var csrf = await csrfResponse.json();
            options = {
                method: "POST",
                credentials: "same-origin",
                cache: "no-store",
                headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
                body: new URLSearchParams(fields).toString()
            };
            if (csrf.token) {
                options.headers["CSRF-Token"] = csrf.token;
            }
        }
        var response = await fetch(endpoint, options);
        var result;
        try {
            result = await response.json();
        } catch (error) {
            throw new Error("The server returned an unexpected response. Please try again later.");
        }
        if (!response.ok || !result.success) {
            throw new Error(result.message || "The request could not be completed. Please try again.");
        }
        return result;
    }

    function init() {
        document.querySelectorAll("[data-sb-login]").forEach(function (form) {
            if (form.dataset.sbBound) {
                return;
            }
            form.dataset.sbBound = "true";
            form.addEventListener("submit", async function (event) {
                event.preventDefault();
                var button = form.querySelector("button");
                var message = form.querySelector("[data-sb-message]");
                button.disabled = true;
                button.textContent = "Logging in...";
                form.setAttribute("aria-busy", "true");
                message.textContent = "Logging in...";
                try {
                    await send(form.getAttribute("action"), {
                        action: "login",
                        username: form.elements.username.value,
                        password: form.elements.password.value
                    });
                    form.elements.password.value = "";
                    message.textContent = "You are logged in.";
                } catch (error) {
                    form.elements.password.value = "";
                    message.textContent = error instanceof TypeError
                        ? "Unable to reach the server. Check your connection and try again." : error.message;
                    message.focus();
                } finally {
                    button.disabled = false;
                    button.textContent = "Log in";
                    form.setAttribute("aria-busy", "false");
                }
            });
        });

    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
    document.addEventListener("foundation-contentloaded", init);
}());
