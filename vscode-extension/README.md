# VS Code SVG 扩展（进行中）

目前只实现 Explorer 中 SVG 文件的 `[]` 标记；大纲功能留待下一阶段。

1. 在本目录运行 `npm install` 和 `npm run build`。
2. 用 VS Code 打开本目录，按 F5 启动 Extension Development Host。
3. 在新窗口打开的 `fixtures` 中观察：`example.svg` 有标记，`plain.txt` 没有标记，目录也没有标记。

标记由 VS Code 绘制，扩展不修改文件名或内容。不同 VS Code 版本和主题可能影响两个字符的徽标显示效果；运行时需以实际界面核验。
