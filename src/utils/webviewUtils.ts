import * as vscode from "vscode";
import * as fs from "fs";
import { execSync } from "child_process";

interface WebviewHtmlOptions {
  webviewView: vscode.WebviewView;
  context: vscode.ExtensionContext;
  distPath: string; // Relative path to dist folder, e.g., "weibo/dist"
  devPort: number; // Vite dev server port
  title?: string; // Webview title
  windowConfig?: Record<string, any>; // Global variables to inject into window
}

function isDevServerRunning(port: number): boolean {
  try {
    const status = execSync(
      `curl -s -o /dev/null -w "%{http_code}" --connect-timeout 1 http://127.0.0.1:${port}/`,
      { encoding: "utf-8", timeout: 2000 },
    ).trim();
    return status === "200" || status === "404";
  } catch {
    return false;
  }
}

function loadDistHtml(
  webviewView: vscode.WebviewView,
  context: vscode.ExtensionContext,
  distPath: string,
  configScript: string,
): string | null {
  const distUri = vscode.Uri.joinPath(
    context.extensionUri,
    ...distPath.split("/"),
  );
  const indexUri = vscode.Uri.joinPath(distUri, "index.html");

  if (!fs.existsSync(indexUri.fsPath)) {
    return null;
  }

  let html = fs.readFileSync(indexUri.fsPath, "utf-8");
  html = html.replace(
    /(href|src)="\/([^"]*)"/g,
    (_, attr, path) =>
      `${attr}="${webviewView.webview.asWebviewUri(
        vscode.Uri.joinPath(distUri, path),
      )}"`,
  );
  html = html.replace("</head>", `<script>${configScript}</script></head>`);
  return html;
}

export function getWebviewHtml(options: WebviewHtmlOptions): string {
  const {
    webviewView,
    context,
    distPath,
    devPort,
    title = "React App",
    windowConfig = {},
  } = options;
  const isDev = context.extensionMode === vscode.ExtensionMode.Development;

  // Generate window config script
  const configScript = Object.entries(windowConfig)
    .map(([key, value]) => `window.${key} = ${JSON.stringify(value)};`)
    .join("\n");

  if (isDev) {
    const useDevServer = isDevServerRunning(devPort);
    if (!useDevServer) {
      const distHtml = loadDistHtml(
        webviewView,
        context,
        distPath,
        configScript,
      );
      if (distHtml) {
        return distHtml;
      }
    }

    const devServerHint = `http://localhost:${devPort}`;
    return `
      <!doctype html>
      <html lang="en">
        <head>
          <script>
            ${configScript}
          </script>
          <script type="module">
            import RefreshRuntime from "${devServerHint}/@react-refresh"
            RefreshRuntime.injectIntoGlobalHook(window)
            window.$RefreshReg$ = () => {}
            window.$RefreshSig$ = () => (type) => type
            window.__vite_plugin_react_preamble_installed__ = true
          </script>
          <script type="module" src="${devServerHint}/@vite/client"></script>
          <meta charset="UTF-8" />
          <link rel="icon" type="image/svg+xml" href="${devServerHint}/vite.svg" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <title>${title}</title>
          <style>
            #dev-server-hint {
              display: none;
              font-family: var(--vscode-font-family);
              color: var(--vscode-foreground);
              background: var(--vscode-editor-background);
              padding: 16px;
              line-height: 1.6;
            }
          </style>
        </head>
        <body>
          <div id="dev-server-hint">
            <h3>QQ音乐页面未加载</h3>
            <p>开发模式需要 Vite 开发服务器，请在项目根目录执行：</p>
            <pre>pnpm dev</pre>
            <p>或先构建前端资源：</p>
            <pre>pnpm build-webviews</pre>
          </div>
          <div id="root"></div>
          <script>
            window.setTimeout(function () {
              if (!document.getElementById("root").childElementCount) {
                document.getElementById("dev-server-hint").style.display = "block";
              }
            }, 3000);
          </script>
          <script type="module" src="${devServerHint}/src/main.tsx"></script>
        </body>
      </html>
    `;
  } else {
    const distHtml = loadDistHtml(
      webviewView,
      context,
      distPath,
      configScript,
    );
    if (distHtml) {
      return distHtml;
    }

    return `<html><body><h3>未找到构建资源，请先执行 pnpm build-webviews</h3></body></html>`;
  }
}
