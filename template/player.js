"use strict";

const viewport = document.getElementById("viewport");
const navigation = document.getElementById("nav-content");
const sidebar = document.getElementById("sidebar");
const statusBanner = document.getElementById("player-status");
const effectSelector = document.getElementById("effect-selector");
const pageMotionSelector = document.getElementById("page-motion-selector");
let pageMotion = ReportBridge.savedMotion();
const shutter = document.getElementById("shutter");
const matrix = document.getElementById("matrix");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

var flatPages = [];
var currentIndex = -1;
let currentFrame = document.getElementById("content-frame");
let activeToken;
let pending;
let finishEffect;
let isLaserActive = false;
let serial = 0;

function setChapter(group, expanded) {
    group.classList.toggle("collapsed", !expanded);
    group.querySelector(".chapter-title").setAttribute("aria-expanded", String(expanded));
    group.querySelector(".chapter-content").inert = !expanded;
}

function reflectChapters() {
    const action = document.getElementById("toggle-all-btn");
    const anyExpanded = !!navigation.querySelector(".chapter-group:not(.collapsed)");
    action.querySelector("span").textContent = anyExpanded ? "全部折叠" : "全部展开";
    action.querySelector("svg").style.transform = anyExpanded ? "rotate(0deg)" : "rotate(180deg)";
}

function initNav() {
    const savedEffect = localStorage.getItem("ppt_fx");
    if ([...effectSelector.options].some(option => option.value === savedEffect)) effectSelector.value = savedEffect;
    if (pageMotionSelector && [...pageMotionSelector.options].some(option => option.value === pageMotion)) {
        pageMotionSelector.value = pageMotion;
    }
    navigation.replaceChildren();
    flatPages = [];
    for (const [chapterIndex, chapter] of structure.entries()) {
        const color = chapterColors[chapter.prefix] || "#94a3b8";
        const group = document.createElement("div");
        group.className = "chapter-group";

        const heading = document.createElement("button");
        heading.type = "button";
        heading.className = "chapter-title";
        heading.style.color = color;
        heading.innerHTML = '<span class="chapter-dot" aria-hidden="true"></span>' +
            '<svg class="chapter-icon" aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M6 9l6 6 6-6"/></svg>';
        heading.querySelector(".chapter-dot").style.background = color;
        heading.querySelector(".chapter-dot").style.boxShadow = "0 0 6px " + color;
        heading.insertBefore(document.createTextNode(chapter.chapter), heading.lastChild);

        const content = document.createElement("div");
        content.id = "chapter-pages-" + chapterIndex;
        content.className = "chapter-content";
        heading.setAttribute("aria-controls", content.id);
        heading.onclick = () => {
            setChapter(group, group.classList.contains("collapsed"));
            reflectChapters();
        };

        for (const [pageIndex, page] of chapter.pages.entries()) {
            const label = page.label || (chapter.prefix + "-" + String(pageIndex + 1).padStart(2, "0"));
            const item = document.createElement("button");
            item.type = "button";
            item.className = "page-item";
            item.style.setProperty("--item-color", color);
            const index = flatPages.length;
            const badge = document.createElement("span");
            badge.className = "page-index";
            badge.textContent = label;
            const title = document.createElement("span");
            title.textContent = page.title;
            item.append(badge, title);
            item.onclick = () => loadPage(index);
            content.append(item);
            flatPages.push({ label, title: page.title, url: page.url, href: new URL(page.url, location.href).href,
                mode: page.mode === "scroll" ? "scroll" : "fixed", bridge: page.bridge === true, item });
        }
        group.append(heading, content);
        navigation.append(group);
        setChapter(group, true);
    }
    reflectChapters();
    document.getElementById("total-count").textContent = String(flatPages.length);
    const last = Number(sessionStorage.getItem("ppt_last_idx"));
    if (flatPages.length) loadPage(flatPages[last] ? last : 0, { immediate: true, force: true });
}

function showStatus(message) {
    statusBanner.textContent = message;
    statusBanner.hidden = !message;
}

function clearEffect() {
    clearTimeout(finishEffect);
    currentFrame.className = "slide-frame";
    shutter.classList.remove("active", "closed");
    matrix.classList.remove("active", "leaving");
}

function cancelPending() {
    if (pending) {
        clearTimeout(pending.deadline);
        clearTimeout(pending.exitTimer);
        pending.frame.remove();
        pending = null;
    }
    viewport.removeAttribute("aria-busy");
    clearEffect();
}

