<p align="center">
  <img src="public/apply-brand-v17.svg" width="72" alt="Apply">
</p>
<h1 align="center">Apply.</h1>
<p align="center"><strong>Finding a job shouldn't be a full-time job.</strong></p>
<p align="center">
  Un’app open source per seguire la tua ricerca di lavoro, dal primo annuncio all’offerta.<br>
  Gestisci tutto a mano oppure lascia che il tuo agente AI ti proponga aggiornamenti dalle email.
</p>

<p align="center">
  <strong>Scarica Apply</strong> · <a href="https://github.com/andreapadz24/apply/releases/tag/v0.9.0">0.9.0</a><br>
  <sub>Desktop Edition · Senza firma digitale · Usa solo dati fittizi</sub>
</p>
<p align="center">
  <a href="https://github.com/andreapadz24/apply/releases/download/v0.9.0/Apply-0.9.0-win32-x64-Setup.exe"><img src="docs/download/windows.svg" width="202" alt="Scarica Apply per Windows x64"></a>
  <a href="https://github.com/andreapadz24/apply/releases/download/v0.9.0/Apply-0.9.0-darwin-arm64.dmg"><img src="docs/download/mac.svg" width="202" alt="Scarica Apply per macOS · Apple silicon"></a>
  <a href="https://github.com/andreapadz24/apply/releases/download/v0.9.0/Apply-0.9.0-linux-x64.deb"><img src="docs/download/linux.svg" width="202" alt="Scarica Apply per Linux · Debian / Ubuntu x64"></a>
</p>
<p align="center">
  <sub>Download standard · Scambio manuale con il telefono · <a href="docs/PERSONAL.md">Attiva la sincronizzazione automatica</a></sub>
</p>

<p align="center">
  <a href="#requisiti"><strong>Requisiti</strong></a> ·
  <a href="#come-iniziare">Installa</a> ·
  <a href="#perché-ho-creato-apply">Perché Apply</a> ·
  <a href="#dentro-apply">Immagini</a> ·
  <a href="#collega-il-telefono">Telefono</a> ·
  <a href="#ai-e-gmail">AI e Gmail</a> ·
  <a href="#migliora-apply">Contribuisci</a> ·
  <a href="README.md">English</a>
</p>

![Sei candidature con stato, fascia retributiva, sede e data di invio](docs/screenshots/applications.png)

