# SVG Editor CLI（PJ1 Phase 1 → Phase 2）

本仓库包含 Phase 1 的命令行 SVG 编辑器，以及 Phase 2 的 CLI 插件式重构和 VS Code 扩展。文档按用途放置：`doc/` 保存作业报告和固定会话，`docs/` 保存指标报告和截图；扩展自身的安装、运行与分析放在 `vscode-extension/README.md`。从下表进入对应内容：

| 要找什么 | 看哪里 |
| --- | --- |
| 作业对应项定位、架构、ADR、AI 协作和质量保证 | [项目总文档](doc/README.md) |
| VS Code 扩展启动、设计分析与截图 | [扩展说明](vscode-extension/README.md) |
| 源码行数、复杂度及其计算方法 | [指标报告](docs/metrics/report.md) 与 [生成脚本](scripts/metrics.mjs) |
| VS Code 功能截图 | [截图目录](docs/images)（说明见[扩展 README](vscode-extension/README.md#验收证据)） |
| 可重复输入和预期输出 | [固定会话](doc/transcript) |

下面是 CLI 的快速运行方法。它支持画布创建、六种内置图形、分组编辑、撤销重做和 SVG 文件读写；Phase 2 的可选能力见项目总文档。

```bash
npm install
npm run cli
```

输入 `help` 可查看命令。图形类型为 `rect/circle/ellipse/line/text/g`；文字内容和带空格的文件路径用双引号包裹。输入 `#` 开头的行作为注释。

```text
svg> init 400 200
svg> create g scene
svg> create rect r1 10 20 100 50 blue in scene
svg> create text title 20 40 "Hello SVG" in scene
svg> move scene 10 20
svg> undo
svg> tree
svg> save demo.svg
```

`read` 会为缺少 id 的图形分配唯一 id 并打印警告。读写支持上述六种图形；遇到无法表示的 SVG 元素会报错，避免重新保存时静默丢失内容。`save` 不带路径时使用上次成功读入或保存的路径。

题目 6.1 的两节点流程图命令已保存为 [examples/flowchart.txt](examples/flowchart.txt)。在项目根目录用 Windows 终端（PowerShell 或 CMD）回放：

```text
npm run build
cmd /c "node dist/cli/main.js < examples/flowchart.txt"
```

脚本会在当前目录生成 `flowchart.svg`；可用浏览器打开检查图形，也可再次启动 CLI，输入 `read flowchart.svg` 和 `tree` 检查读回的结构。采用输入重定向是为了让 Node 直接读取 UTF-8 文件，避免某些 PowerShell 环境用 `Get-Content | node` 时把中文变成问号。

运行 `npm test` 可编译项目并执行自动化测试。架构、AI 协作过程、一致性自查及质量保证记录见上表的项目总文档。

Phase 2 的源码文件清单、职责、行数和复杂度增量由 `node scripts/metrics.mjs final HEAD` 自动生成到 [docs/metrics/report.md](docs/metrics/report.md)。

## Phase 2 插件装配

默认运行 `npm run cli` 使用代码装配，启用 `stats`、`dir`、`box`、`tree-star` 和 `diamond`。配置装配用以下命令（先构建）：

```text
npm run build
node dist/cli/main.js --config plugins.config.json
```

`plugins.config.json` 的 `plugins` 数组按顺序加载包；每项有 `module`，可选 `enabled: false` 和 `options`。相对模块路径以配置文件所在目录为基准。仓库中的 `plugins/stats`、`plugins/dir`、`plugins/box`、`plugins/tree-star`、`plugins/diamond` 是正式插件包，包内 `package.json` 声明 `contributes`，两种装配都经过同一个插件宿主。删去或禁用某个配置项即可单独关闭相应能力；无可选插件时六种图形和 Phase 1 命令仍可运行。`box` 支持 `create box <id> <x> <y> <w> <h> "标题"`、`set <id> fill/label`、整体移动和嵌套。`modified-star` 在当前内容与上次成功保存点不一致时给结构树行追加 `*`。

`diamond` 已分别通过代码与配置接线：`create diamond d1 10 20 80 40 gold`。两次接线的提交差异及验证见项目总文档 §6。

固定输入会话和预期输出见 [doc/transcript](doc/transcript)；运行 `npm run test:transcripts` 检查代码装配、配置装配及无插件会话。

运行 `npm run test:final-baseline` 可将本地 `final` tag 的 Phase 1 程序与当前无插件装配的基础会话输出逐字节比较。
