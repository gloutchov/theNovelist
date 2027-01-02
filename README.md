<p align="center">
  <img src="build/icon.png" alt="The Novelist icon" width="128" />
</p>

<h1 align="center">The Novelist</h1>

<p align="center">
  Desktop app for planning, writing, revising, and exporting novels with local project storage, visual narrative canvases, and optional AI assistance.
</p>

<p align="center">
  <strong>Versione sorgente / Source version:</strong> 6.4.1<br />
  <strong>Piattaforme / Platforms:</strong> macOS, Windows<br />
  <strong>Licenza / License:</strong> Apache 2.0<br />
  <strong>Sito / Website:</strong> <a href="https://thenovelist.glaucosilvestri.it/">thenovelist.glaucosilvestri.it</a>
</p>

---

## Italiano

The Novelist e un'app desktop Electron pensata per scrittori che vogliono progettare e scrivere romanzi o racconti complessi. Unisce editor rich text, canvas narrativi, schede personaggio/location, timeline, revisioni, memoria locale del progetto, export e assistenza AI opzionale.

L'app nasce come progetto personale realizzato con assistenza AI. Il codice e open source, ispezionabile e modificabile, ma il progetto va considerato una alpha funzionante: utile, concreta, ma ancora migliorabile sul piano tecnico, UX e sicurezza.

### Download e distribuzione

