(function () {
    async function login(endpoint, username, password) {
        var csrfResponse = await fetch("/libs/granite/csrf/token.json", {
            credentials: "same-origin",
            cache: "no-store"
        });
        if (!csrfResponse.ok) {
            throw new Error("Unable to prepare a secure request. Please reload and try again.");
        }
        var csrf = await csrfResponse.json();
        var headers = { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" };
        if (csrf.token) {
            headers["CSRF-Token"] = csrf.token;
        }

        var response = await fetch(endpoint, {
            method: "POST",
            credentials: "same-origin",
            cache: "no-store",
            headers: headers,
            body: new URLSearchParams({
                action: "login",
                username: username,
                password: password
            }).toString()
        });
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

    function initializeLoginForm(root) {
        var usernameInput = root.querySelector('[name="username"]');
        var passwordInput = root.querySelector('[name="password"]');
        var submitButton = root.querySelector('button[type="SUBMIT"]');

        if (!usernameInput || !passwordInput || !submitButton) {
            console.error("Login form requires username, password, and submit fields.");
            return;
        }

        // Nested containers can share the login-container class, so bind each form only once.
        if (submitButton.dataset.sbAuthBound) {
            return;
        }
        submitButton.dataset.sbAuthBound = "true";

        // The author-side text component renders the password as type="text".
        passwordInput.type = "password";
        passwordInput.autocomplete = "current-password";

        var message = document.createElement("p");
        message.className = "sb-auth__message";
        message.setAttribute("role", "status");
        message.setAttribute("aria-live", "polite");
        message.tabIndex = -1;
        submitButton.insertAdjacentElement("afterend", message);

        // The page is the login page, so its .auth.json endpoint is the page path without the extension.
        var endpoint = window.location.pathname.replace(/\.html$/, "") + ".auth.json";

        function setFieldError(input, text) {
            var wrapper = input.closest(".cmp-form-text") || input.parentElement;
            var error = wrapper.querySelector(".sb-auth__field-error");
            if (!error) {
                error = document.createElement("span");
                error.className = "sb-auth__field-error";
                error.id = input.name + "-error";
                error.setAttribute("aria-live", "polite");
                wrapper.appendChild(error);
            }
            error.textContent = text;
            input.classList.add("is-invalid");
            input.setAttribute("aria-invalid", "true");
            input.setAttribute("aria-describedby", error.id);
        }

        function clearFieldError(input) {
            var wrapper = input.closest(".cmp-form-text") || input.parentElement;
            var error = wrapper.querySelector(".sb-auth__field-error");
            if (error) {
                error.remove();
            }
            input.classList.remove("is-invalid");
            input.removeAttribute("aria-invalid");
            input.removeAttribute("aria-describedby");
        }

        [usernameInput, passwordInput].forEach(function (input) {
            input.addEventListener("input", function () {
                clearFieldError(input);
            });
        });

        submitButton.addEventListener("click", async function (event) {
            event.preventDefault();
            var username = usernameInput.value.trim();
            var password = passwordInput.value;

            message.textContent = "";
            clearFieldError(usernameInput);
            clearFieldError(passwordInput);

            if (!username || !password) {
                if (!username) {
                    setFieldError(usernameInput, "Username is required.");
                }
                if (!password) {
                    setFieldError(passwordInput, "Password is required.");
                }
                (!username ? usernameInput : passwordInput).focus();
                return;
            }

            var previousLabel = submitButton.textContent;
            submitButton.disabled = true;
            submitButton.textContent = "Loading...";
            try {
                await login(endpoint, username, password);
                var target = submitButton.value || "/";
                if (target !== "/" && !/\.[a-z]+$/i.test(target)) {
                    target += ".html";
                }
                window.location.assign(new URL(target, window.location.href).href);
            } catch (error) {
                message.textContent = error instanceof TypeError
                    ? "Unable to reach the server. Check your connection and try again." : error.message;
                message.focus();
            } finally {
                passwordInput.value = "";
                submitButton.textContent = previousLabel;
                submitButton.disabled = false;
            }
        });
    }

    function initializeLoginForms() {
        document.querySelectorAll(".login-container").forEach(function (root) {
            initializeLoginForm(root);
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initializeLoginForms, { once: true });
    } else {
        initializeLoginForms();
    }
})();
