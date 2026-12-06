async (page) => {
    const options = "__REPORT_QA_OPTIONS__";
    const start_at = new Date().toISOString();
    const tests = [];
    const errors = [];
    const assert = (condition, message) => { if (!condition) throw new Error(message); };
    const slide = page.frameLocator("#content-frame");
    const image = name => page.screenshot({path:"screenshots/" + options.suite + "-" + name + ".png"});
    const run = async (id, description, check) => {
        const started = new Date().toISOString();
        try {
            const evidence = await check();
            tests.push({id, description, status:"pass", start_at:started, end_at:new Date().toISOString(), evidence});
        } catch (error) {
            tests.push({id, description, status:"fail", start_at:started, end_at:new Date().toISOString(), error:String(error)});
            await image("failure-" + id).catch(() => {});
        }
    };
    await page.route("**/*", route => {
        const url = route.request().url();
        if (url.startsWith(options.origin + "/") || url.startsWith("file:")) return route.continue();
        errors.push("External: " + url);
        return route.abort("internetdisconnected");
    });
    page.on("pageerror", error => errors.push(error.message));
    page.on("response", response => {if (response.status() >= 400) errors.push(response.status() + " " + response.url());});
    page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
    page.setDefaultTimeout(6000);
    await page.setViewportSize({width:1920,height:1080});

    async function open(title, file = false) {
        await page.goto(file ? options.fileEntry : options.origin + "/index.html");
        await page.locator(".page-item[aria-current=page]").waitFor();
        await page.locator("#effect-selector").selectOption("none");
        await page.getByRole("button", {name:new RegExp(title)}).click();
        await slide.getByRole("heading", {level:1,name:title,exact:true}).waitFor();
        await slide.locator("[data-view] > *").first().waitFor();
        assert(!(await slide.locator("[data-component-error]").count()), "Component failed to render");
    }
    const active = () => page.locator(".page-item[aria-current=page]").textContent();
    async function layout() {
        return slide.locator(".slide-container").evaluate(root => {
            const size = root.getBoundingClientRect();
            const content = root.querySelector("[data-view]").getBoundingClientRect();
            return {width:size.width, height:size.height, scrollWidth:root.scrollWidth,
                scrollHeight:root.scrollHeight, contentBottom:content.bottom};
        });
    }
    async function fits() {
        const value = await layout();
        assert(value.width === 1920 && value.height === 1080 && value.scrollWidth === 1920 &&
            value.scrollHeight === 1080 && value.contentBottom <= 1060, "Fixed layout overflow: " + JSON.stringify(value));
        return value;
    }

    if (options.suite === "g04") {
        await run("G04-cards", "Bento 跨度、长标题、缺失价格和四种组合", async () => {
            await open("品牌生态与工具组合");
            assert(await slide.locator(".brand-card").count() === 3, "Brand structure");
            assert(await slide.locator(".recommendation").count() === 4, "Expected four combinations");
            assert(await slide.getByText("暂无价格").count() === 1, "Missing price is not disclosed");
            const sizes = await slide.locator(".brand-card").evaluateAll(cards => cards.map(card => Math.round(card.getBoundingClientRect().width)));
            assert(new Set(sizes).size === 3, "Bento columns were flattened");
            for (const card of await slide.locator(".product").all()) {
                const positioned = await card.evaluate(node => {
                    const price = node.querySelector(".price").getBoundingClientRect();
                    const box = node.getBoundingClientRect();
                    const title = node.querySelector("strong").getBoundingClientRect();
                    return price.right <= box.right && price.left >= title.right && price.top < box.top + 15;
                });
                assert(positioned, "Price or title placement");
            }
            await image("bento");
            const before = await active();
            await slide.locator("summary").nth(1).focus();
            await page.keyboard.press("Space");
            assert(await slide.locator("details[open]").count() === 1 && await active() === before,
                "Price details took a global shortcut");
            await image("price-open");
            return {sizes, ...await fits()};
        });
        await run("G04-file", "直接文件断网加载卡片", async () => {
            await page.context().setOffline(true);
            try {
                await open("品牌生态与工具组合", true);
                return fits();
            } finally {
                await page.context().setOffline(false);
            }
        });
    }
    if (options.suite === "g05") {
        await run("G05-ranking", "七方向与中文子榜、动画、同口径比较、并列及无分数", async () => {
            await open("专项能力排行");
            const group = slide.getByRole("tablist", {name:"评价方向"});
            assert(await group.getByRole("tab").count() === 7, "Expected seven directions");
            await slide.locator("[data-animating]").first().waitFor({state:"attached"});
            await slide.locator("[data-animating]").first().waitFor({state:"detached"});
            await image("ranking");
            assert(await slide.getByText("未提供分数", {exact:true}).count() === 1, "Missing score must be rank-only");
            assert(await slide.locator(".rank-row").count() === 5 && await slide.locator(".rank-bar").count() === 4, "Incomparable chart");
            assert((await slide.locator(".rank-pos").allTextContents()).join() === "1,2,2,4,5", "Tie was lost");
            const label = await active();
            await group.getByRole("tab", {name:"综合能力"}).focus();
            await page.keyboard.press("ArrowRight");
            await slide.getByRole("tab", {name:"创意写作"}).click();
            assert(await slide.getByRole("heading", {name:"榜单 · 创意写作"}).isVisible() && await active() === label,
                "Nested tabs or iframe keyboard routing failed");
            await slide.getByText("评价方法与数据来源").click();
            await fits();
            await image("ranking-method");
            await group.getByRole("tab", {name:"图像编辑"}).click();
            assert(await slide.getByText("暂无可展示分数或名次。").isVisible(), "Empty state is missing");
            assert(await slide.locator(".rank-bar:visible").count() === 0, "Empty data drew a fake bar");
            await image("ranking-missing");
            await slide.getByRole("button", {name:"静态显示"}).click();
            await group.getByRole("tab", {name:"编程开发"}).click();
            assert(await slide.locator("[data-animating]:visible").count() === 0, "Static mode still animates");
            return fits();
        });
        await run("G05-calculator", "默认、空闲、空值、负值、超范围、零用量及费率缺失", async () => {
            await open("费用计算器");
            const totals = () => slide.locator(".total").allTextContents();
            assert((await totals()).join() === "¥29.00,¥78.00", "Formula result mismatch");
            await image("calculator");
            await slide.locator("#cost-period").selectOption("offpeak");
            assert((await totals()).join() === "¥14.50,¥39.00", "Period price mismatch");
            for (const invalid of ["","-1","1e999","1.0000001","1000001"]) {
                await slide.locator("#cost-input").fill(invalid);
                assert((await totals()).join() === "—,—", "Invalid input accepted: " + invalid);
            }
            await slide.locator("#cost-input").fill("1");
            await slide.locator("#cost-hit").fill("101");
            assert((await totals()).join() === "—,—", "Cache rate escaped its range");
            await image("calculator-invalid");
            await slide.locator("#cost-hit").fill("100");
            await slide.locator("#cost-period").selectOption("missing");
            assert((await totals()).join() === "费率缺失,费率缺失", "Missing rate was converted to zero");
            await slide.locator("#cost-input").fill("0");
            await slide.locator("#cost-output").fill("0");
            assert((await totals()).join() === "¥0.00,¥0.00", "Zero quantity is not zero");
            return fits();
        });
        await run("G05-workbench", "轻量三层、KPI、语义数据表与本地示例文件", async () => {
            await open("数据工作台");
            assert(await slide.locator(".work-steps li").count() === 3 &&
                await slide.locator(".data-kpis strong").count() === 2 &&
                await slide.locator("tbody tr").count() === 4, "Workbench data mismatch");
            const awaiting = page.waitForEvent("download");
            await slide.getByRole("link", {name:"下载示例 CSV"}).click();
            const download = await awaiting;
            assert(download.suggestedFilename().endsWith(".csv"), "CSV could not be downloaded");
            await image("workbench");
            return fits();
        });
        await run("G05-offline", "断网加载 JSON 装配快照与系统减动效", async () => {
            await page.context().setOffline(true);
            await page.emulateMedia({reducedMotion:"reduce"});
            try {
                await open("专项能力排行", true);
                assert(await slide.getByText("92", {exact:true}).isVisible() &&
                    await slide.locator("[data-animating]").count() === 0, "Offline static data failed");
                return fits();
            } finally {
                await page.context().setOffline(false);
                await page.emulateMedia({reducedMotion:null});
            }
        });
    }
    if (options.suite === "g06") {
        await run("G06-architecture", "四条并行路、协作中枢和产出层", async () => {
            await open("生产路径架构");
            assert(await slide.locator(".architecture-lane").count() === 4, "Four lanes were lost");
            assert(await slide.getByRole("heading", {name:"协作中枢"}).isVisible() &&
                await slide.getByRole("heading", {name:"产出层"}).isVisible(), "Missing architecture layer");
            await slide.getByText("查看接口示例").click();
            assert(await slide.locator(".tool-list:visible li").count() === 4, "Four tool interfaces required");
            await page.waitForTimeout(720);
            await image("architecture");
            return fits();
        });
        await run("G06-context", "八节点和三组及动效结束后的空间分离", async () => {
            await open("上下文关系图");
            await page.waitForTimeout(1150);
            assert(await slide.locator(".relation-map line").count() === 8 &&
                await slide.locator(".relation-legend span").count() === 3, "Expected 8 edges / 3 groups");
            const rects = await slide.locator(".relation-node").evaluateAll(nodes => nodes.map(node => {
                const box = node.getBoundingClientRect();
                return {left:box.left,top:box.top,right:box.right,bottom:box.bottom,opacity:getComputedStyle(node).opacity};
            }));
            const overlap = rects.some((a, index) => rects.slice(index+1).some(b =>
                a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom));
            assert(rects.length === 8 && !overlap && rects.every(box=>box.opacity==="1"), "Nodes overlap or stayed invisible");
            await image("context");
            return fits();
        });
        await run("G06-workflow", "六阶段折返流程、分支与反馈及重播", async () => {
            await open("流程与反馈");
            await page.waitForTimeout(1040);
            assert(await slide.locator(".workflow-node").count() === 6 &&
                await slide.locator("path.feedback").count() === 2, "Missing stages or feedback/decision wires");
            await image("workflow");
            const label = await active();
            const button = slide.getByRole("button", {name:"重播流程"});
            await button.focus();
            await page.keyboard.press("Space");
            const restarted = await slide.locator(".workflow-node").first().evaluate(node =>
                node.getAnimations().some(animation => animation.playState === "running"));
            assert(restarted && await active() === label, "Flow replay was not local");
            return fits();
        });
        await run("G06-maturity", "四级动态阶梯及回退表达；减动效仍可阅读", async () => {
            await page.emulateMedia({reducedMotion:"reduce"});
            try {
                await open("成熟度与版本");
                await page.waitForTimeout(100);
                const steps = await slide.locator(".maturity-step").evaluateAll(nodes => nodes.map(node =>
                    [node.clientHeight,Number.parseFloat(getComputedStyle(node).animationDuration),getComputedStyle(node).opacity]));
                assert(steps.length === 4 && steps.every((step,index) =>
                    (!index || step[0] > steps[index-1][0]) && step[1] < 0.01 && step[2] === "1"), "Ladder or reduced motion");
                assert(await slide.locator(".version-node").count() === 4 &&
                    (await slide.locator(".rollback").textContent()).includes("v0.4 → v0.3"), "Version rollback not shown");
                await image("maturity-versions");
                return fits();
            } finally { await page.emulateMedia({reducedMotion:null}); }
        });
    }
    if (options.suite === "g07") {
        await run("G07-prompt", "五要素、高亮及过程和成果联动", async () => {
            await open("提示词对比");
            assert(await slide.locator(".prompt-factors article").count() === 5, "Five requirements lost");
            await image("prompt-simple");
            const activePage = await active();
            await slide.getByRole("tab", {name:"简单提问"}).focus();
            await page.keyboard.press("ArrowRight");
            assert(await slide.locator("blockquote mark").count() === 2 && await slide.getByText("提出章节框架并按反馈更新").isVisible()
                && (await slide.locator(".prompt-evidence").textContent()).includes("待确认事项") && await active() === activePage,
                "Updated highlights, process, result and parent index must agree");
            await image("prompt-complete");
            return fits();
        });
        await run("G07-documents", "六类文件，每类四项动作与输入输出", async () => {
            await open("文件类型与成果");
            assert(await slide.getByRole("tab").count() === 6, "Six file formats expected");
            for (const title of ["Word","Excel","PDF","图片","PPT","工程文件"]) {
                await slide.getByRole("tab", {name:title,exact:true}).click();
                assert(await slide.locator(".numbered-list li").count() === 4 &&
                    await slide.getByRole("heading", {name:"输入资料"}).isVisible() &&
                    await slide.getByRole("heading", {name:"输出成果"}).isVisible(), "File mapping missing: " + title);
                await fits();
            }
            await image("document-engineering");
            return fits();
        });
        await run("G07-storyboard", "四案例六阶段、快速切换、触摸及防溢出", async () => {
            await open("多案例与步骤");
            const cases = slide.getByRole("tablist", {name:"案例",exact:true});
            const steps = slide.getByRole("tablist", {name:"阶段",exact:true});
            assert(await cases.getByRole("tab").count() === 4, "Four case families expected");
            for (const option of await cases.getByRole("tab").all()) {
                await option.click();
                assert(await steps.getByRole("tab").count() === 6, "Six stage tabs expected");
                for (const stage of await steps.getByRole("tab").all()) {
                    await stage.click();
                    assert(await slide.locator(".case-stage dd").count() === 3, "Incomplete stage content");
                    await fits();
                }
            }
            assert((await slide.locator(".case-stage").textContent()).includes("原始出处索引"), "Wrong result for last case");
            await image("storyboard");
            const target = cases.getByRole("tab", {name:"提取与提炼"});
            const box = await target.boundingBox();
            const position = {x:box.x + box.width/2,y:box.y + box.height/2};
            const cdp = await page.context().newCDPSession(page);
            try {
                await cdp.send("Emulation.setTouchEmulationEnabled", {enabled:true,maxTouchPoints:1});
                await cdp.send("Input.dispatchTouchEvent", {type:"touchStart",touchPoints:[position]});
                await cdp.send("Input.dispatchTouchEvent", {type:"touchEnd",touchPoints:[]});
                await page.waitForTimeout(150);
                assert(await target.getAttribute("aria-selected") === "true" &&
                    await steps.getByRole("tab", {name:"原始输入"}).getAttribute("aria-selected") === "true",
                    "Touch switching did not reset the stage");
            } finally {
                await cdp.send("Emulation.setTouchEmulationEnabled", {enabled:false});
                await cdp.detach();
            }
            await page.setViewportSize({width:1280,height:720});
            await page.waitForTimeout(450);
            await image("storyboard-1280");
            return fits();
        });
    }
    if (options.suite === "g08") {
        await run("G08-compare", "相同画幅、多图组切换、鼠标拖动、键盘和触摸", async () => {
            await open("同视角图片对比");
            const group = slide.getByRole("tablist", {name:"同视角图组"});
            const slider = slide.getByRole("slider", {name:"原图可见比例"});
            const before = await active();
            await slide.locator('.compare-window[data-sweep-state="settled"]').waitFor();
        assert(await slider.inputValue() === "50", "Automatic comparison did not settle at 50");
            const sizes = await slide.locator(".compare-window img").evaluateAll(imgs =>
                imgs.map(img => [img.naturalWidth,img.naturalHeight]));
            assert(sizes.length === 2 && sizes.every(([width,height]) => width === 1280 && height === 640),
                "Images are not registered to the same sample view");
            const box = await slide.locator(".compare-window").boundingBox();
            const y = box.y + box.height/2;
            await page.mouse.move(box.x+box.width*.28,y);
            await page.mouse.down();
            await page.mouse.move(box.x+box.width*.76,y,{steps:7});
            await page.mouse.up();
            const mouse = Number(await slider.inputValue());
            assert(mouse >= 74 && mouse <= 77, "Image divider did not track pointer");
            await page.keyboard.press("ArrowLeft");
            assert(Number(await slider.inputValue()) === mouse-1 && await active() === before, "Range arrow was not local");
            await image("compare-drag");
            await group.getByRole("tab", {name:"平面图 B"}).click();
            await slide.locator('.compare-window[data-sweep-state="settled"]').waitFor();
        assert(await slider.inputValue() === "50" && await slide.locator('img[src*="view-b"]').count() === 2, "Switching pairs retained the former view");
            const cdp = await page.context().newCDPSession(page);
            try {
                await cdp.send("Emulation.setTouchEmulationEnabled", {enabled:true,maxTouchPoints:1});
                await cdp.send("Input.dispatchTouchEvent", {type:"touchStart",touchPoints:[{x:box.x+box.width*.5,y}]});
                await cdp.send("Input.dispatchTouchEvent", {type:"touchMove",touchPoints:[{x:box.x+box.width*.81,y}]});
                await cdp.send("Input.dispatchTouchEvent", {type:"touchEnd",touchPoints:[]});
                assert(Number(await slider.inputValue()) >= 76, "Touch pointer could not drag the comparison");
            } finally {
                await cdp.send("Emulation.setTouchEmulationEnabled", {enabled:false});
                await cdp.detach();
            }
            await image("compare-view-b");
            await group.getByRole("tab", {name:"预览图待补"}).click();
            assert(await slide.locator(".media-placeholder").isVisible() && await slide.getByRole("slider").count() === 0,
                "Missing half constructed an invalid comparison");
            await image("compare-missing");
            return fits();
        });
        await run("G08-media", "真实软件截图、图片全屏、原生录像播放和快进、缺失反馈", async () => {
            await open("媒体与软件预览");
            await slide.getByRole("button", {name:"全屏"}).click();
            await page.waitForFunction(() => !!document.fullscreenElement);
            await slide.locator(".media-frame img").evaluate(img => img.ownerDocument.exitFullscreen());
            await page.waitForFunction(() => !document.fullscreenElement);
            await page.waitForTimeout(700);
            await slide.getByRole("tab", {name:"软件预览"}).click();
            await slide.locator("img[src*='application.png']").evaluate(img => img.decode());
            await image("application");
            await slide.getByRole("tab", {name:"播放器录屏"}).click();
            await page.waitForTimeout(550);
            const video = slide.locator(".media-frame video");
            const box = await video.boundingBox();
            const scale = (await page.locator("#content-frame").boundingBox()).width / 1920;
            const x = box.x+24*scale, y = box.y+box.height-48*scale;
            const measure = () => video.evaluate(item => ({paused:item.paused,t:item.currentTime,duration:item.duration,
                seekable:item.seekable.length ? item.seekable.end(0) : 0}));
            await page.mouse.move(x,y);
            await page.waitForTimeout(100);
            await page.mouse.click(x,y);
            await page.waitForTimeout(450);
            const playing = await measure();
            assert(!playing.paused && playing.t > 0 && playing.seekable > 2, "Native video could not play");
            await image("recording-playing");
            await page.mouse.click(x,y);
            await page.mouse.click(box.x+box.width*.7,box.y+box.height-22*scale);
            await page.waitForTimeout(380);
            const paused = await measure();
            assert(paused.paused && paused.t > 2, "Native pause/seek failed");
            await slide.getByRole("tab", {name:"不可用素材"}).click();
            assert(await slide.locator(".media-placeholder").isVisible() && await slide.locator("video").count() === 0,
                "Missing video or hidden playback state was retained");
            await image("media-missing");
            await slide.getByRole("tab", {name:"本地大图"}).click();
            await slide.locator(".media-frame img").evaluate(image => image.dispatchEvent(new Event("error")));
            assert(await slide.getByText("素材加载失败，请检查本地资源。").isVisible(), "Decoder error not surfaced");
            return {playing,paused,...await fits()};
        });
        await run("G08-deliverables", "四类实际成果可访问，受限链接禁用且显示可编辑性", async () => {
            await open("交付成果");
            assert(await slide.locator(".deliverable").count() === 5, "Missing deliverable types");
            const downloads = [];
            for (const format of ["pptx","docx","xlsx"]) {
                const card = slide.locator(".deliverable").filter({hasText:format.toUpperCase()});
                const waiting = page.waitForEvent("download");
                await card.getByRole("link", {name:"下载示例"}).click();
                const name = (await waiting).suggestedFilename();
                assert(name === "sample."+format, "Wrong downloadable file: " + name);
                downloads.push(name);
            }
            const opened = page.waitForEvent("popup");
            await slide.getByRole("link", {name:"打开示例"}).click();
            const popup = await opened;
            try {
                assert(await popup.getByRole("heading", {name:"HTML 文件访问样本"}).isVisible(), "HTML file could not open");
            } finally { await popup.close(); }
            const restricted = slide.locator(".deliverable").filter({hasText:"受限成果示意"});
            assert(await restricted.getByRole("link").count() === 0 && (await restricted.textContent()).includes("访问受限"),
                "Restricted sample had an active link");
            await image("deliverables");
            return {downloads,...await fits()};
        });
        await run("G08-gallery", "离线七项顶部 Tab、案例媒体和简述同步、固定 16:9", async () => {
            await page.context().setOffline(true);
            try {
                await open("七项案例图库",true);
                const group = slide.getByRole("tablist",{name:"案例图库"});
                const items = group.getByRole("tab");
                assert(await items.count() === 7 && await group.locator("img").count() === 6, "Seven-case gallery setup");
                const before = await active();
                for (const item of await items.all()) {
                    await item.click();
                    const label = await item.textContent();
                    assert(await slide.locator(".media-facts h2").textContent() === label, "Case description out of sync");
                    await fits();
                }
                assert(await slide.locator(".media-placeholder").isVisible(), "Missing asset not shown");
                await items.last().focus();
                await page.keyboard.press("ArrowRight");
                assert(await items.first().getAttribute("aria-selected") === "true" && await active() === before,
                    "Gallery tab arrows escaped iframe");
                await slide.locator(".media-frame img").evaluate(img => img.decode());
                await image("gallery");
                await page.setViewportSize({width:1280,height:720});
                await page.waitForTimeout(530);
                await image("gallery-1280");
                return fits();
            } finally { await page.context().setOffline(false); }
        });
    }
    await run("NET-" + options.suite, "无意外请求或脚本异常", () => {
        assert(!errors.length, errors.join("\n"));
        return {errors};
    });
    return {start_at, end_at:new Date().toISOString(), suite:options.suite, tests};
}
