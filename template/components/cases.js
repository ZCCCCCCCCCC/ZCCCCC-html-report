(function (components) {
    "use strict";
    const {el, mount, tabs} = components;
    function panel(title, text, style = "") {
        return el("article", {class:"glass-card " + style}, el("h2", {},title), el("p", {},text));
    }
    function ordered(title, items, style = "") {
        return el("article", {class:"glass-card " + style}, el("h2", {},title),
            el("ol", {class:"numbered-list"}, items.map((item,index) => el("li", {}, el("b", {},index+1), el("span", {},item)))));
    }

    function prompt(view, data) {
        const factors = el("div", {class:"prompt-factors"},
            data.factors.map(item => el("article", {class:"glass-card"},el("h3", {},item.title),el("p", {class:"muted"},item.detail))));
        view.replaceChildren(factors, tabs("提示词示例", data.options, option => el("div", {class:"prompt-comparison"},
            el("article", {class:"glass-card prompt-text"}, el("h2", {}, "输入的提示词"),
                el("blockquote", {}, option.parts.map(part => part.highlight ? el("mark", {},part.text) : part.text))),
            el("div", {class:"prompt-evidence"}, ordered("协作过程",option.process),
                panel("示例输出",option.result)))), el("p", {class:"report-caption case-note"},data.note));
    }

    function documents(view,data) {
        view.replaceChildren(tabs("文件类型",data.files,item => el("div", {class:"file-stages"},
            panel("输入资料",item.input,"file-input"),
            ordered("处理动作",item.actions,"file-actions"),
            panel("输出成果",item.output,"file-output"))),
        el("p", {class:"report-caption case-note"},data.note));
    }

    function cases(view,data) {
        const storyboard = tabs("案例", data.cases, item => {
            const summary = el("div", {class:"case-summary"}, panel("原始输入",item.input),
                panel("任务目标",item.task),panel("预期最终成果",item.result));
            const stages = tabs("阶段",item.steps, step => {
                const fields = [["阶段输入",step.input],["处理过程",step.action],["阶段产出",step.result]];
                return el("article", {class:"glass-card case-pane"}, el("h2", {},step.label),
                    el("dl", {class:"case-stage"}, fields.map(([key,value]) => el("div", {},el("dt", {},key),el("dd", {},value)))));
            });
            return el("div", {}, summary, stages);
        });
        view.replaceChildren(storyboard, el("p", {class:"report-caption case-note"},data.note));
    }
    mount("prompt",prompt);
    mount("documents",documents);
    mount("cases",cases);
})(ReportComponents);
