# Sicurezza / Security - The Novelist

Stato documentato al **23 novembre 2026**.

Documented status as of **November 23, 2026**.

---

## Italiano

Questo documento riepiloga le misure di sicurezza implementate in The Novelist e i limiti residui noti. L'applicazione è una app desktop locale: non ha un backend proprietario remoto, ma può comunicare con provider AI esterni se l'utente li abilita.

### 1. Modello operativo

- App desktop Electron 45.8.2 (pin esatto, non `^`) con processi separati `main`, `preload` e `renderer`. Electron 40 non è più usato: era fuori supporto dal 1 luglio 2026.
- Ogni progetto vive in una cartella locale con:
  - `project.db`: database SQLite principale;
  - `assets/`: immagini, export, allegati e fonti esterne importate;
  - `.snapshots/`: snapshot DB per recovery;
  - `wiki/`: memoria Markdown locale derivata dal database.
- `project.db` resta la fonte di verità. La wiki è un artefatto derivato, app-managed e rigenerabile.
- Provider AI supportati:
  - `OpenAI API`;
  - `Ollama`.
- L'interfaccia è bilingue italiano/inglese; la localizzazione non traduce automaticamente i contenuti dell'autore.

### 2. Isolamento Electron

- Il renderer gira con `sandbox: true`.
- `contextIsolation: true`.
- `nodeIntegration: false`.
- Il renderer non riceve accesso diretto a Node.js, filesystem o IPC grezzo.
- Le API privilegiate sono esposte solo tramite `window.novelistApi` nel preload.
- Navigazioni inattese e popup sono bloccati nel main process.
- Le finestre di stampa e lettura usano superfici controllate e contenuto generato dall'app.

Riferimenti:

- `src/main/index.ts`
- `src/preload/index.ts`
- `src/shared/ipc-channels.ts`
- `src/main/chapters/exporters.ts`

### 3. Content Security Policy

- Il renderer principale usa una CSP esplicita in `src/renderer/index.html`.
- `script-src` è limitato a `self`.
- `object-src` è bloccato.
- `connect-src` è limitato a `self` e agli endpoint locali necessari in sviluppo (`localhost`/`127.0.0.1`).
- `img-src` permette solo sorgenti locali, `data:`, `blob:` e `file:`, coerentemente con la gestione asset locali.
- Le viste di stampa non eseguono script e limitano le risorse a contenuto locale o data URL dove necessario.

Limite noto: la CSP del renderer è impostata via `meta`; direttive come `frame-ancestors` richiederebbero header HTTP se in futuro si introducesse una delivery HTTP.

### 4. IPC validato

- I canali IPC sono centralizzati in `src/shared/ipc-channels.ts`.
- Gli handler sono registrati tramite il layer `src/main/ipc/`.
- I payload in ingresso e in uscita sono validati con `zod`.
- Il preload espone funzioni specifiche, non `ipcRenderer` generico.
- I gruppi di canali IPC sono coperti da test dedicati.

Riferimenti:

- `src/main/ipc/`
- `src/preload/index.ts`
- `src/shared/ipc-channels.ts`
- `tests/unit/ipc.test.ts`
- `tests/unit/ipc-channel-groups.test.ts`

### 5. Appartenenza al progetto

- Le operazioni su nodi, scene, timeline, revisioni, connessioni, personaggi, location, link e immagini verificano che gli ID appartengano al progetto aperto.
- Questo evita collegamenti o manipolazioni tra progetti diversi.
- L'aggancio automatico dei riferimenti `@` usa solo schede del progetto aperto e salta nomi o location non univoci.
- Le immagini lette dal renderer devono appartenere agli asset del progetto aperto.
- Il ripristino di una revisione accetta solo snapshot appartenenti al progetto aperto e crea una revisione dello stato corrente prima di sovrascrivere l'entità.

Riferimenti:

- `src/main/services/`
- `src/main/ipc/handlers/`
- `tests/unit/entity-services.test.ts`
- `tests/unit/ipc.test.ts`

### 6. Persistenza e database

- SQLite è accessibile solo dal main process.
- Il repository usa statement preparati, evitando concatenazione SQL con input utente.
- `foreign_keys = ON`.
- Migrazioni versionate in `src/main/persistence/migrations.ts`.
- Vincoli `UNIQUE`, `CHECK` e `ON DELETE CASCADE` mantengono coerenza relazionale.
- Scene, timeline, revisioni, obiettivi, sessioni di scrittura e impostazioni AI sono legati al progetto tramite chiavi esterne o controlli applicativi.

Riferimenti:

- `src/main/persistence/database.ts`
- `src/main/persistence/repository.ts`
- `src/main/persistence/repositories/`
- `src/main/persistence/migrations.ts`
- `tests/unit/migrations.test.ts`
- `tests/unit/repository.test.ts`

### 7. Gestione API key

