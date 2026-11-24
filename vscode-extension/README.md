# VS Code SVG 扩展（进行中）

目前实现 Explorer 中 SVG 文件的 `[]` 标记，以及 SVG 文本文件的原生大纲。

1. 在本目录运行 `npm install` 和 `npm run build`。
2. 用 VS Code 打开本目录，按 F5 启动 Extension Development Host。
3. 在新窗口打开的 `fixtures` 中观察：`example.svg` 有标记，`plain.txt` 没有标记，目录也没有标记。
4. 示例工作区将 `.svg` 的默认打开方式设为文本编辑器。打开 `example.svg`，展开“大纲”：应看到 `svg → g#flow → rect#sample、g#nested → text`；点击 `rect#sample` 应跳到矩形标签，而不是图片预览。
5. 修改标签名或 id 后，大纲应随编辑更新；暂时删去闭合标签时允许大纲清空，但扩展不应崩溃。

标记由 VS Code 绘制，扩展不修改文件名或内容。不同 VS Code 版本和主题可能影响两个字符的徽标显示效果；运行时需以实际界面核验。
大纲由扩展提供符号数据，VS Code 的原生“大纲”视图负责展示和点击定位。可运行 `npm test` 验证嵌套结构、无 id 节点、编辑后的重新解析及不完整 XML。
