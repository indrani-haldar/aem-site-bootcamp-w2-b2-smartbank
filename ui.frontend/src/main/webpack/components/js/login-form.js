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
        usernameInput.autocomplete = "username";
        usernameInput.setAttribute("autocapitalize", "none");
        usernameInput.setAttribute("spellcheck", "false");

        [[usernameInput, "Username"], [passwordInput, "Password"]].forEach(function (pair) {
            var input = pair[0];
            var wrapper = input.closest(".cmp-form-text") || input.parentElement;
            if (wrapper.querySelector(".sb-auth__label")) {
                return;
            }
            if (!input.id) {
                input.id = "sb-auth-" + input.name;
            }
            var label = document.createElement("label");
            label.className = "sb-auth__label";
            label.htmlFor = input.id;
            label.textContent = pair[1];
            wrapper.insertBefore(label, wrapper.firstChild);

            var control = document.createElement("div");
            control.className = "sb-auth__control";
            input.parentNode.insertBefore(control, input);
            control.appendChild(input);
        });

        var toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "sb-auth__toggle";
        var svgStart = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
            + 'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">';
        var eyeIcon = svgStart + '<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>';
        var eyeOffIcon = svgStart + '<path d="M17.94 17.94A10.9 10.9 0 0 1 12 19C5 19 1 12 1 12a18.5 18.5 0 0 1 5.06-5.94"/>'
            + '<path d="M9.9 4.24A10.9 10.9 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/>'
            + '<path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';
        toggle.innerHTML = eyeOffIcon;
        toggle.setAttribute("aria-label", "Show password");
        toggle.addEventListener("click", function () {
            var show = passwordInput.type === "password";
            passwordInput.type = show ? "text" : "password";
            toggle.innerHTML = show ? eyeIcon : eyeOffIcon;
            toggle.setAttribute("aria-label", show ? "Hide password" : "Show password");
        });
        passwordInput.insertAdjacentElement("afterend", toggle);

        var message = document.createElement("p");
        message.className = "sb-auth__message";
        message.setAttribute("role", "status");
        message.setAttribute("aria-live", "polite");
        message.tabIndex = -1;
        submitButton.insertAdjacentElement("afterend", message);

        // The page is the login page, so its .auth.json endpoint is the page path without the extension.
        var endpoint = window.location.pathname.replace(/\.html$/, "") + ".auth.json";

        function showSuccessToast(text) {
            var toast = document.createElement("div");
            toast.className = "sb-toast sb-toast--success";
            toast.setAttribute("role", "status");
            toast.setAttribute("aria-live", "polite");
            toast.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
                + 'stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
                + '<path d="M20 6 9 17l-5-5"/></svg><span></span>';
            toast.lastChild.textContent = text;
            document.body.appendChild(toast);
            requestAnimationFrame(function () {
                toast.classList.add("is-visible");
            });
        }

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
            var succeeded = false;
            submitButton.disabled = true;
            submitButton.textContent = "Loading...";
            try {
                await login(endpoint, username, password);
                var target = submitButton.value || "/";
                if (target !== "/" && !/\.[a-z]+$/i.test(target)) {
                    target += ".html";
                }
                succeeded = true;
                showSuccessToast("Login successful");
                setTimeout(function () {
                    window.location.assign(new URL(target, window.location.href).href);
                }, 1200);
            } catch (error) {
                message.textContent = error instanceof TypeError
                    ? "Unable to reach the server. Check your connection and try again." : error.message;
                message.focus();
            } finally {
                passwordInput.value = "";
                submitButton.textContent = previousLabel;
                submitButton.disabled = succeeded;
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
