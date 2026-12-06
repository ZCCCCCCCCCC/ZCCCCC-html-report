(() => {
  "use strict";
  const channel = "report-embed-v1";
  const root = document.documentElement;
  let visible = window.parent === window || root.hasAttribute("data-report-visible");

  for (const panel of document.querySelectorAll("[data-report-embed]")) {
    const link = panel.querySelector("[data-embed-open]");
    const stage = panel.querySelector("[data-embed-stage]");
    const status = panel.querySelector("[data-embed-status]");
    const play = panel.querySelector("[data-embed-toggle]");
    const full = panel.querySelector("[data-embed-fullscreen]");
    if (!link || !stage || !status || !play) continue;
    const url = new URL(link.href);
    const local = location.protocol === "file:" ? url.protocol === "file:" :
      url.origin === location.origin && ["http:", "https:"].includes(url.protocol);
    if (!local) { play.disabled = true; status.textContent = "请使用同包的本地演示页。"; continue; }

    let frame, ready = false, playing = false, requested = visible && panel.hasAttribute("data-autoplay"), timer;
    function command(type) {
      frame?.contentWindow?.postMessage({channel, type}, "*");
    }
    function sync() {
      if (!ready) return;
      playing = visible && requested;
      command(playing ? "play" : "pause");
      play.textContent = playing ? "暂停演示" : "开始演示";
      status.textContent = playing ? "演示播放中" : "演示已暂停";
    }
    function load() {
      if (frame) return;
      frame = document.createElement("iframe");
      frame.title = link.dataset.embedTitle || "嵌入的交互演示";
      frame.setAttribute("sandbox", "allow-scripts");
      frame.addEventListener("load", () => command("probe"));
      stage.replaceChildren(frame);
      frame.src = url.href;
      status.textContent = "正在载入演示…";
      timer = setTimeout(() => {
        if (!ready) {
          status.textContent = "演示未确认就绪。可使用「单独打开」查看。";
          play.textContent = "重试嵌入";
        }
      }, 6000);
    }
    window.addEventListener("message", event => {
      if (!frame || event.source !== frame.contentWindow || event.origin !== "null" ||
          event.data?.channel !== channel || event.data.type !== "ready") return;
      clearTimeout(timer);
      ready = true;
      sync();
    });
    play.addEventListener("click", () => {
      if (frame && !ready && play.textContent === "重试嵌入") {
        frame.remove(); frame = null;
      }
      requested = !playing;
      load(); sync();
    });
    full?.addEventListener("click", async () => {
      try {
        if (document.fullscreenElement === panel) await document.exitFullscreen();
        else await panel.requestFullscreen();
      } catch { status.textContent = "当前环境不支持全屏，可使用「单独打开」。"; }
    });
    document.addEventListener("report:visible", () => {
      visible = true;
      requested = panel.hasAttribute("data-autoplay");
      if (requested) load();
      sync();
    });
    document.addEventListener("report:hidden", () => {
      visible = false;
      requested = false;
      sync();
    });
    window.addEventListener("pagehide", () => command("pause"));
    if (panel.hasAttribute("data-preload") || requested) load();
  }
})();
