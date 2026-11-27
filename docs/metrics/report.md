# Phase 1 → Phase 2 源码指标（脚本生成）

基线：`final`（037e32e）；候选：`HEAD`（0331481）。正式打 `p2` tag 后，可运行 `node scripts/metrics.mjs final p2` 复核。

统计范围：Git 提交中的 `src/` 正式 TypeScript 源码、`plugins/*/package.json`；`src/test/`、`dist/`、`node_modules/`、锁文件与文档不计入 CLI 行数。VS Code 扩展 `vscode-extension/src/` 单列，不混入 CLI 增量。行数为物理行（含空行、注释）。

圈复杂度为 TypeScript AST 估算：每个有函数体的函数/方法/箭头函数基数 1；`if`、循环、`catch`、条件表达式、`case` 和 `&&`/`||`/`??` 各加 1。嵌套函数单独计数。它用于同口径比较，不等同于运行时路径数。

| 类别 | final 文件数 | 候选文件数 | final 行数 | 候选行数 | 行数增量 | final 复杂度 | 候选复杂度 | 复杂度增量 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 内核 | 26 | 33 | 1179 | 1416 | 237 | 432 | 515 | 83 |
| 装配处 | 1 | 4 | 22 | 229 | 207 | 6 | 73 | 67 |
| 插件 | 0 | 21 | 0 | 405 | 405 | 0 | 112 | 112 |
| VS Code 扩展 | 0 | 2 | 0 | 102 | 102 | 0 | 29 | 29 |

## 这些数字回答什么问题

- **内核改了多少？** 比 Phase 1 多 237 行。这包括四个扩展接口、注册表和编辑职责拆分；不是接入 box、标签或 diamond 时往内核加特判。
- **装配代码改了多少？** 多 207 行，主要用于选择插件、读取配置、校验清单和失败回滚。新增插件的代码接线集中在顶层装配文件。
- **功能扩展放在哪里？** Phase 2 的插件共 405 行，包含 stats、dir、box、tree-star、diamond 及其包清单。VS Code 扩展单列，未混入 CLI 插件数字。
- **圈复杂度怎么看？** 表中是同一脚本按相同规则统计的各类函数分支总数。新增功能会增加总量；它不是单个函数的质量评分，也不能单凭总量判断设计好坏。

逐文件职责见下表。报告只计算已提交的源码；改动源码后须先提交，再用 `node scripts/metrics.mjs final HEAD` 重新生成。


## 候选版本文件清单与职责

