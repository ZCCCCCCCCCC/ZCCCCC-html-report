document.querySelectorAll("[data-report-asset]").forEach(group => {
    const media = group.querySelector("img, video, audio");
    const notice = group.querySelector("[data-report-status]");
    if (!media || !notice) return;

    const failed = () => { notice.hidden = false; };
    const loaded = () => { notice.hidden = true; };
    media.addEventListener("error", failed);
    media.addEventListener("load", loaded);
    media.addEventListener("loadeddata", loaded);
    if (media.error || (media instanceof HTMLImageElement && media.complete &&
        media.getAttribute("src") && !media.naturalWidth)) failed();
});
