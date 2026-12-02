# 开发归档｜PC上传区域拖拽图片

归档时间：2026-12-02 17:28（Asia/Shanghai）。上一份：DEVELOPMENT_SUMMARY_20261201_1713.md。
本次记录12月2日新增拖放上传；前次图片粘贴、吸管修复和导出参考见上一份归档，不重复计为本轮新增。

## 功能变更与范围

- 用户要求PC将图片拖入指定区域视作上传，已接入左侧空白上传区workbench-upload-empty。
- 拖入图片文件显示粉色虚线、浅粉遮罩及「松开即可上传图片」；覆盖层pointer-events:none。子节点间移动保持提示，离开、drop、dragend、窗口失焦/resize清理提示。
- 松开后选择第一张可识别图片，复用原loadImageFile、加载锁和裁剪/设置/生成流程。MIME为image/*可选，MIME为空按png/jpeg/gif/webp/bmp/svg/avif/ico/heic/heif扩展名回退；浏览器仍可能不支持解码某些格式，不能承诺全部支持。
- PC粘贴判断提取为desktopImageImportEnabled，拖放与粘贴共用。不接收已有图片/图纸、预览、草稿恢复、加载中及可见弹窗下的新图，手机/iPad/粗指针/小工具排除保持。
- 非图片文件在有效上传区释放会提示「请拖入图片文件。」。仅链接/文字不按图片上传，不额外下载外部资源。
- PC文件拖在区域外或上传被禁用时，只阻止浏览器默认跳转，不导入图片，避免离开当前工程；其他设备及文字/URL默认行为保持。
- 提示改为「拖拽图片到此处，或直接粘贴 · Ctrl+V / ⌘V」；main与style版本更新为20261202-pc-image-drop。
- 未修改生成算法、像素/历史/草稿格式、导出功能或移动端页面语义。

## 修改文件清单

| 文件 | 内容 |
| --- | --- |
| src/features/image-drop.js | 新增拖放安装函数、区域反馈、文件筛选及PC文件默认跳转保护 |
| src/main.js | 安装拖放、提取与粘贴共用的桌面导入条件、复用loadImageFile |
| index.html | 上传提示、main及CSS版本更新 |
| css/style.css | 仅桌面拖入时的虚线/遮罩/释放提示 |
| tests/image-drop.test.mjs | 新增5项拖放行为及保护检查 |
| docs/PROJECT_CORE.md | **已更新**：PC拖放能力、端范围和验证状态 |
| docs/PRODUCT_GUARDRAILS.md | **已更新**：拖放上下文、误跳转及最低回归边界 |
| docs/archive/DEVELOPMENT_SUMMARY_20261202_1728.md | 本归档 |

## 验证结果

- node --test tests/image-drop.test.mjs tests/image-paste.test.mjs：9项通过，其中新增拖放5项、既有粘贴4项，不标为全项目验收。
- 新增检查覆盖高亮及嵌套节点、离开清理、多文件只取首图、空MIME回退、非图片、drop前禁用、区域外防跳转、文字/链接及移动端上下文排除、失焦/resize/dragend清理。
- src/main.js与image-drop.js语法检查、git diff --check和本轮JS/HTML/CSS/测试文件CRLF检查通过。
- 后台内置浏览器在8765临时验证页内，通过DataTransfer+File及DragEvent模拟触发dragenter/dragover/drop，进入原图片设置页并生成60×56预览，控制台无错误。临时图片为本地app-icon-192.png，无外部请求或用户草稿保存。
- 验证页提供页内可拖动源，鼠标拖动到iframe目标未观察到上传；之后用明确的文件事件模拟完成集成验证。不能据此宣称从Finder/资源管理器真实拖入已经验收，也不能直接认定正式拖放功能存在故障。
- 系统文件管理器拖入、Windows/Mac不同浏览器、实际拖动高亮/取消手感及复杂弹窗状态仍待用户/实机复验。普通文件选择专项的历史待验继续保留，未在本轮补验。

## 8765同步与清理

- 旧perler-preview.qC533Y已不存在。本轮读取当前服务参数确认临时根为/var/folders/_h/cr0lqx796353rjp_l8vqbsqw0000gn/T/perler-preview.sI8MKS。
- 已同步index.html、css/style.css、src/main.js及新增src/features/image-drop.js，验证页实际显示新版提示并完成事件模拟上传。未改服务启动参数，未安装自动同步，未刷新用户原页面。
- 临时drop-check.html只写入上述预览目录，验证结束已删除，不在项目源码或发布产物中；测试标签不作为交付页面保留。未操作个人Chrome。

## 已知问题与下一步

1. PC原生文件拖放及跨浏览器验收待完成；本轮明确完成的是代码接入、自动检查和浏览器文件事件模拟链路。
2. 8765继续依赖临时副本，目录随服务重建或系统清理变化，后续不能盲用旧路径；源码改动仍需核对同步。
3. 手机/iPad/小工具未开放本轮拖放能力；没有新增图片链接拖入下载或已有图纸替换流程。
4. 导出图纸新版设计仍待用户确定，本轮未推进导出改版或改动此前参考图。

本次已同步更新PROJECT_CORE.md与PRODUCT_GUARDRAILS.md。归档仅检查文档/差异，不重复已通过的功能测试。未git add、commit、push，未打包、上传或发布，改动留在工作区。
