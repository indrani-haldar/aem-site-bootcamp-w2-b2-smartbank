const isEmulatorActive = () => {
    try {
        return Boolean(window.top.document.querySelector(".editor-EmulatorBar.is-visible"));
    } catch (error) {
        return false;
    }
};

const hideAuthorPlaceholders = () => {
    // Inside the Sites editor frame the placeholders are needed as drop zones,
    // except while the device emulator is open, where the page is only being previewed.
    const hide = window.self === window.top || isEmulatorActive();

    document.querySelectorAll(".new.section").forEach((placeholder) => {
        if (placeholder instanceof HTMLElement) {
            placeholder.style.display = hide ? "none" : "";
        }
    });
};

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", hideAuthorPlaceholders);
} else {
    hideAuthorPlaceholders();
}

// The emulator resizes the already loaded frame instead of reloading it, so re-check on toggle and resize.
window.addEventListener("resize", hideAuthorPlaceholders);
if (window.self !== window.top) {
    try {
        const bar = window.top.document.querySelector(".editor-EmulatorBar");
        if (bar) {
            new MutationObserver(hideAuthorPlaceholders).observe(bar, { attributes: true, attributeFilter: ["class"] });
        }
    } catch (error) {
        // Cross-origin parent: nothing to observe.
    }
}