- La API key non viene mai restituita in chiaro al renderer: le risposte IPC espongono `apiKey: null`.
- Quando disponibile, Electron `safeStorage` cifra la chiave in un file sotto `app.getPath('userData')`. Dalla 45.4.1 si usano le API asincrone `isAsyncEncryptionAvailable`, `encryptStringAsync` e `decryptStringAsync`; le varianti sincrone sono deprecate e saranno rimosse in Electron 46. Se la decifratura segnala `shouldReEncrypt`, la nuova cifratura sostituisce il file in modo atomico (file temporaneo nella stessa directory e `rename`). Se la riscrittura fallisce, l'errore viene registrato e il valore già decifrato viene comunque restituito.
- Se `safeStorage` non è disponibile, il salvataggio di nuove chiavi viene rifiutato con errore esplicito.
- È supportato l'uso di `OPENAI_API_KEY` come variabile ambiente runtime.
- È supportata la cancellazione della chiave salvata.
- Le vecchie chiavi legacy nel database possono essere migrate verso storage sicuro quando disponibile.

Riferimenti:

- `src/main/security/secure-settings.ts`
- `src/main/services/codex-runtime.ts`
- `src/main/ipc/handlers/codex.ts`

### 8. Consensi AI

- Le funzioni AI testuali richiedono consenso generale `enabled`.
- Le chiamate API esterne richiedono `allowApiCalls`.
- La generazione immagini in-app richiede:
  - consenso AI attivo;
  - provider `openai_api`;
  - chiamate API esterne abilitate;
  - API key disponibile.
- La memoria progetto viene allegata alla chat solo se:
  - il consenso AI generale è attivo;
  - e, se provider o fallback possono uscire dal computer, `allowExternalMemorySharing` è attivo.
- Se `allowExternalMemorySharing` è disattivato, la chat può continuare a funzionare, ma senza allegare la wiki a provider esterni.
- Le impostazioni AI sono salvate per progetto. Le preferenze autosave, lingua e tema interfaccia sono preferenze utente globali.
- La dettatura OpenAI richiede `transcriptionEnabled`, `enabled`, `allowApiCalls` e consenso separato `transcriptionAllowRemoteAudio`. Senza chiave, un fallback Whisper gia configurato prende il turno prima della connessione; senza fallback viene mostrato un errore. La modalita Whisper locale richiede solo `transcriptionEnabled` e binario/modello presenti: il main non risolve la chiave e non crea una connessione OpenAI. Il provider testuale puo rimanere Ollama. Il fallback OpenAI → Whisper e esplicito e non comporta un invio remoto aggiuntivo.
- Il renderer chiede il microfono solo dopo il comando dell'utente. I permessi Electron sono limitati all'audio nella finestra principale. Il renderer invia chunk PCM16 limitati e validati al main tramite IPC. Il main limita durata, dimensione e timeout; per il fallback conserva in memoria solo il turno corrente. La chiave non entra nel renderer. Whisper converte l'audio in un WAV temporaneo in una directory privata, avvia `whisper-cli` senza shell e con ambiente ridotto, poi rimuove i file. L'app non registra audio, anteprima o testo trascritto nei log; solo il testo finale inserito entra nel documento.
- I percorsi di eseguibile e modello sono salvati nel progetto: aprire un progetto non avvia il programma, ma l'avvio esplicito della dettatura locale esegue il `whisper-cli` configurato. Usare solo un binario verificato da fonte attendibile e rivedere i percorsi dopo aver importato un progetto altrui. Lo script opzionale `scripts/install-whisper-model.mjs` scarica il modello tiny ufficiale solo su comando e verifica SHA-1 prima di installarlo; l'app non scarica modelli automaticamente. Il motore whisper.cpp e MIT e non e incluso nel pacchetto dell'app.
- Un errore o l'annullamento non inseriscono testo. I due modelli OpenAI sono stati verificati con API reale e audio sintetico italiano in C1. In C2, Whisper v1.9.4 e il modello tiny multilingue sono stati verificati con audio sintetico su macOS tramite adapter e IPC Electron. Il progettista ha confermato la dettatura e il fallback su macOS. Il 14 dicembre 2026 ha inoltre confermato la dettatura OpenAI e Whisper locale con microfono fisico nell'app 6.3.2 installata su Windows 11. Il piano P1 elenca i casi Windows ancora da documentare, fra cui il fallback automatico e la prova con la build portatile.
- I semafori del Cruscotto per memoria, AI e fallback leggono solo stato locale già disponibile nel renderer (`wikiStatus` e impostazioni AI) e non introducono nuove sonde di rete o nuovi invii di contenuto.

Riferimenti:

- `src/main/persistence/repositories/codex-repository.ts`
- `src/main/services/codex-runtime.ts`
- `src/main/codex/client.ts`
- `src/renderer/src/features/ai/ai-settings.ts`
- `src/renderer/src/features/settings/app-preferences.ts`

### 9. Memoria progetto e wiki locale

- Ogni progetto può avere una directory `wiki/` locale.
- La wiki è derivata da `project.db`: non sostituisce il database e non diventa fonte autoritativa.
- Le fonti deterministic-first vengono esportate in `wiki/sources/`.
- Le fonti includono capitoli, scene, timeline, trame, personaggi, location e chat AI.
- La ricerca locale nella tab `Memoria` legge Markdown locali e non richiede provider esterni.
- Le pagine app-managed (`AGENTS.md`, `index.md`, `log.md` e `sources/`) possono essere riscritte o aggiornate dal sync.
- Le modifiche manuali alla wiki non sono considerate fonte di verità e possono essere sovrascritte.
- Le scritture generate sono atomiche: file temporaneo nella stessa directory e `rename` finale.
- I file temporanei lasciati da sync interrotti vengono ripuliti al bootstrap della wiki.
- I path wiki controllati devono restare dentro la directory `wiki/`; traversal, path assoluti e segmenti `..` sono rifiutati.
- Il sync alla chiusura progetto ha timeout breve, circa 12 secondi. Se non termina, la chiusura prosegue e la wiki resta recuperabile alla riapertura.
- La AI non scrive file della wiki. La wiki viene mantenuta dall'app con export e sync deterministici.

