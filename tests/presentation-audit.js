async (page) => {
    const options = "__REPORT_QA_OPTIONS__";
    const start_at = new Date().toISOString();
    const tests = [];
    const issues = [];
    let scope = "setup";
    const wait = ms => page.waitForTimeout(ms);
    const capture = name => page.screenshot({ path: "screenshots/" + name + ".png", timeout: 15000 });
    const assert = (condition, message, detail) => {
        if (!condition) throw new Error(message + (detail === undefined ? "" : " " + JSON.stringify(detail)));
    };
    const run = async (id, description, fn) => {
        scope = id;
        const started = new Date().toISOString();
        try {
            const evidence = await fn();
            tests.push({ id, description, status: "pass", start_at: started, end_at: new Date().toISOString(), evidence });
        } catch (error) {
            tests.push({ id, description, status: "fail", start_at: started, end_at: new Date().toISOString(), error: String(error) });
            await capture("failure-" + id).catch(() => {});
        }
    };

    await page.route("**/*", route => {
        const url = route.request().url();
        if (url.startsWith(options.origin + "/") || url.startsWith("file:")) return route.continue();
        issues.push({ scope, type: "external", url });
        return route.abort("internetdisconnected");
    });
    page.on("pageerror", error => issues.push({ scope, type: "exception", message: error.message }));
    page.on("console", message => {
        if (message.type() === "error") issues.push({ scope, type: "console", message: message.text(), url: message.location().url });
    });
    page.on("response", response => {
        if (response.status() >= 400) issues.push({ scope, type: "http", status: response.status(), url: response.url() });
    });
    page.setDefaultTimeout(6000);
    const iframe = page.frameLocator("#content-frame");
    const toolbar = page.locator("#controls");
    const selector = page.locator("#effect-selector");
    const entries = page.locator(".page-item");
    const press = key => page.keyboard.press(key);
    const planned = [
        ["C00-01", "封面.html", "cover", "fixed"], ["C00-02", "目录.html", "contents", "fixed"],
        ["C01-01", "过渡页.html", "chapter-transition", "fixed"], ["C01-02", "内容页-浅色.html", "content-light", "fixed"],
        ["C02-01", "内容页-深色.html", "content-dark", "fixed"], ["C02-02", "图表组件.html", "charts", "scroll"],
        ["C02-03", "数据看板.html", "dashboard", "scroll"], ["C02-04", "长文滚轴报告.html", "long-report", "scroll"],
        ["C07-01", "致谢.html", "thanks", "fixed"]
    ];
    const open = async (url = options.origin + "/index.html") => {
        await page.goto(url);
        await page.waitForFunction(() => document.querySelector(".page-item[aria-current=page]"));
        await selector.selectOption("none");
    };
    const setPage = async index => {
        await entries.nth(index).click();
        await page.waitForFunction(index => currentIndex === index && !document.getElementById("viewport").hasAttribute("aria-busy"), index);
    };
    const focusHost = () => page.locator("#viewport").focus();
    const focusSlide = () => iframe.locator("body").click({ position: { x: 1000, y: 20 } });
    const state = () => page.evaluate(() => {
        const frame = document.getElementById("content-frame");
        const view = document.getElementById("viewport");
        const active = document.querySelector(".page-item[aria-current=page]");
        const css = getComputedStyle(frame);
        const box = frame.getBoundingClientRect();
        const tools = document.getElementById("controls").getBoundingClientRect();
        return { index: currentIndex, label: document.getElementById("current-index").textContent,
            active: active?.querySelector(".page-index").textContent, activeCount: document.querySelectorAll(".page-item.active").length,
            stored: Number(sessionStorage.getItem("ppt_last_idx")),
            src: decodeURI(frame.src), title: frame.contentDocument?.title ?? null, mode: view.dataset.mode,
            busy: view.hasAttribute("aria-busy"), stageCount: document.querySelectorAll(".staged-frame").length,
            frameClass: frame.className, opacity: Number(css.opacity), filter: css.filter, clip: css.clipPath,
            shutter: getComputedStyle(document.getElementById("shutter")).display,
            matrix: getComputedStyle(document.getElementById("matrix")).display,
            cssTransform: css.transform, box: [box.x, box.y, box.width, box.height, box.bottom],
            view: [view.clientWidth, view.clientHeight], controlsY: tools.top,
            fullscreen: document.fullscreenElement?.id || document.fullscreenElement?.tagName || null };
    });
    const assertState = async index => {
        const observed = await state();
        const [label, file,, mode] = planned[index] || [];
        const expected = await page.evaluate(index => {
            const item = flatPages[index];
            return [item.label, decodeURI(item.href), item.mode];
        }, index);
        assert(observed.index === index && observed.stored === index && observed.activeCount === 1 &&
            observed.label === expected[0] && observed.active === expected[0] && observed.src === expected[1] &&
            observed.mode === expected[2] && !observed.busy && observed.stageCount === 0 &&
            (!label || (observed.label === label && observed.src.endsWith("/" + file) && observed.mode === mode)),
            "Slide, index, highlight and session do not match:", observed);
        return observed;
    };
    const decorate = async (more = []) => {
        await page.evaluate(extra => {
            structure.push({ chapter: "发布前回归夹具", prefix: "QA", pages: [
                { title: "复杂交互", url: "pages/qa-controls.html", bridge: true },
                { title: "旧版页面", url: "pages/qa-legacy.html" },
                ...extra
            ] });
            initNav();
        }, more);
        await page.waitForFunction(() => !document.getElementById("viewport").hasAttribute("aria-busy"));
    };
    const pageMetrics = target => target.locator("html").evaluate(async html => {
        await document.fonts.ready;
        const canvas = document.querySelector(".slide-container");
        const box = canvas?.getBoundingClientRect();
        const root = document.scrollingElement;
        const texts = [...document.querySelectorAll("h1,h2,h3,.card-title,.card-body,.insight-bar")];
        return { title: document.title, mode: html.dataset.reportMode ?? null, rootSize: [root.clientWidth, root.clientHeight],
            scrollSize: [root.scrollWidth, root.scrollHeight], scrollTop: scrollY,
            canvas: box ? [box.width, box.height] : null,
            outliers: texts.filter(element => {
                const rect = element.getBoundingClientRect();
                return rect.left < -2 || rect.top < -2 || rect.right > 1922 || rect.bottom > 1082;
            }).map(element => element.textContent.trim().slice(0, 30)),
            fonts: [...new Set([...document.fonts].filter(face => face.status === "loaded").map(face => face.family))] };
    });

    if (options.suite === "layout") {
        await page.setViewportSize({ width: 1920, height: 1080 });
        await run("L01", "默认入口直接运行、首屏无丢页、九个原版页面可逐页打开", async () => {
            await open(options.origin + "/checkout/template/index.html");
            assert(await entries.count() === 9, "Expected all nine examples in repository checkout");
            await open();
            await page.waitForFunction(() => document.querySelector("#content-frame").contentDocument.fonts.status === "loaded");
            await wait(1050);
            await capture("player-cover-1920");
            const metrics = [];
            for (let index = 0; index < planned.length; index++) {
                await setPage(index);
                const [, , name, mode] = planned[index];
                const layout = await pageMetrics(iframe);
                await assertState(index);
                assert(layout.mode === mode && layout.fonts.includes("Inter") && layout.fonts.includes("Noto Sans SC"),
                    "Incorrect mode or local fonts:", { name, layout });
                if (mode === "fixed") {
                    assert(layout.canvas?.join() === "1920,1080" && layout.scrollSize.join() === "1920,1080" &&
                        !layout.outliers.length, "Content overflows a fixed page:", { name, layout });
                }
                metrics.push({ name, layout });
                if (name === "content-dark" || name === "charts") await capture("player-" + name);
            }
            return metrics;
        });
        for (const [, file, name] of planned) {
            await run("V-" + name, "独立加载原版页面并留存 1920×1080 视觉证据", async () => {
                const response = await page.goto(options.origin + "/pages/" + encodeURIComponent(file));
                assert(response.ok(), "Could not load original example", file);
                const layout = await pageMetrics(page);
                await wait(1650);
                await capture("original-" + name);
                return layout;
            });
        }
        await run("L02", "侧栏、三个规格、悬浮工具条避让和全屏缩放", async () => {
            await open();
            await setPage(3);
            const results = [];
            for (const [width, height] of [[1920, 1080], [1440, 900], [1280, 720], [1024, 768]]) {
                await page.setViewportSize({ width, height });
                await wait(720);
                const layout = await state();
                assert(Math.abs(layout.box[2] / layout.box[3] - 16/9) < 0.005 && layout.box[4] <= layout.controlsY - 2,
                    "Incorrect fit or toolbar covers page", layout);
                if (width === 1280 || width === 1440) await capture("player-light-" + width + "-sidebar");
                results.push(layout);
            }
            await page.setViewportSize({ width: 1440, height: 900 });
            await focusHost();
            await press("b");
            await wait(835);
            const collapsed = await state();
            assert(await page.locator("#sidebar").evaluate(side => side.inert) && collapsed.box[4] <= collapsed.controlsY - 2,
                "Collapsed sidebar or toolbar avoidance incorrect", collapsed);
            await capture("player-light-1440-collapsed");
            await press("h");
            await wait(700);
            const hiddenTools = await state();
            assert(await toolbar.isHidden() && hiddenTools.box[1] > collapsed.box[1], "Toolbar could not release reserved area", hiddenTools);
            await press("h");
            await press("b");
            await wait(730);
            await press("f");
            await page.waitForFunction(() => document.fullscreenElement === document.documentElement);
            await capture("player-fullscreen");
            await press("f");
            await page.waitForFunction(() => !document.fullscreenElement);
            return { results, collapsed, hiddenTools, fullscreenExited: true };
        });
        await run("L03", "三种长页可滚到底、无横向溢出并保留 Home/End", async () => {
            await open();
            const results = [];
            for (const [width, height] of [[1920,1080], [1280,720], [1024,768]]) {
                await page.setViewportSize({ width, height });
                await wait(700);
                for (const index of [5, 6, 7]) {
                    await setPage(index);
                    const name = planned[index][2];
                    if (width === 1280) await capture("player-" + name + "-top");
                    const frame = await page.locator("#content-frame").boundingBox();
                    const reader = { x: frame.x + frame.width * 0.55, y: frame.y + frame.height * 0.55 };
                    await page.mouse.click(reader.x, reader.y);
                    await page.waitForFunction(() => document.activeElement.id === "content-frame");
                    await page.mouse.wheel(0, 6500);
                    await wait(470);
                    const bottom = await pageMetrics(iframe);
                    assert(Math.abs(bottom.scrollTop - (bottom.scrollSize[1] - bottom.rootSize[1])) < 2 &&
                        bottom.scrollTop > 400 && bottom.rootSize[0] === bottom.scrollSize[0],
                        "Long page cannot reach bottom or scrolls horizontally", { name, width, height, bottom });
                    await press("Home");
                    await wait(230);
                    const top = await pageMetrics(iframe);
                    assert(top.scrollTop === 0 && (await state()).index === index, "Home escaped the active long page", { name, width, height, top });
                    await press("PageDown");
                    await wait(230);
                    const paged = await pageMetrics(iframe);
                    assert(paged.scrollTop > 0, "PageDown did not scroll", paged);
                    await press("End");
                    await wait(260);
                    const end = await pageMetrics(iframe);
                    assert(Math.abs(end.scrollTop - bottom.scrollTop) < 2 && (await state()).index === index,
                        "End did not stay within slide", end);
                    if (width === 1280) await capture("player-" + name + "-bottom");
                    results.push({ width, height, name, bottom, fromHome: top.scrollTop, fromPageDown: paged.scrollTop });
                }
            }
            await setPage(3);
            await setPage(7);
            assert((await pageMetrics(iframe)).scrollTop === 0, "Long page did not reopen at its beginning");
            return results;
        });
    }

    if (options.suite === "input") {
        await page.setViewportSize({ width: 1440, height: 900 });
        await run("I01", "父壳翻页、首尾边界、侧栏键盘语义、全折叠和激光", async () => {
            await open();
            await setPage(0);
            await focusHost();
            const movements = [];
            for (const [key, expected] of [["ArrowRight",1],["ArrowDown",2],["Space",3],["ArrowUp",2],["ArrowLeft",1],
                ["Home",0],["ArrowLeft",0],["End",8],["ArrowRight",8]]) {
                await press(key);
                await page.waitForFunction(expected => currentIndex === expected, expected);
                movements.push((await assertState(expected)).label);
            }
            await selector.focus();
            await press("Home");
            assert((await state()).index === 8, "Home from host select triggered global navigation");
            await press("Escape");
            const all = page.locator("#toggle-all-btn");
            await all.focus();
            await press("Space");
            assert(await page.locator(".chapter-content").evaluateAll(nodes => nodes.every(node => node.inert)),
                "Space on button failed to fold chapters");
            await press("Space");
            assert((await state()).index === 8, "Space on the collapse button triggered navigation");
            const heading = page.locator(".chapter-title").first();
            await heading.focus();
            await press("Enter");
            assert(await heading.getAttribute("aria-expanded") === "false", "Chapter heading keyboard activation failed");
            await press("Enter");
            await entries.nth(3).focus();
            await press("Enter");
            await page.waitForFunction(() => currentIndex === 3);
            await page.locator('button[title="下一页"]').click();
            await page.waitForFunction(() => currentIndex === 4);
            await page.locator('button[title="上一页"]').click();
            await page.waitForFunction(() => currentIndex === 3);
            await focusHost();
            await press("b");
            await wait(710);
            await selector.evaluate(element => element.focus());
            assert(await page.locator("#sidebar").evaluate(el => el.inert && !el.contains(document.activeElement)),
                "A hidden sidebar retained keyboard focus");
            await press("b");
            await press("l");
            await page.mouse.move(990, 391);
            const laser = await page.locator("#laser").evaluate(el => [el.style.display, el.style.left, el.style.top]);
            assert(laser.join() === "block,990px,391px", "Laser did not follow the pointer", laser);
            await capture("player-laser");
            await press("l");
            return { movements, laser };
        });
        await run("I02", "跨 iframe 的目录、固定页键盘、旧配置和会话恢复", async () => {
            await open();
            await decorate();
            for (const [label, expected] of [["C01-01",2],["C02-01",4]]) {
                await setPage(1);
                await iframe.locator('[data-report-slide="' + label + '"]').click();
                await page.waitForFunction(expected => currentIndex === expected, expected);
                await assertState(expected);
                if (expected === 2) await capture("player-toc-synced");
            }
            await setPage(3);
            await focusSlide();
            await press("ArrowRight");
            await page.waitForFunction(() => currentIndex === 4);
            await focusSlide();
            await press("f");
            await page.waitForFunction(() => document.fullscreenElement === document.documentElement);
            await press("f");
            await page.waitForFunction(() => !document.fullscreenElement);
            await setPage(10);
            assert((await pageMetrics(iframe)).mode === "fixed", "Legacy unmarked page is not fixed");
            await iframe.getByText("返回封面").click();
            await page.waitForFunction(() => currentIndex === 0);
            await setPage(2);
            await selector.selectOption("wipe");
            await page.reload();
            await page.waitForFunction(() => currentIndex === 2);
            assert(await selector.inputValue() === "wipe", "Effect preference was not restored");
            return await assertState(2);
        });
        await run("I03", "延时输入、选区、Tab/Shift+Tab、下拉、页签、拖动滑块和组合键", async () => {
            await open();
            await decorate();
            await setPage(9);
            const input = iframe.locator("#name");
            const focus = () => iframe.locator("html").evaluate(el => el.ownerDocument.activeElement.id);
            for (let index = 0; index < 3; index++) {
                await input.click();
                await wait(530);
                await page.keyboard.type("a");
                assert(await focus() === "name" && await input.inputValue() === "a".repeat(index + 1),
                    "Delayed input lost iframe focus");
            }
            await press("Control+a");
            const selection = await input.evaluate(el => [el.selectionStart, el.selectionEnd]);
            await page.keyboard.insertText("中文测试");
            assert(selection.join() === "0,3" && await input.inputValue() === "中文测试",
                "Keyboard selection or Unicode input failed", selection);
            await press("Tab");
            assert(await focus() === "select", "Tab did not reach select");
            await press("End");
            await press("Enter");
            await press("Escape");
            assert(await iframe.locator("#select").evaluate(el => el.selectedIndex) === 1, "Native select did not keep its keys");
            await press("Tab");
            assert(await focus() === "tab1", "Tab did not reach the tablist");
            await press("ArrowRight");
            assert(await focus() === "tab2" && await iframe.locator("#panel").textContent() === "页签二", "Local tab arrow failed");
            await press("Tab");
            assert(await focus() === "slider", "Tab did not reach range");
            await press("Shift+Tab");
            assert(await focus() === "tab2", "Shift+Tab did not return to selected tab");
            const slider = iframe.locator("#slider");
            await slider.focus();
            await press("Home");
            await press("ArrowRight");
            assert(await slider.inputValue() === "1", "Direction key did not stay in the slider");
            const box = await slider.boundingBox();
            await page.mouse.move(box.x + 4, box.y + box.height / 2);
            await page.mouse.down();
            await page.mouse.move(box.x + box.width * 0.8, box.y + box.height / 2, { steps: 9 });
            await page.mouse.up();
            const dragged = Number(await slider.inputValue());
            assert(dragged > 65 && dragged < 95, "Slider pointer drag failed", dragged);
            await iframe.locator("#editor").focus();
            await press("Home");
            await page.keyboard.insertText("中");
            assert((await iframe.locator("#editor").textContent()).startsWith("中"), "Editable area missed local keys");
            await iframe.locator("#custom-control").focus();
            await press("ArrowRight");
            await iframe.locator("body").evaluate(body => body.dispatchEvent(
                new KeyboardEvent("keydown", { key: "ArrowRight", isComposing: true, bubbles: true })));
            await assertState(9);
            await capture("player-controls-fixture");
            return { selection, dragged, unicode: await input.inputValue(), active: await focus() };
        });
        await run("I04", "原生视频、键盘隔离、WebM/MP4、进度与进出全屏", async () => {
            await open();
            await decorate();
            await setPage(9);
            await wait(500);
            const samples = [];
            for (const id of ["webm", "mp4"]) {
                const video = iframe.locator("#" + id);
                const info = () => video.evaluate(el => ({ paused: el.paused, time: el.currentTime, duration: el.duration,
                    seekable: el.seekable.length && el.seekable.end(0), error: el.error?.code ?? null,
                    fullscreen: el.ownerDocument.fullscreenElement === el }));
                await video.focus();
                await press("ArrowRight");
                await assertState(9);
                const box = await video.boundingBox();
                const x = box.x + 14;
                const y = box.y + box.height - 28;
                await page.mouse.move(x, y);
                await wait(130);
                await page.mouse.click(x, y);
                await wait(460);
                const playing = await info();
                assert(!playing.paused && playing.time > 0 && playing.seekable >= 5, "Video did not play", { id, playing });
                if (id === "webm") await capture("video-playing");
                await page.mouse.click(x, y);
                await page.mouse.click(box.x + box.width * 0.66, box.y + box.height - 13);
                await wait(340);
                const scrubbed = await info();
                assert(scrubbed.paused && scrubbed.time > 2 && !scrubbed.error, "Media progress did not move", { id, scrubbed });
                if (id === "webm") {
                    await capture("video-seek");
                    await page.mouse.click(box.x + box.width - 42, y);
                    await wait(420);
                    const fullscreen = await info();
                    assert(fullscreen.fullscreen, "Native media full screen failed", fullscreen);
                    await capture("video-fullscreen");
                    await video.evaluate(el => el.ownerDocument.exitFullscreen());
                    await page.waitForFunction(() => !document.fullscreenElement);
                    await wait(730);
                    await assertState(9);
                }
                samples.push({ id, playing, scrubbed });
            }
            const image = await iframe.locator("#preview").evaluate(el => [el.naturalWidth, el.naturalHeight]);
            assert(image.join() === "300,100", "Local image did not decode", image);
            return { samples, image };
        });
        await run("I05", "缺失图片和视频呈现回退并能在资源恢复后清除", async () => {
            await setPage(9);
            for (const [id, valid] of [["preview","preview.svg"],["webm","test.webm"]]) {
                const asset = iframe.locator("#" + id);
                const notice = asset.locator("..").locator("[data-report-status]");
                await asset.evaluate(el => { el.src = "../media/qa-expected-missing"; });
                await notice.waitFor({ state: "visible" });
                await capture("missing-" + id);
                await asset.evaluate((el, valid) => { el.src = "../media/" + valid; }, valid);
                await notice.waitFor({ state: "hidden" });
            }
            const alternate = iframe.locator("#webm");
            const mediaNotice = alternate.locator("..").locator("[data-report-status]");
            await alternate.evaluate(video => {
                video.removeAttribute("src");
                for (const suffix of ["one", "two"]) {
                    const source = document.createElement("source");
                    source.src = "../media/qa-expected-missing-" + suffix + ".webm";
                    video.append(source);
                }
                video.load();
            });
            await mediaNotice.waitFor({ state: "visible" });
            await alternate.evaluate(video => {
                video.querySelector("source:last-child").src = "../media/test.webm";
                video.load();
            });
            await mediaNotice.waitFor({ state: "hidden" });
            return await assertState(9);
        });
        await run("I06", "真正断网打开 file://，目录联动并播放本地媒体", async () => {
            await page.context().setOffline(true);
            try {
                await open(options.fileEntry);
                const cover = await pageMetrics(iframe);
                assert(cover.fonts.includes("Inter") && cover.fonts.includes("Noto Sans SC"), "Offline local fonts missing", cover);
                await capture("file-offline-cover");
                await setPage(1);
                await iframe.locator('[data-report-slide="C02-01"]').click();
                await page.waitForFunction(() => currentIndex === 4);
                const off = await assertState(4);
                await focusSlide();
                await press("ArrowRight");
                await page.waitForFunction(() => currentIndex === 5);
                await decorate();
                await setPage(9);
                await wait(520);
                const media = [];
                for (const id of ["webm", "mp4"]) {
                    const video = iframe.locator("#" + id);
                    const box = await video.boundingBox();
                    const info = () => video.evaluate(el => ({ playing: !el.paused, t: el.currentTime, src: el.currentSrc }));
                    const x = box.x + 14;
                    const y = box.y + box.height - 28;
                    await page.mouse.move(x, y);
                    await wait(120);
                    await page.mouse.click(x, y);
                    await wait(410);
                    const playing = await info();
                    assert(playing.playing && playing.t > 0 && playing.src.startsWith("file:"), "Offline file video failed", { id, playing });
                    await page.mouse.click(x, y);
                    await page.mouse.click(box.x + box.width * 0.69, box.y + box.height - 13);
                    await wait(310);
                    const seek = await info();
                    assert(!seek.playing && seek.t > 2, "Offline file seek failed", { id, seek });
                    media.push({ id, time: playing.t, seek: seek.t });
                }
                const picture = await iframe.locator("#preview").evaluate(el => el.naturalWidth);
                assert(picture === 300, "Offline image did not load");
                await capture("file-offline-video");
                return { path: off.src, fonts: cover.fonts, media, picture };
            } finally {
                await page.context().setOffline(false);
            }
        });
    }

    if (options.suite === "transitions") {
        await page.setViewportSize({ width: 1280, height: 720 });
        const clean = async index => {
            await page.waitForFunction(index => {
                const node = document.getElementById("content-frame");
                return currentIndex === index && !document.getElementById("viewport").hasAttribute("aria-busy") &&
                    node.className === "slide-frame" && getComputedStyle(node).opacity === "1" &&
                    getComputedStyle(node).filter === "none" && getComputedStyle(node).clipPath === "none" &&
                    getComputedStyle(document.getElementById("shutter")).display === "none" &&
                    getComputedStyle(document.getElementById("matrix")).display === "none";
            }, index);
            return assertState(index);
        };
        const effects = ["blur", "none", "shutter", "glitch", "slide", "zoom", "rotate", "wipe", "dissolve", "matrix"];
        for (const effect of effects) {
            await run("FX-" + effect, "转场触发、截图、收尾与同动效快速四键", async () => {
                await open();
                await setPage(0);
                await selector.selectOption(effect);
                await entries.nth(3).click();
                let during = null;
                if (effect !== "none") {
                    await page.waitForFunction(effect => {
                        if (effect === "shutter" || effect === "matrix") return document.getElementById(effect).classList.contains("active");
                        return document.getElementById("content-frame").classList.contains("fx-" + effect);
                    }, effect);
                    await wait(135);
                    during = await state();
                    assert(during.index === 0 && during.active === "C00-01" && during.src.endsWith("封面.html"),
                        "Metadata was updated before the incoming frame", during);
                    if (effect === "blur") assert(during.filter !== "none" && during.opacity < 0.99, "Blur is not visible", during);
                    if (effect === "wipe") assert(during.clip.startsWith("polygon(") && during.clip.includes("%"),
                        "Wipe did not interpolate between polygons", during);
                }
                await capture("transition-" + effect);
                const ending = await clean(3);
                await selector.selectOption("none");
                await setPage(0);
                await selector.selectOption(effect);
                await focusHost();
                for (let i = 0; i < 4; i++) await press("ArrowRight");
                const rapid = await clean(4);
                return { during, ending, rapid };
            });
        }
        await run("FX-RACE", "快慢切换后旧导航不能覆盖最后请求", async () => {
            await open();
            await setPage(0);
            await selector.selectOption("matrix");
            await entries.nth(1).click();
            await page.waitForFunction(() => document.getElementById("matrix").classList.contains("leaving"));
            await selector.selectOption("none");
            await entries.nth(4).click();
            await clean(4);
            await wait(850);
            await capture("transition-race-settled");
            return clean(4);
        });
        await run("FX-CHANGE", "过渡过程改选下一次动效，原动效仍正常收尾", async () => {
            await open();
            await setPage(0);
            await selector.selectOption("blur");
            await entries.nth(3).click();
            await page.waitForFunction(() => document.getElementById("content-frame").classList.contains("fx-blur"));
            await selector.selectOption("matrix");
            const saved = await clean(3);
            await capture("transition-change-settled");
            return saved;
        });
        await run("FX-SLOW", "慢加载中继续显示旧页，后续新请求胜出", async () => {
            await open();
            await decorate([{ title: "慢加载测试", url: "pages/内容页-浅色.html?qa-slow=1", bridge: true }]);
            await setPage(0);
            let finish;
            const waiting = new Promise(resolve => { finish = resolve; });
            const route = async request => { await waiting; await request.continue().catch(() => {}); };
            await page.route("**/*qa-slow=1", route);
            try {
                await selector.selectOption("blur");
                await entries.nth(11).click();
                await wait(500);
                const whileWaiting = await state();
                assert(whileWaiting.busy && whileWaiting.index === 0 && whileWaiting.opacity === 1 &&
                    whileWaiting.active === "C00-01", "Slow load hid or changed the displayed page", whileWaiting);
                await selector.selectOption("none");
                await setPage(4);
                finish();
                await wait(350);
                return { whileWaiting, final: await clean(4) };
            } finally {
                finish();
                await page.unroute("**/*qa-slow=1", route);
            }
        });
        await run("FX-FAIL", "加载 404 保留上一帧及其高亮并可继续导航", async () => {
            await open();
            await decorate([{ title: "缺失测试页", url: "pages/qa-expected-missing.html" }]);
            await setPage(2);
            await entries.nth(11).click();
            await page.locator("#player-status").waitFor({ state: "visible", timeout: 14000 });
            assert((await page.locator("#player-status").textContent()).includes("缺失测试页"), "Missing failure status");
            const retained = await clean(2);
            await capture("missing-page-retained");
            await setPage(3);
            assert(await page.locator("#player-status").isHidden(), "Failure notice did not clear");
            return retained;
        });
        await run("FX-NETWORK-FAIL", "加载被中断时，当前画面与导航保持一致", async () => {
            await open();
            await decorate([{ title: "网络中断测试", url: "pages/内容页-浅色.html?qa-abort=1" }]);
            await setPage(2);
            const pattern = "**/*qa-abort=1";
            const abort = route => route.abort("failed");
            await page.route(pattern, abort);
            try {
                await entries.nth(11).click();
                await page.locator("#player-status").waitFor({ state: "visible", timeout: 14000 });
                return await clean(2);
            } finally {
                await page.unroute(pattern, abort);
            }
        });
        await run("FX-REDUCE", "系统减少动效的翻页内容可见", async () => {
            await page.emulateMedia({ reducedMotion: "reduce" });
            try {
                await open();
                await setPage(3);
                await selector.selectOption("glitch");
                await setPage(0);
                const shell = await page.locator("#content-frame").evaluate(el => getComputedStyle(el).transitionDuration);
                const cover = await iframe.locator(".main-title").evaluate(el => ({
                    duration: getComputedStyle(el).animationDuration, opacity: getComputedStyle(el).opacity
                }));
                assert(shell === "0s" && parseFloat(cover.duration) < 0.01 && cover.opacity === "1",
                    "Reduced motion did not keep content visible", { shell, cover });
                return { shell, cover, final: await clean(0) };
            } finally {
                await page.emulateMedia({ reducedMotion: null });
            }
        });
    }

    await run("NET-" + options.suite, "无外部请求、无未捕获异常及意外 404", async () => {
        const unexpected = issues.filter(issue => !(
            ((issue.scope === "I05" || issue.scope === "FX-FAIL") &&
             (issue.url?.includes("qa-expected-missing") || issue.message?.includes("404"))) ||
            (issue.scope === "FX-NETWORK-FAIL" && issue.message?.includes("ERR_FAILED"))
        ));
        assert(!unexpected.length, "Unexpected external request, resource error or script exception", unexpected);
        return { issueCount: issues.length, expectedFailureRecords: issues.length - unexpected.length };
    });
    return { browser: await page.evaluate(() => navigator.userAgent), start_at,
        end_at: new Date().toISOString(), suite: options.suite, tests, issues };
}
