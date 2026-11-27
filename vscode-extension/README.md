# VS Code SVG 扩展

[返回项目首页](../README.md) · [Phase 2 作业对应项定位](../doc/README.md)

目前实现 Explorer 中 SVG 文件的 `[]` 标记，以及 SVG 文本文件的原生大纲。

## 安装开发依赖并启动扩展

1. 在 `vscode-extension` 目录运行 `npm install`，安装此扩展的开发依赖；再运行 `npm run build`，将 TypeScript 编译到 `dist`。
2. 用 VS Code 打开 `vscode-extension` 目录，按 F5，使用仓库中的 `.vscode/launch.json` 启动 Extension Development Host。扩展在新开的开发宿主窗口中加载。
3. 在新窗口打开的 `fixtures` 中观察：`example.svg` 有标记，`plain.txt` 没有标记，目录也没有标记。
4. 示例工作区将 `.svg` 的默认打开方式设为文本编辑器。打开 `example.svg`，展开“大纲”：应看到 `svg → g#flow → rect#sample、g#nested → text`；点击 `rect#sample` 应跳到矩形标签，而不是图片预览。
5. 修改标签名或 id 后，大纲应随编辑更新；暂时删去闭合标签时允许大纲清空，但扩展不应崩溃。

标记由 VS Code 绘制，扩展不修改文件名或内容。不同 VS Code 版本和主题可能影响两个字符的徽标显示效果。
大纲由扩展提供符号数据，VS Code 的原生“大纲”视图负责展示和点击定位。可运行 `npm test` 验证嵌套结构、无 id 节点、编辑后的重新解析及不完整 XML。

## A.3 运行机制与模式分析

### VS Code 和扩展各做什么

VS Code 管理工作区文件、文本编辑器、Explorer 和原生大纲。扩展只提供两类数据：`SvgBadgeProvider` 判断一个文件是否需要 `[]` 标记，`SvgOutlineProvider` 把当前 SVG 文本转换为带层级和源码范围的 `DocumentSymbol`。界面绘制、文件打开以及点击大纲后的光标定位都由 VS Code 完成；扩展不修改磁盘上的 SVG。

注册与调用顺序如下：

1. VS Code 加载扩展并调用 `src/extension.ts` 中的 `activate`。扩展创建提供者对象，通过 `registerFileDecorationProvider` 和 `registerDocumentSymbolProvider` 把它们注册给 VS Code，返回的注册对象放入 `context.subscriptions`，由宿主负责释放。
2. Explorer 需要显示文件时，VS Code 将文件 `Uri` 交给 `SvgBadgeProvider.provideFileDecoration`。提供者检查扩展名和文件类型，只为 SVG 普通文件返回 `FileDecoration("[]", "SVG file")`；其他对象返回 `undefined`。VS Code 将返回的标记附加到文件项上。
3. 打开或编辑 SVG 文本时，VS Code 调用 `SvgOutlineProvider.provideDocumentSymbols`，传入当前 `TextDocument`。扩展通过 `parseSvgOutline` 解析层级及位置，再转换成 `DocumentSymbol`；VS Code 展示原生大纲并依据符号的 `range`、`selectionRange` 处理点击定位。XML 暂时不完整时返回空列表，下一次编辑后重新计算。

### 文件标记与 Decorator、Adapter 的关系

| 对照 | 对应的接口、对象和调用关系 | 判断 |
| --- | --- | --- |
| 经典 Decorator | 通常是装饰对象与被装饰对象实现同一组件接口；装饰对象持有被装饰对象，转发调用并添加行为。 | 本扩展没有包装文件项或另一提供者，也没有同接口的逐层转发。`SvgBadgeProvider` 返回附加信息，由 VS Code 把它与原 Explorer 文件项组合显示。因此效果类似“装饰”，但对象结构不是经典 Decorator。 |
| Adapter | 客户端是 VS Code；目标接口是 `FileDecorationProvider`；被适配的信息是工作区的 `Uri`、`FileStat`；适配对象是 `SvgBadgeProvider`。宿主按接口调用它，它把文件信息转换为 `FileDecoration`。 | 这里体现了接口适配，但不是把一个已有的、接口不兼容的文件对象完整包装成目标对象；提供者只生成 UI 所需的附加数据。 |
| 大纲的数据适配 | `SvgOutlineProvider` 实现 `DocumentSymbolProvider`；`parseSvgOutline` 的结果是 `OutlineNode`，`toDocumentSymbol` 将其转换为 VS Code 要求的 `DocumentSymbol`。 | 这是数据结构转换，不承担文件装饰；它与上面的文件标记提供者各自独立。 |

## Phase 1 代码复用评估

扩展沿用了 Phase 1 对 SVG 使用 XML 解析器、再递归遍历元素树的方案，也继续使用 `@xmldom/xmldom`。两者处理同一种文件，但目标不同：扩展要在编辑过程中展示标签与源码位置，CLI 要将合法内容读入可编辑图形模型。因此复用应围绕相同的职责判断。

| Phase 1 模块 | 复用判断 | 本扩展的做法与原因 |
| --- | --- | --- |
| `src/infrastructure/SvgParser.ts` | 沿用 XML 解析方案与错误处理经验 | CLI 将 XML 转为可编辑 `SvgDocument`，并验证图形类型、数值、id 等约束。大纲只提取标签层级、id 和位置，编辑中 XML 不完整时返回空大纲；`src/outline.ts` 使用同一 XML 库并开启位置记录。 |
| `src/domain/ShapeFactory.ts`、`ShapeProvider.ts` | 图形类型注册机制不适用于大纲 | 大纲要显示尚未注册的 SVG 标签，不应受 CLI 图形类型清单限制。 |
| `src/domain/SvgDocument.ts`、`Shape`、`Group` | 借鉴树形结构，使用更轻的模型 | CLI 模型保存几何、属性及编辑时的父子关系；大纲的 `OutlineNode` 只保存名称、位置和子节点，以满足源码定位。 |
| `src/view/TreeRenderer.ts` | 借鉴递归遍历 | CLI 渲染器输出 `tree` 字符串；扩展遍历元素树后生成 `DocumentSymbol`，交给 VS Code 原生大纲展示。 |
| `src/infrastructure/XmlCodec.ts`、`src/domain/NumberFormatter.ts` | 当前场景用不到 | 文件标记和大纲不写出 SVG，也不计算图形几何，因此不需要转义或数值格式化逻辑。 |

目前两部分共享 XML 解析方案、依赖库和树形遍历思路，各自保留与目标相关的模型。若以后 CLI 也需要源码位置，再考虑抽取通用的位置提取模块。

## 验收证据

本部分提交的文件分别是：功能源码 `src/extension.ts`、`src/outline.ts`；开发依赖安装、编译和开发宿主启动步骤见本文开头；示例 SVG 为 `fixtures/example.svg`，标记对照文件为 `fixtures/plain.txt`；测试为 `src/test/outline.test.ts`；截图见下列链接。这些文件和步骤对应 A.3 的四类交付物。

代码测试运行 `npm test`。截图分别展示 [文件标记](../docs/images/svg文件标记效果截图.png)、[分组与源码定位](../docs/images/svg大纲分组、定位及无id元素.png)、[编辑更新](../docs/images/svg大纲编辑更新.png) 和 [不完整 XML](../docs/images/svg大纲不完整xml.png)。其中 `example.svg` 有 `[]`，普通文件和目录没有；大纲选中 `rect#sample` 后定位到第 3 行源码。
