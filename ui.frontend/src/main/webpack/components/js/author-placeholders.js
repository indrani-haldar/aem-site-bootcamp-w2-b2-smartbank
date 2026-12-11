const hideAuthorPlaceholders = () => {
    // Inside the Sites editor frame the placeholders are needed as drop zones.
    if (window.self !== window.top) {
        return;
    }

    document.querySelectorAll(".new.section").forEach((placeholder) => {
        if (placeholder instanceof HTMLElement) {
            placeholder.style.display = "none";
        }
    });
};

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", hideAuthorPlaceholders);
} else {
    hideAuthorPlaceholders();
}
