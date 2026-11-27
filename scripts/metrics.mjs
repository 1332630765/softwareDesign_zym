import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("../", import.meta.url));
const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" });
const baseline = process.argv[2] ?? "final";
const candidate = process.argv[3] ?? "HEAD";
const output = join(root, "docs", "metrics", "report.md");

function sourceFiles(ref) {
  return git("ls-tree", "-r", "--name-only", "-z", ref).split("\0").filter(Boolean)
    .filter(path => (path.startsWith("src/") && path.endsWith(".ts") && !path.startsWith("src/test/"))
      || (path.startsWith("plugins/") && path.endsWith("/package.json"))
      || (path.startsWith("vscode-extension/src/") && path.endsWith(".ts")
        && !path.startsWith("vscode-extension/src/test/")));
}

function category(path) {
  if (path.startsWith("vscode-extension/")) return "VS Code 扩展";
  if (path.startsWith("plugins/") || (path.startsWith("src/plugins/")
    && !["src/plugins/PluginContract.ts", "src/plugins/PluginHost.ts",
      "src/plugins/ConfigPluginLoader.ts"].includes(path))) return "插件";
  if (["src/cli/main.ts", "src/cli/assemble.ts", "src/plugins/PluginHost.ts",
    "src/plugins/ConfigPluginLoader.ts"].includes(path)) return "装配处";
  return "内核";
}

const roles = {
  "Command.ts": "可执行、撤销和重做命令的接口",
  "SvgEditor.ts": "编辑器门面及文档生命周期",
  "StructureEditingService.ts": "图形树结构编辑与撤销事务",
  "GeometryEditingService.ts": "图形几何与属性编辑",
  "CommandHistory.ts": "撤销重做历史",
  "SnapshotCommand.ts": "文档快照命令",
  "ShapeFactory.ts": "图形提供者注册与创建/读回",
  "ShapeProvider.ts": "图形类型扩展契约",
  "BuiltinShapeProvider.ts": "六种内置图形的参数解析与读回",
  "Circle.ts": "圆的属性、移动与缩放",
  "Ellipse.ts": "椭圆的属性、移动与缩放",
  "Group.ts": "容器的子节点管理与递归变换",
  "Line.ts": "线段的属性、移动与缩放",
  "NumberFormatter.ts": "SVG 数值校验与格式化",
  "Rect.ts": "矩形的属性、移动与缩放",
  "Shape.ts": "图形公共属性与几何操作基类",
  "ShapeSummary.ts": "图形样式的树形摘要",
  "TextShape.ts": "文字内容、属性与几何操作",
  "XmlCodec.ts": "XML 特殊字符转义",
  "TreeDecorator.ts": "树标签扩展契约与注册",
  "AttributeHandler.ts": "属性语义扩展契约与注册",
  "SvgDocument.ts": "SVG 文档与图形查找",
  "SvgParser.ts": "SVG XML 解析",
  "SvgSerializer.ts": "SVG XML 序列化",
  "SvgFileStore.ts": "SVG 文件读写",
  "TreeRenderer.ts": "结构树文本渲染",
  "ShowRenderer.ts": "单图形详情渲染",
  "CommandDispatcher.ts": "命令分词后查找和执行",
  "CliCommand.ts": "CLI 命令扩展契约与注册",
  "BuiltinCommands.ts": "Phase 1 内置命令装配",
  "BuiltinShapes.ts": "Phase 1 六种图形提供者装配",
  "Tokenizer.ts": "命令行词法拆分",
  "PluginContract.ts": "四类插件注册契约与暂存",
  "PluginHost.ts": "插件激活、校验与回滚",
  "ConfigPluginLoader.ts": "配置驱动的模块装载",
  "assemble.ts": "代码/配置两种装配入口",
  "main.ts": "交互式 CLI 主程序",
  "extension.ts": "VS Code 功能注册与提供者",
  "outline.ts": "SVG 元素树到大纲节点的转换",
  "DirCommand.ts": "目录查看命令",
  "DirectoryReader.ts": "目录访问端口",
  "NodeDirectoryReader.ts": "Node 文件系统适配器",
  "StatsCommand.ts": "图形统计命令",
  "Box.ts": "复合框图形与子部件不变量",
  "BoxProvider.ts": "box 创建与读回",
  "BoxAttributes.ts": "box 属性领域语义",
  "BoxTypeDecorator.ts": "box 树行标签",
  "ModifiedStar.ts": "保存点变化树行标签",
  "Diamond.ts": "菱形的几何编辑与 SVG 表示",
  "DiamondProvider.ts": "diamond 创建与读回"
};

function role(path) {
  if (path.endsWith("/package.json")) return "插件清单与入口声明";
  if (path.endsWith("/plugin.ts")) return "插件激活与扩展注册";
  return roles[path.split("/").at(-1)] ?? (path.startsWith("src/domain/")
    ? "领域图形、属性或数值规则" : "模块实现与辅助逻辑");
}

function physicalLines(text) {
  if (!text) return 0;
  return text.replace(/\r\n/g, "\n").replace(/\n$/, "").split("\n").length;
}

