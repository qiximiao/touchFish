import * as vscode from "vscode";
import { QQMusicProvider } from "./Providers/qqmusicProvider";
import ContextManager from "./utils/extensionContext";
import { Uri } from "vscode";
import * as fs from "fs";
import { MusicStatusBar } from "./core/musicStatusBar";

function createLazyWebviewProvider<T extends vscode.WebviewViewProvider>(
  factory: () => T,
) {
  let instance: T | undefined;
  const getInstance = () => {
    if (!instance) {
      instance = factory();
    }
    return instance;
  };

  const provider: vscode.WebviewViewProvider = {
    resolveWebviewView(webviewView, context, token) {
      return getInstance().resolveWebviewView(webviewView, context, token);
    },
  };

  return { provider, getInstance };
}

export function activate(context: vscode.ExtensionContext) {
  ContextManager.initialize(context);

  const qqmusicProvider = createLazyWebviewProvider(
    () => new QQMusicProvider(context),
  );

  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(
      "qqmusic",
      qqmusicProvider.provider,
      {
        webviewOptions: {
          retainContextWhenHidden: true,
        },
      },
    ),
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("touchfish.openQQMusic", async () => {
      await vscode.commands.executeCommand("qqmusic.focus");
    }),
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("touchfish.music.openActive", async () => {
      await vscode.commands.executeCommand("qqmusic.focus");
    }),
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("touchfish.music.playPause", async () => {
      qqmusicProvider.getInstance()["sendPlayPauseCommand"]?.();
    }),
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("touchfish.music.next", async () => {
      qqmusicProvider.getInstance()["sendNextSongCommand"]?.();
    }),
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("touchfish.qqmusic.playPause", async () => {
      qqmusicProvider.getInstance()["sendPlayPauseCommand"]?.();
    }),
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("touchfish.qqmusic.nextSong", async () => {
      qqmusicProvider.getInstance()["sendNextSongCommand"]?.();
    }),
  );
}

export function deactivate() {
  const tempDir = Uri.joinPath(ContextManager.context.extensionUri, "temp");
  if (fs.existsSync(tempDir.fsPath)) {
    fs.rmSync(tempDir.fsPath, { recursive: true, force: true });
  }
  MusicStatusBar.getInstance().dispose();
}
