# Sincronizzare Apply sul computer e sull’iPhone

[English](#english) · [Torna al README](../README.it.md)

**Se vuoi solo installare Apply sul telefono, fermati qui.** Il [pacchetto standard](../README.it.md#come-iniziare) include la procedura per [installare l’app e trasferire i dati a mano](../README.it.md#collega-il-telefono). Basta lo stesso Wi-Fi e uno scambio di due QR per ogni trasferimento. Puoi usare Apply senza Cloudflare, senza account GitHub e senza AI.

## Procedura guidata dalla 0.7.0-beta.3

Ti servono Apply sul computer, un account Cloudflare con **Workers Free**, Safari sull’iPhone e il Wi-Fi per il primo collegamento. Dopo aver scaricato il programma, puoi fare tutto da Apply e Cloudflare. Se hai ancora la beta.2, usa la procedura avanzata qui sotto o passa a una versione che include la procedura guidata.

1. **Prima salva una copia.** Se usi già Apply, esporta un backup da **Impostazioni → Backup** su ciascun dispositivo. La nuova icona del telefono usa un archivio separato. Conserva la vecchia finché non hai verificato i dati.
2. **Sul computer** vai su **Impostazioni → Connessioni → Configura la sincronizzazione automatica**. Se è la prima volta, crea un account gratuito, verifica l’email e torna alla procedura.
3. **Premi Crea il token su Cloudflare.** Scegli il tuo account e controlla che il [modulo precompilato](https://developers.cloudflare.com/fundamentals/api/how-to/account-owned-token-template/) richieda soltanto **Workers Scripts → Edit**. Questo permesso consente di modificare tutti i Worker di quell’account. Conferma con **Create Token**, copia il codice e incollalo solo nella finestra locale di Apply. Evita la chiave API globale. Non inviarlo in chat.
4. **Premi Verifica account.** Se richiesto, cerca **Copy account ID** nella dashboard e incolla l’ID. Controlla che il piano sia **Workers Free** e premi **Configura il mio cloud**. Se Cloudflare chiede un indirizzo, scegli il prefisso gratuito in **Workers & Pages**, torna in Apply e riprova. Non serve comprare un dominio. Apply non modifica il piano. I progetti dello stesso account condividono le [quote gratuite](https://developers.cloudflare.com/durable-objects/platform/pricing/).
5. **Quando vedi Cloud pronto**, apri il collegamento per revocare il token chiamato **Apply** in Cloudflare. Revocalo anche se abbandoni la configurazione. Il programma conserva l’indirizzo pubblico e l’identificativo della versione. Non salva il token. Il servizio rimane attivo dopo la revoca.
6. **Premi Mostra il QR di installazione.** Inquadralo con Fotocamera. Apri in Safari e scegli **Condividi → Aggiungi alla schermata Home → Aggiungi**. Apri la nuova icona, poi **Altro → Connessioni**. Se hai dati solo sul vecchio telefono, importa il backup nella nuova app prima del collegamento.
7. **Collega i dispositivi.** Sul PC premi **Ho installato Apply. Collega il telefono**. Dentro Apply sull’iPhone premi **Scansiona il QR**. Controlla i codici brevi, conferma su entrambi, leggi le anteprime e premi **Sincronizza e ricorda**. Per la prova usa dati fittizi. Attendi **Copia cloud aggiornata** prima di chiudere.

<p align="center">
  <img src="screenshots/cloud-access-it.png" width="46%" alt="Primo passaggio con il pulsante per creare il token su Cloudflare">
  <img src="screenshots/cloud-confirm-it.png" width="46%" alt="Secondo passaggio con account dimostrativo e conferma del piano Workers Free">
</p>

Se la pagina tarda ad attivarsi, premi **Verifica di nuovo**. Apply riprende la verifica dello stesso servizio. La pagina pubblica contiene il programma. Dopo il collegamento la copia cifrata resta disponibile per 30 giorni dall’ultimo invio. L’aggiornamento del computer da solo non ripubblica l’app mobile. Conserva backup indipendenti.

## Alternativa avanzata con GitHub

Per i pacchetti personalizzati e la beta.2 puoi usare il metodo seguente. GitHub prepara un programma per il computer, una pagina per l’iPhone e un servizio di sincronizzazione sul tuo account Cloudflare. I due programmi ricevono l’indirizzo del servizio durante la creazione. Per questo ti servono il programma e la pagina generati dalla stessa copia.

> **Beta per dati fittizi.** Il codice e la pagina di installazione sono pubblici. Gli archivi locali restano sui dispositivi. La copia cloud è cifrata. Gli altri progetti GitHub Pages dello stesso proprietario possono condividere l’origine nel browser. [Dettagli sulla sicurezza](../SECURITY.md)

## Prima di iniziare

- Un account GitHub personale e un account Cloudflare con **Workers Free**. Puoi usare un account esistente. Non devi acquistare un dominio o attivare un abbonamento. Le [quote gratuite](https://developers.cloudflare.com/durable-objects/platform/pricing/) sono condivise con gli altri progetti dello stesso account. Se si esauriscono, la sincronizzazione può interrompersi.
- Windows x64, Mac con chip Apple oppure Ubuntu o Debian x64. Sull’iPhone usa Safari e la fotocamera. Per il primo collegamento tieni entrambi sulla stessa rete Wi-Fi con Internet.
- Se usi già Apply, su **ogni dispositivo** apri **Impostazioni → Backup**, scegli una password di almeno 12 caratteri, esporta il file `.apply` e verifica di averlo salvato. Conserva la password separatamente. Non cancellare l’app precedente o i suoi dati.

## 1. Crea la tua copia su GitHub

1. Accedi a GitHub sul computer. Apri [Apply](https://github.com/andreapadz24/apply) e premi **Fork → Create a new fork**. Scegli il tuo account, mantieni il nome **apply** e conferma con **Create fork**.
2. Verifica che in alto compaia **il tuo nome utente / apply**. Da qui in avanti lavora nella tua copia, detta *fork*. È pubblica. Tieni fuori dal codice CV, backup, dati personali e credenziali.
3. Apri **Settings → Pages → Build and deployment**. In **Source** seleziona **GitHub Actions**. Mantieni l’indirizzo predefinito del progetto.
4. Controlla [le operazioni che GitHub eseguirà](../.github/workflows/personal.yml), poi apri **Actions** e abilita i workflow se richiesto.

## 2. Prepara Cloudflare

1. Apri [Cloudflare](https://dash.cloudflare.com/), scegli l’account e vai su **Workers & Pages**. Se richiesto, scegli il tuo [sottodominio workers.dev](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/). Se l’indirizzo è `mio-spazio.workers.dev`, annota solo **`mio-spazio`**. Questo prefisso è pubblico.
2. Copia [Account ID](https://developers.cloudflare.com/fundamentals/account/find-account-and-zone-ids/). Nella ricerca della dashboard puoi digitare **Copy account ID**.
3. In **My Profile → API Tokens → Create Token**, crea un [token personalizzato](https://developers.cloudflare.com/fundamentals/api/get-started/create-token/). Imposta **Account → Workers Scripts → Edit** e limita **Account Resources** a questo account. Copia il valore generato. Evita la chiave API globale.

Non devi creare a mano il servizio. Il workflow crea o aggiorna il Worker `apply-<id numerico del fork>`. Se hai già un servizio con quel nome, verifica che sia dedicato a questa copia.

## 3. Salva i due valori in GitHub

Nel tuo fork apri **Settings → Environments → New environment**. Scrivi esattamente **`apply-cloud`** e premi **Configure environment**. Limita la pubblicazione al ramo predefinito `main`. Se disponibile, puoi richiedere un’approvazione manuale.

Sotto **Environment secrets** premi **Add environment secret** due volte.

| Nome da copiare | Valore |
| --- | --- |
| `CLOUDFLARE_ACCOUNT_ID` | L’Account ID del punto 2 |
| `CLOUDFLARE_API_TOKEN` | Il token creato al punto 2 |

Conserva i valori solo nei segreti dell’ambiente. Non incollarli in chat, nel codice, in una segnalazione o nei campi della schermata successiva.

## 4. Fai preparare le due app a GitHub

1. Nel tuo fork apri **Actions → Apply personal → Run workflow** e scegli `main`.
2. In **Optional workers.dev prefix for personal sync** inserisci solo il prefisso pubblico, per esempio `mio-spazio`. Lasciandolo vuoto ottieni la modalità manuale.
3. Spunta **Publish my fork on GitHub Pages and deploy my personal Worker if configured**. Senza la spunta GitHub crea solo gli installer. Premi **Run workflow**.
4. Apri l’esecuzione, approva eventuali richieste previste e aspetta il segno verde su **packages**, **sync** e **phone**. Per la sincronizzazione automatica devono riuscire tutti e tre. [Come avviare un workflow](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow)
5. In fondo a quell’esecuzione, sotto **Artifacts**, scarica lo ZIP del tuo computer. Estrailo e chiudi la vecchia versione. Su Windows scegli **Quit Apply** dall’icona nell’area di notifica.

| Computer | ZIP da scegliere | File da aprire |
| --- | --- | --- |
| Windows x64 | `Apply-windows-latest` | Il file che finisce in `Setup.exe` |
| Mac con chip Apple | `Apply-macos-latest` | Apri il `.dmg` e trascina Apply in Applicazioni |
| Ubuntu o Debian x64 | `Apply-ubuntu-latest` | Installa il `.deb` con il gestore dei pacchetti |

Il file `.sha256` serve a verificare il download. Gli installer beta non sono firmati. Rispetta gli avvisi del sistema operativo.

## 5. Installa e collega l’iPhone

1. Apri il nuovo programma sul computer. In **Impostazioni → Connessioni** cerca **Cloud personale · Sincronizzazione automatica**. Se vedi **Scambio manuale · Senza cloud**, controlla il prefisso e il pacchetto che hai aperto prima di proseguire.
2. Premi **Installa Apply sul telefono**. Con **Fotocamera** sull’iPhone inquadra il QR di installazione. Apri il link in Safari. L’indirizzo deve essere quello del tuo fork, per esempio `https://tuonome.github.io/apply/`.
3. Tocca **Condividi → Aggiungi alla schermata Home**, attiva **Apri come app web** e premi **Aggiungi**. [Istruzioni Apple](https://support.apple.com/it-it/guide/iphone/iphea86e5236/ios). Su Android usa **Chrome → Installa app**.
4. Apri l’icona appena creata. Safari, una vecchia icona e la nuova app possono avere archivi separati. Se ti mancano dati, usa **Backup → Importa backup** e controlla l’anteprima prima di confermare. Conserva entrambe le copie in caso di conflitto.
5. Sul computer premi **Ho installato Apply. Collega il telefono**. Nell’app sull’iPhone vai su **Altro → Connessioni → Scansiona il QR**. Inquadra il nuovo codice entro tre minuti. Se l’app del fork è già installata, basta **Mostra il QR** sul computer. Non serve la webcam del PC.
6. Confronta i codici brevi e procedi solo se sono uguali. Premi **Conferma collegamento** su entrambi, controlla l’anteprima e premi **Sincronizza e ricorda** su entrambi. Aspetta **Copia cloud aggiornata**.

Il primo QR apre la pagina da installare. Il secondo collega i dispositivi. Tieni privato il codice di collegamento. Di norma non devi ripetere queste scansioni.

## Prova in un minuto

Chiudi Apply sul computer. Aggiungi una candidatura fittizia sull’iPhone. Tocca l’icona dei dispositivi in alto e aspetta **Copia cloud aggiornata**. Chiudi Apply sull’iPhone, riaprilo sul computer con Internet e cerca la nuova scheda. Puoi ripetere la prova in senso inverso.

La sincronizzazione include documenti ed eliminazioni. Se hai modificato dati offline, riapri Apply con Internet sul dispositivo di partenza e attendi l’invio in primo piano. Una copia cifrata può arrivare a 72 MiB. Conserva sempre un backup separato.

## Se qualcosa non funziona

| Cosa vedi | Cosa controllare |
| --- | --- |
| Il QR apre una pagina inesistente | Controlla che **phone** sia verde e che il QR provenga dall’installer del tuo fork. |
| **sync** è saltato o fallito | Controlla prefisso, casella di pubblicazione, ambiente `apply-cloud`, nomi dei segreti e permessi del token. |
| Apply chiede due QR per ogni trasferimento | Controlla che entrambi usino lo stesso fork. I pulsanti della repo originale scaricano il pacchetto manuale. |
| L’invio è in attesa | Tieni Apply aperto online sul dispositivo modificato. Se il problema continua, controlla dimensione dell’archivio e quote. |
| **Copia cloud scaduta o eliminata** | La copia scade 30 giorni dopo l’ultimo invio. Fai un backup su entrambi, scollegali e ripeti il collegamento. |
| Le modifiche sono incompatibili | Salva entrambi gli archivi prima di risolvere il conflitto. [Limiti e recupero](CONNECT-APPLY.md#automatic-sync) |

Per aggiornare il programma, controlla le modifiche, usa **Sync fork**, riesegui il workflow con lo stesso account e prefisso e reinstalla il pacchetto personale. Prima di cambiare servizio, scollega entrambi i dispositivi online e poi collegali di nuovo nella nuova versione. Se è cambiato il percorso del programma, aggiorna anche la configurazione MCP.

## English

[Back to the README](../README.md)

**Just want Apply on your iPhone?** Use the [standard download](../README.md#get-started) and [manual transfer](../README.md#connect-your-phone). Connect both devices to the same Wi-Fi and exchange two QR codes per transfer. No GitHub login, Cloudflare account or AI required.

### Guided setup starting with 0.7.0-beta.3

Use the desktop app, Cloudflare **Workers Free**, Safari on iPhone and the same Wi-Fi for initial pairing. After downloading Apply, you only need Apply and Cloudflare. For beta.2, use the advanced instructions below or upgrade to a build with guided setup.

1. Back up each device in **Settings → Backup**. The new phone icon uses separate storage. Keep the original until you verify the new copy.
2. On your computer, open **Settings → Connections → Set up automatic sync**. If necessary, create a free account, verify your email and return to Apply.
3. Select **Create token on Cloudflare**, choose your account and check the [prefilled form](https://developers.cloudflare.com/fundamentals/api/how-to/account-owned-token-template/). It only needs **Workers Scripts → Edit**. This can change every Worker in the selected account. Click **Create Token** and paste the token only into the local Apply window. Never use your global API key or send the token in chat.
4. Click **Check account**. If prompted, search the dashboard for **Copy account ID** and paste the ID. Verify **Workers Free** and select **Set up my cloud**. If needed, choose a free workers.dev address in **Workers & Pages** and retry. Apply never changes your plan. Projects share the account’s [free quotas](https://developers.cloudflare.com/durable-objects/platform/pricing/).
5. When the cloud is ready, follow the link to revoke the **Apply** token in Cloudflare. Revoke it if you cancel too. Apply saves the public address and build ID. The token is discarded and sync works after revocation.
6. Select **Show installation QR code**. Scan with Camera, then open Safari and choose **Share → Add to Home Screen → Add**. Launch the new icon and open **Other → Connections**. Restore your backup first if the old phone app has unique records.
7. On the computer select **Apply is installed. Connect phone**. Inside Apply on iPhone choose **Scan QR code**. Compare the short codes, confirm on both devices, review the previews and select **Sync and remember**. Test with fictional records and wait for **Cloud copy up to date** before closing.

If activation takes time, click **Check again** to verify the same service. The installation page contains public app files. After pairing, encrypted copies expire 30 days after the last upload. Updating the computer alone does not redeploy the phone app. Keep independent backups.

### Advanced GitHub alternative

For custom builds and beta.2, use the following steps. GitHub builds your desktop installer and phone app with the address of your own Cloudflare sync service. You need both builds from the same fork. After an upload, the other device can stay off until you open Apply online.

### Before you start

- A GitHub account and a Cloudflare account on **Workers Free**. You can reuse an existing account. No paid plan or domain purchase required. Projects on the same account share [free quotas](https://developers.cloudflare.com/durable-objects/platform/pricing/). Sync can pause if you reach a limit.
- Windows x64, an Apple silicon Mac or Debian or Ubuntu x64. Use Safari and the camera on iPhone. Use the same Wi-Fi with internet access for initial pairing.
- **Use fictional records in this preview.** The source and installation page are public. Local archives stay on the devices. The cloud copy is encrypted. Other GitHub Pages projects under the same owner can share the browser origin. [Security details](../SECURITY.md)
- Already using Apply? On **each device**, go to **Settings → Backup**, choose a password of at least 12 characters and export an encrypted `.apply` file. Check that you saved the file and keep its password separately. Keep the old app and data until you verify the new copies.

### 1. Create your GitHub fork

1. Sign in on your computer. Open [Apply](https://github.com/andreapadz24/apply), choose **Fork → Create a new fork**, select your account, keep the name **apply** and click **Create fork**.
2. Check that the repository now reads **your username / apply**. Complete the remaining steps in that copy, called a fork. Keep CVs, backups and credentials out of its public files.
3. In **Settings → Pages → Build and deployment**, set **Source** to **GitHub Actions**. Keep the default project URL.
4. Review [the workflow](../.github/workflows/personal.yml), then open **Actions** and enable workflows if asked.

### 2. Prepare Cloudflare

1. Open [Cloudflare](https://dash.cloudflare.com/), select your account and open **Workers & Pages**. Set up your [workers.dev subdomain](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/) if prompted. For `my-space.workers.dev`, write down just **`my-space`**. This prefix is public.
2. Copy your [Account ID](https://developers.cloudflare.com/fundamentals/account/find-account-and-zone-ids/). You can search the dashboard for **Copy account ID**.
3. In **My Profile → API Tokens → Create Token**, make a [custom token](https://developers.cloudflare.com/fundamentals/api/get-started/create-token/). Choose **Account → Workers Scripts → Edit**. Limit **Account Resources** to this account and copy the generated token. Keep the global API key out of this setup.

The workflow creates or updates the Worker named `apply-<numeric fork ID>`. If it already exists, confirm that it belongs to this project before continuing.

### 3. Store the two values on GitHub

In your fork, open **Settings → Environments → New environment**. Enter **`apply-cloud`**, choose **Configure environment** and restrict deployments to the default branch `main`. You can enable manual approvals if available.

Under **Environment secrets**, click **Add environment secret** twice.

| Exact name | Value |
| --- | --- |
| `CLOUDFLARE_ACCOUNT_ID` | Account ID from step 2 |
| `CLOUDFLARE_API_TOKEN` | API token from step 2 |

Keep these values in environment secrets. Never paste them into chat, project files, an issue or the workflow form.

### 4. Build and install your personal edition

1. In your fork, open **Actions → Apply personal → Run workflow** and select `main`.
2. In **Optional workers.dev prefix for personal sync**, enter only the prefix, such as `my-space`. Leaving it blank selects manual transfer.
3. Check **Publish my fork on GitHub Pages and deploy my personal Worker if configured**. Leaving this unchecked only builds installers. Click **Run workflow**.
4. Open the run, approve any pending deployments and wait for **packages**, **sync** and **phone** to turn green. All three must succeed for automatic sync. [GitHub workflow instructions](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow)
5. Under **Artifacts** at the bottom of that run, download the ZIP for your computer and extract it. Close your previous app. On Windows, choose **Quit Apply** from the system tray.

| Computer | Artifact | What to open |
| --- | --- | --- |
| Windows x64 | `Apply-windows-latest` | Run the file ending in `Setup.exe`. |
| Mac with Apple silicon | `Apply-macos-latest` | Open the `.dmg` and drag Apply into Applications. |
| Ubuntu or Debian x64 | `Apply-ubuntu-latest` | Open the `.deb` with your package manager. |

The `.sha256` file lets you verify the download. Preview installers are unsigned. Respect OS warnings.

### 5. Install and pair your iPhone

1. Open the new desktop program and go to **Settings → Connections**. Look for **Personal cloud · Automatic sync**. If it says **Manual transfer · No cloud**, check the workflow input and the installer you opened.
2. Choose **Install Apply on your phone**. Use **Camera** on the iPhone to scan the installation QR and open it in Safari. The address should belong to your fork, for example `https://yourname.github.io/apply/`.
3. Tap **Share → Add to Home Screen**, turn on **Open as Web App** and tap **Add**. [Apple’s guide](https://support.apple.com/guide/iphone/iphea86e5236/ios). On Android, use **Chrome → Install app**.
4. Launch Apply from the new icon. Safari, an older icon and this installation can have separate archives. If records are missing, use **Backup → Import backup** and review the preview before confirming. Keep both backups if there is a conflict.
5. On the computer, choose **Apply is installed. Connect phone**. In Apply on your phone, open **Other → Connections → Scan QR code** and scan the new code within three minutes. If you already have the fork’s app installed, choose **Show QR code** on the computer. No desktop webcam needed.
6. Only continue if the short codes match. Choose **Confirm connection** on both devices, check the preview and select **Sync and remember** on both. Wait for **Cloud copy up to date**.

The first QR opens the installation page. The second pairs the devices. Keep the pairing code private. Under normal use you won’t need to scan again.

### Test it in a minute

Close Apply on your computer. Add a fictional role on the iPhone. Tap the devices icon at the top and wait for **Cloud copy up to date**. Close Apply on your iPhone, reopen it online on the computer and look for the new role. Try the reverse direction too.

Sync includes documents and deletions. After an offline edit, reopen Apply online on the device you edited and keep it in the foreground until the upload completes. The encrypted copy has a 72 MiB limit. Keep a separate backup.

### Troubleshooting

| What you see | What to check |
| --- | --- |
| The installation QR opens a missing page | Check that **phone** succeeded and that you opened the installer from your fork. |
| **sync** failed or was skipped | Check the prefix, publish box, `apply-cloud` environment, secret names and token permissions. |
| Two QR codes for every transfer | Check that both apps come from the same configured fork. The main release buttons download the manual edition. |
| Upload pending | Leave the edited device online with Apply open. Check the archive size and quotas if it persists. |
| **Cloud copy expired or deleted** | The copy expires 30 days after its last upload. Back up both devices, unlink them and pair again. |
| Incompatible changes | Save both archives before resolving the conflict. [Limits and recovery](CONNECT-APPLY.md#automatic-sync) |

To update, review the changes, choose **Sync fork**, rerun the workflow with the same account and prefix, then install the new personal package. Unlink online on both devices before changing services and pair again afterwards. Refresh your MCP configuration if the program path changes.