function complexity(path, text) {
  if (!path.endsWith(".ts")) return 0;
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  let total = 0;
  const isFunction = node => ts.isFunctionLike(node) && !!node.body;
  const branch = node => ts.isIfStatement(node) || ts.isForStatement(node)
    || ts.isForInStatement(node) || ts.isForOfStatement(node) || ts.isWhileStatement(node)
    || ts.isDoStatement(node) || ts.isCatchClause(node) || ts.isConditionalExpression(node)
    || ts.isCaseClause(node)
    || (ts.isBinaryExpression(node) && [ts.SyntaxKind.AmpersandAmpersandToken,
      ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(node.operatorToken.kind));
  const countBody = (node, owner) => {
    if (node !== owner && isFunction(node)) return 0;
    let count = branch(node) ? 1 : 0;
    ts.forEachChild(node, child => { count += countBody(child, owner); });
    return count;
  };
  const visit = node => {
    if (isFunction(node)) total += 1 + countBody(node.body, node);
    ts.forEachChild(node, visit);
  };
  visit(source);
  return total;
}

function snapshot(ref) {
  const files = sourceFiles(ref).map(path => {
    const content = git("show", `${ref}:${path}`);
    return { path, category: category(path), role: role(path), lines: physicalLines(content),
      complexity: complexity(path, content) };
  });
  return { ref, commit: git("rev-parse", "--short", ref).trim(), files };
}

const before = snapshot(baseline);
const after = snapshot(candidate);
const sum = (files, group, field) => files.filter(file => file.category === group)
  .reduce((total, file) => total + file[field], 0);
const groups = ["内核", "装配处", "插件", "VS Code 扩展"];
const lines = [
  "# Phase 1 → Phase 2 源码指标（脚本生成）", "",
  `基线：\`${before.ref}\`（${before.commit}）；候选：\`${after.ref}\`（${after.commit}）。正式打 \`p2\` tag 后，可运行 \`node scripts/metrics.mjs final p2\` 复核。`, "",
  "统计范围：Git 提交中的 `src/` 正式 TypeScript 源码、`plugins/*/package.json`；`src/test/`、`dist/`、`node_modules/`、锁文件与文档不计入 CLI 行数。VS Code 扩展 `vscode-extension/src/` 单列，不混入 CLI 增量。行数为物理行（含空行、注释）。", "",
  "圈复杂度为 TypeScript AST 估算：每个有函数体的函数/方法/箭头函数基数 1；`if`、循环、`catch`、条件表达式、`case` 和 `&&`/`||`/`??` 各加 1。嵌套函数单独计数。它用于同口径比较，不等同于运行时路径数。", "",
  "| 类别 | final 文件数 | 候选文件数 | final 行数 | 候选行数 | 行数增量 | final 复杂度 | 候选复杂度 | 复杂度增量 |",
  "|---|---:|---:|---:|---:|---:|---:|---:|---:|"
];
for (const group of groups) {
  const b = before.files.filter(file => file.category === group);
  const a = after.files.filter(file => file.category === group);
  lines.push(`| ${group} | ${b.length} | ${a.length} | ${sum(b, group, "lines")} | ${sum(a, group, "lines")} | ${sum(a, group, "lines") - sum(b, group, "lines")} | ${sum(b, group, "complexity")} | ${sum(a, group, "complexity")} | ${sum(a, group, "complexity") - sum(b, group, "complexity")} |`);
}
const coreLineDelta = sum(after.files, "内核", "lines") - sum(before.files, "内核", "lines");
const assemblyLineDelta = sum(after.files, "装配处", "lines") - sum(before.files, "装配处", "lines");
const pluginLines = sum(after.files, "插件", "lines");
lines.push("", "## 这些数字回答什么问题", "",
  `- **内核改了多少？** 比 Phase 1 多 ${coreLineDelta} 行。这包括四个扩展接口、注册表和编辑职责拆分；不是接入 box、标签或 diamond 时往内核加特判。`,
  `- **装配代码改了多少？** 多 ${assemblyLineDelta} 行，主要用于选择插件、读取配置、校验清单和失败回滚。新增插件的代码接线集中在顶层装配文件。`,
  `- **功能扩展放在哪里？** Phase 2 的插件共 ${pluginLines} 行，包含 stats、dir、box、tree-star、diamond 及其包清单。VS Code 扩展单列，未混入 CLI 插件数字。`,
  "- **圈复杂度怎么看？** 表中是同一脚本按相同规则统计的各类函数分支总数。新增功能会增加总量；它不是单个函数的质量评分，也不能单凭总量判断设计好坏。", "",
  "逐文件职责见下表。报告只计算已提交的源码；改动源码后须先提交，再用 `node scripts/metrics.mjs final HEAD` 重新生成。",
  "");
lines.push("", "## 候选版本文件清单与职责", "", "| 类别 | 文件 | 职责 | 行数 | 圈复杂度 |", "|---|---|---|---:|---:|");
for (const file of after.files.sort((a, b) => a.category.localeCompare(b.category) || a.path.localeCompare(b.path))) {
  lines.push(`| ${file.category} | \`${file.path}\` | ${file.role} | ${file.lines} | ${file.complexity} |`);
}
lines.push("");
mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, lines.join("\n"), "utf8");
console.log(`generated ${output}`);