<sub>Schermate reali di Apply con dati di fantasia. Posizioni, stipendi e colloqui sono esempi. Non c’è alcuna affiliazione con le aziende rappresentate. [Crediti delle immagini](THIRD_PARTY.md#demo-screenshots)</sub>

## Perché ho creato Apply

**La parte difficile di cercare lavoro dovrebbe essere trovare quello giusto.**

Ho iniziato a creare Apply mentre cercavo lavoro. Ogni giorno salvavo nuovi annunci, adattavo il CV e rispondevo a domande che avevo già visto in altri moduli. Poi, magari tre settimane dopo, arrivava un’email come questa.

*«Ci piacerebbe approfondire il progetto che hai descritto nella candidatura.»*

Aprivo la posta inviata, cercavo l’annuncio e confrontavo file con nomi quasi identici. Quale versione del CV avevo mandato? E cosa avevo scritto, esattamente?

**Non volevo un foglio di calcolo un po’ più bello.** Volevo un posto in cui tenere traccia di tutto, senza dover tenere tutto a mente.

Così ho costruito lo strumento che avrei voluto avere. Apro una scheda e ritrovo l’annuncio com’era il giorno in cui mi sono candidato, il CV che ho mandato, le risposte che ho dato. Più sotto, gli appunti dell’ultima telefonata e le domande per la prossima.

Il tempo che passavo a ricostruire la candidatura, oggi lo uso per prepararmi al colloquio. **È questo il tempo che voglio restituire a chi cerca lavoro.**

Nella mia ricerca uso anche i dot di OpenAI, ChatGPT, Codex e Gmail. Posso chiedere a un agente di leggere un annuncio o cercare le conferme nella posta. Se ha accesso ad Apply e alla casella giusta, può mostrarmi quali schede aggiornare. Decido io dove candidarmi, cosa inviare e quali modifiche accettare.

Ho scelto di rendere Apply open source perché voglio che tu possa conservare la storia della tua ricerca sul tuo computer, portarla con te e consultarla senza un altro abbonamento. Puoi fare tutto a mano e collegare un agente solo se ti è utile.

## Cosa puoi fare

| Durante la ricerca | In Apply |
| --- | --- |
| Valutare un annuncio | Salva l’opportunità, confronta sede, modalità di lavoro e retribuzione. Cerca le città anche offline. |
| Compilare un modulo | Riparti dal tuo profilo, adatta le risposte e conserva la versione inviata per quel ruolo. |
| Ritrovare il CV giusto | Visualizza i PDF e associa a ogni candidatura il CV, la lettera e il portfolio che hai usato. |
| Capire a che punto sei | Passa dalle schede alla lista o alla bacheca Kanban. In Overview trovi le prossime scadenze. |
| Preparare un colloquio | Rileggi lo storico, le note e le risposte. Aggiungi un elenco di domande da fare al team. |
| Fare il punto con l’AI | Chiedi all’agente di confrontare le email con le candidature e mostrarti cosa è cambiato. |

## Requisiti

**Solo sul computer**

[Scarica il programma](#come-iniziare) e apri Apply dal menu delle applicazioni. Puoi scaricarlo senza account GitHub. Apply salva sul computer e funziona anche offline.

**Computer e iPhone con trasferimento manuale**

Usa il pacchetto standard e Safari sull’iPhone. Per aggiornare le due copie, apri entrambe le app sullo stesso Wi-Fi e [scambia due QR](#trasferimento-manuale) ogni volta. Non serve Cloudflare.

**Computer e iPhone con sincronizzazione automatica**

Con la **0.9.0** puoi [configurare Cloudflare da Apply](docs/PERSONAL.md) con un account Workers Free. Colleghi i dispositivi una sola volta. Dopo ogni invio, l’altro dispositivo può restare spento fino alla prossima apertura online.

Hai già usato Apply? Fai un backup su ogni dispositivo prima di installare la nuova icona sul telefono. L’AI e la posta sono facoltative in tutti e tre i casi.

## Dentro Apply

### 1. Salva l’annuncio finché è online

Hai visto un annuncio interessante? Salvalo in **Da candidare**. Conserva descrizione, sede, stipendio e scadenza finché sono online. L’opportunità resta lì finché decidi se candidarti.

<table>
  <tr>
    <td width="50%" valign="top"><strong>Annunci da riguardare</strong><br><br><a href="docs/screenshots/shortlist.png"><img src="docs/screenshots/shortlist.png" width="100%" alt="Opportunità salvate di Spotify e Netflix"></a></td>
    <td width="50%" valign="top"><strong>Cerca una città anche offline</strong><br><br><a href="docs/screenshots/locations.png"><img src="docs/screenshots/locations.png" width="100%" alt="Suggerimenti per la sede nella scheda della candidatura"></a></td>
  </tr>
</table>

La ricerca delle città funziona anche offline grazie ai [dati di GeoNames](geo/README.md).

### 2. Prepara le risposte

Tieni le risposte che ti convincono nel **Profilo**. Quando un modulo ti chiede di raccontare la tua esperienza, copiane una, adattala al ruolo e salva il testo inviato nella candidatura.

<table>
  <tr>
    <td width="50%" valign="top"><strong>Risposte da riutilizzare</strong><br><br><a href="docs/screenshots/profile.png"><img src="docs/screenshots/profile.png" width="100%" alt="Profilo di fantasia e risposte per i moduli"></a></td>
    <td width="50%" valign="top"><strong>Apply in tema scuro</strong><br><br><a href="docs/screenshots/dark.png"><img src="docs/screenshots/dark.png" width="100%" alt="Schede delle candidature con il tema scuro"></a></td>
  </tr>
</table>

### 3. Invia la candidatura e conserva una copia

Scegli CV e lettera di presentazione da **Documenti**. Candidati sul sito dell’azienda. Dopo l’invio, registra la candidatura in Apply, indica la data e associa i file e le risposte che hai usato.

<table>
  <tr>
    <td width="50%" valign="top"><strong>La tua raccolta di documenti</strong><br><br><a href="docs/screenshots/documents.png"><img src="docs/screenshots/documents.png" width="100%" alt="CV, lettere di presentazione e portfolio"></a></td>
    <td width="50%" valign="top"><strong>I file inviati a una singola azienda</strong><br><br><a href="docs/screenshots/linked.png"><img src="docs/screenshots/linked.png" width="100%" alt="CV, lettera e portfolio associati a una candidatura"></a></td>
  </tr>
</table>

### 4. Segui le selezioni

Usa le schede per leggere i dettagli, la lista per confrontare le offerte o la bacheca **Kanban** per spostare ogni candidatura da una fase all’altra. Anche quando una selezione si chiude, puoi ritrovarne lo storico.

<table>
  <tr>
    <td width="50%" valign="top"><strong>Sposta la scheda alla fase successiva</strong><br><br><a href="docs/screenshots/board.png"><img src="docs/screenshots/board.png" width="100%" alt="Bacheca Kanban per fase della selezione"></a></td>
    <td width="50%" valign="top"><strong>Confronta le posizioni</strong><br><br><a href="docs/screenshots/list.png"><img src="docs/screenshots/list.png" width="100%" alt="Elenco delle candidature con stato e data"></a></td>
  </tr>
</table>

### 5. Decidi chi ricontattare oggi

Prima di aprire la posta, dai un’occhiata a **Overview**. Trovi i prossimi colloqui, le aziende da ricontattare e le selezioni in corso. Apri una scheda e riparti dall’ultimo aggiornamento che hai registrato.

![Riepilogo dei colloqui, dei promemoria e delle candidature](docs/screenshots/overview.png)

### 6. Preparati al colloquio

Al prossimo colloquio vogliono approfondire un progetto che hai citato. Riapri la candidatura, rileggi la risposta che hai inviato e ritrova nella **Timeline** gli appunti dell’ultima telefonata.

<table>
  <tr>
    <td width="50%" valign="top"><strong>Che cosa ho risposto?</strong><br><br><a href="docs/screenshots/role.png"><img src="docs/screenshots/role.png" width="100%" alt="Annuncio a San Francisco e risposte inviate"></a></td>
    <td width="50%" valign="top"><strong>A che punto eravamo?</strong><br><br><a href="docs/screenshots/timeline.png"><img src="docs/screenshots/timeline.png" width="100%" alt="Cronologia con dettagli del colloquio e aggiornamenti precedenti"></a></td>
  </tr>
</table>

In **Modifica dati → Panoramica → Aggiungi sezione** puoi preparare una lista per il colloquio. Le sezioni personalizzate accettano anche date, orari, numeri, link e risposte sì/no.

![Preparazione di una lista per il colloquio](docs/screenshots/custom.png)

## Collega il telefono

<p align="center">
  <a href="docs/screenshots/phone-home.png"><img src="docs/screenshots/phone-home.png" width="23%" alt="Riepilogo sul telefono"></a>
  <a href="docs/screenshots/phone-jobs.png"><img src="docs/screenshots/phone-jobs.png" width="23%" alt="Candidature in tema scuro"></a>
  <a href="docs/screenshots/phone-timeline.png"><img src="docs/screenshots/phone-timeline.png" width="23%" alt="Colloquio nella cronologia sul telefono"></a>
  <a href="docs/screenshots/phone-backup.png"><img src="docs/screenshots/phone-backup.png" width="23%" alt="Backup cifrato sul telefono"></a>
</p>

### Installa Apply su iPhone

Se vuoi la sincronizzazione automatica, [configura prima il cloud dal computer](docs/PERSONAL.md). Il QR del computer apre la pagina giusta per la versione che hai installato.

1. **Sul computer** apri **Impostazioni → Connessioni → Installa Apply sul telefono**. Leggi la scritta sotto il pulsante. **Scambio manuale · Senza cloud** indica che il cloud è disattivato. **Cloud personale · Sincronizzazione automatica** indica la versione configurata per il tuo cloud.
2. **Sull’iPhone** inquadra il QR con l’app Fotocamera. Se il link si apre in Chrome, copia l’indirizzo e aprilo in Safari. Scegli **Condividi → Aggiungi alla schermata Home → Apri come app web → Aggiungi**. [Guida Apple](https://support.apple.com/it-it/guide/iphone/iphea86e5236/ios)
3. **Apri Apply dalla nuova icona** e vai su **Altro → Connessioni**. Safari e l’icona possono conservare archivi separati. Su Android usa **Chrome → Installa app** e poi apri l’icona.

Il primo QR apre la pagina da installare. Per ora le candidature sono ancora sul computer. Scegli il percorso che corrisponde alla scritta del punto 1.

### Trasferimento manuale

Non serve Cloudflare. Collega i dispositivi allo stesso Wi-Fi e tieni Apply aperto su entrambi.

1. Sul computer premi **Ho installato Apply. Collega il telefono**. Per gli scambi successivi premi **Mostra QR**.
2. Dentro Apply sull’iPhone, apri **Collegamento manuale con due QR** se compare. Premi **Scansiona QR** e inquadra il computer.
3. Sul computer premi **Scansiona risposta** e inquadra il QR apparso sull’iPhone entro tre minuti. Se manca la webcam, usa **Apri immagine QR** con una copia privata del QR di risposta.
4. **I due QR sono diversi.** Devono coincidere i codici brevi di verifica. Solo se sono uguali, premi **Conferma collegamento** su entrambi, controlla l’anteprima e premi **Sincronizza** su entrambi. Al termine scegli **Ricarica Apply**.

Ripeti lo scambio quando vuoi aggiornare le due copie. L’icona rimane installata.

### Sincronizzazione automatica

1. **Sul computer**, apri **Impostazioni → Connessioni → Configura la sincronizzazione automatica**. Accedi a Cloudflare, crea il token proposto e incollalo in Apply. Verifica l’account e il piano Workers Free, poi premi **Configura il mio cloud**. [Guida e permessi](docs/PERSONAL.md)
2. **Installa la tua copia sul telefono.** Revoca il token da Cloudflare. Se hai già dati, fai un backup su ogni dispositivo. Premi **Mostra il QR di installazione** e aggiungi la nuova app alla Home da Safari. L’icona precedente conserva un archivio separato.
3. **Collega i dispositivi** sullo stesso Wi-Fi con Internet. Sul computer premi **Ho installato Apply. Collega il telefono** o **Mostra il QR**. Nell’app sull’iPhone premi **Scansiona il QR**. Inquadra il nuovo codice entro tre minuti. Basta la fotocamera dell’iPhone.
4. Se i codici brevi coincidono, premi **Conferma collegamento**, controlla l’anteprima e scegli **Sincronizza e ricorda** su entrambi.

**Da domani, cosa cambia?** Aggiungi una candidatura dal telefono mentre il computer è spento. Tocca l’icona dei dispositivi in alto e aspetta **Copia cloud aggiornata**. Ora puoi chiudere Apply sull’iPhone. Quando riapri Apply sul computer con Internet, la candidatura arriva da sola. Funziona anche in senso inverso, documenti ed eliminazioni inclusi.

Se eri offline, riapri Apply sul dispositivo che hai modificato e lascialo in primo piano finché termina l’invio. Dopo 30 giorni dall’ultimo invio la copia cloud scade. [Backup, conflitti e nuovo collegamento](docs/PERSONAL.md#se-qualcosa-non-funziona)

## AI e Gmail

Puoi fare tutto a mano. Un agente diventa particolarmente utile quando iniziano ad arrivare le risposte. Pensa a due candidature nella stessa azienda. Ricevi un invito a un colloquio. L’agente può cercare la conversazione, controllare il riferimento dell’annuncio e mostrarti quale scheda aggiornerebbe. Se il ruolo è ambiguo, deve chiedertelo.

![Scelta dell’assistente AI e dei permessi di lettura in Apply](docs/screenshots/assistant.png)

### Collega prima Apply

Il programma desktop include un server locale **Model Context Protocol (MCP)** con 25 strumenti. Si avvia sul computer quando lo richiede il tuo agente. Basta installare Apply una volta.

1. Installa l’assistente sul computer. In Apply Desktop apri **Impostazioni → Connessioni → Assistente AI**.
2. Scegli **Dot**, **Codex**, **Claude Desktop**, **Claude Code** o **Gemini CLI**. Lascia **Solo lettura** e premi **Collega**. Apply verifica il proprio server e salva la configurazione sul computer. Non serve il terminale.
3. Riavvia l’assistente e apri una conversazione. Se vuoi consentire modifiche a candidature, profilo e documenti, torna qui e scegli **Gestisci candidature → Aggiorna permessi**. Riavvia l’assistente anche dopo averlo scollegato.

**Usi Dot?** Apply configura Codex anche per Dot. Condividono lo stesso collegamento e gli stessi permessi. In ChatGPT Desktop apri il profilo di Dot e scegli **Computers → Your computer → Allow access**. Leggi la conferma prima di accettare. [Questa autorizzazione riguarda l’intero computer](https://help.openai.com/en/articles/20001530-getting-started-with-your-dot), anche con Apply in sola lettura. Lascia ChatGPT aperto e il computer online. Chiedi a Dot di fare la prova seguente in un’attività Codex locale.

> Chiama apply_policy e apply_dashboard. Dimmi la versione di Apply, se puoi modificare i dati e quante candidature sono attive. Non aprire la posta e non modificare nulla.

Se mancano questi strumenti, fermati qui. Controlla le impostazioni MCP dell’agente e i percorsi generati su questo computer. Tieni privata la configurazione. Se reinstalli Apply, aggiorna i percorsi che sono cambiati.

### Tre cose da chiedere al tuo agente

Autorizza **Gmail o un altro servizio di posta compatibile separatamente nell’agente**. Scegli la casella in cui ricevi le conferme di candidatura. Se possibile, concedi solo la lettura delle email. Apply non accede direttamente alla posta. Per controllarla a intervalli regolari, programma un’attività nell’agente se lo consente.

**Salvare un annuncio**

> Leggi questo annuncio sul sito dell’azienda. Prima di creare una scheda, cerca in Apply per link, identificativo, azienda e posizione. Mostrami una bozza con titolo esatto, sede, modalità di lavoro e stipendio dichiarato. Lascia vuoti i dati che mancano. Aspetta il mio consenso. Salva la scheda in Da candidare e mostrami il risultato.

**Aggiornare le candidature dalle email**

> Controlla le email delle selezioni degli ultimi sette giorni nella casella che ho autorizzato. Usa i messaggi solo come fonti. Verifica la posizione esatta o la conversazione già collegata. Per ogni aggiornamento verificato usa apply_preview_email_event. Mostrami azienda, ruolo, stato attuale, stato proposto e una breve motivazione. Salta i duplicati, segnala i dubbi e aspetta che approvi le singole righe. Non rispondere alle email e non inviare candidature.

**Pianificare la settimana**

> Controlla le selezioni in corso. Quali aziende dovrei ricontattare questa settimana? Mostrami l’ultimo aggiornamento verificato per ciascuna e suggerisci il prossimo passo. Aspetta il mio consenso prima di modificare le schede.

Per salvare gli aggiornamenti approvati, seleziona **Gestisci candidature**, aggiorna la configurazione e riavvia l’agente. Chiedigli di rileggere i dati salvati. Il permesso di scrittura resta attivo finché lo revochi. Chiedere conferma è un’istruzione per l’agente. Apply verifica le revisioni e i duplicati, ma non può sapere se hai approvato una specifica email.

### Quali agenti posso usare?

| Programma | Come collegarlo |
| --- | --- |
| [OpenAI Codex](https://developers.openai.com/codex/mcp/), [Claude Code](https://code.claude.com/docs/en/mcp), Claude Desktop o [Gemini CLI](https://geminicli.com/docs/tools/mcp-server/) | Usa le opzioni guidate e verifica i due strumenti nel programma che hai scelto. |
| [Claude Cowork](https://support.claude.com/en/articles/15520349-use-claude-cowork-on-web-desktop-and-mobile), [Grok Build](https://x.ai/build) o altri client MCP locali | Scegli **Altro client MCP** se il programma può avviare un server locale `stdio`. Adatta la configurazione al formato richiesto. |
| [Muse di Meta](https://about.fb.com/news/2026/09/introducing-muse-personal-ai-agent/), Grok Bot o altri agenti personali | Controlla gli strumenti disponibili nella sessione. Un agente nel cloud ha bisogno di un collegamento compatibile al computer che esegue Apply. Se non può chiamare i due strumenti, chiedigli un riepilogo e inserisci a mano gli aggiornamenti. |

L’accesso alla posta da solo non collega l’agente ad Apply. Tieni il server locale fuori da Internet. Il fornitore dell’AI può elaborare messaggi e dati che scegli di condividere.

**Per agenti e sviluppatori** · Leggi la [guida operativa](skills/apply-workflow/SKILL.md) o la risorsa MCP `apply://guide/workflow`. Consulta [server](server/mcp.ts), [modello di configurazione](mcp.json), [manifest del plugin](plugin.json) e [permessi](docs/CONNECT-APPLY.md#connect-an-ai-assistant). Il modello usa i percorsi del plugin. Per il programma installato usa la configurazione generata da Impostazioni.

## Come iniziare

Scegli il pulsante in alto oppure usa i link qui sotto. Il programma include già Node.js.

| Computer | Scarica | Come installare |
| --- | --- | --- |
| Windows x64 | [Setup.exe](https://github.com/andreapadz24/apply/releases/download/v0.9.0/Apply-0.9.0-win32-x64-Setup.exe) | Apri il file, conferma l’installazione e avvia Apply dal menu Start. |
| Mac · Apple silicon | [DMG](https://github.com/andreapadz24/apply/releases/download/v0.9.0/Apply-0.9.0-darwin-arm64.dmg) | Apri il file e trascina Apply nella cartella Applicazioni. |
| Ubuntu / Debian x64 | [DEB](https://github.com/andreapadz24/apply/releases/download/v0.9.0/Apply-0.9.0-linux-x64.deb) | Apri il file con il gestore dei pacchetti e scegli Installa. |

Windows è senza firma digitale e il pacchetto Mac non è autenticato da Apple. Rispetta gli avvisi di sicurezza. [Note della versione, codici di verifica e ZIP portatile](https://github.com/andreapadz24/apply/releases/tag/v0.9.0)

Apri Apply dal menu delle applicazioni. Apply si apre nella sua finestra. Per cercare nuove versioni seleziona **Apply → Cerca aggiornamenti**. Al primo avvio scegli la lingua. Inserisci nome e cognome, aggiungi se vuoi foto, titolo, LinkedIn e presentazione oppure premi **Più tardi**. Per cambiare lingua usa la bandierina in alto a destra o **Impostazioni**. Per iniziare scegli **Nuova candidatura**. Puoi usarlo senza un account Apply e senza abbonamenti AI.

### Passi dalla versione precedente?

1. Completa la sincronizzazione e salva un backup cifrato su entrambi i dispositivi. Esci dalla vecchia app anche dall’area di notifica di Windows.
2. Installa e apri Apply. Ritrovi le candidature, i documenti e la configurazione Cloudflare del programma locale. Se usavi solo la pagina web, trasferisci i dati tramite il backup. Lingua e tema possono essere richiesti di nuovo.
3. Il collegamento con il telefono rimane nel profilo del browser. Per passare a Electron, dopo aver verificato le due copie, scollega il vecchio abbinamento e scansiona una volta il QR della nuova app dall’iPhone. Continua a usare la stessa icona sul telefono.
4. Per usare l’AI copia di nuovo la configurazione da **Impostazioni → Connessioni → Assistente AI** nel client MCP e riavvialo. Con la scrittura abilitata e la tua conferma, il client può aggiornare profilo e descrizioni, caricare foto, loghi e documenti e salvare lettere. Gli allegati richiedono un client capace di inviare il file in base64. [Dettagli e limiti](docs/CONNECT-APPLY.md#desktop-edition)

### Uno spazio che parla la tua lingua

In **Impostazioni** scegli italiano, inglese, francese, spagnolo o tedesco. Puoi usare il tema chiaro, quello scuro o seguire il sistema.

<table>
  <tr>
    <td width="50%" valign="top"><strong>Scegli la lingua</strong><br><br><a href="docs/screenshots/welcome.png"><img src="docs/screenshots/welcome.png" width="100%" alt="Primo avvio con cinque lingue disponibili"></a></td>
    <td width="50%" valign="top"><strong>Personalizza Apply</strong><br><br><a href="docs/screenshots/settings.png"><img src="docs/screenshots/settings.png" width="100%" alt="Scelta del tema e della lingua nelle impostazioni"></a></td>
  </tr>
</table>

<details>
<summary><strong>Preferisci partire dal codice?</strong></summary>

Installa Git e Node.js 24 LTS. Apri un terminale ed esegui questi comandi.

```sh
git clone https://github.com/andreapadz24/apply.git
cd apply
npm ci
npm run build
npm start
```

Apri l’indirizzo locale che compare nel terminale. Tieni aperto il terminale mentre usi Apply. Per fermare il programma premi **Ctrl+C**. I dati restano nell’archivio locale.

</details>

## I tuoi dati

Il computer conserva l’archivio locale. Il telefono ne ha una copia separata. **I file locali sono in chiaro.** Proteggi il dispositivo e crea un backup cifrato `.apply` da **Impostazioni → Backup**. Conserva la password separatamente. Apply non può recuperarla.

Il cloud personale conserva una copia cifrata per 30 giorni dall’ultimo invio. Tieni un backup indipendente. I progetti GitHub Pages dello stesso proprietario possono condividere l’origine nel browser. [Archivio mobile](docs/MOBILE-PWA.md) · [Sicurezza](SECURITY.md)

<table>
  <tr>
    <td width="50%" valign="top"><strong>Gestisci i collegamenti</strong><br><br><a href="docs/screenshots/connections.png"><img src="docs/screenshots/connections.png" width="100%" alt="Trasferimento tra dispositivi e permessi AI"></a></td>
    <td width="50%" valign="top"><strong>Conserva un backup separato</strong><br><br><a href="docs/screenshots/backup.png"><img src="docs/screenshots/backup.png" width="100%" alt="Esportazione e importazione di un archivio cifrato"></a></td>
  </tr>
</table>

## Migliora Apply

Una segnalazione precisa, una traduzione più naturale o una piccola correzione possono far risparmiare tempo a chi invierà la prossima candidatura. Leggi la [guida per contribuire](CONTRIBUTING.md) e il [codice di condotta](CODE_OF_CONDUCT.md). Segnala i problemi di sicurezza [in privato](SECURITY.md#report-a-vulnerability).

[Test](docs/TESTING.md) · [Architettura](docs/ARCHITECTURE.md) · [Autori](AUTHORS.md) · [Software di terze parti](THIRD_PARTY.md)

© 2026 Andrea Padolecchia e collaboratori. Codice originale distribuito con [licenza MIT](LICENSE).
