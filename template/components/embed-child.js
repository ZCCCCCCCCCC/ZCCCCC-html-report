(() => {
  "use strict";
  const channel = "report-embed-v1";
  if (window === window.parent) return;
  function ready() { window.parent.postMessage({channel, type:"ready"}, "*"); }
  window.addEventListener("message", event => {
    const msg = event.data;
    if (event.source !== window.parent || msg?.channel !== channel) return;
    if (msg.type === "probe") ready();
    if (msg.type === "play" || msg.type === "pause")
      document.dispatchEvent(new Event("report-embed:" + msg.type));
  });
  ready();
})();