function loadPage(index, { immediate = false, force = false } = {}) {
    const slide = flatPages[index];
    if (!Number.isInteger(index) || !slide || (!force && pending?.index === index)) return;
    cancelPending();
    showStatus("");
    if (index === currentIndex && !force) return;

    // Each request owns an iframe. A cancelled load can never update the visible frame or its metadata.
    const frame = document.createElement("iframe");
    frame.className = "slide-frame staged-frame";
    frame.title = slide.title;
    frame.tabIndex = -1;
    frame.inert = true;
    frame.setAttribute("aria-hidden", "true");
    frame.setAttribute("allowfullscreen", "");
    frame.setAttribute("scrolling", slide.mode === "fixed" ? "no" : "auto");
    const token = String(++serial);
    const effect = immediate || currentIndex < 0 || reducedMotion.matches ? "none" : effectSelector.value;
    const request = { index, slide, frame, token, effect, exitTimer: null, loaded: false };
    pending = request;
    viewport.setAttribute("aria-busy", "true");

    request.deadline = setTimeout(() => failPage(request), 12000);
    frame.addEventListener("load", () => preparePage(request), { once: true });
    frame.addEventListener("error", () => failPage(request), { once: true });
    frame.src = slide.href;
    viewport.prepend(frame);
}

function failPage(request) {
    if (request !== pending) return;
    cancelPending();
    showStatus("无法加载页面 · " + request.slide.title);
}

function preparePage(request) {
    if (request !== pending) return;
    const { frame, slide, token } = request;
    const doc = frame.contentDocument;
    if (!doc && location.protocol !== "file:" && new URL(slide.href).origin === location.origin) {
        failPage(request);
        return;
    }
    if (doc) {
        const entry = frame.contentWindow.performance.getEntriesByType("navigation")[0];
        if (entry?.responseStatus >= 400 || new URL(doc.URL).href !== slide.href) {
            failPage(request);
            return;
        }
    }
    const links = flatPages.map(({ label, href }) => ({ label, href }));
    const childBridge = doc && frame.contentWindow.ReportBridge;
    if (!slide.bridge && doc && !childBridge) {
        ReportBridge.bind(doc, { mode: slide.mode, links, send: message => {
            if (frame === currentFrame) handleMessage(message);
        } });
    }
    if (slide.bridge || childBridge) {
        frame.contentWindow.postMessage({ channel: ReportBridge.channel, type: "connect", token,
            mode: slide.mode, links, motion: pageMotion }, ReportBridge.targetOrigin());
        if (slide.bridge) return;
    }
    startTransition(request);
}

function startTransition(request) {
    if (request !== pending || request.loaded) return;
    request.loaded = true;
    clearTimeout(request.deadline);
    if (request.effect === "none" || reducedMotion.matches) {
        request.effect = "none";
        commitPage(request);
        return;
    }
    const effect = request.effect;
    const target = currentFrame;
    if (effect === "shutter") {
        shutter.classList.add("active");
        shutter.offsetWidth; // Establish the open position before animating the panels.
        shutter.classList.add("closed");
    } else if (effect === "matrix") {
        matrix.classList.add("active");
        matrix.offsetWidth;
        matrix.classList.add("leaving");
        target.classList.add("fx-matrix");
    } else {
        if (effect === "wipe") {
            target.classList.add("wipe-transition");
            target.offsetWidth;
        }
        target.classList.add("fx-" + effect);
    }
    request.exitTimer = setTimeout(() => commitPage(request), effect === "shutter" || effect === "matrix" ? 400 : 320);
}

function commitPage(request) {
    if (request !== pending) return;
    const { frame, index, slide, token, effect } = request;
    pending = null;
    sendSlideState(currentFrame, activeToken, "hidden");
    currentFrame.remove();
    currentFrame = frame;
    activeToken = token;
    frame.id = "content-frame";
    frame.classList.remove("staged-frame");
    frame.removeAttribute("aria-hidden");
    frame.removeAttribute("tabindex");
    frame.inert = false;
    viewport.dataset.mode = slide.mode;
    currentIndex = index;
    document.getElementById("current-index").textContent = slide.label;
    flatPages.forEach(({ item }, i) => {
        item.classList.toggle("active", i === index);
        if (i === index) item.setAttribute("aria-current", "page");
        else item.removeAttribute("aria-current");
    });
    if (!sidebar.inert) slide.item.scrollIntoView({ block: "nearest" });
    sessionStorage.setItem("ppt_last_idx", String(index));
    viewport.removeAttribute("aria-busy");
    requestAnimationFrame(() => {
        if (frame === currentFrame) sendSlideState(frame, token, "visible");
    });

    if (effect === "none") return;
    if (effect === "shutter") {
        shutter.classList.remove("closed");
    } else if (effect !== "matrix" && effect !== "glitch") {
        if (effect === "wipe") frame.classList.add("wipe-transition");
        frame.classList.add("fx-" + effect);
        frame.offsetWidth;
        frame.classList.remove("fx-" + effect);
    }
    finishEffect = setTimeout(clearEffect, 650);
}

