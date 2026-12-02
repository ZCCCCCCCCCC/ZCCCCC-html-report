(function (root) {
    "use strict";
    const scale = 1000000n;
    const hundred = 100n * scale;
    function decimal(value, limit) {
        const text = String(value ?? "").trim();
        if (!/^\d{1,7}(\.\d{1,6})?$/.test(text)) return null;
        const [integer, fraction = ""] = text.split(".");
        const fixed = BigInt(integer) * scale + BigInt(fraction.padEnd(6, "0"));
        return fixed <= limit ? fixed : null;
    }
    function cost(inputs, rate) {
        const input = decimal(inputs.input, scale * scale);
        const output = decimal(inputs.output, scale * scale);
        const hit = decimal(inputs.hit, hundred);
        if (input === null || output === null || hit === null) return {status:"invalid"};
        const amounts = [input * hit, input * (hundred - hit), output * hundred];
        const prices = [rate?.hit, rate?.miss, rate?.output].map(value => decimal(value, scale * scale));
        if (prices.some((price, index) => price === null && amounts[index] > 0n)) return {status:"no-rate"};
        const numerator = prices.reduce((total, price, index) => total + (price ?? 0n) * amounts[index], 0n);
        const denominator = scale * scale * hundred;
        const cents = (numerator * 100n + denominator / 2n) / denominator;
        return {status:"ok", cents};
    }
    if (typeof module !== "undefined" && module.exports) module.exports = {cost};
    if (!root.ReportComponents) return;
    const {el, mount, tabs} = root.ReportComponents;

    function ranking(view, data) {
        let motion = !matchMedia("(prefers-reduced-motion: reduce)").matches;
        const motionButton = el("button", {type:"button", class:"button-like", "aria-pressed":String(!motion)}, "静态显示");
        const controls = el("div", {class:"data-controls"}, motionButton);
        const host = el("div");
        function renderTabs() {
            host.replaceChildren(tabs("评价方向", data.categories, category =>
                category.benchmarks ? tabs("中文子榜", category.benchmarks, benchmark => show(benchmark)) : show(category)));
        }
        motionButton.addEventListener("click", () => {
            motion = !motion;
            motionButton.setAttribute("aria-pressed", String(!motion));
            for (const element of host.querySelectorAll(".rank-bar span,.rank-row")) {
                element.getAnimations().forEach(animation => animation.finish());
            }
            for (const score of host.querySelectorAll("[data-final-score]")) {
                score.textContent = score.dataset.finalScore;
                score.removeAttribute("data-animating");
            }
        });
        function show(benchmark) {
            const isSample = data.sample === true;
            const same = benchmark.verified === true || isSample;
            const scaleValue = benchmark.scale;
            function list(rows) {
                const items = same ? (rows ?? []).filter(item => isSample || item.verified) : [];
                if (!items.length) return el("p", {class:"muted"}, "暂无可展示分数或名次。");
                return el("ol", {class:"rank-list"}, items.map((entry, index) => {
                    const valid = Number.isFinite(entry.score) && scaleValue &&
                        scaleValue.max > scaleValue.min && entry.score <= scaleValue.max && entry.score >= scaleValue.min;
                    const vendor = entry.logo ? el("img", {class:"vendor", src:entry.logo, alt:""}) :
                        el("span", {class:"vendor", "aria-hidden":"true"}, entry.vendor.slice(0, 1));
                    const row = el("li", {class:"rank-row"}, el("b", {class:"rank-pos"}, entry.rank ?? "—"), vendor,
                        el("div", {class:"rank-name"}, el("strong", {}, entry.model), el("small", {}, entry.configuration),
                            valid ? el("div", {class:"rank-bar", "aria-hidden":"true"}, el("span")) : null),
                        el("b", {class:"rank-score"}, valid ? entry.score : "未提供分数"));
                    if (valid) {
                        const bar = row.querySelector(".rank-bar span");
                        const score = row.querySelector(".rank-score");
                        const width = (entry.score - scaleValue.min) / (scaleValue.max - scaleValue.min) * 100 + "%";
                        bar.style.width = width;
                        if (motion) {
                            const duration = 480;
                            const delay = index * 85;
                            bar.animate([{width:"0%"}, {width}], {duration, delay, easing:"ease-out", fill:"backwards"});
                            row.animate([{opacity:0, transform:"translateY(9px)"}, {opacity:1, transform:"none"}],
                                {duration:280, delay, fill:"backwards"});
                            score.dataset.finalScore = entry.score;
                            score.dataset.animating = "true";
                            const started = performance.now() + delay;
                            requestAnimationFrame(function tick(time) {
                                if (!score.isConnected || score.closest("[hidden]") || !score.dataset.animating) return;
                                const progress = Math.max(0, Math.min(1, (time - started) / duration));
                                score.textContent = progress === 1 ? entry.score : (entry.score * progress).toFixed(1);
                                if (progress < 1) requestAnimationFrame(tick);
                                else score.removeAttribute("data-animating");
                            });
                        }
                    }
                    return row;
                }));
            }
            const reference = benchmark.sourceUrl && /^https?:\/\//.test(benchmark.sourceUrl)
                ? el("a", {href:benchmark.sourceUrl,target:"_blank",rel:"noopener",class:"button-like"}, "来源") : null;
            const recommendations = (benchmark.recommendations ?? []).filter(item => isSample || item.verified === true);
            const scenarios = recommendations.length ? el("ul", {class:"scenario-list"}, recommendations.map(item =>
                el("li", {}, item.logo ? el("img",{class:"vendor",src:item.logo,alt:""}) :
                    el("span",{class:"vendor","aria-hidden":"true"},item.product.slice(0,1)), item.product + " · " + item.use)))
                : el("p", {class:"muted"}, "暂无已核验的场景建议。");
            return el("div", {},
                el("div", {class:"benchmark-grid"},
                    el("article", {class:"glass-card"}, el("h2", {}, "榜单 · " + benchmark.label),
                        el("p", {class:"muted scale"}, scaleValue ?
                            "同口径刻度 " + scaleValue.min + "–" + scaleValue.max + " " + (benchmark.unit ?? "分") : "按名次表达"), list(benchmark.international)),
                    el("article", {class:"glass-card"}, el("h3", {}, "同口径本地模型"), list(benchmark.domestic),
                        el("h3", {class:"recommend-heading"}, "国产产品 · 场景建议"), scenarios)),
                el("details", {class:"glass-card data-metadata"}, el("summary", {}, "评价方法与数据来源"),
                    el("p", {}, benchmark.method || "暂无评价方法"),
                    el("p", {}, "发布日期 " + (benchmark.publishedAt ?? "未提供") + " · 查询日期 " +
                        (benchmark.retrievedAt ?? "未提供") + " · " + (benchmark.limits ?? "无补充说明")), reference));
        }
        view.replaceChildren(controls, host);
        renderTabs();
    }

    function calculator(view, data) {
        const rates = el("div", {class:"rate-grid"});
        const results = el("div", {class:"result-grid", "aria-live":"polite"});
        const status = el("p", {class:"report-caption", role:"status"});
        const select = el("select", {id:"cost-period"}, data.periods.map(period => el("option", {value:period.id}, period.label)));
        const fields = [
            ["input","输入量 · 百万 Token"],["output","输出量 · 百万 Token"],["hit","缓存命中率 · %"]
        ].map(([id, label]) => [id, el("label", {}, label, el("input", {id:"cost-"+id, inputmode:"decimal",
            value:data.defaults[id], autocomplete:"off"}))]);
        const form = el("form", {}, el("div", {class:"calculator-fields"}, fields.map(([,label]) => label),
            el("label", {}, "计费时段", select)), status, results);
        form.addEventListener("submit", event => event.preventDefault());
        select.value = data.defaults.period;
        function update() {
            const inputs = Object.fromEntries(fields.map(([key, label]) => [key, label.querySelector("input").value]));
            const outcomes = data.models.map(model => cost(inputs, model.rates[select.value]));
            status.textContent = outcomes.some(item => item.status === "invalid")
                ? "请输入有效非负数字。命中率范围为 0–100%，数量最多六位小数。" : "金额四舍五入到分，仅用于计算演示。";
            rates.replaceChildren(...data.models.map(model => {
                const rate = model.rates[select.value];
                return el("article", {class:"glass-card"}, el("h3", {}, model.name), el("p", {}, model.use),
                    el("small", {}, "命中 " + (rate?.hit ?? "—") + " / 未命中 " + (rate?.miss ?? "—") +
                        " / 输出 " + (rate?.output ?? "—")));
            }));
            results.replaceChildren(...data.models.map((model, index) => {
                const result = outcomes[index];
                const value = result.status === "ok" ? data.currency + (result.cents / 100n).toLocaleString("zh-CN") + "." +
                    String(result.cents % 100n).padStart(2,"0") : result.status === "no-rate" ? "费率缺失" : "—";
                return el("article", {class:"glass-card"}, el("h3", {}, model.name), el("output", {class:"total"}, value));
            }));
        }
        form.addEventListener("input", update);
        form.addEventListener("change", update);
        view.replaceChildren(el("div", {class:"benchmark-grid"},
            el("article", {class:"glass-card cost-rules"}, el("h2", {}, "计价规则"), el("p", {class:"muted"}, data.unit),
                el("p", {class:"report-caption"}, "输入费 = 输入量 × [命中率 × 命中价 + (1 − 命中率) × 未命中价]"),
                el("p", {class:"report-caption"}, "总费用 = 输入费 + 输出量 × 输出价"),
                rates, el("p", {class:"muted"}, data.source + " · " + data.effectiveAt)),
            el("article", {class:"glass-card"}, el("h2", {}, "调整参数"), form)));
        update();
    }

    function workbench(view, data) {
        const table = el("table", {}, el("caption", {}, data.table.caption),
            el("thead", {}, el("tr", {}, data.table.headers.map(title => el("th", {scope:"col"}, title)))),
            el("tbody", {}, data.table.rows.map(row => el("tr", {},
                row.map((value, index) => el(index ? "td" : "th", index ? {} : {scope:"row"}, value ?? "—"))))));
        view.replaceChildren(el("div", {class:"workbench"},
            el("article", {class:"glass-card"}, el("h2", {}, "三层数据处理"),
                el("ol", {class:"work-steps"}, data.steps.map((step, index) => el("li", {}, el("b", {}, String(index + 1)),
                    el("div", {}, el("h3", {}, step.label), el("p", {}, step.description))))),
                el("a", {class:"button-like", href:data.sampleFile, download:""}, "下载示例 CSV")),
            el("article", {class:"glass-card"}, el("div", {class:"data-kpis"},
                data.metrics.map(metric => el("div", {class:"glass-card"}, el("strong", {}, metric.value), el("p", {}, metric.title)))),
                el("div", {class:"report-table"}, table))));
    }
    mount("ranking", ranking);
    mount("calculator", calculator);
    mount("workbench", workbench);
})(globalThis);