La versione sorgente e 6.4.1. Scarica [l'ultima release pubblicata su GitHub](https://github.com/gloutchov/theNovelist/releases/latest), con distributivi e checksum SHA-256.

La 6.4.1 migra la toolchain a Vite 8.4.6 e plugin React 6.3.1, mantenendo Electron, Vitest e il motore delle lavagne invariati. Non introduce nuove funzioni o modifiche al formato dei progetti.

La 6.4.0 aggiorna il motore delle lavagne a XYFlow 13.0.3, mantenendo selezione, spostamenti, collegamenti e formato dei progetti. La toolchain Vite resta invariata.

La 6.3.4 aggiorna Electron alla 45.8.2, TipTap alla 3.35.3, `docx` alla 9.21.0, `ws` alla 8.23.4 e le dipendenze di sviluppo e packaging. L'audit npm del 1 gennaio 2027 non rileva vulnerabilita note nel lockfile candidato. Le verifiche locali su macOS includono 121 unit test, 46 E2E Chromium e 3 E2E Electron, con persistenza SQLite e DOCX formattato; le prove Whisper con fixture esterne sono saltate. Le nuove versioni richiedono Node.js aggiornato solo per chi compila da sorgente; l'app distribuita include Electron.

Le verifiche della 6.3.2 includono la CI su macOS (`quality` ed Electron smoke) e i test su Linux (lint, typecheck, test unitari, e2e e smoke Electron). Il 14 dicembre 2026 il progettista ha confermato su Windows 11 l'esito positivo dei comandi npm previsti, la creazione dell'installer e della build portatile e l'installazione dell'app. In un progetto nuovo ha verificato l'editor con abbreviazioni e caporali, l'esportazione DOCX di un capitolo e la dettatura con OpenAI e Whisper locale.

- Build supportate: macOS e Windows.
- Build non firmate: su macOS puo comparire Gatekeeper; su Windows puo comparire SmartScreen o un avviso di autore sconosciuto.
- Checksum: gli artefatti di release includono SHA-256 quando generati dal workflow o da `npm run release:checksums`.
- Installazione macOS: apri il `.dmg` e trascina l'app in `Applicazioni`. Se necessario, usa `tasto destro > Apri` al primo avvio.
- Installazione Windows: usa l'installer `The-Novelist-Setup-<version>-x64.exe` oppure la build portable `The-Novelist-Portable-<version>-x64.exe`.

Nota: la cartella locale `release/` puo contenere build precedenti o artefatti generati durante sviluppo e test. Per gli utenti finali fa fede la pagina GitHub Releases.

### Funzionalita principali

- Cruscotto progetto con metriche, obiettivi, snapshot, semafori memoria/AI/fallback, stato AI/autosave e controlli editoriali.
- Interfaccia bilingue italiano/inglese con rilevamento automatico della lingua di sistema, override manuale e tema chiaro/scuro/sistema.
- Canvas capitoli con nodi, connessioni e trame parallele colorate.
- Canvas dedicati per trame, scene, personaggi, location e appunti esterni.
- Editor capitolo/scena con formattazione, ricerca/sostituzione, riferimenti a `@personaggi`, `@location` e `#scene`, piu aggancio automatico dei riferimenti mancanti.
- Dettatura OpenAI o Whisper locale negli editor capitolo/scena, con fallback locale selezionabile e inserimento annullabile del testo finale. Whisper richiede un binario e un modello installati separatamente.
- Creazione rapida di schede da testo selezionato.
- Timeline cronologica separata dall'ordine di lettura, con viste distinte per capitoli e scene.
- Scaletta drag and drop per ordinare il manoscritto.
- Canvas Appunti per importare file di ricerca come fonti esterne, indicizzarli nella Memoria Wiki e collegarli fra loro, con AI opzionale per PDF/Excel non leggibili localmente.
- Vista lettura per capitolo singolo o documento completo.
- Revisioni di capitoli, scene, personaggi e location.
- Memoria Wiki locale in Markdown, derivata dal database del progetto, inclusi gli Appunti esterni, e interrogabile dall'app.
- Analisi AI per coerenza narrativa, eventi non risolti, stile, ritmo e nomi/convenzioni.
- Export e stampa: capitolo singolo in DOCX/stampa; manoscritto completo in DOCX, ePUB e stampa.

### AI e privacy

Le funzioni AI sono disattivate per default nei nuovi progetti. L'utente deve abilitarle esplicitamente dalle Impostazioni.

Provider supportati:

- OpenAI API per assistenza testuale e generazione immagini in-app.
- Ollama per modelli locali.

Consensi disponibili:

- invio testo a strumenti AI;
- chiamate API esterne;
- auto-riassunto delle descrizioni;
- invio memoria progetto a provider esterni.
- invio audio a OpenAI solo durante una dettatura avviata esplicitamente.

La memoria locale viene inviata a provider esterni solo se il consenso dedicato e attivo. Ollama resta disponibile per chi vuole mantenere il testo sul proprio computer.
La dettatura OpenAI usa la chiave gia salvata nel progetto, indipendentemente dal provider dell'assistenza testuale. Whisper locale funziona senza chiave, consenso AI o rete. Quando OpenAI fallisce per connessione, servizio, modello o timeout, il fallback selezionato rielabora localmente il turno e mostra il provider utilizzato. L'audio locale passa per un WAV temporaneo privato, eliminato dopo la trascrizione o l'annullamento; non entra nel progetto. La trascrizione remota puo avere un costo secondo il modello. Il tag della milestone non pubblica automaticamente una release: il workflow `Release` richiede avvio manuale.

Per Whisper installa [whisper.cpp](https://github.com/ggml-org/whisper.cpp) (`whisper-cli` v1.9.4 verificato su macOS) e un modello **multilingue** GGML. Su macOS puoi usare `brew install whisper.cpp` ([Homebrew](https://formulae.brew.sh/formula/whisper.cpp)) e trovare il percorso del binario con `command -v whisper-cli`. Da questo repository puoi scaricare e verificare il modello tiny (circa 75 MiB) con `node scripts/install-whisper-model.mjs`: lo script controlla SHA-1 `bd577a113a864445d4c299885e0cb97d4ba92b5f` e lo salva in `~/.the-novelist/whisper/ggml-tiny.bin`. Nella build installata puoi scaricare lo stesso modello dalla [raccolta ufficiale](https://huggingface.co/ggerganov/whisper.cpp) e controllare il checksum indicato nella [guida modelli](https://github.com/ggml-org/whisper.cpp/blob/master/models/README.md). Inserisci i percorsi assoluti di binario e modello in **Impostazioni > Dettatura**. Su macOS il binario puo anche essere compilato secondo il [README upstream](https://github.com/ggml-org/whisper.cpp/blob/master/README.md); su Windows consulta le [release upstream](https://github.com/ggml-org/whisper.cpp/releases). Il motore e distribuito con licenza [MIT](https://github.com/ggml-org/whisper.cpp/blob/master/LICENSE); modello e binario non sono inclusi negli artifact dell'app. Consulta [ISTRUZIONI.md](./ISTRUZIONI.md) per la procedura completa.
La prova automatica locale e stata eseguita su macOS arm64 con il binario Homebrew e il modello multilingue. Il progettista ha confermato la dettatura e il fallback sul proprio Mac e la dettatura con OpenAI e Whisper locale usando il microfono della postazione Windows 11 con l'app installata. Il workflow di release ha costruito gli artifact macOS arm64 e Windows x64, e i nove checksum SHA-256 corrispondono ai digest degli asset pubblicati.

### Documentazione

- [ISTRUZIONI.md](./ISTRUZIONI.md): manuale completo in italiano.
- [INSTRUCTIONS.md](./INSTRUCTIONS.md): traduzione completa in inglese.
- [SECURITY_MODEL.md](./SECURITY_MODEL.md): note tecniche su sicurezza, limiti residui e hardening.
- [MAPS.md](./MAPS.md): mappa del repository.
- [PLAN.md](./PLAN.md): milestone previste per la dettatura negli editor, versioni e criteri di verifica.
- [AGENTS.md](./AGENTS.md): regole operative specifiche del progetto.
- [STARTUP_PREFERENCES.md](./STARTUP_PREFERENCES.md): regole generali di sviluppo adottate per l'app.

### Sviluppo locale

Requisiti:

- Node.js 22.22.2+ (serie 22), 24.15.0+ (serie 24) oppure 26+; richiesto da `node-gyp` 13.2.0 per la compilazione nativa
- npm 10+

Installazione e avvio:

```bash
npm install
npm run dev
```

Comandi principali:

```bash
npm run typecheck
npm run test
npm run test:e2e
npm run test:e2e:electron
npm run build
```

Packaging:

```bash
npm run pack
npm run dist:mac
npm run dist:win
npm run release:checksums
```

Note sui moduli nativi:

- `better-sqlite3` viene rebuildato per Electron prima di sviluppo/packaging.
- Dopo test Electron o packaging, i moduli vengono riportati al target Node per test e tool locali.

---

## English

The Novelist is an Electron desktop app for writers who want to plan and write complex novels or short stories. It combines a rich text editor, visual narrative canvases, character/location cards, timeline, revisions, local project memory, exports, and optional AI assistance.

The app started as a personal project built with AI assistance. The code is open source, inspectable, and modifiable, but the project should still be treated as a working alpha: useful and concrete, yet still open to technical, UX, and security improvements.

### Download and Distribution

The source version is 6.4.1. Download [the latest published GitHub release](https://github.com/gloutchov/theNovelist/releases/latest), including distributables and SHA-256 checksums.

Version 6.4.1 migrates the build toolchain to Vite 8.4.6 and React plugin 6.3.1, retaining Electron, Vitest and the board engine. It introduces no new features or changes to the project format.

Version 6.4.0 updates the board engine to XYFlow 13.0.3 while preserving selection, movement, connections and project format. The Vite toolchain remains unchanged.

Version 6.3.4 updates Electron to 45.8.2, TipTap to 3.35.3, `docx` to 9.21.0, `ws` to 8.23.4, and development and packaging dependencies. The npm audit on 1 January 2027 reports no known vulnerabilities in the candidate lockfile. Local macOS validation includes 121 unit tests, 46 Chromium E2E tests, and 3 Electron E2E tests, with SQLite persistence and formatted DOCX export; Whisper tests requiring external fixtures were skipped. The updated Node.js requirement applies only to source builds; the distributed app includes Electron.

Version 6.3.2 was checked in CI on macOS (`quality` and Electron smoke) and tested on Linux (lint, typecheck, unit tests, e2e, and Electron smoke). On 14 December 2026, the project owner confirmed that the planned npm commands passed on Windows 11, both the installer and portable build were produced, and the installer ran successfully. In a new project, they checked abbreviations and guillemets in the editor, chapter DOCX export, and dictation with OpenAI and local Whisper.

- Supported builds: macOS and Windows.
- Unsigned builds: macOS Gatekeeper or Windows SmartScreen may show first-run warnings.
- Checksums: release artifacts include SHA-256 checksums when generated by the workflow or by `npm run release:checksums`.
- macOS install: open the `.dmg` and drag the app to `Applications`. If needed, use `Right click > Open` on first launch.
- Windows install: use `The-Novelist-Setup-<version>-x64.exe` or the portable build `The-Novelist-Portable-<version>-x64.exe`.

Note: the local `release/` folder may contain older builds or artifacts produced during development and testing. End users should rely on GitHub Releases.

### Main Features

- Project dashboard with metrics, goals, snapshots, memory/AI/fallback traffic lights, AI/autosave status, and editorial checks.
- Bilingual Italian/English interface with automatic system-language detection, manual override, and light/dark/system theme selection.
- Chapter canvas with nodes, connections, and color-coded parallel plots.
- Dedicated canvases for plots, scenes, characters, locations, and external notes.
- Chapter/scene editor with formatting, search/replace, references to `@characters`, `@locations`, and `#scenes`, plus automatic linking for missing references.
- OpenAI or local Whisper dictation in chapter and scene editors, with selectable local fallback and undoable insertion of the final transcript. Whisper requires a separately installed binary and model.
- Quick card creation from selected text.
- Chronological timeline independent from reading order, with separate chapter and scene views.
- Drag-and-drop outline for manuscript ordering.
- Notes canvas for importing research files as external sources, indexing them in Wiki memory, and linking them together, with optional AI for PDFs/Excel files not readable locally.
- Reading view for a single chapter or the full document.
- Revisions for chapters, scenes, characters, and locations.
- Local Markdown Wiki memory derived from the project database, including external Notes sources, and searchable from the app.
- AI analysis for narrative coherence, unresolved events, style, rhythm, and names/conventions.
- Export and print: single chapter to DOCX/print; full manuscript to DOCX, ePUB, and print.

### AI and Privacy

AI features are disabled by default in new projects. The user must explicitly enable them in Settings.

Supported providers:

- OpenAI API for text assistance and in-app image generation.
- Ollama for local models.

Available consents:

- sending text to AI tools;
- external API calls;
- automatic description summaries;
- sending project memory to external providers.
- sending audio to OpenAI only during explicitly started dictation.

Local memory is sent to external providers only when the dedicated consent is enabled. Ollama remains available for users who want to keep text on their own computer.
OpenAI dictation reuses the key saved in project settings, independently of the text-assistance provider. Local Whisper works without a key, AI consent, or network. If OpenAI fails due to connection, service, model, or timeout, the selected fallback reprocesses the turn locally and shows which provider was used. Local audio is written to a private temporary WAV file and removed after transcription or cancellation; it is not saved in the project. Remote transcription may incur model-dependent costs. A milestone tag does not automatically publish a release: the `Release` workflow must be started manually.

For Whisper, install [whisper.cpp](https://github.com/ggml-org/whisper.cpp) (`whisper-cli` v1.9.4 tested on macOS) and a **multilingual** GGML model. On macOS, use `brew install whisper.cpp` ([Homebrew](https://formulae.brew.sh/formula/whisper.cpp)) and find the binary path with `command -v whisper-cli`. From this repository, `node scripts/install-whisper-model.mjs` downloads and verifies the roughly 75 MiB tiny model (SHA-1 `bd577a113a864445d4c299885e0cb97d4ba92b5f`) at `~/.the-novelist/whisper/ggml-tiny.bin`. For an installed build, obtain the model from the [official collection](https://huggingface.co/ggerganov/whisper.cpp) and check the hash in the [model guide](https://github.com/ggml-org/whisper.cpp/blob/master/models/README.md). Enter the absolute binary and model paths in **Settings > Dictation**. On macOS, you can also build the binary using the [upstream README](https://github.com/ggml-org/whisper.cpp/blob/master/README.md); on Windows, see [upstream releases](https://github.com/ggml-org/whisper.cpp/releases). The engine uses the [MIT license](https://github.com/ggml-org/whisper.cpp/blob/master/LICENSE); the app artifacts do not include the binary or model. See [INSTRUCTIONS.md](./INSTRUCTIONS.md) for setup details.
Automated local validation ran on macOS arm64 with the Homebrew binary and multilingual model. The project owner confirmed dictation and fallback on their Mac and dictation with OpenAI and local Whisper using a physical microphone in the installed app on Windows 11. The release workflow built macOS arm64 and Windows x64 artifacts, and all nine SHA-256 checksums match the published asset digests.

### Documentation

- [ISTRUZIONI.md](./ISTRUZIONI.md): complete Italian manual.
- [INSTRUCTIONS.md](./INSTRUCTIONS.md): complete English translation.
- [SECURITY_MODEL.md](./SECURITY_MODEL.md): technical security notes, residual risks, and hardening.
- [MAPS.md](./MAPS.md): repository map.
- [PLAN.md](./PLAN.md): planned editor dictation milestones, versions, and acceptance criteria.
- [AGENTS.md](./AGENTS.md): project-specific operating rules.
- [STARTUP_PREFERENCES.md](./STARTUP_PREFERENCES.md): general development rules adopted for this app.

### Local Development

Requirements:

- Node.js 22.22.2+ (22.x), 24.15.0+ (24.x), or 26+; required by `node-gyp` 13.2.0 for native builds
- npm 10+

Install and run:

```bash
npm install
npm run dev
```

Main commands:

```bash
npm run typecheck
npm run test
npm run test:e2e
npm run test:e2e:electron
npm run build
```

Packaging:

```bash
npm run pack
npm run dist:mac
npm run dist:win
npm run release:checksums
```

Native module notes:

- `better-sqlite3` is rebuilt for Electron before development/packaging.
- After Electron tests or packaging, modules are restored to the Node target for local tests and tools.

## License

The Novelist is distributed under the Apache 2.0 license. See [LICENSE](./LICENSE).
