import { app, BrowserWindow, Menu, dialog, ipcMain, nativeImage, type NativeImage } from 'electron';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { getAppPreferences } from './app-preferences';
import { confirmActiveExternalSourceImportClose } from './dialogs/active-import';
import { registerIpcHandlers } from './ipc';
import { getMainLanguage, setMainLanguage, translateMain } from './i18n';
import { ProjectSessionManager } from './projects/session';
import { isBlockedProductionShortcut, isDevToolsEnabled } from './security/debug-policy';

// electron-vite also emits a CommonJS compatibility shim in the ESM bundle.
const mainDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectSessionManager = new ProjectSessionManager();
const ABOUT_COPYRIGHT = 'Copyright © 2026 Gloutchov';
let aboutWindow: BrowserWindow | null = null;
let activeImportAppCloseConfirmed = false;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getAppIconCandidates(): string[] {
  return [
    path.join(process.resourcesPath, 'icon.icns'),
    path.join(process.resourcesPath, 'icon.png'),
    path.join(mainDirectory, '../../build/icon.icns'),
    path.join(mainDirectory, '../../build/icon-mac.png'),
    path.join(mainDirectory, '../../build/icon.png'),
    path.join(process.resourcesPath, 'build/icon.png'),
  ];
}

function resolveAppIcon(): NativeImage | null {
  for (const iconPath of getAppIconCandidates()) {
    const icon = nativeImage.createFromPath(iconPath);
    if (!icon.isEmpty()) {
      return icon;
    }
  }

  return null;
}

function installDockIcon(): void {
  if (process.platform !== 'darwin' || !app.dock) {
    return;
  }

  const icon = resolveAppIcon();
  if (icon) {
    app.dock.setIcon(icon);
  }
}

async function resolveAppLogoDataUrl(): Promise<string> {
  const icon = resolveAppIcon();
  if (icon) {
    return icon.resize({ width: 168, height: 168, quality: 'best' }).toDataURL();
  }

  const fallbackSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
  <rect width="256" height="256" rx="52" fill="#4f46e5"/>
  <text x="128" y="153" text-anchor="middle" font-family="Arial, sans-serif" font-size="86" font-weight="700" fill="#ffffff">N</text>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(fallbackSvg)}`;
}

async function openAboutWindow(parentWindow?: BrowserWindow): Promise<void> {
  if (aboutWindow && !aboutWindow.isDestroyed()) {
    aboutWindow.focus();
    return;
  }

  const logoDataUrl = await resolveAppLogoDataUrl();
  const aboutTitle = translateMain('about.title');
  const html = `<!doctype html>
