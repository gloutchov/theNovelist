# Piano di sviluppo: dettatura negli editor

Il 14 dicembre 2026 il progettista ha approvato il rilascio della patch `v6.3.3`. Per C4, pubblicata come [GitHub Release `v6.3.2`](https://github.com/gloutchov/theNovelist/releases/tag/v6.3.2), ha completato la prova Windows 11 e confermato la dettatura con microfono fisico nell'app installata. La voce P1 registra l'esito e le verifiche di dettatura ancora da documentare.

C1 e stata pubblicata come tag `v6.1.0`. C2, C3 e la patch 6.3.1 sono state pubblicate come tag e GitHub Release `v6.2.0`, `v6.3.0` e `v6.3.1`.

## Regole di esecuzione

- `C1` e `C2` registrano le milestone accettate e rilasciate. Dopo la checklist di chiusura, rinomina una voce `M` completata in `C`, mantenendo il numero. Eventuali idee future vanno in voci `P1`, `P2`, ecc. e non si eseguono senza riclassificazione esplicita del progettista.
- Ciascuna milestone parte da `main` aggiornato su un branch dedicato, cambia la versione sorgente e prevede un tag `vX.Y.Z`. Non riutilizzare o spostare tag esistenti.
- Al completamento di **ogni** milestone, presentare al progettista diff, risultati dei test, documentazione, versione/tag e costo previsto della CI. **Fermarsi prima di commit, merge, creazione del tag, push e rimozione del branch**; eseguire questi passaggi solo dopo avallo esplicito. L'approvazione di questo piano non autorizza automaticamente tali operazioni future.
- Eseguire localmente le verifiche applicabili prima di ogni push. Evitare push intermedi e workflow manuali non necessari. Le verifiche multipiattaforma restano obbligatorie quando microfono, motore locale o packaging non possono essere validati in modo affidabile su una sola piattaforma.

## Situazione tecnica e scelte iniziali

- Capitoli e scene usano gia lo stesso componente TipTap, `ChapterEditor.tsx`. La dettatura dovra riusare un unico controllo e una sola logica di inserimento nei due contesti.
- Le impostazioni AI attuali sono legate al progetto: `provider` e `fallbackProvider` gestiscono l'assistenza testuale con OpenAI API e Ollama; `apiImageModel` configura il modello immagini OpenAI. Ollama non e attualmente un provider di trascrizione e le immagini non hanno un fallback Ollama. La dettatura richiede impostazioni distinte per provider primario, modello remoto, modello locale e fallback.
- La [guida OpenAI Realtime transcription](https://developers.openai.com/api/docs/guides/realtime-transcription) consiglia `gpt-live-transcribe` per audio live dal microfono. Anche [`gpt-realtime-whisper`](https://developers.openai.com/api/docs/models/gpt-realtime-whisper) e un modello Realtime remoto; `gpt-transcribe` e un'opzione diversa per turni confermati. Il menu deve offrire almeno due modelli remoti verificati. Nessuno di questi equivale al fallback Whisper offline.
- [Whisper open source](https://github.com/openai/whisper) puo funzionare sul computer dell'utente. [`whisper.cpp`](https://github.com/ggml-org/whisper.cpp) e il candidato per l'integrazione locale Windows/macOS; motore, modello e distribuzione vanno validati prima di fissare le dipendenze. Il modello API `whisper-1` non e il fallback offline ed e [deprecato](https://developers.openai.com/api/docs/deprecations).
- Esperienza proposta: trascrizione parziale in anteprima, inserimento del solo testo finale nel punto del cursore con un'azione annullabile, senza tradurre la lingua dell'autore. Il testo gia presente non deve cambiare se registrazione o trascrizione falliscono.
- Nessun audio parte verso OpenAI senza avvio esplicito della dettatura, consenso remoto dedicato, `enabled`, `allowApiCalls` e chiave valida. L'audio non usa la memoria del progetto; `allowExternalMemorySharing` resta un consenso separato. Nessun audio o testo trascritto nei log.

## Decisioni e verifiche iniziali

1. M1 usa anteprima live e inserimento del solo testo finale dopo **Termina e inserisci**. **Annulla** o chiusura dell'editor elimina il turno senza inserimento. Non e prevista pausa in M1: un nuovo turno richiede un nuovo avvio.
2. Il menu C1 offre `gpt-live-transcribe` e `gpt-realtime-whisper`, documentati come modelli Realtime remoti. `gpt-transcribe` resta escluso perche usa un flusso a turno confermato diverso. Entrambi i modelli hanno prodotto un testo finale coerente con una breve frase sintetica italiana tramite l'API reale e la chiave gia salvata. Alla chiusura di C1 restavano da verificare microfono fisico, inglese, latenza e accuratezza in uso reale e disponibilita su Windows.
3. Le impostazioni sono per progetto, distinte da provider testuale e immagini: attivazione e consenso audio remoto dedicato inizialmente disattivati, lingua `auto/it/en`, primario OpenAI, fallback `nessuno`. La chiave protetta esistente viene riusata; `enabled` e `allowApiCalls` restano prerequisiti.
4. M2 usa `whisper.cpp` v1.9.4 tramite `whisper-cli` esterno e modello GGML multilingue. Il pacchetto dell'app non incorpora binario o modello: l'utente indica percorsi assoluti nelle impostazioni. Uno script opzionale scarica il modello tiny (circa 75 MiB) da Hugging Face con SHA-1 verificato. L'adapter usa la CPU per evitare un crash Metal osservato nel test macOS. Alla chiusura di C2 restava da provare il microfono fisico su Windows.
5. Il fallback locale elabora un turno remoto fallito solo se l'audio e ancora disponibile entro limiti in memoria e senza duplicare il testo. La modalita locale non attiva mai un invio remoto implicito.

## C1 - Dettatura OpenAI negli editor

- **Stato:** implementazione accettata dal progettista; prove API reali dei due modelli superate su macOS con audio sintetico. Microfono fisico e Windows non verificati in questa milestone.
- **Branch:** `milestone/6.1.0-openai-dictation`.
- **Versione/tag:** `6.0.5` → `6.1.0` (`+0.1.0`), tag `v6.1.0` autorizzato dopo merge e verifiche.
- **Obiettivo:** dettare testo con OpenAI in capitoli e scene, con modello selezionabile e flusso completo di consenso, registrazione, anteprima e inserimento. Il fallback resta `nessuno` finche M2 non e completata.

Attivita principali:

- Registrare le decisioni iniziali sopra e la baseline aggiornata delle API ufficiali.
- Aggiungere configurazione validata e persistita per dettatura, separata dai modelli di testo e immagine: abilitazione, provider remoto, modello, lingua `auto/it/en`, limiti, timeout e consenso audio remoto. Conservare la chiave API nello storage protetto esistente.
- Implementare acquisizione microfono su richiesta, permessi Electron/macOS/Windows, stati `inattiva`, `permesso`, `registrazione`, `trascrizione`, `completata`, `annullata`, `errore`, e rilascio delle risorse a stop/chiusura editor.
- Instradare l'audio dal renderer al main process tramite IPC validato. Il main gestisce la sessione OpenAI Realtime e i segreti; imporre limiti di durata, dimensione e frequenza dei chunk, timeout e cancellazione.
- Offrire nel menu almeno `gpt-live-transcribe` e `gpt-realtime-whisper` dopo prove reali di entrambi; aggiungere `gpt-transcribe` solo se il modo a turno e implementato e verificato. Rendere chiara la differenza tra testo parziale e finale.
- Integrare un controllo condiviso nei due editor: anteprima del parlato, lingua configurabile, stop/annulla e inserimento del testo finale nella selezione/cursore TipTap con undo/redo e autosave coerenti.
- Aggiungere testi italiano/inglese e documentare permessi, dati inviati, costi e risoluzione dei problemi.
- Separare il push del tag dalla pubblicazione automatica modificando il workflow `Release` in modo che la build multipiattaforma parta solo su avvio manuale approvato. Il workflow attuale parte su ogni push di tag `v*`: verificare questa modifica prima del primo tag della milestone.

Criteri di accettazione:

- Capitolo e scena presentano lo stesso flusso; il testo finale entra una sola volta nella posizione prevista ed e annullabile. Chiusura editor, cambio scena, timeout, permesso negato o risposta invalida non alterano il testo preesistente.
- La dettatura parte solo per iniziativa dell'utente; audio remoto bloccato senza consenso e impostazioni AI necessarie. Nessuna chiave API arriva al renderer; audio e anteprime non sono salvati in log, crash report o file progetto. Solo il testo finale inserito dall'utente entra nel documento.
- Almeno due modelli remoti sono selezionabili e corrispondono a modi realmente implementati e verificati; se cio non e possibile, rivalutare la milestone con il progettista prima di dichiararla completata. Impostazioni invalide o modelli non disponibili producono un errore chiaro.
- UI e manuali sono completi in italiano e inglese; controlli leggibili nei temi chiaro/scuro e su layout desktop/mobile.

Test e verifiche:

- Unit test per macchina a stati, configurazione/consensi, limiti, cancellazione e inserimento TipTap con undo/redo.
- Integration test IPC con provider e microfono finti; test negativi per chunk malformati o eccessivi e assenza di log sensibili.
- `npm run lint`, `npm run typecheck`, `npm run test`, `npm run test:e2e`, `npm run test:e2e:electron`, `npm run build` e smoke test dell'app pacchettizzata. Verifica manuale del microfono su macOS e Windows o test multipiattaforma mirato se una piattaforma non e disponibile localmente.
- Verificare in locale la modifica del workflow; usare CI GitHub solo per il controllo che non puo essere sostituito localmente e dopo un push approvato.

Documentazione da aggiornare: `README.md`, `ISTRUZIONI.md`, `INSTRUCTIONS.md`, `SECURITY_MODEL.md`, `MAPS.md`, `PLAN.md`, `AGENTS.md` se cambiano regole, e note sul workflow di release.

Decisione release: il tag `v6.1.0` e autorizzato; la GitHub Release intermedia non e automatica e non e inclusa nell'avallo a commit, merge, tag, push e rimozione del branch. Il workflow `Release` resta manuale.

Verifica locale del 26 settembre 2026: `typecheck`, `lint` (solo warning preesistenti), 111 unit test, 41 test e2e browser, 3 test e2e Electron e build passano. Il pacchetto macOS arm64 e stato creato, avviato, verificato con `codesign` e controllato per le descrizioni localizzate del permesso microfono quando l'output e in `/private/tmp`. `npm run pack` nella cartella del progetto si ferma invece su attributi Finder/FileProvider durante `codesign`; non e un errore di compilazione dell'app. La cross-build Windows x64 locale non puo completarsi perche il download del runtime Electron da GitHub e bloccato dal DNS dell'ambiente. Nessuna CI GitHub e stata usata prima dell'avallo al push.

Verifica API reale del 26 settembre 2026: aperta soltanto una copia temporanea del progetto di test dell'utente nella build macOS pacchettizzata. La chiave gia protetta dall'app e risultata disponibile senza leggerla o copiarla. Una frase sintetica italiana di circa 3,5 secondi ha prodotto testo finale con parole attese sia con `gpt-live-transcribe` sia con `gpt-realtime-whisper`. Anche il pulsante dell'editor capitolo ha inserito una sola volta il testo finale tramite API reale e flusso audio sintetico. Il permesso macOS per il microfono fisico risulta ancora `not-determined`; quella prova richiedera un consenso di sistema. Restano la prova del microfono fisico e la verifica su Windows. La copia temporanea e stata eliminata dopo i test; nessuna trascrizione o chiave e stata stampata nei log di verifica.

Identita per il gate Git: account GitHub autenticato `gloutchov`, tag `v6.1.0` assente in locale e su `origin` prima dell'integrazione. Il progettista ha scelto `Gloutchov <48152702+gloutchov@users.noreply.github.com>` (indirizzo aggiornato il 30/11/2026) per commit, merge e tag, coerente con `AGENTS.md` e con l'ultima release `v6.0.5`.

## C2 - Whisper offline e fallback selezionabile

- **Stato:** implementazione accettata e release multipiattaforma pubblicata. La prova del microfono fisico su Windows era stata rinviata a P1.
- **Branch:** `milestone/6.2.0-whisper-fallback`, integrato in `main`.
- **Versione/tag:** `6.1.0` → `6.2.0` (`+0.1.0`), tag e release `v6.2.0` pubblicati.
- **Obiettivo:** completare la dettatura con modalita solo locale e fallback automatico OpenAI → Whisper locale selezionabile, funzionanti su macOS e Windows.

Attivita principali:

- Implementare un adapter per il motore Whisper locale scelto, isolato dal renderer e dal provider OpenAI, con gestione del modello multilingue selezionato, stato di installazione, cancellazione, timeout e pulizia di eventuali file temporanei.
- Aggiungere al menu provider primario `OpenAI` o `Whisper locale`, modello remoto e modello locale, fallback `nessuno` o `Whisper locale` quando il primario e OpenAI. Bloccare combinazioni uguali, non disponibili o capaci di inviare audio remoto senza consenso.
- Bufferizzare solo il turno audio necessario e con limite; se OpenAI fallisce, ritrascriverlo localmente una sola volta, mostrare il passaggio di provider e inserire un solo testo finale. Se Whisper non e pronto, lasciare il testo esistente intatto e spiegare come attivarlo.
- Verificare il funzionamento offline reale, anche con rete scollegata, e impedire che una sessione locale apra connessioni OpenAI. Ollama resta indipendente dalla trascrizione.
- Integrare binario/modello o download opzionale verificato secondo la decisione registrata, con percorsi confinati alle directory applicative, licenze, checksum e aggiornamenti documentati.
- Rifinire accessibilita, ergonomia, inserimento in presenza di selezioni, auto-save e comportamento con pause, nomi propri e frasi lunghe.

Criteri di accettazione:

- La dettatura locale produce testo in capitoli e scene senza rete. Il fallback configurato si attiva solo nei casi documentati, e l'utente vede quale provider ha prodotto il testo.
- Nessun audio passa a OpenAI in modalita locale; nessun fallback remoto implicito. Errori, annullamento e chiusura editor non lasciano processi o file audio residui e non duplicano testo.
- Installazione e funzionamento sono verificati negli artifact macOS/Windows; requisiti hardware, dimensione del modello, licenze e comportamento offline sono documentati.

Test e verifiche:

- Unit/integration test per scelta provider, fallback, deduplicazione, limiti, errori, cleanup, preferenze migrate e assenza di rete remota nella modalita locale.
- E2E browser con provider e microfono simulati; E2E Electron e prove manuali con microfono reale su macOS e Windows, incluso offline e un errore OpenAI durante un turno.
- `npm run lint`, `npm run typecheck`, `npm run test`, `npm run test:e2e`, `npm run test:e2e:electron`, `npm run build`, `npm run pack` e smoke test degli artifact reali. Ricostruire i moduli nativi per Electron/Node se l'adapter ne aggiunge e ripristinare il target Node dopo i test Electron.
- Un solo ciclo CI/packaging multipiattaforma dopo i controlli locali e l'avallo al push, con verifica dei risultati e degli SHA-256 prima della release.

Documentazione da aggiornare: `README.md`, `ISTRUZIONI.md`, `INSTRUCTIONS.md`, `SECURITY_MODEL.md`, `MAPS.md`, `PLAN.md`, `AGENTS.md` se cambiano regole, licenze dei componenti locali e istruzioni di packaging.

Decisione release: il progettista ha autorizzato commit, merge, tag, push, release per macOS e Windows e rimozione del branch. Il workflow `Release` e stato avviato una volta sul tag `v6.2.0` dopo la CI verde; la GitHub Release e pubblicata.

Verifiche C2 del 26 settembre 2026: typecheck, lint (solo 22 warning preesistenti), 118 test unitari, 45 e2e browser e 5 e2e Electron passano in locale. Altri 2 smoke test unitari con `whisper-cli` Homebrew v1.9.4 e modello tiny multilingue verificato passano, compresa la cancellazione senza WAV residui. Un turno reale con audio sintetico italiano passa tramite adapter, IPC e app macOS pacchettizzata senza chiave o consenso remoto. Il progettista riferisce una prova manuale positiva della dettatura e del fallback sul proprio Mac. Il download opzionale del modello ha verificato il checksum ufficiale. `npm run pack` nella cartella sincronizzata resta impedito dagli attributi Finder/FileProvider durante `codesign`; una copia temporanea pulita produce invece un'app macOS arm64 valida. La landing bilingue e stata aggiornata con screenshot reali dell'editor e verificata su desktop e mobile; GitHub Pages ha pubblicato la pagina. La CI su `main` e verde. Il workflow Release ha costruito macOS arm64 e Windows x64 e pubblicato nove asset con SHA-256 corrispondenti ai digest GitHub. La prova del microfono fisico su Windows resta aperta ed e stata accettata come limite noto del rilascio.

## C3 - Electron 45.4.1

- **Stato:** chiusa. PR #18 integrata in `main`. Tag `milestone/C3` e `v6.3.0` pubblicati su `b3303534`. GitHub Release `v6.3.0` pubblicata.
- **Branch:** `milestone/3-electron-45-4-1`, da `main` `871bbf2`.
- **Versione/tag:** `6.2.0` → `6.3.0` (`+0.1.0`). Tag `v6.3.0` e `milestone/C3` pubblicati su `b3303534`. GitHub Release `v6.3.0` pubblicata.
- **Obiettivo:** sostituire Electron 40, fuori supporto dal 1 luglio 2026, con il pin esatto `45.4.1`, assorbendo la PR di sicurezza Dependabot #14. Le PR #15, #16 e #17 non restano nel lockfile: i pacchetti non sono piu dipendenze dopo questo aggiornamento.

Attivita principali:

- Fissare `electron` a `45.4.1` senza `^` o `~`, aggiornare il lockfile e le dipendenze di sicurezza del gruppo #14 (`zod`, `vite`, `vitest`, `electron-builder`, `electron-vite` e transitive elencate nella PR). Non assorbire la major di `eslint` 9 → 10.
- Portare `better-sqlite3` da `12.6.2` a `13.2.0`: la serie 12 non compila contro il V8 di Electron 45 (`GetPrototypeV2` e `External::Value`).
- Passare `safeStorage` alle API asincrone, deprecate in forma sincrona dalla 45 e rimosse nella 46. Se la rotazione chiede `shouldReEncrypt`, la riscrittura della chiave e atomica (file temporaneo e `rename`). `setStoredCodexApiKey` resta una scrittura diretta: limite residuo, non modificato.
- Verificare le breaking change Electron 41-45: il preload sandboxed non usa `Buffer`, `setImmediate` o `require` di `events`/`timers`/`url`; non ci sono protocolli custom, `clearStorageData({ quotas })` o cattura schermo.

Criteri di accettazione:

- `package.json` e il lockfile risolvono Electron `45.4.1` esatto.
- Le versioni del gruppo di sicurezza #14 sono presenti, o il pacchetto non e piu nel lockfile.
- Lint, typecheck, unit, e2e browser, e2e Electron, build e smoke del pacchetto locale passano, oppure l'omissione e motivata.
- Documentazione IT/EN allineata: versione sorgente `6.3.0`, requisito macOS 13.

Test richiesti: `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:e2e`, `npm run test:e2e:electron`, `npm run build`, `npm run pack` e avvio dello smoke sul pacchetto.

Documentazione: `README.md`, `ISTRUZIONI.md`, `INSTRUCTIONS.md`, `SECURITY_MODEL.md`, `MAPS.md`, `PLAN.md`, `docs/index.html`.

Decisione release: eseguita. Tag `v6.3.0` e GitHub Release `v6.3.0` pubblicati.

Verifiche locali del 23 novembre 2026: lint (0 errori, 22 warning preesistenti), typecheck, 120 test unitari (2 smoke Whisper gia saltati), 45 e2e browser, 3 e2e Electron (2 Whisper saltati). Il primo giro Electron senza `LANG=it_IT.UTF-8` non trovava il pulsante `Crea` perche il locale della macchina e inglese. `npm run build` e `npm run pack` producono `release/linux-unpacked` con Electron 45.4.1; il binario parte e, chiuso, non lascia processi. `dist:mac` e `dist:win` non eseguiti: questa macchina e Linux. La CI della PR #18 su `a3241fe0` e verde (`quality` e Electron Smoke macOS).

Limiti residui di questa milestone: `minimatch` (PR Dependabot #147) non e chiuso, la correzione e solo in `11.0.1` ed e una dipendenza di sviluppo; `flatted` e a `3.4.4` e `picomatch` a `4.0.7`. La landing in `docs/index.html` e stata portata a `6.3.0` con la PR #21 dopo la release.

### English

- **Status:** closed. PR #18 is in `main`. Tags `milestone/C3` and `v6.3.0` are published on `b3303534`. GitHub Release `v6.3.0` is published.
- **Version/tag:** `6.2.0` → `6.3.0` (`+0.1.0`). Tags `v6.3.0` and `milestone/C3` are published on `b3303534`. GitHub Release `v6.3.0` is published.
- **Goal:** replace unsupported Electron 40 with exact `45.4.1` and absorb Dependabot security PR #14. PRs #15, #16, and #17 do not remain in the lockfile: those packages are no longer dependencies after this update. Key rotation rewrites the ciphertext atomically. `minimatch` (Dependabot PR #147) stays open: the fix exists only in `11.0.1` and it is a development dependency. `flatted` is `3.4.4` and `picomatch` is `4.0.7`. `setStoredCodexApiKey` still writes directly. The landing page was later set to `6.3.0` by PR #21.

### Checklist di chiusura

- [x] Branch dedicato da `main` aggiornato; worktree e identita verificati.
- [x] Electron `45.4.1` esatto, lockfile e PR #14 assorbiti; eslint 9 non portato a 10.
- [x] Test automatici, build e smoke Linux eseguiti; `dist:mac` e `dist:win` omessi perche il workflow `Release` parte solo da un tag.
- [x] Versione sorgente `6.3.0` allineata. `docs/index.html` e stato pubblicato a `6.3.0` con la PR #21 dopo la release. Documentazione e modello di sicurezza aggiornati.
- [x] Prima approvazione ricevuta: voce rinominata da `M3` a `C3`.
- [x] Diff, test, tag previsto `v6.3.0` e CI della PR #18 su `a3241fe0` presentati.
- [x] Merge della PR #18, tag `milestone/C3` e `v6.3.0`, e GitHub Release `v6.3.0` pubblicati.

## Patch 6.3.1 - Dipendenze dev e runtime

- **Stato:** pubblicata come PR #22, approvata da Glauco il 23/11 per merge, tag e release v6.3.1.
- **Branch:** `patch/6.3.1-deps`, da `main` `6faaace`.
- **Versione/tag:** `6.3.0` → `6.3.1` (`+0.0.1`). Tag previsto `v6.3.1`, non creato. La release e prevista perche il gruppo runtime cambia, e resta al progettista. `docs/index.html` resta `6.3.0` fino a quella release.
- **Obiettivo:** assorbire le PR Dependabot #19 (dev, 6 pacchetti) e #20 (runtime minor/patch) senza cambiare il comportamento. La major `eslint` 10 della PR #12 non entra: con `eslint-plugin-react-hooks` 7.1.1 il peer accetta gia `eslint` 10, quindi il conflitto di peer di prima non c'e piu; resta una decisione separata.

Correzioni: 13 `react-hooks/set-state-in-effect` dopo il plugin 7.1.1, e il tipo `OnNodeDrag` al posto di `NodeMouseHandler` per `onPlotNodeDragStop` con `@xyflow/react` 12.12.1. `@tiptap/core` e `@tiptap/pm` scendono da `3.35.0` a `3.34.0`, allineati agli altri pacchetti TipTap `3.34.0`.

### English

- **Status:** published as PR #22, approved by Glauco on 23/11 for the merge, the tag, and release v6.3.1.
- **Version/tag:** `6.3.0` → `6.3.1` (`+0.0.1`). Proposed tag `v6.3.1`, not created. A release is expected because runtime dependencies change, and it stays with the designer. `docs/index.html` stays `6.3.0` until that release.
- **Goal:** absorb Dependabot PRs #19 and #20 without changing behavior. ESLint 10 from PR #12 is not included. `eslint-plugin-react-hooks` 7.1.1 already accepts ESLint 10, so the previous peer conflict is gone; moving to ESLint 10 remains a separate decision. `@tiptap/core` and `@tiptap/pm` move down from `3.35.0` to `3.34.0`, aligned with the other TipTap `3.34.0` packages.

## Patch 2026-11-24 - GitHub Actions (PR #9)

### Italiano

- **Stato:** PR #9 integrata in `main` su `59659e8` dopo CI #126 verde; la verifica post-merge include la correzione Pages descritta sotto. Merge dopo le verifiche e rimozione dei branch autorizzati dal progettista.
- **Branch:** `dependabot/github_actions/github-actions-0b0ffa02fd`, aggiornato con `main` `982bbb6` dopo la richiesta di rebase a Dependabot.
- **Versione/tag/release:** versione sorgente invariata (`6.3.1`); nessun nuovo tag o rilascio dell'app.
- **Modifiche:** `checkout` e `setup-node` v7, `upload-pages-artifact` v5, `download-artifact` v8. Pages mantiene i file nascosti di `docs`, compreso `.nojekyll`, tramite `include-hidden-files: true`. Il download degli artifact di release mantiene il controllo digest bloccante predefinito.
- **Verifiche locali:** actionlint senza errori sui tre workflow; YAML e input confrontati con le definizioni ufficiali delle Actions; archivio Pages creato con lo script ufficiale e confrontato con tutti i 62 file di `docs`, inclusi `.nojekyll` e `CNAME`. Contratti degli artifact di release e avvio esclusivamente manuale di Release verificati staticamente. I test applicativi restano affidati alla CI della PR: le dipendenze locali non sono installate e il codice dell'app non cambia.
- **Gate di integrazione:** CI verde sulla PR aggiornata prima del merge; verifica di CI e Pages su `main` prima della rimozione del branch. Nessun workflow Release avviato.
- **Correzione post-merge:** il run Pages `45376871191` ha caricato l'artifact ma il deploy non lo ha trovato immediatamente, comportamento coerente con [actions/deploy-pages#451](https://github.com/actions/deploy-pages/issues/451). Il branch `patch/pages-artifact-deployment` separa preparazione/upload nel job `build` dalla pubblicazione nel job `deploy`, con `needs: build`; mantiene archivio, permessi e dominio esistenti. Nessun ritardo fisso o nuovo tentativo cieco aggiunto al workflow.

### English

- **Status:** PR #9 merged into `main` at `59659e8` after successful CI #126; post-merge validation includes the Pages correction below. The designer authorized merging after validation and removing the branches.
- **Branch:** `dependabot/github_actions/github-actions-0b0ffa02fd`, updated with `main` `982bbb6` after requesting a Dependabot rebase.
- **Version/tag/release:** source version unchanged (`6.3.1`); no new tag or app release.
- **Changes:** `checkout` and `setup-node` v7, `upload-pages-artifact` v5, `download-artifact` v8. Pages preserves hidden files in `docs`, including `.nojekyll`, using `include-hidden-files: true`. Release artifact downloads retain the default blocking digest check.
- **Local validation:** actionlint reports no errors on all three workflows; YAML and inputs checked against official Action definitions; the Pages archive was built with the official script and compared with all 62 files in `docs`, including `.nojekyll` and `CNAME`. Release artifact contracts and the manual-only Release trigger were checked statically. Application tests remain covered by PR CI: local dependencies are not installed and app code is unchanged.
- **Integration gate:** green CI on the updated PR before merging; verify CI and Pages on `main` before deleting the branch. No Release workflow dispatched.
- **Post-merge correction:** Pages run `45376871191` uploaded the artifact, but deployment could not find it immediately, consistent with [actions/deploy-pages#451](https://github.com/actions/deploy-pages/issues/451). Branch `patch/pages-artifact-deployment` separates preparation/upload in the `build` job from publication in the `deploy` job, with `needs: build`; it preserves the archive, permissions, and domain. No fixed delay or blind retry was added to the workflow.

## Patch 2026-11-24 - ESLint 10 (PR #12)

### Italiano

- **Stato:** migrazione della PR #12 richiesta dal progettista; integrazione subordinata alla CI verde sulla PR aggiornata e su `main`.
- **Branch:** `dependabot/npm_and_yarn/eslint-10.13.0`, aggiornato con `main` `fc214ed`.
- **Versione/tag/release:** versione sorgente invariata (`6.3.1`); aggiornamento dei soli strumenti di sviluppo, senza nuovo tag o release dell'app.
- **Modifiche:** ESLint `9.39.4` → `10.15.0`, lockfile e requisito Node `^22.13.0 || >=24.0.0` allineati. La versione `10.13.0` proposta originariamente usa `minimatch` vulnerabile; `10.15.0` risolve a `minimatch` `11.0.9`. Le modifiche al grafo riguardano 41 pacchetti di sviluppo; dipendenze runtime, sorgenti e script dell'app restano invariati.
- **Regole lint:** configurazione flat esistente e profilo `@eslint/js` `9.39.4` conservati per mantenere le regole attuali. `typescript-eslint`, React Hooks e React Refresh dichiarano supporto a ESLint 10.
- **Verifiche locali:** ESLint `10.15.0` e plugin installati in ambiente isolato: 0 errori e 21 warning. Controllati coerenza del lockfile, requisito Node e assenza di variazioni runtime. Audit confrontato con `main`: stesso insieme di 6 segnalazioni moderate, nessuna nuova segnalazione per ESLint; il limite `minimatch` del packaging resta aperto.
- **Limite ambiente:** l'installazione completa su Windows e interrotta da `ECONNRESET` nel download di `electron-winstaller` `5.4.0`, dipendenza preesistente di packaging. Typecheck, unit test, build, e2e browser e smoke Electron sono quindi affidati alla CI sulla PR aggiornata; nessun workflow Release necessario.

### English

- **Status:** the designer requested the migration in PR #12; integration requires successful CI on the updated PR and on `main`.
- **Branch:** `dependabot/npm_and_yarn/eslint-10.13.0`, updated with `main` `fc214ed`.
- **Version/tag/release:** source version unchanged (`6.3.1`); development tooling update, with no new tag or app release.
- **Changes:** ESLint `9.39.4` → `10.15.0`, synchronized lockfile and Node requirement `^22.13.0 || >=24.0.0`. The originally proposed `10.13.0` uses vulnerable `minimatch`; `10.15.0` resolves to `minimatch` `11.0.9`. The graph changes affect 41 development packages; runtime dependencies, application sources, and scripts are unchanged.
- **Lint rules:** the existing flat configuration and `@eslint/js` `9.39.4` profile preserve the current rules. `typescript-eslint`, React Hooks, and React Refresh declare ESLint 10 support.
- **Local validation:** ESLint `10.15.0` and plugins installed in an isolated environment: 0 errors and 21 warnings. Lockfile consistency, Node requirements, and unchanged runtime dependencies checked. Audit compared with `main`: the same set of 6 moderate reports, with no new ESLint report; the packaging `minimatch` limitation remains open.
- **Environment limitation:** full installation on Windows is interrupted by `ECONNRESET` while downloading `electron-winstaller` `5.4.0`, an existing packaging dependency. Typecheck, unit tests, build, browser e2e, and Electron smoke are therefore covered by CI on the updated PR; no Release workflow is needed.

## Patch 2026-11-24 - Landing senza versione fissa

### Italiano

- **Stato:** richiesta dal progettista per evitare aggiornamenti della landing a ogni release.
- **Branch:** `patch/landing-latest-free`, da `main` `340d0bc`.
- **Versione/tag/release:** sorgenti dell'app invariati (`6.3.1`); pubblicazione del solo sito tramite Pages, senza nuovo tag o release dell'app.
- **Modifiche:** entrambi i pulsanti di download in `docs/index.html` puntano a `/releases/latest`; `Versione: 6.3.0` e sostituito da `Prezzo: Gratis` / `Price: Free`, come in ContaMi. Dizionari IT/EN e descrizione accessibile aggiornati. Anche i download del README usano l'ultima release. La regola per le release future e documentata in `AGENTS.md` e nella mappa.
- **Verifiche locali:** sintassi JavaScript, diff e rendering con browser headless su desktop 1440px e mobile 390px, in italiano e inglese; cambio lingua, prezzi, entrambi i link, assenza di overflow ed errori JavaScript verificati. Link `/releases/latest` verificato con HTTP 200 e redirect alla release pubblicata `v6.3.1`. Nessun cambiamento a CSS, renderer o runtime dell'app; test applicativi non ripetuti localmente per questa modifica statica.
- **Integrazione:** verificare la CI della PR e su `main`, la pubblicazione Pages e il sito pubblico prima della rimozione del branch.

### English

- **Status:** requested by the designer to avoid updating the landing page for every release.
- **Branch:** `patch/landing-latest-free`, from `main` `340d0bc`.
- **Version/tag/release:** app sources unchanged (`6.3.1`); publish only the website through Pages, with no new app tag or release.
- **Changes:** both download buttons in `docs/index.html` target `/releases/latest`; `Version: 6.3.0` is replaced by `Prezzo: Gratis` / `Price: Free`, as on ContaMi. IT/EN dictionaries and the accessible description are updated. README downloads also use the latest release. The policy for future releases is documented in `AGENTS.md` and the repository map.
- **Local validation:** JavaScript syntax, diff, and headless browser rendering on desktop 1440px and mobile 390px, in Italian and English; language switching, prices, both links, no overflow, and no JavaScript errors checked. `/releases/latest` returned HTTP 200 and redirected to published release `v6.3.1`. No CSS, renderer, or app runtime change; application tests were not repeated locally for this static change.
- **Integration:** check PR and main CI, Pages publication, and the public website before removing the branch.

## Patch 6.3.2 - Aggiornamenti Dependabot di dicembre

### Italiano

- **Stato:** integrata in `main` con la PR #31. CI di `main` superata sul merge `0a898e5`.
- **Branch:** `patch/6.3.2-dependabot`, da `main` `4e14914`.
- **Versione:** `6.3.1` → `6.3.2` (`+0.0.1`). Il tag `v6.3.2` e la release sono registrati in C4.
- **Modifiche:** la patch integra gli aggiornamenti delle PR #26, #27 e #29. Allinea i pacchetti TipTap a `3.35.0` e aggiorna Vitest e `@vitest/coverage-v8` insieme alla `5.0.5` per risolvere la PR #30. La PR #28 richiede supporto a TypeScript 7 in `typescript-eslint`. La versione `8.74.0` accetta TypeScript `<6.1.0`, quindi il lockfile usa TypeScript `5.9.3`.
- **Verifiche macOS con Node 24:** `npm ci`, typecheck, lint (0 errori, 21 avvisi), build, 121 test unitari con copertura V8, 46 E2E browser e 3 E2E Electron. Ripristinato il modulo SQLite per Node dopo i test Electron.
- **Verifiche residue:** i quattro test Whisper con fixture esterne sono stati saltati. Windows e i pacchetti di release richiedono una verifica dedicata in caso di distribuzione.

### English

- **Status:** merged into `main` through PR #31. The `main` CI passed on merge commit `0a898e5`.
- **Branch:** `patch/6.3.2-dependabot`, from `main` at `4e14914`.
- **Version:** `6.3.1` → `6.3.2` (`+0.0.1`). Tag `v6.3.2` and the release are recorded in C4.
- **Changes:** the patch incorporates the updates from PRs #26, #27, and #29. It aligns the TipTap packages at `3.35.0` and updates Vitest and `@vitest/coverage-v8` together to `5.0.5` to resolve PR #30. PR #28 requires TypeScript 7 support in `typescript-eslint`. Version `8.74.0` accepts TypeScript `<6.1.0`, so the lockfile uses TypeScript `5.9.3`.
- **macOS validation with Node 24:** `npm ci`, typecheck, lint (0 errors, 21 warnings), build, 121 unit tests with V8 coverage, 46 browser E2E tests, and 3 Electron E2E tests. The SQLite module was restored for Node after the Electron tests.
- **Remaining validation:** the four Whisper tests that require external fixtures were skipped. Windows and release packages require dedicated validation for distribution.

## Patch 2026-12-04 - TypeScript 6.0.3

### Italiano

- **Branch:** `patch/typescript-6.0.3`, da `main` `0a898e5`.
- **Modifiche:** TypeScript `5.9.3` → `6.0.3`. Il vincolo `~6.0.3` ammette patch della serie 6.0 compatibili con `typescript-eslint` 8.74.0. L'aggiornamento riguarda il toolchain di sviluppo. Versione sorgente `6.3.2`.
- **Verifiche macOS con Node 24:** installazione pulita, typecheck, lint (0 errori, 21 avvisi), build, 121 test unitari con copertura V8 e 46 E2E browser. Due test Whisper saltati perché richiedono fixture esterne.
- **PR #28:** l'aggiornamento a TypeScript 7 richiede una versione di `typescript-eslint` compatibile.

### English

- **Branch:** `patch/typescript-6.0.3`, from `main` at `0a898e5`.
- **Changes:** TypeScript `5.9.3` → `6.0.3`. The `~6.0.3` range allows 6.0 patches compatible with `typescript-eslint` 8.74.0. The update applies to the development toolchain. Source version `6.3.2`.
- **macOS validation with Node 24:** clean install, typecheck, lint (0 errors, 21 warnings), build, 121 unit tests with V8 coverage, and 46 browser E2E tests. Two Whisper tests were skipped because they require external fixtures.
- **PR #28:** the upgrade to TypeScript 7 requires a compatible `typescript-eslint` version.

## C4 - Patch 6.3.2 dipendenze

### Italiano

- **Stato:** approvata da Glauco il 12 dicembre 2026 e integrata in `main` con la PR #36. Prova Windows 11 completata il 14 dicembre 2026.
- **Branch:** `patch/6.3.2-deps`, da `main` `dcf70e38`.
- **Versione/tag:** versione sorgente `6.3.2`, introdotta dalla PR #31. Entrambi i tag annotati `v6.3.2` e `milestone/C4` puntano al merge `d42948d`.
- **Scopo:** sostituire le PR Dependabot #32, #33 e #34 applicando gli aggiornamenti sul main attuale, senza merge dei rami Dependabot. Chiudere gli alert #158 (critical) e #170 (high) di `cross-spawn` portandolo a `7.1.2`. Ignorare in Dependabot le major di TypeScript finche `typescript-eslint` non supporta TypeScript 7.1 (PR #28 rimandata). TypeScript resta `6.0.3`.
- **Nota:** la release `v6.3.2` include anche le modifiche della PR #31.
- **Modifiche:** TipTap `3.35.0` → `3.35.1` (diretti e transitivi dello starter kit), `docx` `9.16.0` → `9.16.2`, `@playwright/test` `1.65.1` → `1.65.2`, `@types/node` `26.6.6` → `26.6.11`, Vitest e `@vitest/coverage-v8` `5.0.5` → `5.1.2`, Electron pin esatto `45.4.1` → `45.7.0`, ESLint `10.15.0` → `10.16.0`. `cross-spawn` `7.0.6` → `7.1.2` tramite `npm update`, senza `overrides`. In `.github/dependabot.yml`, ignore `version-update:semver-major` per `typescript`.

Criteri di accettazione:

- `npm ls cross-spawn` non mostra alcuna copia inferiore a `7.1.0`; la versione risolta e `7.1.2`.
- Le versioni sopra sono nel `package.json` e nel lockfile. TypeScript resta `~6.0.3`.
- Il lock non aggiorna altre dipendenze oltre a quelle trascinate da questi bump. L'app non usa l'estensione RubyText di TipTap.
- Lint, typecheck e i test della CI eseguibili in locale passano, oppure l'omissione e motivata.

Test richiesti: `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:e2e`. Lo smoke Electron della CI gira su macOS e non e ripetibile su questo ambiente Linux.

Documentazione: `MAPS.md`, `ISTRUZIONI.md`, `INSTRUCTIONS.md`, `SECURITY_MODEL.md` e `PLAN.md` allineati al pin Electron `45.7.0` e alla versione sorgente `6.3.2`. Nessun bump di versione.

La [release `v6.3.2`](https://github.com/gloutchov/theNovelist/releases/tag/v6.3.2) e stata pubblicata per distribuire gli aggiornamenti di Electron, TipTap e `docx` e le modifiche della PR #31. Gli alert di `cross-spawn` riguardano una dipendenza di sviluppo.

Workflow: al merge parte `ci.yml` (quality ed Electron Smoke, macOS) e puo partire anche il controllo Dependabot Updates per il cambio di `dependabot.yml`. Pages non parte. Release solo manuale (`workflow_dispatch`). Il push di un tag non avvia nulla.

### English

- **Status:** approved by Glauco on 12 December 2026 and merged into `main` via PR #36. The Windows 11 check was completed on 14 December 2026.
- **Branch:** `patch/6.3.2-deps`, from `main` at `dcf70e38`.
- **Version/tag:** source version `6.3.2`, introduced in PR #31. The annotated tags `v6.3.2` and `milestone/C4` both point to merge commit `d42948d`.
- **Goal:** replace Dependabot PRs #32, #33, and #34 by applying the updates on current main, without merging the Dependabot branches. Close cross-spawn alerts #158 (critical) and #170 (high) by moving it to `7.1.2`. Ignore TypeScript major updates in Dependabot until `typescript-eslint` supports TypeScript 7.1 (PR #28 postponed). TypeScript stays at `6.0.3`.
- **Note:** release `v6.3.2` also includes the changes from PR #31.
- **Changes:** TipTap `3.35.0` → `3.35.1` (direct packages and starter-kit transitives), `docx` `9.16.0` → `9.16.2`, `@playwright/test` `1.65.1` → `1.65.2`, `@types/node` `26.6.6` → `26.6.11`, Vitest and `@vitest/coverage-v8` `5.0.5` → `5.1.2`, exact Electron pin `45.4.1` → `45.7.0`, ESLint `10.15.0` → `10.16.0`. `cross-spawn` `7.0.6` → `7.1.2` through `npm update`, with no `overrides`. `.github/dependabot.yml` ignores `version-update:semver-major` for `typescript`.

Acceptance criteria:

- `npm ls cross-spawn` shows no copy below `7.1.0`; the resolved version is `7.1.2`.
- The versions above are in `package.json` and the lockfile. TypeScript stays at `~6.0.3`.
- The lockfile does not update other dependencies beyond those pulled by these bumps. The app does not use TipTap's RubyText extension.
- Lint, typecheck, and the CI tests that can run locally pass, or any omission is explained.

Required tests: `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:e2e`. The CI Electron smoke runs on macOS and cannot be repeated in this Linux environment.

Documentation: `MAPS.md`, `ISTRUZIONI.md`, `INSTRUCTIONS.md`, `SECURITY_MODEL.md`, and `PLAN.md` aligned to the Electron `45.7.0` pin and source version `6.3.2`. No version bump.

[Release `v6.3.2`](https://github.com/gloutchov/theNovelist/releases/tag/v6.3.2) shipped the Electron, TipTap, and `docx` updates and the changes from PR #31. The `cross-spawn` alerts concern a development dependency.

Workflows: merge starts `ci.yml` (quality and Electron Smoke, macOS) and can also start the Dependabot Updates check because `dependabot.yml` changed. Pages does not run. Release is manual only (`workflow_dispatch`). Pushing a tag starts nothing.

### Checklist di chiusura

#### Italiano

- [x] Implementazione completata sul branch e integrata nella PR #36.
- [x] CI verde su `d42948d` per `quality` ed Electron Smoke su macOS.
- [ ] Revisioni di Vesta (qualita e sicurezza) e di Vulcano (tecnica).
- [ ] Documentazione IT/EN allineata: README, `ISTRUZIONI.md`, `INSTRUCTIONS.md`, `MAPS.md`, `SECURITY_MODEL.md`, `PLAN.md`.
- [x] Versione sorgente `6.3.2` allineata nei punti canonici.
- [x] Prova Windows 11 confermata da Glauco il 14 dicembre 2026. `npm ci`, `npm run test:e2e:install`, `npm run test:e2e`, `npm run pack` e `npm run dist:win` completati con successo. Prodotti installer e build portatile. Installazione e apertura di un nuovo progetto riuscite. In TipTap 3.35.1, `Mr.`, `Ms.`, `Dr.` e `Dr.ssa` restano testo e `<<` e `>>` producono i caporali. Export DOCX di un capitolo riuscito. Dettatura OpenAI e Whisper locale riuscite nell'app installata (vedi P1).
- [x] Approvazione di Glauco registrata il 12 dicembre 2026.
- [x] Merge della PR #36 su `main` verificato al commit `d42948d`.
- [x] Tag annotati `milestone/C4` e `v6.3.2` puntano a `d42948d`.
- [x] GitHub Release `v6.3.2` pubblicata con asset e file `SHA256SUMS.txt`.
- [x] PR #32, #33 e #34 chiuse.
- [x] Branch `patch/6.3.2-deps` rimosso su GitHub.
- [ ] Rilettura degli alert #158 e #170 di `cross-spawn` dopo il merge. I limiti residui di sicurezza (`tar`, `minimatch` #171) restano documentati.
- [ ] Pulizia dei file temporanei locali solo dopo conferma esplicita di Glauco.

#### English

- [x] Implementation completed on the branch and merged via PR #36.
- [x] CI green on `d42948d` for `quality` and Electron Smoke on macOS.
- [ ] Reviews by Vesta (quality and security) and Vulcano (technical).
- [ ] IT/EN documentation aligned: README, `ISTRUZIONI.md`, `INSTRUCTIONS.md`, `MAPS.md`, `SECURITY_MODEL.md`, `PLAN.md`.
- [x] Source version `6.3.2` aligned in the canonical places.
- [x] Windows 11 check confirmed by Glauco on 14 December 2026. `npm ci`, `npm run test:e2e:install`, `npm run test:e2e`, `npm run pack`, and `npm run dist:win` passed. Packaging produced the installer and portable build. Installation and opening a new project succeeded. In TipTap 3.35.1, `Mr.`, `Ms.`, `Dr.`, and `Dr.ssa` remained plain text, and `<<` and `>>` produced guillemets. Chapter DOCX export passed. OpenAI and local Whisper dictation worked in the installed app (see P1).
- [x] Glauco's approval recorded on 12 December 2026.
- [x] PR #36 merge verified on `main` at `d42948d`.
- [x] Annotated tags `milestone/C4` and `v6.3.2` point to `d42948d`.
- [x] GitHub Release `v6.3.2` published with assets and `SHA256SUMS.txt`.
- [x] PRs #32, #33, and #34 closed.
- [x] Branch `patch/6.3.2-deps` removed on GitHub.
- [ ] Re-read cross-spawn alerts #158 and #170 after the merge. Residual security limits (`tar`, minimatch #171) stay documented.
- [ ] Local temporary files removed only after Glauco's explicit confirmation.

## Patch 6.3.3 - Aggiornamento TipTap

### Italiano

- **Versione e tag:** `6.3.2` → `6.3.3` (`+0.0.1`), tag annotato `v6.3.3`, branch `patch/6.3.3-tiptap` da `main` `dd956ad`.
- **Contenuto:** TipTap `3.35.2` (PR #38), `globals` `17.15.0` e Prettier `3.10.2` (PR #37). Le versioni del manifest, del lockfile, del README e della mappa sono allineate alla patch.
- **Verifiche:** su Windows sono passati build, typecheck, lint (21 avvisi preesistenti), 121 unit test (2 Whisper con fixture esterne saltati) e tutti i 46 E2E Chromium. Il test «Sostituisci tutto» e passato in 12 esecuzioni mirate. Il job macOS che aveva fallito e passato alla riesecuzione e la CI di `main` dopo la PR #38 e verde.
- **Rilascio:** approvato il 14 dicembre 2026. Dopo la CI del commit di rilascio, usare il workflow manuale `Release` per generare i pacchetti macOS arm64 e Windows x64, pubblicare gli asset e confrontare `SHA256SUMS.txt` con i digest pubblicati.

### English

- **Version and tag:** `6.3.2` → `6.3.3` (`+0.0.1`), annotated tag `v6.3.3`, branch `patch/6.3.3-tiptap` from `main` at `dd956ad`.
- **Changes:** TipTap `3.35.2` (PR #38), `globals` `17.15.0` and Prettier `3.10.2` (PR #37). The manifest, lockfile, README, and repository map reflect the patch version.
- **Validation:** on Windows, the build, typecheck, lint (21 existing warnings), 121 unit tests (2 Whisper tests requiring external fixtures skipped), and all 46 Chromium E2E tests passed. The Find and Replace test passed in 12 targeted runs. The failed macOS job passed when rerun, and CI passed on `main` after PR #38 was merged.
- **Release:** approved on 14 December 2026. After CI passes on the release commit, use the manual `Release` workflow to build macOS arm64 and Windows x64 packages, publish the assets, and compare `SHA256SUMS.txt` with the published digests.

## P1 - Verifica della dettatura con microfono fisico su Windows

### Italiano

- [x] Il 14 dicembre 2026 Glauco ha confermato la dettatura OpenAI e Whisper locale con microfono fisico nell'app 6.3.2 installata su Windows 11.
- [ ] Da documentare una prova del fallback automatico da OpenAI a Whisper locale, del rifiuto del permesso microfono e della dettatura nella build portatile.

### English

- [x] On 14 December 2026, Glauco confirmed OpenAI and local Whisper dictation with a physical microphone in the installed 6.3.2 app on Windows 11.
- [ ] Document checks for automatic fallback from OpenAI to local Whisper, denied microphone permission, and dictation in the portable build.

## Patch 2026-11-23 - Configurazione Dependabot standard

Patch di sola configurazione. Versione sorgente invariata (`6.2.0`). Nessun tag e nessuna GitHub Release: la modifica non cambia il comportamento dell'app.

### Italiano

- **Stato:** completata: PR #8 integrata in main, nessun tag e nessuna release.
- **Branch:** `patch/dependabot-standard`, creato da `main`.
- **Versione/tag:** nessuna variazione (`6.2.0`). Nessun tag.
- **Release:** no.
- **Contesto:** il 23 novembre 2026 il progettista ha dichiarato di nuovo attivo il progetto. Vale il modello Dependabot completo, non la variante per repository inattivi: npm in `/` (`package.json`) e GitHub Actions per `ci.yml`, `pages.yml` e `release.yml`.
- **Electron:** la dipendenza resta `^40.8.0` (risolta a `40.8.0`). Lo standard ignora le major di `electron`; con questo ignore il repository resta sulla 40 fino a una milestone dedicata. La decisione di aggiornare la major resta al progettista e non fa parte di questa patch.
- **File:** `.github/dependabot.yml`. Cadenza mensile alle 08:00 Europe/Rome. Gruppi npm `electron`, `runtime-minor-patch`, `dev-minor-patch` e `security`; gruppo unico `github-actions`.
- **Verifiche locali:** `npm run lint` (0 errori, 22 warning preesistenti), `npm run typecheck` e `npm test` (118 passati, 2 smoke Whisper gia saltati). Non eseguiti e2e, build e smoke Electron: la patch non tocca codice, IPC o layout.

### English

- **Status:** completed: PR #8 integrated into main, no tag and no release.
- **Branch:** `patch/dependabot-standard`, created from `main`.
- **Version/tag:** unchanged (`6.2.0`). No tag.
- **Release:** no.
- **Context:** on 23 November 2026 the designer declared the project active again. The full Dependabot model applies, not the inactive-repository variant: npm at `/` (`package.json`) and GitHub Actions for `ci.yml`, `pages.yml`, and `release.yml`.
- **Electron:** the dependency stays `^40.8.0` (resolved to `40.8.0`). The standard ignores `electron` major updates; with this ignore the repository stays on 40 until a dedicated milestone. Moving to a new major remains the designer's decision and is outside this patch.
- **Files:** `.github/dependabot.yml`. Monthly schedule at 08:00 Europe/Rome. npm groups `electron`, `runtime-minor-patch`, `dev-minor-patch`, and `security`; a single `github-actions` group.
- **Local checks:** `npm run lint` (0 errors, 22 pre-existing warnings), `npm run typecheck`, and `npm test` (118 passed, 2 Whisper smoke tests already skipped). E2E, build, and Electron smoke were not run: the patch does not touch code, IPC, or layout.

## Patch 2026-12-25 - Hardening del workflow Release

Patch di sola configurazione, in revisione: versione sorgente invariata (`6.3.3`), nessun tag e nessuna release.

### Italiano

- **Branch:** `penelope/release-hardening-2026-12-25` da `main` al commit `c90c9783`.
- **Scopo:** limitare i permessi di `GITHUB_TOKEN` ai singoli job di Release; build macOS/Windows con `contents: read`, checkout senza credenziali persistenti, pubblicazione con `contents: write`. Fissare ogni Action a uno SHA completo corrispondente al tag upstream esistente, senza aggiornare versioni.
- **Criteri:** trigger solo manuale, input per tag, pacchetti, checksum, artifact e pubblicazione invariati; nessun cambiamento a codice, dipendenze, altri workflow o versione dell'app.
- **Verifiche:** parsing YAML senza chiavi duplicate e confronto strutturale con il workflow precedente (fatta eccezione per permessi, credenziali e pin); verifica dei cinque tag upstream via GitHub e sintassi Bash delle tre sezioni. La CI ordinaria della PR non esegue Release; il collaudo di pubblicazione reale e rimandato al prossimo rilascio approvato. Nessun avvio manuale di Release per questa patch.

### English

- **Branch:** `penelope/release-hardening-2026-12-25` from `main` at commit `c90c9783`.
- **Goal:** restrict Release `GITHUB_TOKEN` permissions to individual jobs; macOS/Windows builds with `contents: read`, checkout without persistent credentials, publishing with `contents: write`. Pin every Action to the full commit SHA for its existing upstream tag without upgrading versions.
- **Criteria:** manual-only trigger, tag input, packages, checksums, artifacts and publishing unchanged; no changes to code, dependencies, other workflows or app version.
- **Checks:** YAML parsing without duplicate keys and structural comparison with the previous workflow (except for permissions, credentials and pins); verification of the five upstream tags via GitHub and Bash syntax checks for the three sections. Ordinary PR CI does not run Release; a real publication test is deferred until the next approved release. No manual Release dispatch for this patch.

## Patch 2026-12-25 - Aggiornamenti compatibili minimatch e semver (DEP-01)

### Italiano

- **Stato:** in revisione; branch `penelope/dep-01-minimatch-semver-2026-12-25` da `main` al commit `9cc04d8d`. Versione sorgente 6.3.3 invariata, nessun tag o release.
- **Scopo:** `npm update minimatch semver --package-lock-only --ignore-scripts` sul registry npm ufficiale. Minimo intervento compatibile con i range esistenti: tre copie `minimatch` 11.0.9/11.0.10 → 11.0.23; tre `brace-expansion` → 5.1.6 e `@isaacs/nonrecursive-glob-match` → 1.1.11 richiesti dal nuovo minimatch; `semver` di simple-update-notifier 7.7.4 → 7.8.6. Otto voci lockfile, tutte dev; manifest, runtime, Node e workflow invariati.
- **Limiti:** restano `minimatch` 9.0.9/10.2.6 nel packaging e `semver` 7.7.4 di app-builder-lib, fuori dal range della correzione. Nessun override o aggiornamento major senza verifica di packaging nativo; `tar` 7.5.23 fuori da questa patch. Audit baseline/candidato: 7 moderate + 1 high entrambi, ma tre nodi vulnerabili in meno; audit `--omit=dev`: 0 in entrambi. Vedi SECURITY_MODEL.md. Gli alert GitHub specifici del repository non sono stati riletti.
- **Verifiche:** Node 24.24.0, npm 11.21.3 in ambiente Linux isolato; `npm ci --ignore-scripts` (564 pacchetti), `npm ls minimatch semver --all` senza errori, smoke ESLint/TypeScript e risoluzione reale delle versioni; lint (0 errori/21 warning), typecheck, build e unit test (121 passati, 2 saltati) superati sul codice del main esatto con il lockfile candidato. `git diff --check` OK. E2E/smoke Electron affidati alla CI ordinaria; non collaudati packaging/installazione Windows/macOS. Nessun avvio Release.

### English

- **Status:** under review; branch `penelope/dep-01-minimatch-semver-2026-12-25` from `main` at commit `9cc04d8d`. Unchanged source version 6.3.3, no tag or release.
- **Goal:** `npm update minimatch semver --package-lock-only --ignore-scripts` against the official npm registry. Compatible in-range update: three `minimatch` copies 11.0.9/11.0.10 → 11.0.23; three `brace-expansion` copies → 5.1.6 and `@isaacs/nonrecursive-glob-match` → 1.1.11 required by the new minimatch; simple-update-notifier's `semver` 7.7.4 → 7.8.6. Eight lockfile entries, all dev; manifest, runtime, Node and workflows unchanged.
- **Limits:** packaging `minimatch` 9.0.9/10.2.6 and app-builder-lib's `semver` 7.7.4 remain outside the fix range. No overrides or major updates without native packaging verification; `tar` 7.5.23 outside this patch. Baseline/candidate audit: 7 moderate + 1 high each, but three fewer vulnerable nodes; `--omit=dev` audit: 0 in both. See SECURITY_MODEL.md. Repository-specific GitHub alerts were not re-read.
- **Checks:** isolated Linux with Node 24.24.0, npm 11.21.3; `npm ci --ignore-scripts` (564 packages), `npm ls minimatch semver --all` without errors, ESLint/TypeScript smoke and actual dependency resolution; lint (0 errors/21 warnings), typecheck, build and unit tests (121 passed, 2 skipped) passed on exact main source with candidate lockfile. `git diff --check` OK. E2E/Electron smoke left to ordinary CI; Windows/macOS packaging and installation not tested. No Release dispatch.

## C5 - Manutenzione dipendenze e sicurezza 6.3.4

### Italiano

- **Stato:** implementazione collaudata e approvata da Glauco il 1 gennaio 2027 (candidato `dee78bf60b46f68433d8c3b1387048fa0d31b4f8`); integrazione e rilascio autorizzati, da verificare in CI. Versione 6.3.3 → 6.3.4 (`+0.0.1`), branch `milestone/6.3.4-dependency-maintenance` da `main` `3fde94823eef47fb0ec79759cae5cbd8dfd5d524`, tag previsti `milestone/C5` e `v6.3.4`; release manuale autorizzata dopo verifica.
- **Obiettivo:** preservare comportamento e dati dei progetti, integrare PR #43–45 (Electron 45.8.2, TipTap 3.35.3, docx 9.21.0, ws 8.23.4, sette aggiornamenti di sviluppo) e affrontare DEP-01/03. Il risultato del precedente intervento del 25 dicembre è già in main; i rischi residui allora documentati sono rivalutati qui.
- **Sicurezza e compatibilità:** audit iniziale 10 nodi (3 alti, 7 medi), dopo le tre PR 9, dopo correzioni 0. Override dei soli range interessati per `tar` 8.2.2, `minimatch` 11.0.31, `semver` 7.8.6 della major 7, `js-yaml` 4.3.3 e `node-gyp` 13.2.0. L'installazione pulita con `node-gyp` 12 e tar 8 falliva durante l'estrazione degli header; `node-gyp` 13.2.0 supporta tar 8. Node richiesto per compilare: `^22.22.2 || ^24.15.0 || >=26.0.0`, nessuna variazione al requisito dell'app installata. Non usare `npm audit fix --force` o `--legacy-peer-deps`. Mantenere XYFlow 12 e Vite 7/plugin React 5; le PR #46–47 incompatibili sono escluse.
- **Criteri di accettazione:** audit completo e runtime separati; installazione e rebuild puliti, lint/typecheck/unit/build/browser/Electron, test di salvataggio capitolo, formattazione e DOCX reale con dialogo simulato, verifiche SQLite e profili temporanei, test e checksum del pacchetto nativo macOS. CI su PR e main; Windows build e SHA-256 nel workflow approvato. Nessuna modifica ad archivi, credenziali, provider o codici di produzione.
- **Verifiche locali:** macOS arm64, Node 22.22.2/npm 10.9.11, cache header nuova, `npm ci`, `npm ls`, audit completo/runtime, lint (0 errori/21 avvisi preesistenti), typecheck, 121 unit test (2 Whisper saltati), 46 Chromium E2E, 3 Electron E2E ripetuti con successo sul pacchetto (2 Whisper saltati per esecuzione), build macOS DMG/ZIP con firma ad hoc e SHA-256. ASAR confrontato con la build. La prima estrazione concorrente del runtime Electron ha fallito; `ensure:electron` la serializza prima dei test e la suite successiva è riuscita. Non collaudati microfono fisico, fixture Whisper esterne, API AI reali o Windows fisico. Gli alert GitHub specifici sono da verificare separatamente. Aggiornati README, manuali IT/EN, SECURITY_MODEL, MAPS e AGENTS; landing invariata.

### English

- **Status:** implementation tested and approved by Glauco on 1 January 2027 (candidate `dee78bf60b46f68433d8c3b1387048fa0d31b4f8`); integration and release authorized, pending CI verification. Version 6.3.3 → 6.3.4 (`+0.0.1`), branch `milestone/6.3.4-dependency-maintenance` from `main` at `3fde94823eef47fb0ec79759cae5cbd8dfd5d524`, planned tags `milestone/C5` and `v6.3.4`; approved manual release after verification.
- **Goal:** preserve project behaviour and data, integrate PRs #43–45 (Electron 45.8.2, TipTap 3.35.3, docx 9.21.0, ws 8.23.4, seven development updates) and address DEP-01/03. The previous 25 December update is already in main; its documented residual risks are reassessed here.
- **Security and compatibility:** baseline audit 10 nodes (3 high, 7 moderate), after the three PRs 9, after fixes 0. Targeted overrides of affected ranges for `tar` 8.2.2, `minimatch` 11.0.31, `semver` 7.8.6 in major 7, `js-yaml` 4.3.3 and `node-gyp` 13.2.0. Clean installation with `node-gyp` 12 and tar 8 failed during header extraction; `node-gyp` 13.2.0 supports tar 8. Source builds require Node `^22.22.2 || ^24.15.0 || >=26.0.0`; installed app requirements are unchanged. No `npm audit fix --force` or `--legacy-peer-deps`. Keep XYFlow 12 and Vite 7/React plugin 5; incompatible PRs #46–47 are excluded.
- **Acceptance criteria:** separate full and runtime audits; clean install and native rebuilds, lint/typecheck/unit/build/browser/Electron, chapter save, formatting and actual DOCX export with simulated save dialog, SQLite and temporary profile checks, native macOS package checks and hashes. CI on PR and main; Windows build and SHA-256 in the approved workflow. No changes to archives, credentials, providers or production code.
- **Local checks:** macOS arm64, Node 22.22.2/npm 10.9.11, fresh header cache, `npm ci`, `npm ls`, full/runtime audit, lint (0 errors/21 existing warnings), typecheck, 121 unit tests (2 Whisper skipped), 46 Chromium E2E, 3 Electron E2E successfully repeated on the package (2 Whisper skipped per run), macOS DMG/ZIP with ad-hoc signature and SHA-256. ASAR compared with build. Initial concurrent Electron extraction failed; `ensure:electron` serializes it before tests and the subsequent suite passed. No physical microphone, external Whisper fixtures, real AI API or physical Windows test. GitHub-specific alerts require separate verification. README, IT/EN manuals, SECURITY_MODEL, MAPS and AGENTS updated; landing unchanged.

## C6 - Migrazione XYFlow 13 (gia P2) / XYFlow 13 migration (formerly P2)

- **Stato / Status:** autorizzata e collaudata dal progettista il 2 gennaio 2027; base main `849a9a95a40e158fb5b0120637d7d1931bf211dd`. / Authorized and tested by the owner on 2 January 2027.
- **Branch/versione / Branch/version:** `milestone/6.4.0-xyflow13`; 6.3.4 → 6.4.0 (+0.1.0); tag proposti `v6.4.0` e `milestone/C6`. La release richiede un candidato verificato e l'avallo del progettista.
- **Obiettivo / Goal:** assorbire separatamente la proposta #46 (XYFlow 12.12.1 → 13.0.3); sostituire le API rimosse `applyNodeChanges` e `applyEdgeChanges` con `changes.applyTo()` in tutte le sei board, conservando gli updater funzionali e il comportamento. Nessun aggiornamento P3 di Vite/electron-vite/plugin React, nessuna migrazione SQLite o modifica IPC, AI, rete o permessi. / Adopt the v13 changeset API for all six boards while preserving their behavior, persistence and existing security boundaries. Keep P3 separate.
- **Accettazione / Acceptance:** selezione singola e multipla, drag individuale e di gruppo, sovrapposizione, minimappa, zoom, doppio click, esatta identita dei nodi e degli estremi dei collegamenti, aggiunta/rimozione delle connessioni e persistenza delle posizioni. Provare le board Trame, Capitoli, Scene, Personaggi, Location e Appunti, inglese/italiano e layout ampio/ridotto; riaprire una copia reale ma sintetica creata da 6.3.4 e confrontare dati, testo e riferimenti. / Verify single/group selection and movement, layering, minimap, double click, connection identity and persistence, all six boards and existing synthetic project round-trip in both languages and sizes.
- **Test / Tests:** lint, typecheck, unit, build, browser E2E inclusi i nuovi test dei collegamenti, Electron E2E e pacchetto nativo macOS isolato, npm audit completo/runtime, controllo dei package e delle risorse ASAR. CI su PR/main, packaging Windows della release e checksum richiesti; non affermare collaudo fisico Windows o microfono se non eseguito. Nessun progetto reale. / Verify native package and artifact gates and distinguish physical platform limitations.
- **Documenti / Docs:** README, manuali IT/EN, SECURITY_MODEL, MAPS e PLAN. Landing invariata.
- **Verifiche locali / Local checks (02/01/2027):** macOS Apple Silicon, Node 24.18.1, npm 11.16.0. Baseline 6.3.4: installazione pulita, typecheck e 46 E2E Chromium superati. Con XYFlow 13.0.3 sono state sostituite le API rimosse e ripristinate le icone dei controlli (la nuova cascade layer permetteva al padding globale di ridurle). Installazione finale da lockfile, audit completo e runtime zero, lint 0 errori/21 avvisi preesistenti, typecheck, 121 unit test (2 Whisper senza fixture saltati), 48 E2E Chromium, 3 E2E Electron dalla build e 3 dal pacchetto (2 Whisper saltati in ciascun giro), build e pacchetto Mac ARM64 riusciti. I nuovi test collegano e cancellano archi con i gesti e la tastiera, verificano ID delle maniglie e posizioni delle fonti dopo cambio board, e controllano dimensioni delle icone. Progetto inventato creato realmente dalla baseline con SQLite: trama, capitoli/scene, personaggi/luoghi, testo, fonti e riferimenti confrontati per ID dopo apertura di una copia candidata; tutti coerenti. Sul pacchetto finale aperte sei board, spostato un capitolo e riaperta la copia: coordinate salvate e arco invariato. Controllo firma ad hoc, corrispondenza dei cinque file build nell'ASAR, CSP, versione e assenza di dati locali superato. Nessun progetto reale, microfono fisico, chiamata AI reale o collaudo fisico Windows; CI e packaging remoto ancora da eseguire. / All local checks passed, including the previous source-version synthetic project opened in the actual Mac package, all six boards, persisted position and edge identity after reopen; no real user data accessed and no physical Windows or microphone test performed. Remote gates and owner approval remain required.

- **Chiusura approvata / Approved closure (02/01/2027):** il progettista ha confermato il collaudo del diff SHA-256 `15f3093e897713cc714d98bf182be47a642eb6418842b539fa70abfd8bf9ab04` e autorizzato commit, PR, merge, tag, release e pulizia. La presente variazione alla sola voce del piano non modifica il codice o le dipendenze; CI e packaging remoto con checksum restano gate. / The owner tested and approved the frozen diff and authorized closeout and publication; this PLAN-only update changes no application code or dependencies.

## C7 - Migrazione Vite 8 e plugin React 6 (gia P3) / Vite 8 and React plugin 6 migration (formerly P3)

- **Stato / Status:** autorizzata e collaudata dal progettista il 2 gennaio 2027; base main `ff5aac18a7e267dfe2d5f11bccd10d8ca0286e0f`. / Authorized and tested by the owner on 2 January 2027.
- **Branch/versione / Branch/version:** `milestone/6.4.1-vite8`; 6.4.0 → 6.4.1, patch interna alla toolchain senza nuove funzioni; tag proposti `v6.4.1`, `milestone/C7`. / Build-tool patch without new user features; distribution requires owner approval.
- **Obiettivo / Goal:** PR #47: Vite 7.3.8 → 8.4.6 e `@vitejs/plugin-react` 5.1.4 → 6.3.1, versioni esatte. `electron-vite` 6.0.0 e Vitest/coverage 5.1.2 dichiarano compatibilita con Vite 8: verificare una sola versione risolta senza forzare peer dependency. Conservare React, Electron, XYFlow 13.0.3 (nuova PR #46 separata), SQLite, IPC, CSP, consensi e schema. / Coordinate the toolchain without changing application dependencies, project format or security boundaries; keep the new XYFlow update separate.
- **Accettazione / Acceptance:** installazione pulita da lockfile e audit completo/runtime; build dei tre entry point, main ESM e preload CommonJS `index.cjs`, renderer con asset relativi e CSP invariata; lint/typecheck/unit/browser/Electron. Sul pacchetto nativo: progetto sintetico, editor, salvataggio, chiusura del processo e riapertura con profilo nuovo, DOCX con formattazione, IPC e isolamento renderer; Whisper locale con fixture artificiale se disponibile. / Test real packaged entry points, storage round-trip, DOCX, renderer isolation and local Whisper; no real user projects or remote AI.
- **Correzione / Fix:** il primo bundle ESM conteneva due dichiarazioni `__dirname` (shim electron-vite e codice locale), causando mancato avvio. Rinominato il riferimento locale in `mainDirectory` senza cambiare i percorsi; `npm run build` ora esegue `node --check` sul main e sul preload generati. / Resolve duplicate declarations and reject invalid generated entry points at build time.
- **Distribuzione / Distribution:** pacchetto Mac ARM64 locale con firma ad hoc, contenuto ASAR verificato e profilo isolato per il collaudo; dopo avallo CI PR/main, pacchetti Mac e Windows, checksum e release manuale. Distinguere il collaudo fisico Windows/microfono dalle prove automatiche e dalla compilazione. / Verify artifacts and hashes; do not claim physical Windows or microphone testing.
- **Documenti / Docs:** README, manuali IT/EN, SECURITY_MODEL, MAPS e PLAN. Landing invariata.
- **Verifiche locali / Local checks (02/01/2027):** macOS Apple Silicon, Node 24.18.1/npm 11.16.0. Installazione da lockfile riuscita; una sola versione Vite risolta per plugin React/electron-vite/Vitest, nessun cambiamento nelle voci runtime del lockfile, audit completo e runtime zero. Typecheck e lint (0 errori, 21 warning preesistenti), build con controllo sintattico dei due entry point, 123 unit test (inclusi i due test reali Whisper con modello tiny multilingue verificato e frase italiana sintetica), 48 E2E Chromium; Electron dalla build 4 passati e 1 solo-pacchetto saltato, dal pacchetto Mac ARM64 tutti e 5 passati. Verificati assenza di `require`/`process` nel renderer, IPC, persistenza dopo riavvio con un profilo nuovo, formattazione DOCX, menù Info, schede e Whisper locale senza chiamate remote. Il pacchetto ha firma ad hoc valida, cinque file di build identici nell'ASAR, preload CommonJS, CSP e asset relativi; modulo SQLite ARM64 presente. Una copia di un romanzo inventato creato con 6.3.4 si riapre in 6.4.1 con due nodi, arco e testo formattato identici. Rolldown avvisa sulla direttiva `use no memo` del runtime React usato da XYFlow: non soppressa, regressioni renderer superate. Nessun progetto reale, microfono fisico, chiamata remota o collaudo Windows nativo. CI PR/main e packaging remoto solo dopo avallo. / All local checks passed, including real local Whisper on synthetic audio, the actual macOS package, process restart, and previous-version synthetic data. The build warning remains visible; no physical microphone, remote call or physical Windows test was performed. Owner approval and remote checks remain required.

- **Chiusura approvata / Approved closure (02/01/2027):** il progettista ha confermato il funzionamento del candidato e autorizzato commit, PR, merge, tag, release e pulizia del lavoro associato. Diff approvato SHA-256 `0fe045b6cc40e27a6a7049536d63936b59fd1dc7cb514756566d7d61ab62d132`; commit `f21ebc63a1c54c8baea37d15defd1fe83cb4a4b8`. Questa chiusura modifica soltanto la voce del piano, senza cambiare codice o dipendenze; CI e packaging remoto con checksum restano gate. / The owner confirmed the candidate works and authorized closeout and publication; this PLAN-only update changes no application code or dependencies.

## Checklist di chiusura per ogni milestone

- [ ] Branch dedicato creato dalla baseline prevista; worktree e identita Git/GitHub verificati.
- [ ] Criteri di accettazione soddisfatti; diff e nuove dipendenze revisionati.
- [ ] Test automatici, manuali, sicurezza e packaging richiesti eseguiti; test omessi motivati.
- [ ] Versione allineata nei file canonici; README, manuali, modello di sicurezza, mappa e piano aggiornati secondo l'impatto.
- [ ] Assenza di segreti, audio e anteprime nei log, nei file progetto e nelle fixture verificata; solo il testo finale accettato dall'utente viene persistito nel documento.
- [ ] Stato della milestone aggiornato da `M` a `C` solo quando la checklist e realmente soddisfatta.
- [ ] Diff, test, tag previsto, operazioni Git e costo CI presentati al progettista; lavoro fermo prima di commit, merge, tag, push e rimozione del branch.
- [ ] Dopo avallo: commit e merge approvati, tag verificato e creato/pushato se approvato, CI o release necessaria verificata, branch rimosso solo se approvato e non piu necessario.
