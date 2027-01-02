import { mkdtemp, readFile, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { _electron as electron, type ElectronApplication } from 'playwright';
import JSZip from 'jszip';

const tempDirs: string[] = [];

type ElectronNovelistApi = {
  getStoryState: () => Promise<{ nodes: Array<{ id: string; title: string }> }>;
  getChapterDocument: (payload: { chapterNodeId: string }) => Promise<{
    contentJson: string;
    wordCount: number;
  }>;
  listCharacterCards: () => Promise<unknown[]>;
  listLocationCards: () => Promise<unknown[]>;
};

async function createTempProjectRoot(prefix: string): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

async function launchBuiltElectronApp(
  envOverrides: NodeJS.ProcessEnv = {},
): Promise<{ app: ElectronApplication; window: Page }> {
  const entryPath = path.join(process.cwd(), 'out/main/index.js');
  const executablePath = process.env['NOVELIST_TEST_PACKAGED_APP'];
  const profile = await realpath(await createTempProjectRoot('novelist-electron-profile-'));
  const app = await electron.launch({
    ...(executablePath ? { executablePath } : {}),
    args: [...(executablePath ? [] : [entryPath]), `--user-data-dir=${profile}`],
    env: {
      ...process.env,
      ...envOverrides,
      OPENAI_API_KEY: '',
      ELECTRON_DISABLE_SECURITY_WARNINGS: 'true',
    },
  });
  try {
    const actualProfile = await app.evaluate(({ app }) => app.getPath('userData'));
    expect(await realpath(actualProfile)).toBe(profile);
    const window = app.windows()[0] ?? (await app.waitForEvent('window'));
    await window.waitForLoadState('domcontentloaded');
    return { app, window };
  } catch (error) {
    await app.close();
    throw error;
  }
}

async function createProjectFromUi(window: Page, rootPath: string, name: string): Promise<void> {
  await window.getByRole('button', { name: 'Crea', exact: true }).click();

  const createProjectModal = window.locator('.modal-card').filter({
    has: window.getByRole('heading', { name: 'Crea Progetto' }),
  });
  await expect(createProjectModal).toBeVisible({ timeout: 10_000 });
  await createProjectModal.getByRole('button', { name: 'Sfoglia...' }).click();
  await expect(createProjectModal.getByPlaceholder(/Seleziona la cartella/)).toHaveValue(rootPath);
  await createProjectModal.getByLabel('Nome progetto').fill(name);
  const createAndOpenButton = createProjectModal.getByRole('button', { name: 'Crea e Apri' });
  await expect(createAndOpenButton).toBeEnabled();
  await createAndOpenButton.click();

  const charactersTab = window.getByRole('button', { name: 'Personaggi' });
  try {
    await expect(charactersTab).toBeEnabled({ timeout: 10_000 });
  } catch {
    const statusText = (await window.locator('.status-panel .status').first().textContent())?.trim() ?? '';
    const errorText = (await window.locator('.status-panel .error').first().textContent())?.trim() ?? '';
    throw new Error(`Creazione progetto fallita. Status: "${statusText}" Error: "${errorText}"`);
  }
}

async function createDefaultPlotFromUi(window: Page): Promise<void> {
  await window.getByRole('button', { name: 'Trame' }).click();
  await window.getByRole('button', { name: 'Nuova Trama' }).click();
  const plotModal = window.locator('.modal-card').filter({
    has: window.getByRole('heading', { name: 'Nuova Trama' }),
  });
  await expect(plotModal).toBeVisible({ timeout: 10_000 });
  await plotModal.getByRole('button', { name: 'Crea Trama' }).click();
  await expect(window.locator('.status-panel .status')).toContainText(/Trama creata:/, { timeout: 10_000 });
  await window.getByRole('button', { name: 'Capitoli' }).click();
}

test.describe('electron real e2e workflows', () => {
  test.describe.configure({ mode: 'serial' });
  test.setTimeout(120_000);

  test.afterEach(async () => {
    await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
  });

  test('local Whisper transcribes through real IPC without remote AI consent', async () => {
    const executablePath = process.env['NOVELIST_TEST_WHISPER_CLI'];
    const modelPath = process.env['NOVELIST_TEST_WHISPER_MODEL'];
    const audioPath = process.env['NOVELIST_TEST_WHISPER_AUDIO_PCM'];
    test.skip(!executablePath || !modelPath || !audioPath,
      'Provide the real Whisper binary, model and 24 kHz PCM test audio');
    const rootPath = await createTempProjectRoot('novelist-electron-whisper-');
    const pcm = await readFile(audioPath!);
    const { app, window } = await launchBuiltElectronApp({
      NOVELIST_TEST_PROJECT_DIRECTORY: rootPath,
      OPENAI_API_KEY: '',
    });
    try {
      await createProjectFromUi(window, rootPath, 'E2E Offline Whisper');
      const transcript = await window.evaluate(async ({ binary, model, chunks }) => {
        const api = globalThis.window.novelistApi;
        await api.codexUpdateSettings({
          enabled: false,
          allowApiCalls: false,
          transcriptionAllowRemoteAudio: false,
          transcriptionEnabled: true,
          transcriptionProvider: 'whisper_local',
          transcriptionWhisperExecutablePath: binary,
          transcriptionWhisperModelPath: model,
        });
        const started = await api.transcriptionStart();
        if (started.provider !== 'whisper_local') throw new Error('wrong_provider');
        const final = new Promise<string>((resolve, reject) => {
          const unsubscribe = api.onTranscriptionEvent((event) => {
            if (event.sessionId !== started.sessionId) return;
            if (event.type === 'final') { unsubscribe(); resolve(event.text); }
            if (event.type === 'error') { unsubscribe(); reject(new Error(event.code)); }
          });
        });
        for (const audio of chunks) await api.transcriptionAppend({ sessionId: started.sessionId, audio });
        await api.transcriptionStop({ sessionId: started.sessionId });
        return final;
      }, {
        binary: executablePath!, model: modelPath!,
        chunks: Array.from({ length: Math.ceil(pcm.length / 48_000) }, (_, index) =>
          pcm.subarray(index * 48_000, Math.min((index + 1) * 48_000, pcm.length)).toString('base64')),
      });
      expect(transcript.toLowerCase()).toMatch(/buongiorno|prova|dettatura/);
    } finally {
      await app.close();
    }
  });

  test('persists chapter node and document through real IPC/SQLite', async () => {
    const rootPath = await createTempProjectRoot('novelist-electron-story-');
    const projectName = 'E2E Electron Story';
    const { app, window } = await launchBuiltElectronApp({
      NOVELIST_TEST_PROJECT_DIRECTORY: rootPath,
    });
    let savedChapter: { id: string; contentJson: string; wordCount: number } | undefined;

    try {
      await expect(window.getByRole('heading', { name: 'The Novelist' })).toBeVisible();
      expect(await window.evaluate(() => ({
        require: typeof (globalThis as { require?: unknown }).require,
        process: typeof (globalThis as { process?: unknown }).process,
        projectApi: typeof globalThis.window.novelistApi?.createProject,
      }))).toEqual({ require: 'undefined', process: 'undefined', projectApi: 'function' });
      await createProjectFromUi(window, rootPath, projectName);
      await createDefaultPlotFromUi(window);

      await window.getByRole('button', { name: 'Nuovo Capitolo' }).click();
      const nodeModal = window.locator('.modal-card').filter({
        has: window.getByRole('heading', { name: 'Nuovo Capitolo' }),
      });
      await expect(nodeModal).toBeVisible({ timeout: 10_000 });
      await nodeModal.getByLabel('Titolo').fill('Capitolo DB Reale');
      await nodeModal.getByLabel('Descrizione').fill('Persistenza editor in SQLite');
      await nodeModal.getByRole('button', { name: 'Crea Blocco' }).click();

      const createdNode = window.locator('.react-flow__node').last();
      await expect(createdNode).toBeVisible({ timeout: 10_000 });
      await createdNode.dblclick();
      await expect(window.getByRole('heading', { name: 'Editor Capitolo' })).toBeVisible();
      await expect(window.getByText('Caricamento capitolo...')).toBeHidden();
      const editorContent = window.locator('.novelist-editor-content');
      await editorContent.click({ position: { x: 24, y: 18 } });
      await editorContent.pressSequentially('Questo testo viene scritto su DB reale');
      await editorContent.press('End');
      await editorContent.press('Enter');
      await editorContent.press('ControlOrMeta+B');
      await editorContent.pressSequentially('Testo in grassetto');
      await editorContent.press('ControlOrMeta+B');
      await window.getByRole('button', { name: 'Salva', exact: true }).click();
      const docxPath = path.join(rootPath, 'chapter-test.docx');
      await app.evaluate(({ dialog }, filePath) => {
        dialog.showSaveDialog = async () => ({ canceled: false, filePath });
      }, docxPath);
      await window.getByRole('button', { name: 'Esporta DOCX', exact: true }).click();
      await expect.poll(async () => {
        try {
          const zip = await JSZip.loadAsync(await readFile(docxPath));
          return await zip.file('word/document.xml')?.async('string') ?? '';
        } catch {
          return '';
        }
      }, { timeout: 10_000 }).toMatch(/<w:r>(?:(?!<\/w:r>)[\s\S])*<w:b(?:\s|\/|>)(?:(?!<\/w:r>)[\s\S])*Testo in grassetto/);
      await window.getByRole('button', { name: 'Chiudi', exact: true }).click();
      await expect(window.getByRole('heading', { name: 'Editor Capitolo' })).toBeHidden();

      const storyState = await window.evaluate(() => {
        const api = (globalThis as unknown as { novelistApi: ElectronNovelistApi }).novelistApi;
        return api.getStoryState();
      });
      const nodeRow = storyState.nodes.find((node) => node.title === 'Capitolo DB Reale');
      expect(nodeRow?.title).toBe('Capitolo DB Reale');

      const documentRow = await window.evaluate(
        (chapterNodeId) => {
          const api = (globalThis as unknown as { novelistApi: ElectronNovelistApi }).novelistApi;
          return api.getChapterDocument({ chapterNodeId });
        },
        nodeRow?.id ?? '',
      );
      expect(documentRow).toBeDefined();
      expect(documentRow?.contentJson ?? '').toContain('Questo testo viene scritto su DB reale');
      expect(documentRow?.contentJson ?? '').toContain('Testo in grassetto');
      expect(documentRow?.contentJson ?? '').toContain('"type":"bold"');
      expect(documentRow?.wordCount ?? 0).toBeGreaterThan(0);
      savedChapter = { id: nodeRow!.id, contentJson: documentRow.contentJson, wordCount: documentRow.wordCount };
    } finally {
      await app.close();
    }

    // A fresh process and profile must read the formatted text from the on-disk database.
    const reopened = await launchBuiltElectronApp();
    try {
      await expect(reopened.window.getByRole('heading', { name: 'The Novelist' })).toBeVisible();
      const persisted = await reopened.window.evaluate(async ({ projectRoot, chapterId }) => {
        const api = globalThis.window.novelistApi;
        await api.openProject({ rootPath: projectRoot });
        const state = await api.getStoryState();
        const document = await api.getChapterDocument({ chapterNodeId: chapterId });
        return { node: state.nodes.find((node) => node.id === chapterId), document };
      }, { projectRoot: path.join(rootPath, projectName), chapterId: savedChapter!.id });
      expect(persisted.node?.title).toBe('Capitolo DB Reale');
      expect(persisted.document.contentJson).toBe(savedChapter!.contentJson);
      expect(persisted.document.wordCount).toBe(savedChapter!.wordCount);
    } finally {
      await reopened.app.close();
    }
  });

  test('persists character and location cards through real IPC/SQLite', async () => {
    const rootPath = await createTempProjectRoot('novelist-electron-cards-');
    const projectName = 'E2E Electron Cards';
    const { app, window } = await launchBuiltElectronApp({
      NOVELIST_TEST_PROJECT_DIRECTORY: rootPath,
    });

    try {
      await createProjectFromUi(window, rootPath, projectName);
      await createDefaultPlotFromUi(window);

      await window.getByRole('button', { name: 'Nuovo Capitolo' }).click();
      const nodeModal = window.locator('.modal-card').filter({
        has: window.getByRole('heading', { name: 'Nuovo Capitolo' }),
      });
      await expect(nodeModal).toBeVisible({ timeout: 10_000 });
      await nodeModal.getByLabel('Titolo').fill('Capitolo Supporto');
      await nodeModal.getByRole('button', { name: 'Crea Blocco' }).click();

      await window.getByRole('button', { name: 'Personaggi' }).click();
      await window.getByRole('button', { name: 'Crea Personaggio' }).click();

      const characterPanel = window.locator('.modal-card').filter({
        has: window.getByRole('heading', { name: 'Crea Personaggio' }),
      });
      await expect(characterPanel).toBeVisible();
      await characterPanel.getByLabel('Nome', { exact: true }).fill('Anna');
      await characterPanel.getByLabel('Cognome', { exact: true }).fill('Rossi');
      await characterPanel.getByRole('button', { name: 'Crea Scheda' }).click();
      await expect(window.locator('.canvas-wrap').getByText('Anna Rossi')).toBeVisible();

      await window.getByRole('button', { name: 'Location' }).click();
      await window.getByRole('button', { name: 'Crea Location' }).click();

      const locationPanel = window.locator('.modal-card').filter({
        has: window.getByRole('heading', { name: 'Crea Location' }),
      });
      await expect(locationPanel).toBeVisible();
      await locationPanel.getByLabel('Nome').fill('Porto Vecchio');
      await locationPanel.getByLabel('Tipologia luogo').fill('Porto');
      await locationPanel.getByRole('button', { name: 'Crea Scheda' }).click();
      await expect(window.locator('.canvas-wrap').getByText('Porto Vecchio')).toBeVisible();

      const characterRows = await window.evaluate(() => {
        const api = (globalThis as unknown as { novelistApi: ElectronNovelistApi }).novelistApi;
        return api.listCharacterCards();
      });
      const locationRows = await window.evaluate(() => {
        const api = (globalThis as unknown as { novelistApi: ElectronNovelistApi }).novelistApi;
        return api.listLocationCards();
      });

      expect(characterRows).toHaveLength(1);
      expect(locationRows).toHaveLength(1);
    } finally {
      await app.close();
    }
  });
});
