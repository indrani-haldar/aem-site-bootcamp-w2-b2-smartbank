const VALID_ROLES = new Set([
    "alert", "alertdialog", "application", "article", "banner", "button", "cell", "checkbox", "columnheader",
    "combobox", "complementary", "contentinfo", "definition", "dialog", "directory", "document", "feed", "figure",
    "form", "grid", "gridcell", "group", "heading", "img", "link", "list", "listbox", "listitem", "log", "main",
    "marquee", "math", "menu", "menubar", "menuitem", "menuitemcheckbox", "menuitemradio", "navigation", "none",
    "note", "option", "presentation", "progressbar", "radio", "radiogroup", "region", "row", "rowgroup",
    "rowheader", "scrollbar", "search", "searchbox", "separator", "slider", "spinbutton", "status", "switch",
    "tab", "table", "tablist", "tabpanel", "term", "textbox", "timer", "toolbar", "tooltip", "tree", "treegrid",
    "treeitem"
]);

// Authors can type any text into the container "role" field; drop values that are not real ARIA roles.
const removeInvalidRoles = () => {
    document.querySelectorAll("[role]").forEach((element) => {
        const roles = (element.getAttribute("role") || "").trim().split(/\s+/);
        if (!roles.some((role) => VALID_ROLES.has(role))) {
            element.removeAttribute("role");
        }
    });
};

// aria-label is not allowed on role-less generic elements.
const removeLabelsFromGenericElements = () => {
    document.querySelectorAll("div[aria-label]:not([role]), span[aria-label]:not([role])").forEach((element) => {
        element.removeAttribute("aria-label");
    });
};

const markDecorativeImages = () => {
    document.querySelectorAll("img:not([alt])").forEach((image) => image.setAttribute("alt", ""));
};

const addLandmarks = () => {
    const grid = document.querySelector(".root .aem-Grid");
    if (!grid || document.querySelector("main, [role='main']")) {
        return;
    }

    const columns = Array.from(grid.children).filter((child) => child.classList.contains("aem-GridColumn"));
    const fragments = columns.filter((column) => column.classList.contains("experiencefragment"));
    const header = fragments.length > 1 || (fragments.length === 1 && columns.indexOf(fragments[0]) === 0)
        ? fragments[0]
        : null;
    const footer = fragments.length > 1 || (fragments.length === 1 && header === null)
        ? fragments[fragments.length - 1]
        : null;
    const main = columns.find((column) => column !== header && column !== footer);

    if (header && !document.querySelector("header, [role='banner']")) {
        header.setAttribute("role", "banner");
    }
    if (footer && !document.querySelector("footer, [role='contentinfo']")) {
        footer.setAttribute("role", "contentinfo");
    }
    if (main) {
        main.setAttribute("role", "main");
    }
};

// Pages without an authored H1 get a visually hidden one so assistive tech has a page-level heading.
const ensurePageHeading = () => {
    if (document.querySelector("h1")) {
        return;
    }
    const main = document.querySelector("[role='main'], main");
    const title = (document.title || "").trim();
    if (!main || !title) {
        return;
    }
    const heading = document.createElement("h1");
    heading.className = "sb-visually-hidden";
    heading.textContent = title;
    main.insertBefore(heading, main.firstChild);
};

const applyAccessibilityFixes = () => {
    if (window.self !== window.top) {
        return;
    }
    removeInvalidRoles();
    removeLabelsFromGenericElements();
    markDecorativeImages();
    addLandmarks();
    ensurePageHeading();
};

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", applyAccessibilityFixes);
} else {
    applyAccessibilityFixes();
}