Riferimenti:

- `src/main/wiki/`
- `src/main/projects/session.ts`
- `tests/unit/project-wiki.test.ts`
- `tests/unit/wiki-path-safety.test.ts`
- `tests/unit/wiki-search.test.ts`
- `tests/unit/wiki-chat-context.test.ts`

### 10. AI runtime, timeout, cancellazione e output

- Le richieste AI passano dal main process.
- Le chiamate OpenAI API e Ollama usano timeout configurabile tramite `NOVELIST_CODEX_TIMEOUT_MS`.
- È disponibile cancellazione della richiesta AI attiva.
- Provider fallback configurabile, incluso `none`.
- I prompt di analisi e assistenza seguono la lingua effettiva dell'interfaccia.
- I report di analisi rimuovono offerte finali di follow-up del modello, ad esempio frasi del tipo "If you want, I can..." o "Se vuoi, posso...".
- In caso di errore AI, i flussi principali di scrittura non devono dipendere dalla riuscita della wiki o del provider.

Riferimenti:

- `src/main/codex/client.ts`
- `src/main/services/codex-service.ts`
- `src/renderer/src/AnalysisBoard.tsx`
- `tests/unit/analysis-output.test.ts`
- `tests/unit/codex-client.test.ts`

### 11. Immagini e file progetto

- Le immagini associate vengono copiate in `assets/img/...`.
- Le immagini generate vengono salvate in `assets/generated-images/...`.
- I file importati nel canvas Appunti vengono copiati in `assets/sources/...` e registrati come fonti esterne, separate dal manoscritto.
- L'import Appunti accetta solo estensioni previste (`txt`, `md`, `markdown`, `text`, `log`, `json`, `xml`, `yaml`, `yml`, `csv`, `tsv`, `rtf`, `docx`, `pdf`, `xlsx`, `xls`) e limita la dimensione del file prima della copia.
- L'indicizzazione Appunti è locale e best-effort: il testo estratto viene troncato a una dimensione massima configurata e usato per riassunto/ricerca interna, non per modificare il romanzo.
- Per i PDF senza testo locale sufficiente, l'utente può confermare un OCR tramite OpenAI. In quel caso il PDF viene inviato al provider esterno solo se AI, chiamate API e provider OpenAI sono abilitati nelle impostazioni del progetto; in caso contrario la fonte resta importata ma marcata come indicizzazione parziale o fallita.
- Per CSV/TSV/XLS/XLSX senza testo locale sufficiente, l'utente può confermare l'analisi OpenAI del foglio di calcolo come file input. Anche questa analisi rispetta consenso AI, chiamate API e provider OpenAI, e invia il file solo entro limiti dimensionali configurati.
- La lettura immagini verso renderer è limitata a raster interni ad `assets/` del progetto aperto.
- L'import di immagini associate è validato lato main process prima della copia:
  - sono accettate solo estensioni raster previste (`png`, `jpg`, `jpeg`, `webp`, `gif`, `bmp`);
  - i primi byte del file devono corrispondere alla signature/magic number del formato dichiarato;
  - file con estensione non supportata, estensione falsa o contenuto non immagine vengono rifiutati con errore esplicito.
- Le immagini generate derivano da byte prodotti o scaricati dal provider immagini e sono salvate con estensione controllata.

Riferimenti:

- `src/main/images/generation.ts`
- `src/main/services/external-source-service.ts`
- `src/main/sources/extraction.ts`
- `src/main/projects/asset-paths.ts`
- `src/main/services/image-runtime.ts`
- `tests/unit/image-generation.test.ts`
- `tests/unit/asset-paths.test.ts`

### 12. Menzioni, export e privacy editoriale

- Le menzioni `@personaggio`, `@location` e `#scena` usano identificatori strutturati.
- In lettura/salvataggio il main process normalizza riferimenti e label verso entità canoniche.
- Menzioni malformate o riferite a entità non più esistenti vengono scartate.
- Le menzioni non vengono incluse in:
  - conteggio parole;
  - export DOCX;
  - stampa HTML.
- Questo evita leakage di metadati interni nel manoscritto esportato.
- Le scene possono essere sincronizzate dal contenuto del capitolo, ma `project.db` resta la fonte autoritativa e le entità richiamate sono normalizzate dal main process.

Riferimenti:

- `src/main/chapters/rich-text.ts`
- `src/main/chapters/exporters.ts`
- `src/main/services/chapter-service.ts`
- `src/renderer/src/ChapterEditor.tsx`
- `tests/unit/rich-text.test.ts`
- `tests/unit/chapter-exporters.test.ts`

### 13. Snapshot, revisioni e recovery

