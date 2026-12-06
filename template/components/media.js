(function (components) {
    "use strict";
    const {el, mount, tabs} = components;
    const labels = {available:"可访问", missing:"待补", restricted:"访问受限"};
    function catalog(data) {
        return new Map((data.assets ?? []).map(item => [item.id,item]));
    }
    function url(asset, base) {
        if (asset?.status === "available" && asset.path) return base + asset.path;
        return null;
    }
    function empty(asset) {
        return el("div", {class:"media-placeholder",role:"status"}, asset?.placeholder || "暂无可展示素材");
    }
    function field(title, text) { return el("div", {},el("dt", {},title),el("dd", {},text)); }
    function facts(item) {
        return el("aside", {class:"glass-card media-facts"}, el("h2", {},item.title ?? item.label),el("dl", {},
            field("需求",item.need),field("应用方式",item.approach),field("示例价值",item.value)));
    }
    function figure(asset, base, caption, alt) {
        const src = url(asset,base);
        if (!src) return empty(asset);
        const media = asset.kind === "video"
            ? el("video", {src,controls:"",preload:"metadata",playsinline:""})
            : el("img", {src,alt:alt || caption});
        const notice = el("p", {class:"report-caption",role:"status",hidden:"","data-report-status":""},"素材加载失败，请检查本地资源。");
        const button = el("button", {type:"button",class:"button-like"},"全屏");
        button.addEventListener("click", async () => {
            try { await media.requestFullscreen(); }
            catch { notice.hidden = false; notice.textContent = "当前环境无法全屏，仍可在页面内查看。"; }
        });
        const item = el("figure", {class:"glass-card media-figure","data-report-asset":asset.id},
            el("div", {class:"media-frame"},media),el("figcaption", {},el("p", {},caption),button),notice);
        bindReportAssetStatus(item);
        return item;
    }
    function comparison(view,data) {
        const assets = catalog(data), base = data.base ?? "../";
        view.replaceChildren(tabs("同视角图组",data.groups,item => {
            const before = assets.get(item.before), after = assets.get(item.after);
            const first = url(before,base), second = url(after,base);
            const aside = facts(item);
            if (!first || !second) return el("div",{class:"media-split"},empty(first ? after : before),aside);
            const range = el("input", {type:"range",min:0,max:100,value:50,"aria-label":"原图可见比例"});
            const position = el("output", {class:"comparison-value"},"50%");
            const window = el("div", {class:"compare-window"},
                el("img", {src:second,alt:item.altAfter}),
                el("img", {class:"compare-reveal",src:first,alt:item.altBefore}),
                el("span", {class:"compare-divider","aria-hidden":"true"},"↔"),
                el("span", {class:"compare-tag before"},"原图"),
                el("span", {class:"compare-tag after"},"优化图"));
            const notice = el("p", {role:"status",class:"report-caption",hidden:""},"对比图加载失败，请核对该图组的本地文件。");
            window.querySelectorAll("img").forEach(img => img.addEventListener("error", () => { notice.hidden = false; }));
            function update() {
                window.style.setProperty("--split", range.value + "%");
                position.textContent = range.value + "%";
                range.setAttribute("aria-valuetext", "原图 " + range.value + "%");
            }
            const autoSweep = item.autoSweep ?? data.autoSweep ?? false;
            let motionFrame = 0;
            let stillWaiting = true;
            let detach = () => {};
            function stopSweep() {
                stillWaiting = false;
                cancelAnimationFrame(motionFrame);
                window.dataset.sweepState = "settled";
                detach();
            }
            function startSweep() {
                if (!stillWaiting || !autoSweep) return;
                if (!window.isConnected) { stopSweep(); return; }
                const root = document.documentElement;
                if (root.dataset.reportMotion === "reduce" ||
                    (!root.dataset.reportMotion && matchMedia("(prefers-reduced-motion: reduce)").matches)) {
                    stopSweep();
                    return;
                }
                stillWaiting = false;
                window.dataset.sweepState = "playing";
                range.value = 100;
                update();
                const start = performance.now();
                const ease = t => (1 - Math.cos(t * Math.PI)) / 2;
                function tick(now) {
                    if (!window.isConnected) { stopSweep(); return; }
                    const t = now - start;
                    if (t < 240) range.value = 100;
                    else if (t < 1050) range.value = Math.round(100 * (1 - ease((t - 240) / 810)));
                    else if (t < 1400) range.value = 0;
                    else if (t < 2000) range.value = Math.round(50 * ease((t - 1400) / 600));
                    else { range.value = 50; update(); stopSweep(); return; }
                    update();
                    motionFrame = requestAnimationFrame(tick);
                }
                motionFrame = requestAnimationFrame(tick);
            }
            if (autoSweep) {
                window.dataset.sweepState = "waiting";
                const cancelForMotion = () => {
                    if (document.documentElement.dataset.reportMotion === "reduce") {
                        range.value = 50; update(); stopSweep();
                    }
                };
                document.addEventListener("report:visible", startSweep);
                document.addEventListener("report:hidden", stopSweep);
                document.addEventListener("report:motion", cancelForMotion);
                detach = () => {
                    document.removeEventListener("report:visible", startSweep);
                    document.removeEventListener("report:hidden", stopSweep);
                    document.removeEventListener("report:motion", cancelForMotion);
                };
                requestAnimationFrame(() => {
                    if (!window.isConnected) { stopSweep(); return; }
                    if (document.documentElement.hasAttribute("data-report-visible") || globalThis === globalThis.parent) startSweep();
                });
                range.addEventListener("focus", stopSweep);
            } else window.dataset.sweepState = "settled";
            function move(event) {
                const box = window.getBoundingClientRect();
                range.value = Math.round(Math.max(0,Math.min(100, (event.clientX-box.left)*100/box.width)));
                update();
            }
            window.addEventListener("pointerdown", event => {
                if (event.button !== 0) return;
                event.preventDefault();
                window.setPointerCapture(event.pointerId);
                range.focus({preventScroll:true});
                move(event);
            });
            window.addEventListener("pointermove", event => {
                if (window.hasPointerCapture(event.pointerId)) move(event);
            });
            range.addEventListener("input", () => { stopSweep(); update(); });
            update();
            return el("div",{class:"media-split"},el("article",{class:"glass-card comparison"},
                window,el("div",{class:"comparison-control"},el("span",{},"原图比例"),range,position),notice),aside);
        }));
    }
    function showcase(view,data) {
        const assets = catalog(data), base = data.base ?? "../";
        view.replaceChildren(tabs("预览素材",data.items,item => el("div",{class:"media-split"},
            figure(assets.get(item.asset),base,item.caption,item.alt),facts(item))));
    }
    function deliverables(view,data) {
        const assets = catalog(data), base = data.base ?? "../";
        const cards = data.files.map(file => {
            const asset = assets.get(file.asset);
            const src = url(asset,base);
            return el("article",{class:"glass-card deliverable"},
                el("span",{class:"file-format"},file.format),el("h2",{},file.title),
                el("p",{class:"muted"},file.description),
                el("dl",{class:"deliverable-info"},field("文件状态",labels[asset?.status] ?? "待登记"),
                    field("可编辑性",file.editability)),
                src ? el("a",{class:"button-like",href:src,target:file.inline ? "_blank" : null,
                    rel:file.inline ? "noopener" : null,download:file.inline ? null : ""}, file.inline ? "打开示例" : "下载示例")
                    : el("p",{class:"muted",role:"status"},asset?.placeholder ?? "素材待登记"));
        });
        view.replaceChildren(el("div",{class:"deliverables"},cards));
    }
    function gallery(view,data) {
        const assets = catalog(data), base = data.base ?? "../";
        const cases = data.items.map(item => ({...item,thumbnail:url(assets.get(item.thumbnail),base)}));
        view.replaceChildren(el("div",{class:"case-gallery"}, tabs("案例图库",cases,item => el("div",{class:"media-split"},
            figure(assets.get(item.asset),base,item.caption,item.alt),facts(item)))));
    }
    mount("comparison",comparison);
    mount("showcase",showcase);
    mount("deliverables",deliverables);
    mount("gallery",gallery);
})(ReportComponents);