<html lang="${getMainLanguage()}">
  <head>
    <meta charset="utf-8" />
    <title>${escapeHtml(aboutTitle)}</title>
    <style>
      :root {
        color-scheme: light;
        font-family: "Segoe UI", Tahoma, sans-serif;
      }
      body {
        margin: 0;
        min-height: 100vh;
        display: grid;
        place-items: center;
        background:
          radial-gradient(circle at top, rgba(90, 126, 255, 0.18), transparent 50%),
          linear-gradient(180deg, #f7f9fc 0%, #eef2f7 100%);
        color: #1f2937;
      }
      .card {
        width: 100%;
        max-width: 320px;
        padding: 28px 24px;
        box-sizing: border-box;
        border-radius: 18px;
        background: rgba(255, 255, 255, 0.92);
        box-shadow: 0 20px 45px rgba(15, 23, 42, 0.12);
        text-align: center;
      }
      .logo {
        width: 84px;
        height: 84px;
        display: block;
        margin: 0 auto 18px;
        object-fit: contain;
        filter: drop-shadow(0 10px 18px rgba(37, 99, 235, 0.18));
      }
      h1 {
        margin: 0 0 8px;
        font-size: 1.5rem;
        font-weight: 700;
      }
      .meta {
        margin: 0;
        font-size: 0.96rem;
        line-height: 1.6;
        color: #475569;
      }
    </style>
  </head>
  <body>
    <main class="card">
      <img class="logo" src="${logoDataUrl}" alt="Logo The Novelist" />
      <h1>${escapeHtml(app.getName())}</h1>
      <p class="meta">${escapeHtml(translateMain('about.version', { version: app.getVersion() }))}</p>
      <p class="meta">${escapeHtml(ABOUT_COPYRIGHT)}</p>
    </main>
  </body>
</html>`;

  aboutWindow = new BrowserWindow({
    width: 360,
    height: 340,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    show: false,
    autoHideMenuBar: true,
    title: aboutTitle,
    parent: parentWindow,
    modal: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  aboutWindow.removeMenu();
  aboutWindow.on('closed', () => {
    aboutWindow = null;
  });
  aboutWindow.once('ready-to-show', () => {
    aboutWindow?.show();
  });
  aboutWindow.webContents.once('did-fail-load', () => {
    aboutWindow?.show();
  });

  void aboutWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
}

function confirmPendingChanges(mainWindow: BrowserWindow): boolean {
  const choice = dialog.showMessageBoxSync(mainWindow, {
    type: 'warning',
    buttons: [
      translateMain('dialog.unsaved.buttons.cancel'),
      translateMain('dialog.unsaved.buttons.exit'),
    ],
    defaultId: 0,
    cancelId: 0,
    title: translateMain('dialog.unsaved.title'),
    message: translateMain('dialog.unsaved.message'),
    detail: translateMain('dialog.unsaved.detail'),
  });

  return choice === 1;
}

function showAppInfo(parentWindow?: BrowserWindow): void {
  void openAboutWindow(parentWindow);
}

function installApplicationMenu(debugToolsEnabled: boolean): void {
  const template: Electron.MenuItemConstructorOptions[] = [];
  const windowSubmenu: Electron.MenuItemConstructorOptions[] = [
    { role: 'minimize' },
    { role: 'zoom' },
  ];

  if (process.platform === 'darwin') {
    windowSubmenu.push({ role: 'front' });
    template.push({
      label: app.getName(),
      submenu: [
        {
          label: 'Info',
          click: () => {
            const focusedWindow =
              BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
            showAppInfo(focusedWindow);
          },
        },
        { type: 'separator' },
        { role: 'services' },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' },
      ],
    });
  }

  template.push(
    {
      label: 'File',
      submenu: [process.platform === 'darwin' ? { role: 'close' } : { role: 'quit' }],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    ...(debugToolsEnabled
      ? [
          {
            label: 'View',
            submenu: [{ role: 'reload' }, { role: 'forceReload' }, { role: 'toggleDevTools' }],
          } satisfies Electron.MenuItemConstructorOptions,
        ]
      : []),
    {
      label: 'Window',
      submenu: windowSubmenu,
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'Info',
          click: () => {
            const focusedWindow =
              BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
            showAppInfo(focusedWindow);
          },
        },
      ],
    },
  );

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function installWindowSecurityGuards(mainWindow: BrowserWindow, appEntryUrl: string): void {
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    if (targetUrl === appEntryUrl) {
      return;
    }

    event.preventDefault();
  });
}

function createWindow(): void {
  const devServerUrl = process.env['ELECTRON_RENDERER_URL'];
  const debugToolsEnabled = isDevToolsEnabled({
    env: process.env,
    rendererUrl: devServerUrl,
  });
  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 1024,
    minHeight: 680,
    webPreferences: {
      preload: path.join(mainDirectory, '../preload/index.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      devTools: debugToolsEnabled,
    },
  });
  mainWindow.webContents.session.setPermissionRequestHandler(
    (webContents, permission, callback, details) => {
      callback(
        webContents.id === mainWindow.webContents.id &&
          permission === 'media' &&
          'mediaTypes' in details &&
          details.mediaTypes?.includes('audio') === true &&
          details.mediaTypes?.includes('video') !== true,
      );
    },
  );
  mainWindow.webContents.session.setPermissionCheckHandler(
    (webContents, permission, _requestingOrigin, details) =>
      webContents?.id === mainWindow.webContents.id &&
      permission === 'media' &&
      details.mediaType === 'audio',
  );

  mainWindow.on('close', (event) => {
    if (!projectSessionManager.hasActiveExternalSourceImport() || activeImportAppCloseConfirmed) {
      return;
    }

    const confirmed = confirmActiveExternalSourceImportClose({
      sessionManager: projectSessionManager,
      browserWindow: mainWindow,
      target: 'app',
    });
    if (!confirmed) {
      event.preventDefault();
      return;
    }
    activeImportAppCloseConfirmed = true;
  });

  if (!debugToolsEnabled) {
    mainWindow.webContents.on('before-input-event', (event, input) => {
      if (isBlockedProductionShortcut(input)) {
        event.preventDefault();
      }
    });

    mainWindow.webContents.on('devtools-opened', () => {
      mainWindow.webContents.closeDevTools();
    });
  }

  if (devServerUrl) {
    installWindowSecurityGuards(mainWindow, devServerUrl);
    void mainWindow.loadURL(devServerUrl);
    if (debugToolsEnabled) {
      mainWindow.webContents.openDevTools({ mode: 'detach' });
    }
    mainWindow.webContents.on('will-prevent-unload', (event) => {
      if (confirmPendingChanges(mainWindow)) {
        event.preventDefault();
      }
    });
    return;
  }

  const appEntryPath = path.join(mainDirectory, '../renderer/index.html');
  const appEntryUrl = pathToFileURL(appEntryPath).toString();
  installWindowSecurityGuards(mainWindow, appEntryUrl);
  void mainWindow.loadFile(appEntryPath);
  mainWindow.webContents.on('will-prevent-unload', (event) => {
    if (confirmPendingChanges(mainWindow)) {
      event.preventDefault();
    }
  });
}

app.whenReady().then(async () => {
  const preferences = await getAppPreferences();
  setMainLanguage(preferences.effectiveLanguage);
  installDockIcon();

  app.setAboutPanelOptions({
    applicationName: app.getName(),
    applicationVersion: app.getVersion(),
    copyright: ABOUT_COPYRIGHT,
  });

  registerIpcHandlers(ipcMain, projectSessionManager);
  installApplicationMenu(
    isDevToolsEnabled({
      env: process.env,
      rendererUrl: process.env['ELECTRON_RENDERER_URL'],
    }),
  );
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    projectSessionManager.closeProject();
    app.quit();
  }
});

app.on('before-quit', (event) => {
  if (projectSessionManager.hasActiveExternalSourceImport() && !activeImportAppCloseConfirmed) {
    const browserWindow = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
    const confirmed = confirmActiveExternalSourceImportClose({
      sessionManager: projectSessionManager,
      browserWindow,
      target: 'app',
    });
    if (!confirmed) {
      event.preventDefault();
      return;
    }
    activeImportAppCloseConfirmed = true;
  }

  projectSessionManager.closeProject();
});