- Snapshot manuali e autosave del database.
- Recovery dell'ultimo snapshot disponibile.
- Revisioni applicative per capitoli, scene, personaggi e location, con snapshot JSON e testo indicizzato per consultazione/ripristino.
- Packaging e test ricostruiscono `better-sqlite3` per il runtime corretto, riducendo mismatch ABI tra Node locale ed Electron.
- Il workflow Release scarica gli artifact con `actions/download-artifact` v8: un digest diverso da quello atteso interrompe il workflow, prima della pubblicazione. I checksum SHA-256 distribuiti restano un controllo separato; le build restano non firmate.
- In `.github/workflows/release.yml`, `permissions: {}` disabilita i permessi predefiniti del `GITHUB_TOKEN` del workflow. I job di build macOS e Windows dichiarano solo `contents: read` e il checkout non conserva le credenziali Git (`persist-credentials: false`); il solo job `publish` dichiara `contents: write` per gestire gli asset e la GitHub Release. Il trasferimento degli artifact fra job dello stesso run non richiede un token con permessi di scrittura sul repository.
- Tutte le GitHub Actions di Release sono fissate allo SHA completo del commit corrispondente al tag upstream, indicato nel commento. Gli aggiornamenti devono essere verificati prima del cambio dello SHA. Queste misure riducono la superficie di scrittura e il rischio di tag mutabili, ma non rendono attendibili dipendenze o artifact non verificati.

Riferimenti:

- `src/main/projects/snapshots.ts`
- `src/main/projects/session.ts`
- `src/main/services/revision-service.ts`
- `scripts/rebuild-node-native.mjs`
- `scripts/rebuild-electron-native.mjs`
- `scripts/run-electron-package.mjs`

### 14. Superfici esterne

Endpoint possibili:

- OpenAI Responses API: `https://api.openai.com/v1/responses`
- OpenAI Images API: `https://api.openai.com/v1/images/generations`
- Ollama: `${OLLAMA_HOST}/api/*`, default `http://127.0.0.1:11434`

Variabili ambiente rilevanti:

- `OPENAI_API_KEY`
- `NOVELIST_CODEX_TIMEOUT_MS`
- `NOVELIST_IMAGE_MODEL`
- `NOVELIST_ENABLE_DEVTOOLS`
- `OLLAMA_HOST`

### 15. Limiti residui noti

