(function () {
    "use strict";

    var LOGIN_FLAG = "LoggedIn";

    // Only a non-sensitive UI hint; the server session remains the source of truth.
    function setLoggedIn(value) {
        try {
            if (value) {
                window.localStorage.setItem(LOGIN_FLAG, "true");
            } else {
                window.localStorage.setItem(LOGIN_FLAG, "false");
            }
        } catch (error) {
            // Storage may be unavailable (private mode); ignore.
        }
    }

    function isLoggedIn() {
        try {
            return window.localStorage.getItem(LOGIN_FLAG) === "true";
        } catch (error) {
            return true;
        }
    }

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

    function destination(path) {
        var url = new URL(path, window.location.origin);
        if (url.origin !== window.location.origin || !url.pathname.startsWith("/content/smartbank/")) {
            throw new Error("The destination must be a SmartBank page. Please contact the site administrator.");
        }
        if (!url.pathname.endsWith(".html")) {
            url.pathname += ".html";
        }
        return url.href;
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
                    var target = destination(form.dataset.dashboard);
                    await send(form.getAttribute("action"), {
                        action: "login",
                        username: form.elements.username.value,
                        password: form.elements.password.value
                    });
                    form.elements.password.value = "";
                    setLoggedIn(true);
                    window.location.assign(target);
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

        document.querySelectorAll("[data-sb-dashboard]").forEach(function (dashboard) {
            if (dashboard.dataset.sbBound) {
                return;
            }
            dashboard.dataset.sbBound = "true";
            var panel = dashboard.querySelector("[data-sb-customer]");
            var name = dashboard.querySelector("[data-sb-name]");
            var email = dashboard.querySelector("[data-sb-email]");
            var message = dashboard.querySelector("[data-sb-message]");
            var login = dashboard.querySelector("[data-sb-sign-in]");
            var button = dashboard.querySelector("button");
            function clear() {
                panel.hidden = true;
                name.textContent = "";
                email.textContent = "";
            }
            async function refresh() {
                clear();
                if (!isLoggedIn()) {
                    message.textContent = "Please log in to view your dashboard.";
                    login.hidden = false;
                    return;
                }
                dashboard.setAttribute("aria-busy", "true");
                login.hidden = true;
                message.textContent = "Loading your dashboard...";
                try {
                    var result = await send(dashboard.dataset.endpoint);
                    name.textContent = result.customer.name;
                    email.textContent = result.customer.email;
                    panel.hidden = false;
                    message.textContent = "";
                } catch (error) {
                    if (!(error instanceof TypeError)) {
                        setLoggedIn(false);
                    }
                    message.textContent = error instanceof TypeError
                        ? "Unable to load your dashboard. Please reload and try again." : error.message;
                    login.hidden = false;
                } finally {
                    dashboard.setAttribute("aria-busy", "false");
                }
            }
            button.addEventListener("click", async function () {
                button.disabled = true;
                button.textContent = "Logging out...";
                try {
                    var target = destination(login.getAttribute("href"));
                    await send(dashboard.dataset.endpoint, { action: "logout" });
                    clear();
                    setLoggedIn(false);
                    window.location.assign(target);
                } catch (error) {
                    message.textContent = error instanceof TypeError
                        ? "Unable to log out. Please check your connection and try again." : error.message;
                    message.focus();
                } finally {
                    button.disabled = false;
                    button.textContent = "Log out";
                }
            });
            window.addEventListener("pagehide", clear);
            window.addEventListener("pageshow", function (event) {
                if (event.persisted) {
                    refresh();
                }
            });
            refresh();
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
    document.addEventListener("foundation-contentloaded", init);
}());
