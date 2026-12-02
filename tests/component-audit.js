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
    await run("NET-" + options.suite, "无意外请求或脚本异常", () => {
        assert(!errors.length, errors.join("\n"));
        return {errors};
    });
    return {start_at, end_at:new Date().toISOString(), suite:options.suite, tests};
}
