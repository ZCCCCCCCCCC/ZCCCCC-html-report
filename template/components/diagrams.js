(function (components) {
    "use strict";
    const {el, mount} = components;
    const ns = "http://www.w3.org/2000/svg";
    function svgShape(name, attributes) {
        const shape = document.createElementNS(ns, name);
        for (const [key,value] of Object.entries(attributes)) shape.setAttribute(key,value);
        return shape;
    }
    function animated(node,index) {
        node.classList.add("diagram-node");
        node.style.setProperty("--step", index);
        return node;
    }
    function annotation(text) { return el("p", {class:"report-caption diagram-caption"}, text); }
    function node(title, detail, index, style = "") {
        return animated(el("article", {class:"glass-card " + style}, el("h3", {}, title), el("p", {class:"muted"}, detail)),index);
    }
    function architecture(view, data) {
        const lanes = el("div", {class:"architecture-lanes", style:"--lanes:" + data.lanes.length},
            data.lanes.map((lane,index) => {
                const card = node(lane.title,lane.detail,index,"architecture-lane");
                card.append(el("p", {class:"lane-output"}, lane.result));
                if (lane.tools?.length) card.append(el("details", {},
                    el("summary", {}, "查看接口示例"), el("ul", {class:"tool-list"},
                        lane.tools.map(tool => el("li", {}, tool)))));
                return card;
            }));
        view.replaceChildren(
            el("section", {class:"architecture"},
                el("p", {class:"architecture-input"}, data.input), el("div", {class:"architecture-stem", "aria-hidden":"true"}),
                el("div", {class:"architecture-hub"}, el("h2", {}, data.hub), el("p", {}, data.hubDetail)),
                el("div", {class:"architecture-stem", "aria-hidden":"true"}), lanes,
                el("div", {class:"architecture-stem", "aria-hidden":"true"}),
                el("div", {class:"architecture-output"}, el("h3", {}, "产出层"),
                    el("p", {}, data.outputs.join("　 /　 ")))),
            annotation(data.note));
    }
    function relation(view, data) {
        const map = el("div", {class:"relation-map"});
        const lines = svgShape("svg", {viewBox:"0 0 1000 750", preserveAspectRatio:"none", class:"diagram-wires","aria-hidden":"true"});
        const groups = new Map(data.groups.map(group => [group.id,group]));
        map.append(lines, el("div", {class:"relation-hub"}, el("h2", {}, data.center.title), el("p", {}, data.center.detail)));
        data.nodes.forEach((item,index) => {
            const angle = -Math.PI / 2 + index * 2 * Math.PI / data.nodes.length;
            const x = 50 + Math.cos(angle) * 38;
            const y = 49 + Math.sin(angle) * 34;
            const color = groups.get(item.group)?.color || "var(--chapter-color)";
            const card = node(item.title,item.detail,index,"relation-node");
            card.style.setProperty("--x", x + "%");
            card.style.setProperty("--y", y + "%");
            card.style.setProperty("--group-color",color);
            lines.append(svgShape("line", {x1:500,y1:368,x2:10*x,y2:7.5*y,stroke:color}));
            map.append(card);
        });
        const legend = el("div", {class:"relation-legend"}, data.groups.map(group =>
            el("span", {style:"--group-color:" + group.color}, group.label)));
        view.replaceChildren(map,legend,annotation(data.note));
    }
    let wireId = 0;
    function workflow(view, data) {
        const diagram = el("div", {class:"workflow-diagram"});
        const lines = svgShape("svg", {viewBox:"0 0 1800 535", preserveAspectRatio:"none", class:"diagram-wires","aria-hidden":"true"});
        const marker = "flow-arrow-" + ++wireId;
        const arrow = svgShape("marker", {id:marker, viewBox:"0 0 10 10", refX:9,refY:5,markerWidth:6,markerHeight:6,orient:"auto-start-reverse"});
        arrow.append(svgShape("path", {d:"M0 0L10 5L0 10Z", fill:"context-stroke"}));
        const defs = svgShape("defs",{});
        defs.append(arrow);
        lines.append(defs);
        for (const edge of data.edges) {
            const path = svgShape("path", {d:edge.path,class:edge.kind || "primary","marker-end":"url(#"+marker+")"});
            lines.append(path);
        }
        diagram.append(lines);
        data.steps.forEach((step,index) => {
            const card = node(String(index+1).padStart(2,"0")+"  "+step.title, step.detail,index,"workflow-node");
            card.style.setProperty("grid-column",step.column);
            card.style.setProperty("grid-row",step.row);
            diagram.append(card);
        });
        const replay = el("button", {type:"button",class:"button-like"},"重播流程");
        replay.addEventListener("click", () => {
            for (const item of diagram.querySelectorAll(".diagram-node,.diagram-wires")) {
                item.getAnimations().forEach(animation => {
                    animation.cancel();
                    animation.play();
                });
            }
        });
        view.replaceChildren(el("div", {class:"workflow-actions"},
            el("p", {class:"muted"}, data.branch + "　|　" + data.feedback),replay),diagram,annotation(data.note));
    }
    function maturity(view, data) {
        const sections = [];
        if (data.stages?.length) {
            const ladder = el("ol", {class:"maturity-ladder",style:"--stages:" + data.stages.length},
                data.stages.map((item,index) => animated(el("li", {class:"glass-card maturity-step",style:"--height:" + (140+index*44) + "px"},
                    el("span", {class:"step-number"},String(index+1).padStart(2,"0")),
                    el("h3", {},item.title),el("p", {class:"muted"},item.detail)),index)));
            sections.push(el("section", {class:"glass-card maturity"},el("h2", {}, data.stageTitle ?? "四级成熟度阶梯"),ladder));
        }
        if (data.versions?.length) {
            const versions = el("ol", {class:"version-track"}, data.versions.map((entry,index) =>
                animated(el("li", {class:"version-node"},el("b", {},entry.id),el("h3", {},entry.title),el("p", {class:"muted"},entry.detail)),index)));
            sections.push(el("section", {class:"glass-card timeline"}, el("h2", {}, "版本演进与回退"),versions,
                data.rollback ? el("p", {class:"rollback"},data.rollback) : null));
        }
        if (data.note) sections.push(annotation(data.note));
        view.replaceChildren(...sections);
    }
    mount("architecture", architecture);
    mount("relation", relation);
    mount("workflow", workflow);
    mount("maturity", maturity);
})(ReportComponents);
