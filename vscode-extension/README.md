# VS Code SVG 扩展

目前实现 Explorer 中 SVG 文件的 `[]` 标记，以及 SVG 文本文件的原生大纲。

1. 在本目录运行 `npm install` 和 `npm run build`。
2. 用 VS Code 打开本目录，按 F5 启动 Extension Development Host。
3. 在新窗口打开的 `fixtures` 中观察：`example.svg` 有标记，`plain.txt` 没有标记，目录也没有标记。
4. 示例工作区将 `.svg` 的默认打开方式设为文本编辑器。打开 `example.svg`，展开“大纲”：应看到 `svg → g#flow → rect#sample、g#nested → text`；点击 `rect#sample` 应跳到矩形标签，而不是图片预览。
5. 修改标签名或 id 后，大纲应随编辑更新；暂时删去闭合标签时允许大纲清空，但扩展不应崩溃。

标记由 VS Code 绘制，扩展不修改文件名或内容。不同 VS Code 版本和主题可能影响两个字符的徽标显示效果；运行时需以实际界面核验。
大纲由扩展提供符号数据，VS Code 的原生“大纲”视图负责展示和点击定位。可运行 `npm test` 验证嵌套结构、无 id 节点、编辑后的重新解析及不完整 XML。

## 运行机制与模式分析

VS Code 负责打开文件、显示 Explorer 和原生大纲、调用注册的提供者，并处理点击大纲后的编辑器定位。扩展的 `activate` 注册 `SvgBadgeProvider` 与 `SvgOutlineProvider`；前者只返回 SVG 文件的装饰信息，后者把 XML 元素转换成 `DocumentSymbol`。扩展不直接绘制两处界面，也不修改磁盘上的 SVG。

文件装饰与经典 Decorator 的共同点，是给原有文件视图附加信息、保持原文件不变；但 `SvgBadgeProvider` 没有包裹另一个同接口的文件对象，也不逐层转发调用，所以它更准确地说是由 VS Code 组合展示的“装饰信息提供者”，不是严格的 GoF Decorator 实现。`SvgOutlineProvider` 则把 XML 元素树转换为 VS Code 符号树：它实现宿主接口，在两种数据结构之间做适配，但并非对已有插件对象的包装。

## Phase 1 代码复用评估

- `src/infrastructure/SvgParser.ts` 的 XML 库选择和错误处理思路可参考；它会构造 CLI 的 `SvgDocument`，要求图形类型受支持、数值合法且 id 唯一。大纲只需要宽松地读取标签层级及源码位置，不能直接调用该解析器，否则普通 SVG 元素和编辑中的不完整文件会被当作 CLI 导入错误。扩展单独使用同一 XML 库的定位功能。
- `src/domain/SvgDocument.ts` 与 `Shape`/`Group` 模型面向可编辑的六类图形，不能表示任意 SVG 标签；直接复用会把大纲和 CLI 的图形白名单耦合。
- `src/view/TreeRenderer.ts` 的深度优先遍历思路可借鉴，但它生成 CLI 字符串树，不含源代码位置，也不是 VS Code 所需的 `DocumentSymbol`。扩展保留自己的树转换，避免把 VS Code API 引入 CLI。

## 验收证据

代码测试运行 `npm test`。实际运行证据分别见 [文件标记](../images/svg文件标记效果截图.png)、[分组与源码定位](../images/svg大纲分组、定位及无id元素.png)、[编辑更新](../images/svg大纲编辑更新.png) 和 [不完整 XML](../images/svg大纲不完整xml.png)。其中 `example.svg` 有 `[]`，普通文件和目录没有；大纲选中 `rect#sample` 后定位到第 3 行源码。这些截图来自本扩展运行，不是作业参考图。
