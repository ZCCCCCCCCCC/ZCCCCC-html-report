# 展示组件与页内动画

用 `python tools/stage-examples.py dist/interactive --components` 生成可双击的示例；在侧栏「通用展示组件」里打开对应页面。

| 需要什么 | 示例 | 如何复用 |
|---|---|---|
| 可操作的三维成果和案例整页 | 工程案例与三维 | 复制页面及 `components/model-*` 和许可。替换「输入、过程、成果、复核」，给查看器留静态图。 |
| 同视角原图与结果 | 同视角图片对比 | 使用 `comparison`，配对同机位的 before/after 两张图。配置 `autoSweep: true` 后，进页、切图组先显示全原图，滑到全结果，再回 50%；手动操作立刻接管。不设置时停在 50%。 |
| 软件界面、模拟器或自定义交互网页 | 页内 HTML 交互 | 复制示例及 `embed-viewer.js/css`；把链接改成包内可信的独立 HTML。用 `data-preload` 预载，`data-autoplay` 进入即播，两项均可省略。 |
| 封面、章节页和结束页的出场动画 | 三个基础示例 | 页根加 `data-report-animated`，加载 `page-behavior.css` 和 `player-bridge.js`，并在播放目录选 `bridge: true`。内容的默认样式必须可见，不要只靠动画把透明度变 1。 |

## 三维素材

保留 `[data-model-canvas]`、`[data-model-status]` 和静态兜底图；将示例根节点上的 `data-model-demo` 去掉。选择本地自包含 GLB 即可查看；需要双击打开后直接显示时，把 GLB 的 Base64 放入本页或通过本地脚本登记，并让 `data-model-payload` 指向包含 Base64 的脚本元素 ID。大文件先轻量化。示例使用通用合成构件，不复制正式工程模型；带外部纹理或特殊压缩的 GLB 需先转换为自包含基础 GLB。转动、滚轮、预设和复位均保持在查看器内。

## 内嵌网页

点「单独打开」不受嵌入限制。要让独立网页响应宿主页的播放/暂停，将 `embed-child.js` 的内容内联到该页，再监听 `report-embed:play` / `report-embed:pause`。不实现协议的页面仍可展示，但不会自动受控。离线 `file://` 环境使用隔离 iframe，内嵌页应自包含（CSS、脚本、数据均内联），不用在线 CDN 或路径外资源。部署前务必实际试播。

## 页间和页内是两套开关

「页面转场」控制切页效果，默认无动效；「页内动画」控制封面、章节页、结束页及支持的组件，默认「完整」，也可选「跟随系统」或「减少」。预加载时先不启动入场动画，打开页面后再播；回看会重新触发。页内脚本可监听 `report:visible`、`report:animate`、`report:motion`、`report:hidden`，分别对应激活、正常动效、动效设置变化和离开。内嵌网页应在 `pagehide` 停止工作。