| 类别 | 文件 | 职责 | 行数 | 圈复杂度 |
|---|---|---|---:|---:|
| 插件 | `plugins/box/package.json` | 插件清单与入口声明 | 11 | 0 |
| 插件 | `plugins/diamond/package.json` | 插件清单与入口声明 | 9 | 0 |
| 插件 | `plugins/dir/package.json` | 插件清单与入口声明 | 7 | 0 |
| 插件 | `plugins/stats/package.json` | 插件清单与入口声明 | 7 | 0 |
| 插件 | `plugins/tree-star/package.json` | 插件清单与入口声明 | 7 | 0 |
| 插件 | `src/plugins/box/Box.ts` | 复合框图形与子部件不变量 | 61 | 25 |
| 插件 | `src/plugins/box/BoxAttributes.ts` | box 属性领域语义 | 23 | 10 |
| 插件 | `src/plugins/box/BoxProvider.ts` | box 创建与读回 | 41 | 8 |
| 插件 | `src/plugins/box/BoxTypeDecorator.ts` | box 树行标签 | 10 | 2 |
| 插件 | `src/plugins/box/plugin.ts` | 插件激活与扩展注册 | 14 | 1 |
| 插件 | `src/plugins/diamond/Diamond.ts` | 菱形的几何编辑与 SVG 表示 | 32 | 18 |
| 插件 | `src/plugins/diamond/DiamondProvider.ts` | diamond 创建与读回 | 30 | 7 |
| 插件 | `src/plugins/diamond/plugin.ts` | 插件激活与扩展注册 | 8 | 1 |
| 插件 | `src/plugins/dir/DirCommand.ts` | 目录查看命令 | 26 | 12 |
| 插件 | `src/plugins/dir/DirectoryReader.ts` | 目录访问端口 | 9 | 0 |
| 插件 | `src/plugins/dir/NodeDirectoryReader.ts` | Node 文件系统适配器 | 12 | 3 |
| 插件 | `src/plugins/dir/plugin.ts` | 插件激活与扩展注册 | 9 | 1 |
| 插件 | `src/plugins/stats/plugin.ts` | 插件激活与扩展注册 | 8 | 1 |
| 插件 | `src/plugins/stats/StatsCommand.ts` | 图形统计命令 | 28 | 6 |
| 插件 | `src/plugins/tree-star/ModifiedStar.ts` | 保存点变化树行标签 | 45 | 16 |
| 插件 | `src/plugins/tree-star/plugin.ts` | 插件激活与扩展注册 | 8 | 1 |
| 内核 | `src/application/Command.ts` | 可执行、撤销和重做命令的接口 | 6 | 0 |
| 内核 | `src/application/CommandHistory.ts` | 撤销重做历史 | 41 | 8 |
| 内核 | `src/application/GeometryEditingService.ts` | 图形几何与属性编辑 | 85 | 39 |
| 内核 | `src/application/SnapshotCommand.ts` | 文档快照命令 | 42 | 8 |
| 内核 | `src/application/StructureEditingService.ts` | 图形树结构编辑与撤销事务 | 148 | 60 |
| 内核 | `src/application/SvgEditor.ts` | 编辑器门面及文档生命周期 | 123 | 39 |
| 内核 | `src/cli/BuiltinCommands.ts` | Phase 1 内置命令装配 | 72 | 35 |
| 内核 | `src/cli/BuiltinShapes.ts` | Phase 1 六种图形提供者装配 | 24 | 7 |
| 内核 | `src/cli/CliCommand.ts` | CLI 命令扩展契约与注册 | 32 | 10 |
| 内核 | `src/cli/CommandDispatcher.ts` | 命令分词后查找和执行 | 18 | 5 |
| 内核 | `src/cli/Tokenizer.ts` | 命令行词法拆分 | 25 | 8 |
| 内核 | `src/domain/AttributeHandler.ts` | 属性语义扩展契约与注册 | 33 | 10 |
| 内核 | `src/domain/BuiltinShapeProvider.ts` | 六种内置图形的参数解析与读回 | 61 | 23 |
| 内核 | `src/domain/Circle.ts` | 圆的属性、移动与缩放 | 15 | 5 |
| 内核 | `src/domain/Ellipse.ts` | 椭圆的属性、移动与缩放 | 15 | 5 |
| 内核 | `src/domain/Group.ts` | 容器的子节点管理与递归变换 | 43 | 21 |
| 内核 | `src/domain/Line.ts` | 线段的属性、移动与缩放 | 15 | 5 |
| 内核 | `src/domain/NumberFormatter.ts` | SVG 数值校验与格式化 | 18 | 7 |
| 内核 | `src/domain/Rect.ts` | 矩形的属性、移动与缩放 | 15 | 5 |
| 内核 | `src/domain/Shape.ts` | 图形公共属性与几何操作基类 | 49 | 20 |
| 内核 | `src/domain/ShapeFactory.ts` | 图形提供者注册与创建/读回 | 57 | 21 |
| 内核 | `src/domain/ShapeProvider.ts` | 图形类型扩展契约 | 14 | 0 |
| 内核 | `src/domain/ShapeSummary.ts` | 图形样式的树形摘要 | 9 | 3 |
| 内核 | `src/domain/SvgDocument.ts` | SVG 文档与图形查找 | 78 | 27 |
| 内核 | `src/domain/TextShape.ts` | 文字内容、属性与几何操作 | 26 | 11 |
| 内核 | `src/domain/TreeDecorator.ts` | 树标签扩展契约与注册 | 34 | 11 |
| 内核 | `src/infrastructure/SvgFileStore.ts` | SVG 文件读写 | 27 | 5 |
| 内核 | `src/infrastructure/SvgParser.ts` | SVG XML 解析 | 119 | 57 |
| 内核 | `src/infrastructure/SvgSerializer.ts` | SVG XML 序列化 | 36 | 10 |
| 内核 | `src/infrastructure/XmlCodec.ts` | XML 特殊字符转义 | 6 | 1 |
| 内核 | `src/plugins/PluginContract.ts` | 四类插件注册契约与暂存 | 79 | 27 |
| 内核 | `src/view/ShowRenderer.ts` | 单图形详情渲染 | 20 | 10 |
| 内核 | `src/view/TreeRenderer.ts` | 结构树文本渲染 | 31 | 12 |
| 装配处 | `src/cli/assemble.ts` | 代码/配置两种装配入口 | 50 | 5 |
| 装配处 | `src/cli/main.ts` | 交互式 CLI 主程序 | 24 | 7 |
| 装配处 | `src/plugins/ConfigPluginLoader.ts` | 配置驱动的模块装载 | 98 | 39 |
| 装配处 | `src/plugins/PluginHost.ts` | 插件激活、校验与回滚 | 57 | 22 |
| VS Code 扩展 | `vscode-extension/src/extension.ts` | VS Code 功能注册与提供者 | 53 | 11 |
| VS Code 扩展 | `vscode-extension/src/outline.ts` | SVG 元素树到大纲节点的转换 | 49 | 18 |
