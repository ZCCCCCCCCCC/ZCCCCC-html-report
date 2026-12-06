"""Run: python tests/check-interactive.py <assembled, or freshly extracted, report>."""
import re
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root = Path(sys.argv[1]).resolve()
entry = root / "点此开始演示.html"
if not entry.exists():
    entry = root / "index.html"


def wait_attr(locator, name, value):
    expect(locator).to_have_attribute(name, value, timeout=7000)


with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="msedge", headless=True,
        args=["--enable-webgl", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    ctx = browser.new_context(offline=True, viewport={"width": 1440, "height": 900})
    page = ctx.new_page()
    failures = []
    page.on("pageerror", lambda e: failures.append(str(e)))
    page.on("requestfailed", lambda r: failures.append(r.url + ": " + str(r.failure))
            if r.failure != "net::ERR_ABORTED" else None)
    page.goto(entry.as_uri(), wait_until="load")
    current = page.locator(".page-item[aria-current=page]")
    page.locator("#effect-selector").select_option("none")
    # The browser stores settings per file origin differently; explicitly exercise player preference.
    expect(page.locator("#page-motion-selector")).to_have_value("full")
    slide = page.frame_locator("#content-frame")
    html = slide.locator("html")

    def go(title):
        page.locator(".page-item").filter(has_text=title).click()
        expect(current).to_contain_text(title, timeout=8000)
        expect(html).to_have_attribute("data-report-visible", "", timeout=8000)

    for title in ("汇报封面", "过渡：章节名称", "致谢页", "汇报封面"):
        go(title)
        expect(html).to_have_attribute("data-report-motion", "full")
        assert slide.locator("body").evaluate(
            "b=>b.getAnimations({subtree:true}).some(a=>a.playState==='running')"), title
    page.locator("#page-motion-selector").select_option("reduce")
    go("致谢页")
    expect(html).to_have_attribute("data-report-motion", "reduce")
    expect(slide.locator(".info")).to_have_css("opacity", "1")
    assert slide.locator("body").evaluate("b=>b.getAnimations({subtree:true}).length===0")
    page.locator("#page-motion-selector").select_option("full")

    go("同视角图片对比")
    slider = slide.get_by_role("slider")
    sweep = slide.locator(".compare-window")
    wait_attr(sweep, "data-sweep-state", "playing")
    assert slider.evaluate("""node=>new Promise(resolve=>{
        const started=performance.now();
        function sample() { if (node.value==="0") resolve(true);
            else if (performance.now()-started>2700) resolve(false);
            else requestAnimationFrame(sample); }
        sample();
    })"""), "Curtain did not reach the fully optimized image"
    wait_attr(sweep, "data-sweep-state", "settled")
    expect(slider).to_have_value("50")
    slide.get_by_role("tab", name="平面图 B").click()
    wait_attr(sweep, "data-sweep-state", "playing")
    slider.focus()
    wait_attr(sweep, "data-sweep-state", "settled")
    slider.press("ArrowLeft")
    assert "同视角" in current.inner_text()
    print("PASS: animation lifecycle, reduced content, auto-sweep and local input")

    go("页内 HTML 交互")
    expect(slide.locator("[data-embed-status]")).to_have_text("演示播放中", timeout=7000)
    slide.locator("[data-embed-toggle]").click()
    expect(slide.locator("[data-embed-status]")).to_have_text("演示已暂停")
    go("汇报封面")
    go("页内 HTML 交互")
    expect(slide.locator("[data-embed-status]")).to_have_text("演示播放中", timeout=7000)
    print("PASS: local iframe autoplay, pause and return")

    go("工程案例与三维")
    model = slide.locator("[data-report-model]")
    wait_attr(model, "data-state", "ready")
    top = model.locator('[data-model-view="top"]')
    top.click()
    expect(top).to_have_attribute("aria-pressed", "true")
    model.locator("[data-model-reset]").click()
    expect(model.locator('[data-model-view="whole"]')).to_have_attribute("aria-pressed", "true")
    print("PASS: offline GLB viewer, preset, reset")

    slides = list(dict.fromkeys(re.findall(r'\burl["\x27]?\s*:\s*["\x27]([^"\x27]+\.html)', (root/"index.html").read_text(encoding="utf-8"))))
    assert len(slides) >= 26
    for relative in slides:
        page.goto((root/relative).as_uri(), wait_until="load")
        assert page.evaluate("document.body.innerText.trim().length>20"), relative
    assert not failures, failures
    print(f"PASS: {len(slides)} slides opened offline")
    browser.close()
