# Forma

在手机、平板或电脑上转换文件、提取素材、跟着视频学操作。打开网页即可使用。

[打开 Forma](https://tanqiguo532-web.github.io/forma/) · [链接提取](https://tanqiguo532-web.github.io/forma/?tool=links) · [接收分享](https://tanqiguo532-web.github.io/forma/?tool=receive) · [观看 30 秒短片](https://tanqiguo532-web.github.io/forma/watch.html)

## 手机使用

用手机浏览器或微信打开上方网页，底部可以直接切换转换、转写、链接、工具箱和历史。工具箱列出 6 类共 26 个入口。点右上角「分享」即可生成当前工具的二维码，或复制网址发给朋友。二维码只指向工具，不会带上你的文件、历史记录或粘贴的内容。

微信内如果无法选择或下载文件，可先在系统浏览器打开，再选择文件。历史文件保存在当前浏览器，不跨浏览器同步。视频压缩需要浏览器支持视频编码，处理时请让网页停留在前台。

## 常用入口

| 想做什么 | 在哪里操作 |
| --- | --- |
| 将照片合并为 PDF 或把 PDF 转成 Word | [图片转 PDF](https://tanqiguo532-web.github.io/forma/?tool=imgpdf) · [PDF 转 Word](https://tanqiguo532-web.github.io/forma/?tool=pdfword) |
| 在设备上压缩视频或从图片提取文字 | [视频压缩](https://tanqiguo532-web.github.io/forma/?tool=movie) · [图片识字](https://tanqiguo532-web.github.io/forma/?tool=ocr) |
| 从 PDF、DOCX、PPTX、XLSX 或音视频中提取素材 | [万能内容拆解](https://tanqiguo532-web.github.io/forma/?tool=unpack) |
| 识别做菜字幕、列出材料、分步回放和计时 | [视频跟做](https://tanqiguo532-web.github.io/forma/?tool=follow) |
| PDF 转 Word、处理图片或调整文件大小 | [工具箱](https://tanqiguo532-web.github.io/forma/?tool=tools) |
| 从录音或视频生成文稿、字幕 | [语音转写](https://tanqiguo532-web.github.io/forma/?tool=speech) |
| 粘贴分享文案，读取获准保存的公开音视频 | [链接提取](https://tanqiguo532-web.github.io/forma/?tool=links) |
| 预览、改名、下载本机保存的结果 | [历史文件](https://tanqiguo532-web.github.io/forma/?tool=history) |

## 用好这三个入口

- **工具箱**按内容提取、尺寸与修复、语音与视频、文档与 PDF、图片与表格、分享与保存分类。可以直接搜索格式或任务，例如「压缩」。
- **万能内容拆解**按类型列出可读取的图片、文字、表格、链接、音视频和字幕。可以单独保存，也可以按分类打包为 ZIP。PDF 表格靠列位置推断，请核对复杂版式。大视频可能跳过无声画面导出。
- **视频跟做**可从本机选择视频，也可从链接提取结果进入。优先读取 MP4、MOV 中的文字字幕，支持导入 SRT、VTT、ASS 或 LRC，也可用设备端语音转写或手动分步。选择「识别做菜步骤」即可在设备上识别画面里的中文字幕。首次按需加载约 21 MB，未读到有效画面字幕时尝试语音转写（首次约 37 MB）。核对原片后可编辑、勾选材料和修改每一步的时间。画面反光、快切、无字幕或小字都可能导致漏读，请核对原片中的用量和时长。计时需要手动开始，时间范围先按较短时间提醒。可在离开前导出步骤字幕，下次配合原视频导入。

## 隐私与设备支持

文件转换、素材拆解和字幕转写在当前设备完成。历史文件保存在当前浏览器中，重要结果请另行下载。将抖音、小红书或快手的整段分享粘贴到「链接提取」，点「提取视频」，无需额外安装。点击后只发送作品网址（含原分享参数）给 Forma，由云端或站方备用设备读取公开分享页。分享解析服务不保存链接或视频，视频从原平台加载。备用设备离线或平台限制访问时，部分链接可能暂时无法读取。仅处理有权保存的公开内容。

跟做时可以手动切换步骤。声控与屏幕常亮取决于浏览器和设备权限。声控默认关闭，打开后浏览器可能将麦克风语音交给其在线识别服务。

## 仓库目录

| 位置 | 内容 |
| --- | --- |
| [assets/](assets/) | [图标](assets/icons/)、[内置示例](assets/examples/)和[最终版广告](assets/film/)，广告含横竖两个版本 |
| [downloads/](downloads/) | iPhone 快捷指令、安卓分享配置和电脑读取器 |
| [lib/](lib/) | 文档、图片、音视频等按需加载的组件与[许可说明](lib/NOTICES.txt) |
| [speech/](speech/) | 转写程序、模型分片和[许可说明](speech/NOTICE.txt) |

首页为 `index.html`，广告播放页为 `watch.html`。`manifest.webmanifest` 和 `share-worker.js` 留在站点根目录，用于安装网页和接收系统分享。

部分界面图标来自 [Remix Icon](https://github.com/Remix-Design/RemixIcon) 4.6.0，Apache 2.0 许可随首页分发。

画面识别使用 [PaddleOCR 的中文识别模型和 ONNX Runtime Web](lib/CAPTION-NOTICES.txt)。视频帧留在当前设备上。
