(function (components) {
    "use strict";
    const {el, mount} = components;
    function logo(item) {
        return el("span", {class:"brand-logo", "aria-hidden":"true"},
            item.logo ? el("img", {src:item.logo, alt:""}) : item.mark || item.title.slice(0, 1));
    }

    function product(item) {
        return el("article", {class:"product"},
            el("strong", {class:"product-title"}, logo(item), el("span", {}, item.title)),
            el("small", {}, item.role),
            el("span", {class:"price"}, item.price ?? "暂无价格"),
            item.detail ? el("details", {}, el("summary", {}, "查看计价详情"), el("p", {}, item.detail)) : null);
    }

    function cards(view, data) {
        const brands = el("div", {class:"bento-grid"});
        for (const item of data.brands) {
            const span = Number(item.span);
            const panel = el("article", {class:"glass-card brand-card"},
                el("header", {class:"brand-head"}, logo(item), el("div", {}, el("h2", {}, item.title), el("small", {}, item.role))),
                el("div", {class:"brand-products"}, item.products.map(product)));
            panel.style.setProperty("--span", [1,2,3,4,5,6].includes(span) ? span : 2);
            brands.append(panel);
        }
        const recs = el("div", {class:"recommendations"});
        const tools = data.brands.flatMap(brand => brand.products);
        for (const item of data.recommendations) {
            recs.append(el("article", {class:"glass-card recommendation"}, el("h3", {}, item.title),
                el("div", {class:"marks", "aria-label":"产品组合"}, item.tools.map(tool => {
                    return logo(tools.find(product => product.title === tool) || {title:tool});
                })),
                el("p", {}, item.tools.join(" + ")), el("p", {class:"muted"}, item.audience + " · " + item.result),
                el("small", {}, item.investment)));
        }
        view.replaceChildren(brands, el("h2", {style:"margin:22px 0 12px"}, "四类工具组合"), recs);
    }
    mount("cards", cards);
})(ReportComponents);
