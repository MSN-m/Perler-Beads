# 开发归档｜PC图片粘贴、吸管首次点击修复与导出背景参考

归档时间：2026-12-01 17:13（Asia/Shanghai）。上一份：DEVELOPMENT_SUMMARY_20261129_2230.md。
本归档覆盖本聊天的排查、实施、验证及最终决定，不将中途推测写成已确认原因。

## 功能变更

### PC剪贴板图片上传

- 用户确认先做PC；手机、iPad、小工具尚未实施。网页桌面布局、细指针且非iPad/手机/小工具环境，在空白上传页按Ctrl+V / ⌘V可导入实际图片。增加上传按钮下方快捷键提示。
- 新增src/features/image-paste.js，仅处理paste事件中的图片文件，优先items、回退files，多张只取第一张有效图片。纯文字、URL、缺失图片或已处理事件不接管默认行为；输入框、textarea、select、contenteditable及textbox保留原粘贴。
- main.js将原文件change加载函数提取为loadImageFile，与粘贴共用FileReader/Image、项目初始化和既有裁剪设置流程；共享加载锁防止重入，完成/失败/读取中止释放，失败提示。
- 粘贴限无AppState.image及pixelData、无预览/草稿恢复/加载/可见弹窗的场景，不替换正在制作的内容。未改生成算法、草稿或导出数据格式。
- index.html更新main入口版本为20261201-pc-image-paste；提示样式仅桌面布局显示。

### 吸管偶尔点击无效

- 已复现原因：拖动工具平移后设置suppressNextCanvasClick，但click先因activeTool为pan返回，未消费标记；切吸管后的第一击被旧标记吞掉，第二击才有效。鼠标在画布外松开、未产生canvas click时也会遗留。
- zoom.js调整顺序，先消费标记再判断pan；新鼠标主键mousedown清理上一轮遗留。仍拦截拖动当次点击，未改命中范围、坐标、像素及历史。
- 分界线坐标检查正常：分界前归左格，分界及之后归右格，没有新增格间无效带；透明NONE格仍不可取色。未宣称排除了所有其他设备或状态问题。
- index.html中zoom模块版本更新为20261201-picker-click。

## 适配排查与8765服务

- 本聊天最初检查8765页面为正常PC布局，未加载小工具专用样式或脚本。server.js有条件切换outputs/minitool-ipad-preview/app的本地opt-in逻辑，但当前未发现启用标记，亦未改server.js；该条件分支只是隐患，不作为本次已证实根因。
- 后来精确查明8765的Python服务启动参数指向临时副本：/var/folders/_h/cr0lqx796353rjp_l8vqbsqw0000gn/T/perler-preview.qC533Y，副本原为12月1日08:44内容。工作目录虽为项目，服务根目录并非实时项目源码。
- 已依次同步index.html、css/style.css、src/main.js、新image-paste.js及后续zoom.js，读取HTTP返回确认入口和模块为新版。未自动刷新用户原页面、未覆盖草稿、未安装自动同步。
- 图片粘贴早期使用127.0.0.1:8777独立源验证，临时服务已停止；吸管最终直接在8765新建的独立临时标签验证，原制作标签未操作。不要把8777当成继续在线的正式入口。

## 导出背景参考

- 用户希望下一步调整导出设计，本轮确认需要去掉图案、保留网格/标尺等版式，仅生成参考PNG。
- 文件：outputs/design-reference/current-export-background-40x40.png，40×40格，2460×2810。保留白底、未命名标题、逐格标尺、5格虚线/10格实线及底部空颜色清单区域（共0种颜色）；不含图案、逐格色号及颜色卡片。
- 使用现有downloadImage(renderOnly)在独立Node进程结合@napi-rs/canvas绘制，白色空示例保留包围盒、空统计去掉卡片。中文因运行时字体缺失补用本机SourceHanSansSC-Bold，已查看输出确认中文正常。
- 这不是现成背景素材、截图拼接或已经修改的正式导出功能。exporter.js无改动，网页真实字体可能与参考有差异。新导出设计、修改端范围和实现仍待用户确定。

## 修改文件清单

| 文件 | 内容 |
| --- | --- |
| index.html | PC粘贴提示、main与zoom版本更新 |
| css/style.css | PC粘贴提示显示范围 |
| src/main.js | 共用图片加载入口、互斥与错误处理、PC粘贴上下文保护 |
| src/features/image-paste.js | 新增图片paste事件处理 |
| src/features/zoom.js | 消费拖动防误点标记、新主键手势清理遗留 |
| tests/image-paste.test.mjs | 4项图片/文字/输入/上下文与文件回退检查 |
| tests/zoom-click.test.mjs | 3项拖动后首击、画布外释放及当次点击保护检查 |
| outputs/design-reference/current-export-background-40x40.png | 导出版式参考图 |
| docs/PROJECT_CORE.md | **已更新**：已实施能力、预览服务事实及导出参考边界 |
| docs/PRODUCT_GUARDRAILS.md | **已更新**：端隔离、会话保护、防误点和同步/导出参考规则 |
| docs/archive/DEVELOPMENT_SUMMARY_20261201_1713.md | 本归档 |

## 验证结果与限制

- 图片粘贴：4项新增单测，以及image-adjustments/pattern-rename共8项相关检查通过；语法及diff检查通过。浏览器验证实际PNG剪贴板粘贴、名称文字粘贴、预览/进入编辑、编辑中再次粘贴未覆盖；834×1194和375×812模拟布局不接受图片粘贴且不显示提示。
- 普通文件选择上传专项在末次浏览器连接失效时未完成，不标为通过；Win/Mac全部原生快捷键、多种图片来源、损坏图片实机专项未完成。
- 吸管：新增3项与mobile-editor-gestures、editor-tool-conflicts、eraser-tools共20项通过，覆盖取色不改像素/历史和既有编辑工具/双指保护。最初测试复现第一击被吞；修复后通过。
- 最终后台内置浏览器在8765验证临时图纸→拖动→吸管→第一次点击成功取H2并回画笔，撤销仍禁用，控制台无错误。未保存测试图纸。
- 两轮检查分别12项、20项，不描述成同一次全量32项测试；未跑全项目测试、未验证小工具平台或真机。
- 本次JS/HTML/CSS及新增相关测试保持CRLF。归档只核对文档与差异，不重复已通过的功能检查。

## 已知问题与下一步

1. 8765仍为临时副本服务，后续源码变更需明确同步；目录可能随系统清理失效。自动同步或更换服务根目录尚未实施。
2. 普通文件选择上传回归、原生键盘/多图片来源、加载失败及实际设备专项仍可补验。
3. 用户下一步意向为导出图纸设计；先根据背景参考确定新版方案与端范围，再按导出护栏实施，不能自动改正式版。
4. 移动端/iPad粘贴入口、小工具剪贴板能力只讨论过，未授权实施。历史小工具实机、标尺与触控待验继续沿用原记录。

本次已同步更新PROJECT_CORE.md与PRODUCT_GUARDRAILS.md。未git add、commit、push，未打包ZIP、上传、送审或发布；全部改动保留工作区。
