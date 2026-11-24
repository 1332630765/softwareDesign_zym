import * as vscode from "vscode";
import { parseSvgOutline, type OutlineNode } from "./outline.js";

/** Explorer-only decoration; it never changes the resource itself. */
export class SvgBadgeProvider implements vscode.FileDecorationProvider {
  private readonly changed = new vscode.EventEmitter<vscode.Uri | vscode.Uri[]>();
  readonly onDidChangeFileDecorations = this.changed.event;

  async provideFileDecoration(uri: vscode.Uri): Promise<vscode.FileDecoration | undefined> {
    if (!uri.path.toLowerCase().endsWith(".svg")) return undefined;
    try {
      const stat = await vscode.workspace.fs.stat(uri);
      if ((stat.type & vscode.FileType.File) === 0) return undefined;
      const decoration = new vscode.FileDecoration("[]", "SVG file");
      decoration.propagate = false;
      return decoration;
    } catch {
      return undefined;
    }
  }

  dispose(): void {
    this.changed.dispose();
  }
}

export function activate(context: vscode.ExtensionContext): void {
  const provider = new SvgBadgeProvider();
  context.subscriptions.push(provider, vscode.window.registerFileDecorationProvider(provider));
  context.subscriptions.push(vscode.languages.registerDocumentSymbolProvider(
    [{ language: "xml", pattern: "**/*.svg" }, { language: "svg" }],
    new SvgOutlineProvider()
  ));
}

export function deactivate(): void {}

export class SvgOutlineProvider implements vscode.DocumentSymbolProvider {
  provideDocumentSymbols(document: vscode.TextDocument): vscode.DocumentSymbol[] {
    const nodes = parseSvgOutline(document.getText());
    return nodes.map(node => toDocumentSymbol(node, document));
  }
}

function toDocumentSymbol(node: OutlineNode, document: vscode.TextDocument): vscode.DocumentSymbol {
  const start = document.positionAt(node.start);
  const end = document.positionAt(node.end);
  const range = new vscode.Range(start, end);
  const selectionRange = new vscode.Range(start, document.positionAt(node.selectionEnd));
  const symbol = new vscode.DocumentSymbol(node.name, "", vscode.SymbolKind.Object, range, selectionRange);
  symbol.children = node.children.map(child => toDocumentSymbol(child, document));
  return symbol;
}
