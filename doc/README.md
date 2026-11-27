# PJ1 Phase 1 → Phase 2：项目文档与验收

[返回项目首页](../README.md) · [VS Code 扩展说明与截图](../vscode-extension/README.md) · [指标报告](../docs/metrics/report.md)

本文件是作业报告：先按 Phase 2 要求定位当前实现，再保留 Phase 1 的架构与协作记录，最后记录 Phase 2 的设计取舍和验收过程。`doc/transcript/` 存固定输入和预期输出；`docs/metrics/` 存自动生成的指标报告；`docs/images/` 存 VS Code 截图。扩展的使用步骤和 A.3 分析集中在扩展 README。

## Phase 2 作业对应项定位

按 `phase_cli_2.md` 的章节查找实现和说明。后文的“进度”段落记录开发过程，当前结构与验收结论见对应的收尾章节。

| 作业项 | 对应位置 |
| --- | --- |
| A.1 SVG 文件标记 | [扩展源码](../vscode-extension/src/extension.ts)、[启动与截图](../vscode-extension/README.md) |
| A.2 SVG 原生大纲 | [大纲解析](../vscode-extension/src/outline.ts)、[大纲测试](../vscode-extension/src/test/outline.test.ts)、[扩展截图](../vscode-extension/README.md) |
| A.3 分析与提交 | [下文 A.3 回答](#phase-2-a3-vs-code-扩展的分析与交付)、[扩展运行步骤与截图](../vscode-extension/README.md) |
| §1 四个扩展点 | [接口、调用过程与扩展点清单](#1-四个扩展点怎样工作) |
| §2 `stats`、`dir` | [命令语义、目录适配器及测试](#2-stats-和-dir-怎样工作) |
| §3 属性处理器 | [查找、执行、冲突和回滚](#3-属性处理器怎样保证一次修改可撤销) |
| §4 `box` | [创建、读回、降级及子部件约束](#4-box-如何接入且保持不变量) |
| §5 两种树标签 | [保存点、祖先传播与标签顺序](#5-两个树标签如何并存) |
| §6 双装配 | [代码与配置加载、失败处理及对照](#6-两种装配如何验证相同) |
| §7 交付与验收 | [文档、指标、测试和仓库状态](#7-交付与质量如何核验) |

## Phase 2 A.3：VS Code 扩展的分析与交付

- **职责与调用**：VS Code 负责 Explorer、文本编辑器和原生大纲的展示与定位；扩展在 [`activate`](../vscode-extension/src/extension.ts) 中注册 `FileDecorationProvider`、`DocumentSymbolProvider`。VS Code 按需调用前者取得文件标记，调用后者取得带源码范围的符号树。扩展不修改文件名或 SVG 内容。调用过程见[扩展说明](../vscode-extension/README.md#a3-运行机制与模式分析)。
- **模式关系**：文件标记的效果类似装饰，但提供者没有持有、包装并转发原文件项，因此不是经典 Decorator 的对象组合。`SvgBadgeProvider` 实现 VS Code 的目标接口，将文件 `Uri`／`FileStat` 转成 `FileDecoration`，属于接口与数据适配；它也没有包装一个原本接口不兼容的文件对象。接口、对象和调用关系见[模式对照表](../vscode-extension/README.md#文件标记与-decoratoradapter-的关系)。
- **Phase 1 复用**：沿用 XML 解析库和递归遍历思路；CLI 的 `SvgParser` 负责构造可编辑图形并严格校验，扩展大纲需要未保存文本的标签位置，因此单独实现 `OutlineNode` 与位置提取。CLI 的图形工厂、完整领域模型和树文本渲染器不直接用于大纲；各模块的原因见[复用评估表](../vscode-extension/README.md#phase-1-代码复用评估)。
- **交付物**：[扩展源码](../vscode-extension/src/extension.ts)、[大纲解析](../vscode-extension/src/outline.ts)、[示例 SVG](../vscode-extension/fixtures/example.svg)、[开发依赖安装与 F5 启动步骤](../vscode-extension/README.md#安装开发依赖并启动扩展)，以及[文件标记](../docs/images/svg文件标记效果截图.png)、[大纲定位](../docs/images/svg大纲分组、定位及无id元素.png)、[编辑更新](../docs/images/svg大纲编辑更新.png)、[不完整 XML](../docs/images/svg大纲不完整xml.png)截图。测试见[大纲测试](../vscode-extension/src/test/outline.test.ts)。

## Phase 2 CLI 要求的当前实现

### §1 四个扩展点怎样工作

`assemble` 创建四个注册表和 `PluginHost`，先通过 `registerBuiltinShapes`、`registerBuiltinCommands` 注册 Phase 1 的六种图形与内置命令，再装载可选插件。`ShapeFactory`、`CommandDispatcher` 只通过扩展接口查找和调用，不导入内置提供者、内置命令或具体插件。插件通过 `PluginContext` 提交实现对象；宿主先核对插件包的 `contributes` 清单，再发布到注册表。下面是作业 §1 要求的扩展点清单。表中的“禁用”指不加载本阶段的可选插件；六种内置图形和 Phase 1 命令仍照常注册。

| 接口名与职责 | 内核调用位置（文件与函数） | 已有实现 | 禁用可选扩展时 | 违反契约时如何报错 |
| --- | --- | --- | --- | --- |
| [`ShapeProvider`](../src/domain/ShapeProvider.ts)：负责一种图形的命令行创建、SVG 读回，可选校验和创建文案 | [`ShapeFactory.create`、`fromSvg`、`validateRestoredTree`、`describeCreated`](../src/domain/ShapeFactory.ts) 调用对应提供者；[`StructureEditingService.create`](../src/application/StructureEditingService.ts) 和 [`SvgParser`](../src/infrastructure/SvgParser.ts) 进入工厂 | 六种 `BuiltinShapeProvider`（`g`、`rect`、`circle`、`ellipse`、`line`、`text`）；[`BoxProvider`](../src/plugins/box/BoxProvider.ts)、[`DiamondProvider`](../src/plugins/diamond/DiamondProvider.ts) | 六种图形仍可创建和读回；`create box/diamond` 报 `error: unknown shape type: <type> (is the plugin loaded?)`；带 `data-kind="box"` 的 `<g>` 用普通分组提供者读回 | [`ShapeFactory.register`](../src/domain/ShapeFactory.ts) 对重复类型或 SVG 标签映射抛 `shape provider already registered`，宿主转为 `error: duplicate registration: shapes/<type>` 并撤销当前插件贡献；提供者创建或读回抛错时，CLI 加 `error:` 输出，编辑／读入不提交部分结果 |
| [`CliCommand`](../src/cli/CliCommand.ts)（题目中的 `Command`）：提供命令名、帮助文字和执行逻辑 | [`CommandDispatcher.dispatch`](../src/cli/CommandDispatcher.ts) 先调用 `CommandRegistry.find`，再调用命令的 `execute`；`help` 从 `CommandRegistry.helpLines` 取文案 | [`BuiltinCommands`](../src/cli/BuiltinCommands.ts) 提供 Phase 1 命令；[`StatsCommand`](../src/plugins/stats/StatsCommand.ts)、[`DirCommand`](../src/plugins/dir/DirCommand.ts) | Phase 1 命令继续运行；`help` 不列 `stats/dir`，调用它们报 `error: unknown command: <name>` | [`CommandRegistry.register`](../src/cli/CliCommand.ts) 拒绝非法命令名、空帮助及重名，分别抛 `invalid command name`、`missing command help`、`duplicate command`；插件重名由宿主报告 `error: duplicate registration: commands/<name>` 并回滚；执行错误由 [`main.ts`](../src/cli/main.ts) 加 `error:` 输出，命令循环继续 |
| [`TreeDecorator`](../src/domain/TreeDecorator.ts)：为树的根行或图形行提供行尾标签，可接收保存点通知 | [`TreeRenderer.render`、`lines`](../src/view/TreeRenderer.ts) 经 `TreeDecoratorRegistry.suffix` 调用每个 `decorate`；[`SvgEditor.init`、`read`、`save`](../src/application/SvgEditor.ts) 经 `checkpoint` 调用可选 `onCheckpoint` | [`BoxTypeDecorator`](../src/plugins/box/BoxTypeDecorator.ts) 输出 `(box)`；[`ModifiedStar`](../src/plugins/tree-star/ModifiedStar.ts) 输出 `*` | `suffix` 返回空字符串，`tree` 保持 Phase 1 原输出；没有标签需要维护保存点 | [`TreeDecoratorRegistry.register`](../src/domain/TreeDecorator.ts) 拒绝空名或重名并抛 `duplicate tree decorator`；宿主对插件内或插件间重名报告 `error: duplicate registration: decorators/<name>`，撤销该插件的注册；渲染时抛错由 CLI 报 `error:` |
| [`AttributeHandler`](../src/domain/AttributeHandler.ts)：判断自己是否处理某图形的某属性，并执行领域修改 | [`GeometryEditingService.set`](../src/application/GeometryEditingService.ts) 调用 `AttributeHandlerRegistry.resolve`，命中后在一次 `SnapshotCommand` 内调用处理器的 `apply` | [`BoxAttributes`](../src/plugins/box/BoxAttributes.ts) 处理 box 的 `fill` 和 `label` | 无处理器命中时回到 Phase 1 属性白名单；普通 `rect` 的 `fill` 仍可修改，普通图形的未知属性报 `error: unknown attribute: <attr>` | [`AttributeHandlerRegistry.register`、`resolve`](../src/domain/AttributeHandler.ts) 分别拒绝重名并对多处理器命中抛 `ambiguous attribute handler`；宿主报告注册重名并回滚；`apply` 抛错时快照恢复文档，失败命令不进入 undo 历史，CLI 加 `error:` 输出 |

四类插件都以对象实现内核接口，使用 [`PluginContext`](../src/plugins/PluginContract.ts) 注册，不接触宿主的活动注册表。宿主的 [`PluginHost.activate`](../src/plugins/PluginHost.ts) 负责清单核对、逐项发布和失败回滚；清单不一致报 `error: plugin manifest mismatch: <name> (...)`。上表列的是注册和运行时的具体错误；统一加载错误见 [§6](#6-两种装配如何验证相同)。

### §2 `stats` 和 `dir` 怎样工作

`stats` 由 [StatsCommand](../src/plugins/stats/StatsCommand.ts) 提供。它从画布子节点按顺序深度优先遍历：普通 `g` 与 `box` 计容器，叶子按首次出现的类型顺序计数；根 SVG 不计。统计只读取 `SvgEditor.inspectDocument()` 返回的副本，不新增撤销记录。`dir` 由 [DirCommand](../src/plugins/dir/DirCommand.ts) 提供，读取 CLI 进程的当前工作目录，不随 `read/save` 改变；只列直接子项，目录在前，组内按名字排序，隐藏项照列，特殊项按文件显示。读取失败返回规定的 `error: cannot read directory: <path>`，仍可执行后续命令。

`dir` 的适配关系是：`DirCommand` 是客户端，[DirectoryReader](../src/plugins/dir/DirectoryReader.ts) 是目标接口，[NodeDirectoryReader](../src/plugins/dir/NodeDirectoryReader.ts) 是适配器，Node 的 `readdirSync` 与 `Dirent` 是被适配的 API。命令只依赖接口，因此测试可用替身覆盖混合项、空目录、隐藏项、失败和排序，再用临时目录验证真实适配器。两个命令各有独立插件包，禁用后 `help` 不列出，执行时报未知命令；代码与配置装配使用同一实现。

| §2 验收点 | 实际行为与核验位置 |
| --- | --- |
| `stats` 的遍历、顺序和空文档 | [`StatsCommand.execute`](../src/plugins/stats/StatsCommand.ts) 从根的子节点依序递归；`Group`（包括 `Box`）只增加容器数，叶子用 `Map` 按首次出现顺序计数；空文档返回 `(total 0, containers 0)`。[统计测试](../src/test/StatsCommand.test.ts) 核验嵌套、顺序及空文档。 |
| `stats` 的帮助与撤销 | 插件声明 `name/help` 为 `stats`；[`CommandRegistry.helpLines`](../src/cli/CliCommand.ts) 生成帮助。`execute` 仅读文档副本，不调用编辑历史；测试核验统计后撤销的仍是前一次编辑。 |
| `dir` 的参数和目录 | [`DirCommand.execute`](../src/plugins/dir/DirCommand.ts) 拒绝额外参数，调用注入的 `workingDirectory`（默认 `process.cwd`）；`read/save` 不修改该工作目录，也不要求先 `init`。 |
| `dir` 的范围、格式和失败 | [`NodeDirectoryReader.read`](../src/plugins/dir/NodeDirectoryReader.ts) 用 `readdirSync(..., { withFileTypes: true })` 取得直接子项；目录在前、各组按名称升序，每项独占一行，`[DIR]`／`[FILE]` 后有两个空格；点开头条目照列，符号链接等非目录项归为 `[FILE]`。空目录返回 `(empty directory)`；读取失败返回 `error: cannot read directory: <path>`。 |
| `dir` 的独立性和不改状态 | [`DirCommand.test.ts`](../src/test/DirCommand.test.ts) 用 `DirectoryReader` 替身验证混合项、空目录、隐藏项、排序、读取失败、未装载时的未知命令和失败后仍可撤销；真实临时目录验证适配器组合运行。[双装配测试](../src/test/AssemblyParity.test.ts) 固定目录内容，逐字节比较两种装配下的输出。 |

### §3 属性处理器怎样保证一次修改可撤销

执行 `set` 时，[GeometryEditingService.set](../src/application/GeometryEditingService.ts) 先找到图形并调用 `AttributeHandlerRegistry.resolve`。没有处理器则使用 Phase 1 的属性白名单；多个处理器同时匹配时明确报歧义，不按注册顺序猜测。命中处理器后，它通过公开的 `Shape`、`SvgDocument` 引用修改图形；处理器抛错时不转入默认规则。整个 `apply` 位于一个 `SnapshotCommand` 内，因此修改多个子部件仍只产生一个 undo 单元；中途失败恢复原文档，失败命令不进入历史。`box` 的 `fill` 与 `label` 分别修改内部矩形和文字，普通矩形仍按原规则处理 `fill`。契约取舍与测试见[属性 ADR](#phase-2-adr属性处理器契约第一版)和 [AttributeHandler.test.ts](../src/test/AttributeHandler.test.ts)。

作业给出的 `handles(shapeId, attr)`／`apply(shapeId, attr, value)` 是待完善接口；实际 [`AttributeHandler`](../src/domain/AttributeHandler.ts) 使用 `handles(shape, attribute)` 和 `apply(document, shape, attribute, value)`。内核已通过 `SvgDocument.find` 定位对象，处理器拿到公开的图形和文档接口，无需自己按 id 重查，也不能靠修改私有字段实现行为。[`BoxAttributes`](../src/plugins/box/BoxAttributes.ts) 用 `shape instanceof Box` 判断类型，再调用 `Box.setFrameFill`、`Box.setTitle` 修改必要子部件。

冲突规则是**拒绝多个命中**：`AttributeHandlerRegistry.resolve` 收集全部匹配者，超过一个就抛 `ambiguous attribute handler: <attr>`；零个才进入原有属性白名单。一次 `set` 只创建一个 `SnapshotCommand`；[`CommandHistory`](../src/application/CommandHistory.ts) 仅在执行成功后移动历史栈。处理器部分修改后抛错，由 [`SnapshotCommand`](../src/application/SnapshotCommand.ts) 恢复执行前快照，不清除原有 redo。测试分别覆盖 box 的 `fill/label`、普通属性回退、未知属性、冲突、部分修改失败后的文档与历史，以及各命令的一次 undo／redo。相关选择也记录在下文属性 ADR。

### §4 `box` 如何接入且保持不变量

[BoxProvider](../src/plugins/box/BoxProvider.ts) 创建包含 `<id>-rect`、`<id>-label` 的复合容器；创建前检查整棵新增子树的 id。`Box` 可嵌套、整体移动和删除，拒绝 `ungroup`，也拒绝把必要子部件删除或移走。保存时写成 `<g data-kind="box">`；插件已装时读回校验子部件，缺失、类型错误或重复 id 都拒绝整次 `read` 并保留原文档；未装插件时按普通 `g` 读入，保留内容但没有 box 语义。`fill`、`label` 由属性处理器提供，树上的 `(box)` 由标签插件提供。接入提交 `6b8932c` 只增加插件、修改装配与配置，没有修改内核和既有插件运行代码；[BoxPlugin.test.ts](../src/test/BoxPlugin.test.ts) 及 [box 固定会话](transcript/box.txt) 可复验。

具体流程是：`create box n1 120 100 160 60 "开始"` 由 `BoxProvider.create` 生成 `Box`、`Rect#n1-rect`、`TextShape#n1-label`；[`StructureEditingService.create`](../src/application/StructureEditingService.ts) 检查整个新增子树的 id 后才挂到目标父容器，`in` 子句沿用统一创建流程。`move n1` 调用容器的递归移动；`ungroup n1` 被复合容器规则拒绝。`set n1 fill ...` 和 `set n1 label ...` 分别进入上节的处理器。保存时 [`SvgSerializer`](../src/infrastructure/SvgSerializer.ts) 使用图形的 `svgTag=g` 和 `data-kind=box`；读入时 `ShapeFactory.fromSvg` 按标签与 `data-kind` 选择提供者，再由 `validateRestoredTree` 检查部件。未加载插件时，`g` 提供者保留该属性与子节点，按普通组处理；全局重复 id 在降级场景仍拒绝。`Box.remove` 拒绝删除或移走必要子部件；测试覆盖嵌套、冲突、坏文件、读回与单独激活。接入提交的文件差异可用 `git show --name-status 6b8932c` 核对；[固定会话](transcript/box.txt) 对照 Phase 1 §6.1 版本 B。

标题文字的坐标按矩形中心计算：`(x + w/2, y + h/2)`，并写入 `text-anchor="middle"`、`dominant-baseline="middle"`，使不同尺寸和标题长度的文字都以中心为锚点。Phase 1 示例展示的 `(140,135)` 属于固定偏移示意；此处按“文字居中”的语义使用 `(200,130)`。移动、缩放、修改标题、保存与读回后保持居中属性；测试和固定会话已按该规则更新。

### §5 两个树标签如何并存

`BoxTypeDecorator` 给 box 容器行追加 `(box)`；`ModifiedStar` 在实例字段中保存最近一次成功 `init/read/save` 的内容指纹，当前内容与保存点不同时追加 `*`。`undo` 回保存内容后星号消失；子图形变化时其祖先与 SVG 标题也标星号，未改的兄弟不标。`TreeDecoratorRegistry.suffix` 按注册顺序拼接，当前装配是 `(box)` 在 `*` 前；标签间无需互相调用。禁用标签时后缀为空，Phase 1 `tree` 输出逐字节不变。新增标签的提交 `1e14b21` 未改内核或渲染器；状态机见 [ModifiedStar.test.ts](../src/test/ModifiedStar.test.ts)。

保存点由 [`SvgEditor.init/read/save`](../src/application/SvgEditor.ts) 在成功后通知标签；[`TreeDecoratorRegistry.checkpoint`](../src/domain/TreeDecorator.ts) 给每个标签一份文档副本。`ModifiedStar` 的 `savedCanvas` 和 `savedNodes` 都是实例字段；指纹包含类型、id、属性、文字内容及有序子树。新建节点与保存点不同，立即显示 `*`；修改子节点会改变祖先指纹，所以祖先和根也显示 `*`。`undo` 恢复到保存内容时指纹重新相等，星号消失。`TreeRenderer` 只请求后缀，两个标签各自返回文字，注册表按注册顺序以空格连接。可用 [标签状态机测试](../src/test/ModifiedStar.test.ts)、[注册表测试](../src/test/TreeDecorator.test.ts) 和 [最终基线测试脚本](../scripts/verify-final-baseline.mjs) 核验保存／撤销、并存顺序、无标签输出及 Phase 1 基线；接入提交用 `git show --name-status 1e14b21` 检查内核和渲染器差异。

### §6 两种装配如何验证相同

无参数启动使用 [assemble.ts](../src/cli/assemble.ts) 的代码装配；`--config plugins.config.json` 使用 [ConfigPluginLoader](../src/plugins/ConfigPluginLoader.ts) 读取模块列表。两条路径都调用 `PluginHost.activate`，经过同一清单比对、重名检查与失败回滚。配置按数组顺序加载，`enabled: false` 跳过，相对路径以配置文件目录为基准，`options` 传给 `activate`。模块不存在、无默认导出、清单不符、激活异常和重复注册均报告 `error:` 并继续；配置无效时仅保留内置功能。加载器不写具体插件名称映射或分支。

方式 A 的 `616a9ae` 新增 diamond 插件并只改顶层装配运行文件；方式 B 的 `d442830` 在该包已安装的基础上只改配置接线，测试与文档改动不承载运行逻辑。这两次提交及其严格判据的边界见[历史提交差异](#历史提交差异与独立演示)。[四份输入会话](transcript) 在固定目录里分别运行两种装配并逐字节比对；禁用新插件时，基础会话还与 `final` tag 的程序独立比较。

| §6 加载契约 | 代码与核验方式 |
| --- | --- |
| 同一注册路径 | [`assemble`](../src/cli/assemble.ts) 的代码方式直接给 `PluginHost.activate` 插件对象与包清单；配置方式经 `ConfigPluginLoader.load` 解析模块后也调用同一个 `PluginHost.activate`。清单中的 `shapes/commands/decorators/attributes` 缺省为空，按类别与名称集合比对实际注册。 |
| 配置格式与顺序 | 仓库根的 [`plugins.config.json`](../plugins.config.json) 使用 `plugins` 数组，项包含 `module`，可选 `enabled` 和 `options`。加载器按数组顺序处理；`enabled: false` 完全跳过；相对路径相对于配置文件目录，包名经 Node 模块解析；`options` 原样传给插件 `activate`。 |
| 失败隔离 | [`ConfigPluginLoader.load`](../src/plugins/ConfigPluginLoader.ts) 对模块不存在报 `error: plugin not found: <module>`，无默认导出报 `error: plugin has no default export: <module>`，无效配置报 `error: invalid plugin config`；模块或依赖求值失败报 `error: plugin failed to activate: ...`。[`PluginHost.activate`](../src/plugins/PluginHost.ts) 对清单不符报 `error: plugin manifest mismatch: ...`，激活异常报 `error: plugin failed to activate: ...`，重名报 `error: duplicate registration: <category>/<name>`。当前插件的贡献先暂存，发布途中失败逆序撤销，已成功插件保留，后续插件继续加载。 |
| 独立性与提交判据 | 加载器只有模块解析与通用清单处理，不列具体插件名。[方式 A 提交](#方式-a-的独立演示diamond) `616a9ae` 的已有运行代码仅改 `src/cli/assemble.ts`；[方式 B 提交](#方式-b-的独立演示配置启用-diamond) `d442830` 的已有运行代码无改动，仅增加配置项。分别运行 `git diff --name-status 616a9ae^ 616a9ae` 和 `git diff --name-status d442830^ d442830` 核查新增插件、装配、配置、测试及文档文件，并确认内核、加载器、既有插件无差异。 |
| 双装配输出 | [`verify-transcripts.mjs`](../scripts/verify-transcripts.mjs) 用 [`cli-1.txt`](transcript/cli-1.txt)、[`box.txt`](transcript/box.txt)、[`commands.txt`](transcript/commands.txt)、[`diamond.txt`](transcript/diamond.txt) 及独立预期输出，在固定临时目录下比较代码／配置装配；日志写在被列目录之外。[`verify-final-baseline.mjs`](../scripts/verify-final-baseline.mjs) 另将空插件配置的 Phase 1 会话与 `final` tag 编译出的程序逐字节比较。 |

### §7 交付与质量如何核验

[扩展说明](../vscode-extension/README.md) 提供 VS Code 源码、示例、启动步骤、模式分析和截图；本文提供架构对比、扩展点清单、属性／读回／dirty／清单校验 ADR 与 AI 协作记录；[指标报告](../docs/metrics/report.md) 由脚本从 Git 提交生成，按内核、装配、插件和 VS Code 扩展分类。CLI 运行 `npm test`、`npm run test:transcripts`、`npm run test:final-baseline`；扩展目录运行 `npm test` 并按截图中的功能手工核对。代码与文档已在本地仓库，`p2` tag 和远程推送是尚未完成的交付步骤。

| §7 交付或验收项 | 具体位置与做法 |
| --- | --- |
| 源码与文档 | VS Code 扩展在 [`vscode-extension`](../vscode-extension/README.md)；CLI 的接口在 `src/domain`、`src/cli`，插件在 `src/plugins`，宿主在 [`PluginHost.ts`](../src/plugins/PluginHost.ts)，装配在 [`assemble.ts`](../src/cli/assemble.ts)。本文件含扩展点清单、配置格式、[模块依赖图](#phase-2-扩展点与模块依赖)、四项 ADR 和 AI 协作记录；A.3 的分析、示例与截图在扩展 README。 |
| 指标 | [`docs/metrics/report.md`](../docs/metrics/report.md) 列文件职责、CLI 内核／装配／插件分组的行数和圈复杂度增量，VS Code 扩展单列；[`scripts/metrics.mjs`](../scripts/metrics.mjs) 从 `final` 与指定 Git 提交读取源码生成报告。收尾提交后以 `node scripts/metrics.mjs final HEAD` 更新候选数据；打 `p2` tag 后以 `node scripts/metrics.mjs final p2` 核对。依赖包与构建产物不计。 |
| 自动化测试 | 仓库根运行 `npm test`、`npm run test:transcripts`、`npm run test:final-baseline`；扩展目录运行 `npm test`。插件独立测试、`dir` 的替身与真实目录、加载错误与回滚、box 不变量、属性撤销、dirty 状态分别见 `src/test` 中对应测试文件。 |
| VS Code 功能证据 | [扩展 README](../vscode-extension/README.md) 列出开发依赖安装、F5 开发宿主启动、示例 SVG、文件标记／大纲定位／编辑更新／不完整 XML 截图及测试。 |
| 仓库收尾 | 本地尚未打 `p2` tag，也未推送本阶段提交；最终提交和 tag 应指向同一完成版本，再推送到原远程仓库。已有 `final` tag 保持原指向。 |


## Phase 1 架构方案（历史基线）

### 模块划分

| 模块 | 目录 | 职责 |
|---|---|---|
| 命令行 | `src/cli` | 读取用户输入，拆分参数，找到对应命令，显示结果或错误 |
| 编辑逻辑 | `src/application` | `SvgEditor` 管理文档并提供统一入口；`ShapeEditingService` 处理图形结构、几何和属性；`CommandHistory` 管理撤销重做。Phase 2 才将该服务拆为 `StructureEditingService` 与 `GeometryEditingService`。 |
| 图形模型 | `src/domain` | 保存画布和图形树，处理图形行为；`ShapeProvider` 与 `ShapeFactory` 管理图形类型的创建和读回 |
| 文件读写 | `src/infrastructure` | 读取和写入文件，把 SVG 文本与图形对象互相转换 |
| 结构展示 | `src/view` | 将文档和图形格式化为 `tree/show` 的命令行文本，不修改图形 |
| 测试 | `src/test` | 检查命令结果、撤销重做、异常处理和文件往返 |

```plantuml
@startuml
component "命令行\nsrc/cli" as CLI
component "编辑逻辑\nsrc/application" as APP
component "图形模型\nsrc/domain" as DOM
component "文件读写\nsrc/infrastructure" as INF
component "结构展示\nsrc/view" as VIEW
component "测试\nsrc/test" as TEST
CLI --> APP
APP --> DOM
APP --> INF
APP --> VIEW
INF --> DOM
VIEW --> DOM
TEST ..> CLI
TEST ..> APP
@enduml
```
![架构图](../PlantUML.png)
实线表示正式代码的依赖，虚线表示测试代码调用被测模块。

### 设计模式的选择

**Command（命令）模式**：每次编辑都是一个可以执行、撤销、重做的命令。结构与几何编辑服务都用 `SnapshotCommand` 保存编辑前后的文档，`CommandHistory` 管理历史。因此，一次 `group` 即使涉及多个图形，也只需撤销一次。撤销后再编辑会清空重做记录；`init/read/save` 和修改尺寸的 `canvas` 会清空历史，并禁止撤销重做，直到下一次编辑。`tree/show/help` 只显示信息，不进入历史。历史栈仅在 execute/undo/redo 成功后移动命令；恢复快照时先克隆目标图形，再修改当前文档。

保存整份文档副本的好处是：分组、删除等复杂操作容易完整恢复；编辑进行到一半出错，也能回到原状。代价是文档越大，每次编辑占用的内存越多。以后若要处理大型 SVG，可以保留 `CommandHistory` 和 `Command` 接口，逐条将适合的操作换成只记录必要改动的命令。新命令必须保证执行或恢复失败时不留下部分修改；历史栈不丢命令并不等于自动回滚任意新命令。

**Composite（组合）模式**：`Shape` 表示图形；矩形、圆、椭圆、线和文字是单个图形，`Group` 是能装其他图形的容器。每类图形负责自己的移动和缩放；移动或缩放容器时，`Group` 会把操作传给子图形。这样命令可以用同一种方式处理普通图形和分组。

**Factory（工厂）模式**：`ShapeFactory` 注册六种内置图形的 `ShapeProvider`，由提供者负责命令行创建和 SVG 读回。编辑器创建图形与解析器读入 SVG 共用同一工厂实例；带 `data-kind` 的 `<g>` 可匹配已注册的复合类型，没有对应提供者时按普通 `<g>` 读入。按名字选择实现仍只在两处：`CommandDispatcher` 选择命令，`ShapeFactory` 查找图形提供者。这里仅预留注册接口，没有加载外部插件，也没有实现 `box`；本阶段 `create box` 仍报未知类型。

### 依赖方向规则

1. `domain` 只依赖本模块，不需要知道命令行、文件或 XML 如何工作。
2. `infrastructure` 可以使用 `domain` 和 XML 库，不能反过来调用编辑逻辑或命令行。
3. `view` 只读取 `domain` 中的文档和图形，不参与编辑或文件读写。
4. `application` 可以使用 `domain`、`infrastructure` 和 `view`，把编辑操作、文件读写及结果展示组织起来。
5. `cli` 只通过 `application` 操作编辑器，不直接改图形树或读写 SVG。
6. 测试可以调用以上模块；正式代码不能依赖测试。

### 变化点假设与取舍

| 可能变化点 | 当前预留或不预留的理由 |
|---|---|
| 增加图形类型 | 图形行为放在 `Shape` 子类中，创建与读回由同一个 `ShapeProvider` 注册；复合类型可用普通 `<g>` 和 `data-kind` 往返。外部插件加载及真正的 `box` 语义留待后续阶段。 |
| 增加命令 | 参数处理和命令选择分别放在 `Tokenizer`、`CommandDispatcher`；命令多起来后可改成注册表，本阶段保留清楚的分发入口。 |
| 调整 SVG 读写 | 文件访问、XML 解析和序列化分开，图形模型不依赖 XML 库。 |
| 大文档的撤销成本 | 历史管理只依赖 `Command` 接口，将来可替换目前的整份文档快照。 |
| 更复杂的变换 | 本阶段直接修改图形坐标和尺寸；暂不实现 SVG 变换矩阵。 |

## 与 AI 协作的过程记录

1. 从 `Initial commit` 开始创建工作树，逐阶段开发。AI 每完成一个阶段就停下来，由我自己验收并提交。
2. AI 第一阶段只搭建工程并实现 `init/canvas/help`，第二阶段加入六种图形及 `create/tree/show`，第三阶段再实现移动、缩放、分组和撤销重做，第四阶段处理 SVG 读写。每阶段都先保证代码能运行、测试能通过，再交给我确认。
3. 实现撤销前，我让 AI 对比“每条命令自己记录反向操作”和“保存编辑前后的文档”两种办法。分组、删除会改变多个图形的位置和父子关系，前者容易漏恢复细节，因此我选择让 AI 采用快照方案。AI 编写了 `SnapshotCommand` 和相关测试，验证一次分组只占一个撤销单元。
4. AI 为 SVG 读入选择 XML 解析库，以处理嵌套标签，而不是用正则表达式硬拆 XML。编译时，AI 生成的代码把库中的 `Element` 当成浏览器 DOM 类型，造成类型不匹配；根据编译错误改用库提供的类型。读入逻辑也调整为先检查新文档，成功后才替换当前文档，并用损坏文件、重复 id 的测试验证失败时原文档和历史仍可用。
5. 我在 AI 的辅助之下对其生成的代码进行了检查，发现了一些边界之类的问题，发现的问题、改动及验证结果整理如下：
   - **文件读写**：AI 发现非零起点的 `viewBox` 在保存后会被重置，改为保留原 `viewBox` 和根属性；保存时先写临时文件再替换目标文件。无法表示的 SVG 元素或容器文本改为拒绝读入，避免悄悄丢失。
   - **命令与显示**：AI 对照示例补全 `help` 中六种 `create` 语法，让 `show` 分行显示属性，并修复文字内容 `"in"` 被误认为容器子句的问题；图形类型的创建与读回统一放进 `ShapeFactory`。
   - **输入与回滚**：AI 补上空引号、`0x10`、负尺寸和半径、带空白 id 等校验；修复极小浮点数被格式化为 0、过大变换溢出的问题。针对组内已有部分图形被改动后才失败的情况，测试确认整条命令回滚，文档和撤销历史保持可用。
6. 在功能收尾提交之后，我决定再拆分过于集中的编辑器职责。我让 AI 将 `tree/show` 的文本排版分别移到 `TreeRenderer`、`ShowRenderer`；`SvgEditor` 仍负责查找图形和报错，展示类只读模型。修改后重新运行原有命令测试，确认输出未变，并把新增的 `view` 模块和依赖方向写回架构方案。
7. 接着检查发现 `SvgEditor` 还集中了创建、分组、移动等图形编辑规则。我让 AI 将这些操作移到 `ShapeEditingService`，编辑器保留文档的创建、读写、画布尺寸、撤销重做和对外入口；服务通过当前文档的访问函数取得文档，避免 `init/read` 后仍操作旧文档。新增“重新初始化后编辑与撤销”的测试，并复跑全部测试确认行为不变。
8. 为后续图形扩展检查 `ShapeFactory` 时，发现创建和读回使用固定分支，而且编辑器与解析器各有一份工厂。我选择让 AI 将六种内置图形改为 `ShapeProvider` 注册，并让编辑器与解析器共享工厂；序列化改用图形声明的 SVG 标签。测试中临时注册一个复合图形，验证创建、移动、撤销、保存读回、缺少提供者时降级为普通 `g`，以及自动生成的子图形 id 冲突会被拒绝。这个测试类型不属于交付的内置图形，也不是题目中的 `box`。
9. 我考虑到撤销恢复也应为后续阶段做打算。检查后发现，原先 undo/redo 会先弹出历史命令，若恢复失败，该命令就会丢失；快照恢复也会先清空当前树再克隆插件图形。于是我让 AI 改成“恢复成功后再移动历史栈”“目标图形克隆成功后再替换当前树”，并用模拟恢复失败的测试验证历史和文档仍可重试。同时将树形显示标签交给图形自身：测试复合类型显示为 `g#b1 (badge)`，内置图形输出不变；虚拟画布根改用不可由 CLI 创建的空 id，不再与用户的 `__root__` 冲突。

## 实现后的一致性自查

### 模块划分

最初实现按 `cli/application/domain/infrastructure/test` 分目录。文件读写模块在第四阶段加入；后续增加的 `ShapeSummary`、`NumberFormatter`、`XmlCodec` 是模块内部辅助类。功能收尾提交后，因 `SvgEditor` 同时承担编辑与 `tree/show` 排版，新增 `src/view`，将展示职责单独拆出。图形编辑规则先移入 `ShapeEditingService`，Phase 2 收尾时再拆为 `StructureEditingService` 与 `GeometryEditingService`，仍属应用层。`ShapeProvider` 和内置提供者留在 `domain`；上面的 Phase 1 模块表按 `final` tag 的结构描述，Phase 2 的依赖见后文对比图。

### 依赖方向

检查代码中的 `import` 后，没有发现违反上述依赖规则的地方：图形模型不调用命令行、展示或文件读写；文件读写和结构展示分别使用图形模型；`SvgEditor` 组织编辑、读写与展示；命令行通过 `SvgEditor` 操作。按名字选择图形或命令仍集中在 `ShapeFactory`、`CommandDispatcher` 两处，与方案一致。

## 功能完整性与质量保证

### 如何确认功能完整

我按题目的命令总表逐项核对了实现：文档操作、六种图形的创建、所有编辑命令、`tree/show/help` 和撤销重做都有对应入口。然后从命令行入口运行测试，而不只单独测试图形类：检查嵌套分组、跨容器移动、属性修改、层级顺序，以及保存后重新读入能否恢复图形和属性。题目给出的典型会话也实际回放过，核对了提示符、结果反馈和结构树。`box` 在要求中明确属于后续阶段，因此本阶段检查的是它会报未知类型，而不是实现它。

题目 6.1 的两节点流程图会话整理在 `examples/flowchart.txt`，按根目录 README 的命令可直接回放，输出 `flowchart.svg`。脚本覆盖嵌套创建、`tree`、容器移动及撤销、修改文字和保存；生成后再用 `read flowchart.svg`、`tree` 检查读回结构。

### 如何确认代码质量

`npm test` 先用严格模式编译 TypeScript，再运行 30 个自动化测试，目前全部通过。除了正常操作，测试还覆盖重复 id、非法参数、损坏的 SVG、文件读写失败和组内变换中途失败等情况，检查失败后当前文档及撤销历史仍可用；读写往返测试则检查层级、文本转义、额外属性和 `viewBox` 是否保留。新增的测试用临时注册的复合图形验证扩展接口，并检查恢复失败时历史命令不丢失、文档在克隆失败时不被提前清空；暂时性的克隆失败后也能重新撤销。正式 CLI 仍只有六种内置类型。最后检查模块之间的 `import` 是否遵守上面的依赖规则，并运行 `git diff --check` 排查补丁中的空白错误。这些检查不能证明程序绝对没有缺陷，但能为本阶段功能和改动提供可重复的验证依据。

### 已知范围

只支持六种内置图形；遇到 `path` 等不支持的元素会报错。画布宽高和图形坐标读入时接受十进制数或 `px`，`viewBox` 只接受十进制数，不支持百分比等单位。读入的 `transform` 属性会保留并写回，但编辑时不会计算变换矩阵。撤销使用整份文档快照，适合本阶段的小型文档，不以大型 SVG 的性能为目标。

## Phase 2 进度：VS Code 插件实践

以下“进度”段落按开发先后记录当时的状态；后文“Phase 2 收尾验收”记录当前版本的结果。

扩展源码、安装启动步骤、VS Code 与插件的职责、文件装饰与设计模式的关系，以及 Phase 1 代码复用评估，见 [VS Code 扩展说明](../vscode-extension/README.md)。文件标记与大纲的手工验收已完成：SVG 文件有 `[]`、普通文件和目录没有；点击 `rect#sample` 定位到第 3 行；修改 id 后大纲更新，临时删除闭合标签时未崩溃。四张截图分别展示文件标记、分组与定位、编辑更新及不完整 XML，链接见扩展说明。

本轮 AI 协作中，AI 最初把每个符号的范围限制在开始标签，导致点击大纲时定位异常；我在界面检查时发现了问题。AI 调整符号范围与选择范围后，光标定位到正确行，但 VS Code 的 SVG 图片预览仍抢占编辑器；最终在示例工作区指定 SVG 使用文本编辑器，我复验后确认点击大纲保持源码视图。单元测试覆盖了嵌套分组、无 id 节点、编辑后重解析与不完整 XML；界面行为由人工复验，不把编译通过等同于界面验收。

## Phase 2 进度：树标签扩展点

`src/domain/TreeDecorator.ts` 定义 `TreeDecorator` 接口及按注册顺序保存实例的注册表；`src/view/TreeRenderer.ts` 在生成画布标题行或图形行时请求后缀。无注册实例时后缀为空，Phase 1 的 `tree` 文本不变；同名注册会报错。此处只完成扩展点与调用边界，`modified-star`、`(box)` 的实际插件、dirty 语义及完整扩展点清单将在后续阶段实现，不能把它们记为已经交付。

## Phase 2 ADR：属性处理器契约（第一版）

决定：`src/domain/AttributeHandler.ts` 定义接口与注册表。处理器通过公开的 `SvgDocument`、`Shape` 引用判断类型并修改图形，不接触编辑服务或历史栈内部。注册时拒绝空名和重名；执行 `set` 时若多个处理器同时声明负责同一图形、属性，直接拒绝，不按注册顺序暗中选择。无匹配处理器时走 Phase 1 白名单和数值校验；有匹配处理器时只执行它，即使抛错也不回退到默认规则。

处理器的 `apply` 包在现有 `SnapshotCommand` 中，因此一次 `set` 无论修改几个子部件都只占一个 undo 单元；执行中途抛错则恢复命令前的文档快照，失败命令不进入历史。处理器的 `handles` 必须只判断、不修改状态，`apply` 应通过公开方法维持领域不变量。此处只建立契约与测试替身，尚未实现 `box` 的 `fill`/`label` 处理器；其具体语义待 `box` 插件阶段验证。

## Phase 2 进度：命令扩展接入边界

`src/cli/CliCommand.ts` 定义可注册命令的名称、帮助文案和执行接口；`CommandRegistry` 负责注册及按名称查找。最初迭代只将可选命令接入注册表，内置命令仍在 `switch` 中；随后增加重名检测，避免插件命令注册成功却无法执行。这两步是过渡状态，已由下面的统一注册迭代替代。

### 命令统一注册（后续迭代）

上述双轨状态已在后续迭代移除。`src/cli/BuiltinCommands.ts` 集中装配 Phase 1 的内置命令对象；它们与可选命令都调用 `CommandRegistry.register`，由 `CommandDispatcher.dispatch` 统一查找并执行。分发器不再枚举命令名，也没有针对具体插件的分支；重名统一在注册表中报错。内置 `help` 保留 Phase 1 的行布局，并在末尾追加可选命令文案，因此禁用可选命令时输出不变。内置命令对象仍集中在一个模块，后续可按职责拆包，但无需再修改分发器。

## Phase 2 进度：stats 命令插件

`src/plugins/stats/StatsCommand.ts` 独立于内置命令模块，实现 `CliCommand`，由启动装配处注册；不注册时 `stats` 为未知命令，原内置帮助文本不变。命令从画布子节点按当前顺序深度优先遍历：`Group` 只计容器，叶子按首次出现的类型顺序计数，空画布输出 `(total 0, containers 0)`。`SvgEditor.inspectDocument` 返回脱离当前状态的文档副本，统计插件无法通过这个入口改动活动文档；统计不创建撤销单元。独立测试覆盖嵌套、空文档、顺序、参数错误、帮助与禁用行为。配置装配和统一插件加载器尚待后续阶段。

## Phase 2 进度：dir 命令与文件系统适配器

`src/plugins/dir/DirCommand.ts` 只依赖 `DirectoryReader` 接口，命令对象可单独注册、禁用或用测试替身运行。`NodeDirectoryReader` 是适配器：把 Node `readdirSync` 返回的 `Dirent` 转成命令需要的 `{name, kind}`；其中 Node 文件系统 API 是被适配者，`DirectoryReader` 是目标接口，`DirCommand` 是客户端。命令用 CLI 进程的 `cwd`，不是 SVG 文件路径；列直接子项，目录优先，同组按名称升序。符号链接和其他特殊项按 `[FILE]` 显示，不跟随目标；读取失败返回 `error: cannot read directory: <path>`，后续命令仍可执行。目录命令不访问或修改 SVG 文档，也不进入撤销栈。

测试使用替身覆盖混合项、隐藏项、空目录、读取失败和稳定顺序；另用临时目录检查真实适配器。配置装配下的同输出验证尚待加载器阶段完成。

## Phase 2 进度：插件装配契约

`src/plugins/PluginContract.ts` 先定义四类注册入口的 `PluginContext`、插件的 `activate` 入口，以及 `contributes` 清单。`StagedPluginContext` 在激活期间只收集对象，验证类别与名称集合是否和清单一致，并在单个插件内部拒绝重名；失败时活注册表尚未被触碰。此提交只完成暂存与清单校验，不声称已实现跨插件冲突检查、发布到四个注册表、配置加载或完整失败回滚；这些属于下一装配阶段。这样先固定插件依赖的公开契约，再实现宿主事务，避免插件反向依赖宿主内部结构。

### ADR：清单校验与发布时机

后续迭代的 `src/plugins/PluginHost.ts` 先调用插件 `activate`，只向临时上下文收集注册；激活抛错或 `contributes` 与实际注册集合不一致时，不发布任何贡献。校验通过后按 shapes、commands、decorators、attributes 的固定顺序发布；遇到与已安装插件或内置能力重名，逆序撤销该插件已发布的注册，保留先前成功的插件。注册表的撤销方法只供宿主处理当前插件的失败，普通插件不接触这些方法。该次提交尚不包含配置解析和模块加载，相关进展见下节。

### 配置加载器（后续迭代）

`src/plugins/ConfigPluginLoader.ts` 读取 `plugins` 数组，按顺序解析相对于配置文件的模块路径，跳过 `enabled: false`，读取模块所在包的 `package.json` 清单，并把默认导出的插件交给同一个 `PluginHost`。它收集模块不存在、缺少默认导出、清单不符、激活失败和重复注册的错误，继续处理后续项；配置不合法则返回 `error: invalid plugin config`。测试用临时插件包验证这些路径和 `options` 传递。该次提交尚未接入启动入口；后续接入见下节。

### 代码装配与配置装配接线

`src/cli/assemble.ts` 是顶层装配处：构造同一组图形、命令、标签和属性注册表，再构造 `PluginHost`。代码方式直接实例化 `stats`、`dir` 插件对象并按对应包清单调用宿主；配置方式由 `ConfigPluginLoader` 根据根目录 `plugins.config.json` 装入同两个包，调用的仍是同一个宿主和同一插件实现。`src/cli/main.ts` 在无参数时选择代码方式，`--config <path>` 选择配置方式。插件包元数据位于 `plugins/stats/package.json` 和 `plugins/dir/package.json`，配置文件中的相对路径以配置文件目录为基准，`options` 原样传给 `activate`。当前两包未使用选项。

集成测试在内容固定的临时工作目录中依次运行 `dir`、`init`、`create`、`stats`、`tree`、`help`，比较两种装配结果逐字节相同；空配置则只保留 Phase 1 内置能力。测试日志不写入 `dir` 查看目录。`box` 会话、树标签和最终 Phase 1 `final` 基线对照尚待实现与验收。

### box 接入前的提供者契约

为了让 `box` 插件接入时不再修改内核，先在 `ShapeProvider` 增加两个可选钩子。`validateRestoredTree` 在 SVG 子树全部读完后调用；插件可检查必要子部件，拒绝不完整对象。`describeCreated` 允许提供者覆盖创建成功文案；未实现钩子的六种内置图形仍使用 Phase 1 原文案。解析器先构造新文档，校验失败不替换活动文档，撤销历史也保持原状。测试替身验证了这两个钩子及坏复合图形读入失败后的回滚。此阶段只扩展公开契约，尚未添加 `box` 插件；这样下一次只增加插件与装配配置，便能用提交差异检查“box 接入时内核改动为零”。

补充输出契约：复合容器的移动结果现在使用图形自身的 `type`，因此普通 `g` 输出仍是 `g#...`，插件复合类型可输出 `box#...`。`AttributeHandler` 增加可选的应用与撤销文案方法，内核仍统一管理一次 `set` 的快照和回滚；处理器只提供领域文案，不自行操作历史栈。未提供文案方法时保留原来的通用消息。测试验证了自定义文案、撤销文案和普通分组的回归。

## Phase 2 进度：box 插件接入

`src/plugins/box` 新增 `Box`（复合容器）、`BoxProvider`（创建与读回）、`BoxAttributes`（`fill` 传播到框体、`label` 改写文字）、`BoxTypeDecorator`（树行的 `(box)` 标注），由同一插件包的 `activate` 注册。代码装配只在 `src/cli/assemble.ts` 加入该插件，配置装配只在 `plugins.config.json` 增加一项；内核与既有插件的运行代码未因接入 box 修改。`Box` 默认生成 `n1-rect` 和 `n1-label`，创建前沿用图形树全局 id 检查；自身可嵌套、整体移动/删除，`ungroup` 被拒绝。

### ADR：box 读回降级与不变量

保存为普通 SVG `<g data-kind="box">` 加矩形和文字。安装插件时读回必须有正确类型的 `<id>-rect` 与 `<id>-label`；缺少、类型错误就拒绝整个 `read`，重复 id 也拒绝，原文档不替换。未安装插件时按普通 `g` 读回，保留子节点和 `data-kind` 属性，但失去 box 的领域语义。必要子部件不能通过 `delete` 或 `addto` 移走；`Box.remove` 拒绝此操作，失败命令通过快照事务保持原结构。`Box.clone` 保留复合类型及全部子树，使撤销重做不丢插件语义。测试覆盖了作业 §6.1 版本 B 的创建、移动、属性传播、撤销、树和统计输出，两种装配逐字节一致；另测嵌套、id 冲突、独立激活、保存读回和坏文件回滚。`modified-star` 标签仍待后续阶段。

### dirty 标签接入前的保存点事件

`TreeDecorator` 新增可选的 `onCheckpoint` 回调；`SvgEditor` 在成功 `init`、`read`、`save` 后通知已注册标签，传入脱离活动文档的副本。普通编辑和 `undo/redo` 不触发保存点，标签在渲染时可将当前内容与保存点比较，因而撤销回保存点后能去掉 `*`。这一提交只补通用生命周期边界，未添加 `modified-star`；下一次接入标签可以仅新增插件、修改顶层装配与配置，不改内核或渲染器。测试验证了三种事件的时机及标签修改副本不会改动活动文档。

### ADR：dirty 语义、祖先传播与标签顺序

后续迭代的 `src/plugins/tree-star/ModifiedStar.ts` 只在实例字段保存上次成功 `init/read/save` 的内容指纹；渲染时重新计算当前指纹。选择“当前内容与保存点不一致”而非“发生过编辑命令”：因此编辑后显示 `*`，保存后消失，再编辑后出现，undo 回保存内容时又消失。`init` 建立空画布基线，新建节点立刻标 `*`。指纹包含图形类型、id、属性、文本、子节点及顺序；容器指纹递归包含子孙，故子图形变化时祖先容器和根 SVG 行也标 `*`，未改的兄弟行不标。多标签顺序按注册顺序；默认装配中 `(box)` 先于 `modified-star`，同一行显示 `g#n1 (box) *`。无标签时 Phase 1 树输出不变；测试覆盖独立实例、保存点状态机、box 与 star 并存、两种装配输出一致。该标签实现只新增插件包，运行代码仅修改顶层装配与配置，内核和渲染器未改。

## Phase 2 进度：自动化指标

[源码指标报告](../docs/metrics/report.md) 由 [生成脚本](../scripts/metrics.mjs) 从 Git 的 `final` 与当前 `HEAD` 提交读取源码计算，不手填数字。报告列出文件与职责，并将 CLI 行数和圈复杂度按内核、装配处、插件三类拆分；VS Code 扩展单列。测试、依赖、构建产物不计入 CLI 增量。当前尚未打 `p2` tag，故报告标记为候选版本；最终收尾时需对最终源码重新运行脚本，打 tag 后可用 `node scripts/metrics.mjs final p2` 核对两个提交指向的指标一致。

## Phase 2 扩展点与模块依赖

启动时，`assemble` 创建注册表和插件宿主；代码装配直接传入插件，配置装配经 `ConfigPluginLoader` 读取包，两者最终使用同一个 `PluginHost`。宿主先暂存并校验插件贡献，再发布到注册表；失败的插件不会留下部分注册。

```plantuml
@startuml
package "启动与装配" { [main] --> [assemble] }
package "插件系统" { [assemble] --> [PluginHost]; [ConfigPluginLoader] --> [PluginHost]; [PluginHost] --> [注册表] }
package "CLI 与应用" { [CommandDispatcher] --> [CommandRegistry]; [SvgEditor] --> [StructureEditingService]; [SvgEditor] --> [GeometryEditingService] }
package "领域与视图" { [ShapeFactory] --> [ShapeProvider]; [GeometryEditingService] --> [AttributeHandlerRegistry]; [TreeRenderer] --> [TreeDecoratorRegistry] }
[注册表] --> [CommandRegistry]
[注册表] --> [ShapeFactory]
[注册表] --> [AttributeHandlerRegistry]
[注册表] --> [TreeDecoratorRegistry]
@enduml
```

Phase 1 的模块依赖如下。命令分发器直接识别内置命令，属性修改走内置规则，当时还没有插件宿主、属性处理器和树标签注册表。

```plantuml
@startuml
component "CLI\nCommandDispatcher" as CLI
component "应用\nSvgEditor / ShapeEditingService" as APP
component "领域\nShapeFactory / 六种图形" as DOM
component "基础设施\nSvgParser / SvgSerializer / SvgFileStore" as INF
CLI --> APP
APP --> DOM
APP --> INF
INF --> DOM
@enduml
```

上方第一张图是 Phase 2 的模块依赖：启动装配选择插件，内核调用扩展接口与注册表，不按可选插件名称分支。Phase 1 图用于对照当时的调用关系；两张图都只画主要依赖。

四个扩展点的接口、内核调用函数、实现、缺省行为和报错规则已在前文 [§1 扩展点清单](#1-四个扩展点怎样工作)逐项列出；上图用于对照这些调用关系的模块依赖。

### 历史提交差异与独立演示

`6b8932c` 接入 box、`1e14b21` 接入 modified-star：两次提交新增插件时，均未修改应用、领域、基础设施、渲染器、加载器或已有插件的运行逻辑。可用 `git show --name-status <提交>` 核对文件范围。但这两次提交都同时修改了 `src/cli/assemble.ts` 和 `plugins.config.json`，不能单独作为作业 §6 中方式 A、方式 B 各自的提交差异证明。后续用 diamond 的两个提交分别展示代码接线与配置接线。

### 方式 A 的独立演示：diamond

提交 `616a9ae` 新增 `src/plugins/diamond/` 图形插件和 `plugins/diamond/package.json` 清单。`create diamond <id> <x> <y> <w> <h> [fill]` 生成普通 SVG `<polygon>`，可移动、缩放、保存和读回；四个顶点由外接矩形计算。插件通过 `ShapeProvider` 注册，独立测试不依赖其他插件。该提交的既有运行代码只修改 `src/cli/assemble.ts`，用代码装配加载它；配置文件当时没有加入 diamond。用 `git diff --name-status 616a9ae^ 616a9ae` 可核对方式 A 的文件范围。

### 方式 B 的独立演示：配置启用 diamond

在上一提交已经安装 diamond 包的基础上，本提交只给 `plugins.config.json` 增加 `./plugins/diamond`，不修改任何已有运行源码或加载器。配置加载器按包的 `main` 和 `contributes` 走与代码装配相同的宿主校验路径。`doc/transcript/diamond.txt` 的固定会话对两种装配逐字节比较；`src/test/DiamondPlugin.test.ts` 还检查树、移动、撤销重做和统计。提交后用 `git diff --name-status HEAD^ HEAD` 检查配置接线的差异。本次新增的测试、输入、预期输出及文档是验收材料，不承载运行逻辑。

## Phase 2 固定输入会话

`doc/transcript/` 保存 Phase 1 典型会话、两节点 `box` 会话、`dir/stats` 与 `diamond` 会话及其预期输出。运行 `npm run test:transcripts` 会在固定临时目录中分别使用代码装配与配置装配回放，逐字节比较输出；还会用空插件配置回放 Phase 1 会话。输入文件与预期文件可直接审阅。运行 `npm run test:final-baseline` 会从本地 `final` tag 导出并编译 Phase 1 源码，在相同输入文件和目录中运行，再与当前空插件装配逐字节比较；它不会移动 tag 或修改工作树。

## Phase 2 收尾验收与 AI 协作记录

收尾复查时，`ShapeEditingService` 同时包含图形树结构操作与几何、属性修改。按单一职责原则，将结构操作移入 `StructureEditingService`，移动、缩放、属性修改及其校验移入 `GeometryEditingService`；`SvgEditor` 作为对外门面分别协调两者。两个服务共用 `CommandHistory` 和 `SnapshotCommand`，撤销语义没有分叉。图形与文档对外暴露的属性映射现在返回副本，插件不能绕过公开方法直接改动活动模型。改动后用 CLI 回归与固定会话逐字节比较输出。

本阶段我让 AI 先建立四个扩展接口和插件宿主，再接入 `stats`、`dir`、`box` 与树标签。对于 `box`，我要求先补读回校验与属性事务的公开契约，再接插件，以便检查接入提交没有修改内核。对于树标签，我要求先定义保存点通知，再加入 `modified-star`，避免标签去操作编辑历史。AI 给出的实现由我按作业条目检查；发现固定会话的预期输出最初只是由当前版本生成，无法证明 Phase 1 兼容性后，补做从 `final` tag 独立编译的对照。后来检查提交差异，发现最初的 box 和 star 提交同时改了两种装配，于是拆成 diamond 的代码接线与配置接线两次演示。指标复核时发现脚本把 diamond 误归入内核，已改成按插件目录分类并重算报告。

验收按以下材料复现：CLI 运行 `npm test`（65 项）、`npm run test:transcripts`（四份会话双装配输出一致）、`npm run test:final-baseline`（无插件基础会话与 `final` 输出逐字节一致）；在 `vscode-extension` 目录运行 `npm test`（3 项），再按该目录 README 的步骤用 VS Code 验收徽标、大纲定位、编辑更新和不完整 XML。测试覆盖插件独立激活、缺省行为、清单不符、加载失败、重复注册与回滚、box 子部件约束、属性修改的撤销重做、dirty 保存点和文件读写。截图见前文链接，自动化测试不代替界面截图。

提交差异可分别查看 `git diff --name-status 616a9ae^ 616a9ae` 与 `git diff --name-status d442830^ d442830`：前者新增 diamond 插件并只修改顶层装配运行文件；后者仅修改配置及测试、文档、会话材料，没有改动运行源码。diamond 包已在前一提交安装，后一提交验证配置启用同一个包。两次提交对应用、领域、基础设施、渲染器、加载器和既有插件的运行源码差异均为空。源码指标由 `node scripts/metrics.mjs final HEAD` 从 Git 历史生成；报告明确标出所统计的候选提交。提交本次文档改动后若源码没有变化，指标数字不变；未来打 `p2` tag 后仍应重跑脚本核对。

目前本地还没有 `p2` tag，远程推送也未在此阶段执行；这两步由最终提交的验收者完成。
