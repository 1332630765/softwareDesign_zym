import * as vscode from "vscode";

/** Explorer-only decoration; it never changes the resource itself. */
export class SvgBadgeProvider implements vscode.FileDecorationProvider {
  private readonly changed = new vscode.EventEmitter<vscode.Uri | vscode.Uri[]>();
  readonly onDidChangeFileDecorations = this.changed.event;

  provideFileDecoration(uri: vscode.Uri): vscode.FileDecoration | undefined {
    if (uri.path.toLowerCase().endsWith(".svg")) {
      return new vscode.FileDecoration("[]", "SVG file");
    }
    return undefined;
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
