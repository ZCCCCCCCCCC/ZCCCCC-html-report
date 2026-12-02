(function () {
    "use strict";

    const channel = "zccccc-report";
    const controls = [
        "input", "textarea", "select", "button", "a[href]", "summary", "audio", "video",
        "[contenteditable]:not([contenteditable='false'])", "[data-report-local-keys]",
        "[role=button]", "[role=checkbox]", "[role=combobox]", "[role=listbox]", "[role=menu]",
        "[role=radio]", "[role=slider]", "[role=spinbutton]", "[role=switch]", "[role=tab]", "[role=textbox]"
    ].join(",");
    const actions = new Set(["next", "previous", "first", "last", "sidebar", "fullscreen", "laser", "toolbar"]);
    const scrollKeys = new Set(["ArrowUp", "ArrowDown", " ", "Home", "End"]);
    const keys = {
        ArrowRight: "next", ArrowDown: "next", " ": "next", ArrowLeft: "previous", ArrowUp: "previous",
        Home: "first", End: "last", b: "sidebar", f: "fullscreen", l: "laser", h: "toolbar"
    };

    function keyAction(event, mode) {
        const action = keys[event.key.toLowerCase()] || keys[event.key];
        const doc = event.target.ownerDocument;
        if (!actions.has(action) || event.defaultPrevented || event.isComposing || event.keyCode === 229 ||
            event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
            (doc?.fullscreenElement && doc.fullscreenElement !== doc.documentElement) ||
            event.composedPath().some(node => node.isContentEditable || node.matches?.(controls)) ||
            (mode === "scroll" && scrollKeys.has(event.key))) return null;
        if (event.repeat && ["sidebar", "fullscreen", "laser", "toolbar"].includes(action)) return null;
        return action;
    }

    function slideLink(event, links) {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
            event.altKey || event.shiftKey) return null;
        const anchor = event.target.closest?.("a[href]");
        if (!anchor || (anchor.target && anchor.target !== "_self") || anchor.hasAttribute("download")) return null;
        return links.find(link => link.label === anchor.dataset.reportSlide || link.href === anchor.href);
    }

    function bind(doc, { mode, links, send }) {
        doc.documentElement.dataset.reportMode = mode;
        // Leave native scrolling within explicit controls alone; the mode applies to the page root.
        doc.documentElement.style.overflow = mode === "fixed" ? "hidden" : "";
        doc.addEventListener("keydown", event => {
            const action = keyAction(event, mode);
            if (action) {
                event.preventDefault();
                send({ action });
            }
        });
        doc.addEventListener("click", event => {
            const destination = slideLink(event, links);
            if (destination) {
                event.preventDefault();
                send({ action: "go", label: destination.label });
            }
        });
    }

    function localOrigin(origin) {
        return location.protocol === "file:" ? origin === "null" : origin === location.origin;
    }

    function targetOrigin() {
        return location.protocol === "file:" ? "*" : location.origin;
    }

    window.ReportBridge = { channel, actions, keyAction, bind, localOrigin, targetOrigin };
    if (window === window.parent) return;

    let connection;
    window.addEventListener("message", event => {
        const data = event.data;
        if (event.source !== window.parent || !localOrigin(event.origin) ||
            data?.channel !== channel || data.type !== "connect" || typeof data.token !== "string") return;
        if (!connection) {
            connection = data;
            bind(document, {
                mode: data.mode,
                links: data.links,
                send(message) {
                    window.parent.postMessage({ channel, type: "action", token: connection.token, ...message }, targetOrigin());
                }
            });
        }
        window.parent.postMessage({ channel, type: "ready", token: data.token, href: location.href }, targetOrigin());
    });
})();
