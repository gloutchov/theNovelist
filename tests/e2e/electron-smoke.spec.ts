import path from 'node:path';
import { mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { expect, test, type Page } from '@playwright/test';
import { _electron as electron, type ElectronApplication } from 'playwright';

async function launchBuiltElectronApp(
  envOverrides: NodeJS.ProcessEnv = {},
): Promise<{ app: ElectronApplication; window: Page; profile: string }> {
  const entryPath = path.join(process.cwd(), 'out/main/index.js');
  const executablePath = process.env['NOVELIST_TEST_PACKAGED_APP'];
  const profile = await realpath(await mkdtemp(path.join(tmpdir(), 'novelist-electron-smoke-')));
  let app: ElectronApplication | undefined;
  try {
    app = await electron.launch({
      ...(executablePath ? { executablePath } : {}),
      args: [...(executablePath ? [] : [entryPath]), `--user-data-dir=${profile}`],
      env: {
        ...process.env,
        ...envOverrides,
        OPENAI_API_KEY: '',
        ELECTRON_DISABLE_SECURITY_WARNINGS: 'true',
      },
    });
    const actualProfile = await app.evaluate(({ app }) => app.getPath('userData'));
    expect(await realpath(actualProfile)).toBe(profile);
    const window = app.windows()[0] ?? (await app.waitForEvent('window'));
    await window.waitForLoadState('domcontentloaded');
    return { app, window, profile };
  } catch (error) {
    await app?.close();
    await rm(profile, { recursive: true, force: true });
    throw error;
  }
}

test.describe('electron packaged smoke', () => {
  test.setTimeout(120_000);

  test('opens Info menu without closing the app', async () => {
    const { app, window, profile } = await launchBuiltElectronApp();

    try {
      await expect(window.getByRole('heading', { name: 'The Novelist' })).toBeVisible();

      const result = await app.evaluate(async ({ app, BrowserWindow, Menu }) => {
        const applicationMenu = Menu.getApplicationMenu();
        const menuRoot =
          process.platform === 'darwin'
            ? applicationMenu?.items.find((item) => item.label === app.getName())
            : applicationMenu?.items.find((item) => item.label === 'Help');
        const infoItem = menuRoot?.submenu?.items.find((item) => item.label === 'Info');

        if (!infoItem) {
          return { ok: false, reason: 'Info menu item not found' };
        }

        const focusedWindow = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
        infoItem.click(focusedWindow, focusedWindow?.webContents, undefined);
        await new Promise((resolve) => setTimeout(resolve, 500));

        return {
          ok: true,
          openWindowCount: BrowserWindow.getAllWindows().filter((entry) => !entry.isDestroyed()).length,
          platform: process.platform,
        };
      });

      expect(result).toEqual(
        expect.objectContaining({
          ok: true,
        }),
      );
      expect(result.openWindowCount).toBeGreaterThan(0);
    } finally {
      try {
        await app.close();
      } finally {
        await rm(profile, { recursive: true, force: true });
      }
    }
  });
});
