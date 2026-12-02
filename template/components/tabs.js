(function (components) {
    "use strict";
    const {el} = components;
    let serial = 0;

    function tabs(label, items, render) {
        const id = "report-tabs-" + ++serial;
        const host = el("div", {class:"report-tabs"});
        const list = el("div", {class:"tab-row", role:"tablist", "aria-label":label});
        const panels = items.map((item, index) => el("section", {
            id:id + "-panel-" + index, role:"tabpanel", tabindex:"0", "aria-labelledby":id + "-tab-" + index, hidden:""
        }));
        let current = -1;
        const buttons = items.map((item, index) => {
            const button = el("button", {type:"button", id:id + "-tab-" + index, role:"tab", "aria-selected":"false",
                tabindex:"-1", "aria-controls":panels[index].id},
                item.thumbnail ? el("img", {class:"tab-thumbnail",src:item.thumbnail,alt:""}) : null, item.label);
            button.addEventListener("click", () => select(index));
            button.addEventListener("keydown", event => {
                const destinations = {ArrowLeft:(index + items.length - 1) % items.length,
                    ArrowRight:(index + 1) % items.length, Home:0, End:items.length - 1};
                if (event.key in destinations && !event.altKey && !event.ctrlKey && !event.metaKey && !event.isComposing) {
                    event.preventDefault();
                    select(destinations[event.key], true);
                }
            });
            return button;
        });

        function select(index, focus = false) {
            if (index !== current) {
                if (current >= 0) {
                    panels[current].querySelectorAll("video,audio").forEach(media => media.pause());
                    panels[current].hidden = true;
                    panels[current].replaceChildren();
                    buttons[current].tabIndex = -1;
                    buttons[current].setAttribute("aria-selected", "false");
                }
                current = index;
                buttons[index].tabIndex = 0;
                buttons[index].setAttribute("aria-selected", "true");
                panels[index].hidden = false;
                panels[index].replaceChildren(render(items[index]));
            }
            if (focus) buttons[index].focus();
        }

        list.append(...buttons);
        host.append(list, ...panels);
        if (items.length) select(0);
        else host.append(el("p", {role:"status"}, "暂无可展示内容"));
        return host;
    }

    components.tabs = tabs;
})(ReportComponents);