function handleMessage(message) {
    if (message.action === "go") {
        const index = flatPages.findIndex(slide => slide.label === message.label);
        if (index >= 0) loadPage(index);
    } else if (ReportBridge.actions.has(message.action)) {
        runAction(message.action);
    }
}

window.addEventListener("message", event => {
    const message = event.data;
    if (message?.channel !== ReportBridge.channel || !ReportBridge.localOrigin(event.origin)) return;
    if (pending && message.type === "ready" && event.source === pending.frame.contentWindow &&
        message.token === pending.token) {
        if (message.href === pending.slide.href) startTransition(pending);
        else failPage(pending);
    }
    if (message.type === "action" && message.token === activeToken && event.source === currentFrame.contentWindow) {
        handleMessage(message);
    }
});

function sendSlideState(frame, token, type) {
    if (frame?.contentWindow && token) frame.contentWindow.postMessage({
        channel: ReportBridge.channel, type, token, motion: pageMotion
    }, ReportBridge.targetOrigin());
}
function savePageMotion(value) {
    pageMotion = value;
    try { localStorage.setItem("report_page_motion", value); } catch {}
    sendSlideState(currentFrame, activeToken, "motion");
    sendSlideState(pending?.frame, pending?.token, "motion");
}

function saveEffect(value) { localStorage.setItem("ppt_fx", value); }
function nextPage() { loadPage((pending?.index ?? currentIndex) + 1); }
function prevPage() { loadPage((pending?.index ?? currentIndex) - 1); }

function toggleAllChapters() {
    const expand = !navigation.querySelector(".chapter-group:not(.collapsed)");
    navigation.querySelectorAll(".chapter-group").forEach(group => setChapter(group, expand));
    reflectChapters();
}

function toggleSidebar() {
    const hidden = sidebar.classList.toggle("collapsed");
    if (hidden && sidebar.contains(document.activeElement)) viewport.focus();
    sidebar.inert = hidden;
    document.getElementById("sidebar-toggle").setAttribute("aria-expanded", String(!hidden));
}

function toggleFullScreen() {
    const change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    change.catch(() => showStatus("此浏览环境暂无法切换全屏"));
}

function toggleLaser() {
    isLaserActive = !isLaserActive;
    document.getElementById("laser").style.display = isLaserActive ? "block" : "none";
    document.getElementById("laser-overlay").classList.toggle("active", isLaserActive);
    const button = document.getElementById("laser-btn");
    button.style.color = isLaserActive ? "#ef4444" : "";
    button.setAttribute("aria-pressed", String(isLaserActive));
}

function toggleToolbar() {
    const controls = document.getElementById("controls");
    const hidden = controls.hidden;
    controls.hidden = !hidden;
    document.getElementById("hint").hidden = !hidden;
    handleResize();
}

const globalActions = {
    next: nextPage, previous: prevPage, first: () => loadPage(0), last: () => loadPage(flatPages.length - 1),
    sidebar: toggleSidebar, fullscreen: toggleFullScreen, laser: toggleLaser, toolbar: toggleToolbar
};

function runAction(action) { globalActions[action](); }

document.addEventListener("keydown", event => {
    const action = ReportBridge.keyAction(event, "fixed");
    if (action) {
        event.preventDefault();
        runAction(action);
    }
});

window.addEventListener("mousemove", event => {
    if (!isLaserActive) return;
    const laser = document.getElementById("laser");
    laser.style.left = event.clientX + "px";
    laser.style.top = event.clientY + "px";
});

function handleResize() {
    const controls = document.getElementById("controls");
    const height = viewport.clientHeight;
    const reserved = controls.hidden ? 0 : controls.offsetHeight + 32;
    const slideHeight = Math.min(viewport.clientWidth * 1080 / 1920, Math.max(0, height - reserved));
    const scale = slideHeight / 1080;
    const lift = Math.max(0, reserved - (height - slideHeight) / 2);
    viewport.style.setProperty("--ppt-scale", String(scale));
    viewport.style.setProperty("--ppt-lift", lift + "px");
}

new ResizeObserver(handleResize).observe(viewport);
handleResize();
initNav();
