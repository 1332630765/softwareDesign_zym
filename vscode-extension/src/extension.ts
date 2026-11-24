import * as vscode from "vscode";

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
}

export function deactivate(): void {}
