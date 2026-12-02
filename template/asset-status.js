function bindReportAssetStatus(group) {
    const media = group.querySelector("img, video, audio");
    const notice = group.querySelector("[data-report-status]");
    if (!media || !notice) return;

    const failedSources = new Set();
    const loaded = () => {
        notice.hidden = true;
        failedSources.clear();
    };
    media.addEventListener("error", event => {
        if (event.target === media) {
            notice.hidden = false;
        } else if (event.target.tagName === "SOURCE") {
            failedSources.add(event.target);
            if (failedSources.size === media.querySelectorAll("source").length) notice.hidden = false;
        }
    }, true);
    media.addEventListener("load", loaded);
    media.addEventListener("loadeddata", loaded);
    if (media.error || (media instanceof HTMLImageElement && media.complete &&
        (media.currentSrc || media.hasAttribute("src") || media.hasAttribute("srcset")) && !media.naturalWidth)) {
        notice.hidden = false;
    }
}

document.querySelectorAll("[data-report-asset]").forEach(bindReportAssetStatus);
