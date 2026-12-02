/* DOM construction with text nodes keeps configurable copy separate from markup. */
(function (root) {
    "use strict";
    function el(tag, attrs = {}, ...children) {
        const node = document.createElement(tag);
        for (const [name, value] of Object.entries(attrs)) {
            if (value !== null && value !== undefined) node.setAttribute(name, value);
        }
        node.append(...children.flat().filter(child => child !== null && child !== undefined));
        return node;
    }

    async function config(host) {
        const source = host.querySelector('script[type="application/json"]');
        if (source.textContent.trim()) return JSON.parse(source.textContent);
        if (source.dataset.src && location.protocol !== "file:") {
            const response = await fetch(source.dataset.src);
            if (response.ok) return response.json();
        }
        throw new Error("请通过装配后的离线工程或本机 HTTP 打开此数据示例。");
    }

    async function mount(name, render) {
        for (const host of document.querySelectorAll('[data-component="' + name + '"]')) {
            try {
                render(host.querySelector("[data-view]"), await config(host));
            } catch (error) {
                host.querySelector("[data-view]").replaceChildren(el("p", {role:"status"}, error.message));
                host.dataset.componentError = "true";
            }
        }
    }
    root.ReportComponents = {el, mount};
})(globalThis);