1. Le build locali non sono firmate o notarizzate.
2. `project.db` non è cifrato a riposo.
3. La wiki è leggibile su disco per scelta progettuale; la privacy è demandata alla sicurezza del filesystem/profilo utente.
4. L'app è single-user locale e non implementa autenticazione o ruoli.
5. Provider esterni possono ricevere testo del progetto solo con consenso, ma la garanzia finale dipende anche dalla configurazione utente e dal provider scelto.
6. Ollama può puntare a host non locali tramite `OLLAMA_HOST`; in quel caso il traffico non è necessariamente locale.
7. Le release non firmate possono generare warning di sistema operativo e non offrono garanzia forte di provenienza.
8. La CSP via `meta` non sostituisce header HTTP completi in eventuali scenari futuri serviti via rete.
9. Electron 45 non supporta macOS 12. Il pin esatto `45.8.2` e l'ignore Dependabot delle major di `electron` tengono il runtime sulla 45 fino a una milestone successiva.
10. Audit npm del 25 dicembre 2026: le due copie `minimatch` 11.0.9 (ESLint e `@eslint/config-array`, [GHSA-3924-r96c-gp9w](https://github.com/advisories/GHSA-3924-r96c-gp9w)) e quella 11.0.10 di `@typescript-eslint/typescript-estree` sono aggiornate entro i range a 11.0.23; `simple-update-notifier` usa ora `semver` 7.8.6 ([GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6)). Restano le copie di sviluppo di packaging `minimatch` 9.0.9 (`@electron/universal`) e 10.2.6 (`app-builder-lib`, [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249), [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4)), oltre a `semver` 7.7.4 di `app-builder-lib` (range `~7.7.3`). Non si forzano major o range incompatibili senza verifica di packaging nativo. `tar` 7.5.23 (high) rimane fuori da questa patch. L'audit completo resta a 7 moderate e 1 high, ma elimina tre nodi vulnerabili; quello `--omit=dev` non segnala vulnerabilita note, senza garanzia di assenza di altri problemi. Nessun aggiornamento runtime.
   Aggiornamento M5 (1 gennaio 2027, candidato 6.3.4): la rilevazione del 25 dicembre è storica. L'audit npm di partenza conta 10 nodi segnalati (3 alti, 7 medi); dopo le tre PR compatibili #43–45 resta a 9; con gli override mirati `tar` 8.2.2, `minimatch` 11.0.31, `semver` 7.8.6 (solo major 7 interessata), `js-yaml` 4.3.3 e `node-gyp` 13.2.0 l'audit completo restituisce zero. `ws` 8.23.4 risolve anche le segnalazioni runtime osservate. `node-gyp` 12 non è compatibile con l'API di `tar` 8: l'aggiornamento di sviluppo richiede Node `^22.22.2 || ^24.15.0 || >=26.0.0` per build da sorgente, non per l'app distribuita. Installazione da lockfile con cache header vuota e rebuild SQLite per Node ed Electron riusciti su macOS; Windows nativo resta da verificare. Test Electron con profili temporanei verificati, chiave OpenAI vuota e progetti sintetici; il download del runtime è serializzato prima dei test concorrenti. Nessuna garanzia di assenza di altri problemi; gli alert specifici di GitHub vanno verificati separatamente. Le major XYFlow e plugin React/Vite restano escluse.
   M6 (2 gennaio 2027): XYFlow 13.0.3 usa changeset nel renderer; nuove transitive @xyflow/system 1.0.1, Zustand 5 e react-compiler-runtime. Nessuna variazione al formato SQLite, IPC, CSP, rete o consensi AI. Vite e plugin React restano al precedente major. Controllare audit, regressioni dei collegamenti e pacchetti prima della distribuzione.
   M7 (2 gennaio 2027): Vite 8.4.6 e plugin React 6.3.1 usano la nuova toolchain Rolldown/Oxc. Non cambiano Electron, le dipendenze runtime, SQLite, IPC, CSP o consensi AI. Verificare che il main ESM continui a caricare le dipendenze native esterne, che il preload CommonJS `index.cjs` sia presente e che il renderer non esponga Node; ripetere sul pacchetto effettivo le prove di progetto, DOCX e Whisper locale con profilo e audio sintetici. Il cambio di compilatore non costituisce da solo una garanzia di sicurezza.
11. `setStoredCodexApiKey` scrive ancora il file cifrato in modo diretto. La riscrittura atomica vale solo per la rotazione in lettura.

### 16. Verifiche consigliate prima di release

- `npm run lint`
- `npm run typecheck`
- `npm test`
- `npm run test:e2e`
- `npm run test:e2e:electron`
- `npm run test:smoke:electron`
- `npm run pack`
- `npm run release:checksums`

Per modifiche UI o Electron reali, verificare anche visivamente l'app pacchettizzata o l'ambiente Electron reale.

---

## English

This document summarizes the security measures implemented in The Novelist and the known residual limits. The application is a local desktop app: it has no proprietary remote backend, but it can communicate with external AI providers if the user enables them.

### 1. Operating Model

- Electron 45.8.2 desktop app (exact pin, not `^`) with separate `main`, `preload`, and `renderer` processes. Electron 40 is no longer used: it has been unsupported since 1 July 2026.
- Each project lives in a local folder with:
  - `project.db`: main SQLite database;
  - `assets/`: images, exports, attachments, and imported external sources;
  - `.snapshots/`: database snapshots for recovery;
  - `wiki/`: local Markdown memory derived from the database.
- `project.db` remains the source of truth. The wiki is a derived, app-managed, regenerable artifact.
- Supported AI providers:
  - `OpenAI API`;
  - `Ollama`.
- The interface is bilingual Italian/English; localization does not automatically translate author content.

### 2. Electron Isolation

- The renderer runs with `sandbox: true`.
- `contextIsolation: true`.
- `nodeIntegration: false`.
- The renderer does not receive direct access to Node.js, the filesystem, or raw IPC.
- Privileged APIs are exposed only through `window.novelistApi` in preload.
- Unexpected navigation and popups are blocked in the main process.
- Print and reading windows use controlled surfaces and app-generated content.

References:

- `src/main/index.ts`
- `src/preload/index.ts`
- `src/shared/ipc-channels.ts`
- `src/main/chapters/exporters.ts`

### 3. Content Security Policy

- The main renderer uses an explicit CSP in `src/renderer/index.html`.
- `script-src` is limited to `self`.
- `object-src` is blocked.
- `connect-src` is limited to `self` and local development endpoints (`localhost`/`127.0.0.1`).
- `img-src` allows local sources, `data:`, `blob:`, and `file:`, matching the local asset model.
- Print views do not execute scripts and limit resources to local content or data URLs where needed.

Known limit: the renderer CSP is set through a `meta` tag; directives such as `frame-ancestors` would require HTTP headers if an HTTP delivery model is introduced in the future.

### 4. Validated IPC

- IPC channels are centralized in `src/shared/ipc-channels.ts`.
- Handlers are registered through the `src/main/ipc/` layer.
- Incoming and outgoing payloads are validated with `zod`.
- Preload exposes specific functions, not generic `ipcRenderer`.
- IPC channel groups are covered by dedicated tests.

References:

- `src/main/ipc/`
- `src/preload/index.ts`
- `src/shared/ipc-channels.ts`
- `tests/unit/ipc.test.ts`
- `tests/unit/ipc-channel-groups.test.ts`

### 5. Project Ownership

- Operations on nodes, scenes, timeline, revisions, connections, characters, locations, links, and images verify that involved IDs belong to the open project.
- This prevents cross-project links or manipulation.
- Automatic `@` reference linking uses only cards from the open project and skips non-unique names or locations.
- Images read by the renderer must belong to assets of the open project.
- Revision restore accepts only snapshots belonging to the open project and creates a revision of the current state before overwriting the entity.

References:

- `src/main/services/`
- `src/main/ipc/handlers/`
- `tests/unit/entity-services.test.ts`
- `tests/unit/ipc.test.ts`

### 6. Persistence and Database

- SQLite is accessible only from the main process.
- Repositories use prepared statements, avoiding SQL string concatenation with user input.
- `foreign_keys = ON`.
- Versioned migrations live in `src/main/persistence/migrations.ts`.
- `UNIQUE`, `CHECK`, and `ON DELETE CASCADE` constraints preserve relational consistency.
- Scenes, timeline, revisions, goals, writing sessions, and AI settings are tied to the project through foreign keys or application-level ownership checks.

References:

- `src/main/persistence/database.ts`
- `src/main/persistence/repository.ts`
- `src/main/persistence/repositories/`
- `src/main/persistence/migrations.ts`
- `tests/unit/migrations.test.ts`
- `tests/unit/repository.test.ts`

### 7. API Key Handling

- The API key is never returned in plaintext to the renderer: IPC responses expose `apiKey: null`.
- When available, Electron `safeStorage` encrypts the key in a file under `app.getPath('userData')`. As of 45.4.1 the app uses the async APIs `isAsyncEncryptionAvailable`, `encryptStringAsync`, and `decryptStringAsync`. The synchronous variants are deprecated and will be removed in Electron 46. When decryption sets `shouldReEncrypt`, the new ciphertext replaces the file atomically (a temporary file in the same directory, then `rename`). If that rewrite fails, the error is logged and the already-decrypted value is still returned.
- If `safeStorage` is unavailable, saving new keys is rejected with an explicit error.
- `OPENAI_API_KEY` is supported as a runtime environment variable.
- Stored keys can be removed.
- Legacy database keys can be migrated to secure storage when available.

References:

- `src/main/security/secure-settings.ts`
- `src/main/services/codex-runtime.ts`
- `src/main/ipc/handlers/codex.ts`

### 8. AI Consents

- Text AI features require the general `enabled` consent.
- External API calls require `allowApiCalls`.
- In-app image generation requires:
  - enabled AI consent;
  - `openai_api` provider;
  - external API calls enabled;
  - available API key.
- Project memory is attached to chat only if:
  - the general AI consent is enabled;
  - and, when provider or fallback may leave the computer, `allowExternalMemorySharing` is enabled.
- If `allowExternalMemorySharing` is disabled, chat can continue to work, but without attaching the wiki to external providers.
- AI settings are saved per project. Autosave, language, and interface theme preferences are global user preferences.
- OpenAI dictation requires `transcriptionEnabled`, `enabled`, `allowApiCalls`, and separate `transcriptionAllowRemoteAudio` consent. Without a key, a configured Whisper fallback takes the turn before connecting; without fallback, the app reports an error. Local Whisper requires only `transcriptionEnabled` and an installed binary/model: main does not resolve the key or create an OpenAI connection. The text provider may remain Ollama. The explicit OpenAI → Whisper fallback does not send additional remote audio.
- The renderer requests microphone access only after a user action. Electron permissions are restricted to audio in the main window. The renderer sends limited, validated PCM16 chunks to main over IPC. Main limits duration, size, and timeouts and buffers only the current turn for fallback. The key never reaches the renderer. Whisper converts audio to a temporary WAV in a private directory, launches `whisper-cli` without a shell and with a reduced environment, then removes the files. The app does not log audio, previews, or transcripts; only inserted final text enters the document.
- Binary and model paths are saved in the project: opening a project does not run the binary, but explicitly starting local dictation executes the configured `whisper-cli`. Use a binary verified from a trusted source and review paths after importing someone else's project. The optional `scripts/install-whisper-model.mjs` downloads the official tiny model only on command and verifies SHA-1 before installation; the app never downloads models automatically. The whisper.cpp engine is MIT licensed and not included in the app package.
- Errors and cancellation do not insert text. Both OpenAI models were verified with the real API and synthetic Italian speech in C1. In C2, whisper.cpp v1.9.4 and the multilingual tiny model were verified with synthetic speech on macOS through the adapter and Electron IPC. The project owner confirmed dictation and fallback on macOS. On 14 December 2026, they also confirmed OpenAI and local Whisper dictation with a physical microphone in the installed 6.3.2 app on Windows 11. Plan item P1 lists the Windows scenarios still to document, including automatic fallback and testing the portable build.
- The Dashboard traffic lights for memory, AI, and fallback only read local state already available in the renderer (`wikiStatus` and AI settings) and do not introduce new network probes or new content sharing.

References:

- `src/main/persistence/repositories/codex-repository.ts`
- `src/main/services/codex-runtime.ts`
- `src/main/codex/client.ts`
- `src/renderer/src/features/ai/ai-settings.ts`
- `src/renderer/src/features/settings/app-preferences.ts`

### 9. Project Memory and Local Wiki

- Each project can have a local `wiki/` directory.
- The wiki is derived from `project.db`: it does not replace the database and does not become authoritative.
- Deterministic-first sources are exported to `wiki/sources/`.
- Sources include chapters, scenes, timeline, plots, characters, locations, and AI chat.
- Local search in the Memory tab reads local Markdown and does not require external providers.
- App-managed pages (`AGENTS.md`, `index.md`, `log.md`, and `sources/`) can be rewritten or updated by sync.
- Manual wiki edits are not treated as the source of truth and can be overwritten.
- Generated writes are atomic: temporary file in the same directory followed by final `rename`.
- Temporary files left by interrupted syncs are cleaned during wiki bootstrap.
- Checked wiki paths must stay inside the `wiki/` directory; traversal, absolute paths, and `..` segments are rejected.
- Project-close sync has a short timeout, around 12 seconds. If it does not finish, closing continues and the wiki remains recoverable on next launch.
- AI does not write wiki files. The app maintains the wiki through deterministic exports and sync.

References:

- `src/main/wiki/`
- `src/main/projects/session.ts`
- `tests/unit/project-wiki.test.ts`
- `tests/unit/wiki-path-safety.test.ts`
- `tests/unit/wiki-search.test.ts`
- `tests/unit/wiki-chat-context.test.ts`

### 10. AI Runtime, Timeout, Cancellation, and Output

- AI requests pass through the main process.
- OpenAI API and Ollama calls use a timeout configurable through `NOVELIST_CODEX_TIMEOUT_MS`.
- Active AI requests can be cancelled.
- Fallback provider is configurable, including `none`.
- Analysis and assistance prompts follow the effective interface language.
- Analysis reports remove final model follow-up offers, such as "If you want, I can..." or "Se vuoi, posso...".
- On AI errors, core writing flows should not depend on the success of the wiki or provider.

References:

- `src/main/codex/client.ts`
- `src/main/services/codex-service.ts`
- `src/renderer/src/AnalysisBoard.tsx`
- `tests/unit/analysis-output.test.ts`
- `tests/unit/codex-client.test.ts`

### 11. Images and Project Files

- Associated images are copied to `assets/img/...`.
- Generated images are saved to `assets/generated-images/...`.
- Files imported into the Notes canvas are copied to `assets/sources/...` and recorded as external sources, separate from the manuscript.
- Notes import accepts only expected extensions (`txt`, `md`, `markdown`, `text`, `log`, `json`, `xml`, `yaml`, `yml`, `csv`, `tsv`, `rtf`, `docx`, `pdf`, `xlsx`, `xls`) and limits file size before copy.
- Notes indexing is local and best-effort: extracted text is truncated to a configured maximum and used for summaries/internal search, not to modify the novel.
- For PDFs without enough locally readable text, the user can confirm OCR through OpenAI. In that case the PDF is sent to the external provider only if AI, API calls, and the OpenAI provider are enabled in the project settings; otherwise the source stays imported but is marked as partially indexed or failed.
- For CSV/TSV/XLS/XLSX files without enough locally readable text, the user can confirm OpenAI analysis of the spreadsheet as a file input. This analysis also respects AI consent, API calls, and the OpenAI provider, and sends the file only within configured size limits.
- Image reads toward the renderer are limited to raster files inside the open project's `assets/`.
- Associated image import is validated in the main process before copy:
  - only expected raster extensions are accepted (`png`, `jpg`, `jpeg`, `webp`, `gif`, `bmp`);
  - first bytes must match the signature/magic number of the declared format;
  - unsupported extension, fake extension, or non-image content is rejected with an explicit error.
- Generated images come from bytes produced or downloaded from the image provider and are saved with a controlled extension.

References:

- `src/main/images/generation.ts`
- `src/main/services/external-source-service.ts`
- `src/main/sources/extraction.ts`
- `src/main/projects/asset-paths.ts`
- `src/main/services/image-runtime.ts`
- `tests/unit/image-generation.test.ts`
- `tests/unit/asset-paths.test.ts`

### 12. Mentions, Export, and Editorial Privacy

- `@character`, `@location`, and `#scene` mentions use structured identifiers.
- On read/save, the main process normalizes references and labels to canonical entities.
- Malformed mentions or mentions pointing to deleted entities are dropped.
- Mentions are not included in:
  - word count;
  - DOCX export;
  - HTML print.
- This avoids leaking internal metadata into exported manuscripts.
- Scenes can be synchronized from chapter content, but `project.db` remains authoritative and referenced entities are normalized by the main process.

References:

- `src/main/chapters/rich-text.ts`
- `src/main/chapters/exporters.ts`
- `src/main/services/chapter-service.ts`
- `src/renderer/src/ChapterEditor.tsx`
- `tests/unit/rich-text.test.ts`
- `tests/unit/chapter-exporters.test.ts`

### 13. Snapshots, Revisions, and Recovery

- Manual and autosave database snapshots.
- Recovery of the latest available snapshot.
- Application revisions for chapters, scenes, characters, and locations, with JSON snapshots and indexed text for review/restore.
- Packaging and tests rebuild `better-sqlite3` for the correct runtime, reducing ABI mismatch between local Node and Electron.
- The Release workflow downloads artifacts with `actions/download-artifact` v8: a digest mismatch stops the workflow before publication. Distributed SHA-256 checksums remain a separate check; builds remain unsigned.
- In `.github/workflows/release.yml`, `permissions: {}` disables default workflow `GITHUB_TOKEN` permissions. macOS and Windows build jobs declare only `contents: read` and checkout does not persist Git credentials (`persist-credentials: false`); only the `publish` job declares `contents: write` to manage assets and the GitHub Release. Transferring artifacts between jobs of the same run requires no token with write access to the repository.
- All Release GitHub Actions are pinned to the full commit SHA corresponding to the upstream tag, recorded in a comment. Updates must be reviewed before changing the SHA. These measures reduce write access and mutable-tag risk, but do not establish trust in unverified dependencies or artifacts.

References:

- `src/main/projects/snapshots.ts`
- `src/main/projects/session.ts`
- `src/main/services/revision-service.ts`
- `scripts/rebuild-node-native.mjs`
- `scripts/rebuild-electron-native.mjs`
- `scripts/run-electron-package.mjs`

### 14. External Surfaces

Possible endpoints:

- OpenAI Responses API: `https://api.openai.com/v1/responses`
- OpenAI Images API: `https://api.openai.com/v1/images/generations`
- Ollama: `${OLLAMA_HOST}/api/*`, default `http://127.0.0.1:11434`

Relevant environment variables:

- `OPENAI_API_KEY`
- `NOVELIST_CODEX_TIMEOUT_MS`
- `NOVELIST_IMAGE_MODEL`
- `NOVELIST_ENABLE_DEVTOOLS`
- `OLLAMA_HOST`

### 15. Known Residual Limits

1. Local builds are not signed or notarized.
2. `project.db` is not encrypted at rest.
3. The wiki is readable on disk by design; privacy depends on filesystem/user-profile security.
4. The app is local single-user software and does not implement authentication or roles.
5. External providers can receive project text only with consent, but the final guarantee also depends on user configuration and the selected provider.
6. Ollama can point to non-local hosts through `OLLAMA_HOST`; in that case traffic is not necessarily local.
7. Unsigned releases can trigger operating-system warnings and do not provide a strong provenance guarantee.
8. CSP through `meta` does not replace full HTTP headers in possible future network-served scenarios.
9. Electron 45 does not support macOS 12. The exact `45.8.2` pin and Dependabot's ignore of `electron` majors keep the runtime on 45 until a later milestone.
10. npm audit on 25 December 2026: the two `minimatch` 11.0.9 copies (ESLint and `@eslint/config-array`, [GHSA-3924-r96c-gp9w](https://github.com/advisories/GHSA-3924-r96c-gp9w)) and the `@typescript-eslint/typescript-estree` 11.0.10 copy are updated in range to 11.0.23; `simple-update-notifier` now uses `semver` 7.8.6 ([GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6)). Remaining packaging development copies are `minimatch` 9.0.9 (`@electron/universal`) and 10.2.6 (`app-builder-lib`, [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249), [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4)), plus `app-builder-lib`'s `semver` 7.7.4 (range `~7.7.3`). Incompatible major/range overrides are avoided without native packaging verification. `tar` 7.5.23 (high) remains outside this patch. The full audit still reports 7 moderate and 1 high but removes three vulnerable nodes; `--omit=dev` reports no known vulnerabilities, not a guarantee of absence of other issues. No runtime updates.
   M5 update (1 January 2027, candidate 6.3.4): the 25 December findings are historical. The baseline npm audit reports 10 affected dependency nodes (3 high, 7 moderate); the three compatible PRs #43–45 reduce this to 9; targeted overrides `tar` 8.2.2, `minimatch` 11.0.31, `semver` 7.8.6 (affected major 7 only), `js-yaml` 4.3.3, and `node-gyp` 13.2.0 result in a full audit of zero. `ws` 8.23.4 also resolves the observed runtime advisories. `node-gyp` 12 is incompatible with the `tar` 8 API: the build-tool update requires Node `^22.22.2 || ^24.15.0 || >=26.0.0` for source builds, not for the distributed app. A lockfile install with an empty header cache and SQLite rebuilds for Node and Electron succeeded on macOS; native Windows remains to be verified. Electron tests use verified temporary profiles, an empty OpenAI key and synthetic projects; runtime download is serialized before concurrent tests. This is not a guarantee of absence of other issues; GitHub-specific alerts require separate verification. The XYFlow and React/Vite plugin majors remain excluded.
   M6 (2 January 2027): XYFlow 13.0.3 uses changesets in the renderer; new transitive versions include @xyflow/system 1.0.1, Zustand 5 and react-compiler-runtime. SQLite format, IPC, CSP, network and AI consent boundaries are unchanged. Vite and React plugin majors remain unchanged. Verify audit, connection regressions and package integrity before distribution.
   M7 (2 January 2027): Vite 8.4.6 and React plugin 6.3.1 use the new Rolldown/Oxc toolchain. Electron, runtime dependencies, SQLite, IPC, CSP and AI consent boundaries are unchanged. Verify that the ESM main still loads external native dependencies, the CommonJS `index.cjs` preload is present and the renderer does not expose Node; repeat project, DOCX and local Whisper tests on the actual package using isolated profiles and synthetic audio. A compiler change is not in itself a security guarantee.
11. `setStoredCodexApiKey` still writes the ciphertext directly. The atomic rewrite applies only to rotation during a read.

### 16. Recommended Release Checks

- `npm run lint`
- `npm run typecheck`
- `npm test`
- `npm run test:e2e`
- `npm run test:e2e:electron`
- `npm run test:smoke:electron`
- `npm run pack`
- `npm run release:checksums`

For real UI or Electron changes, also visually verify the packaged app or the real Electron environment.
