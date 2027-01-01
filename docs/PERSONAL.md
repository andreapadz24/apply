# Apply dal tuo GitHub

[English](#english)

Questa anteprima usa solo dati fittizi. La prima configurazione richiede un account GitHub. I pacchetti sono prodotti dalla tua copia della repository. Il computer conserva l’archivio locale e include il runtime necessario. L’iPhone installa un’app web da GitHub Pages. Il computer rimane accessibile solo da se stesso.

## 1. Scegli come aggiornare i dispositivi

- **Manuale**. Apri Apply su entrambi, scambia i codici e conferma ogni trasferimento. Lascia vuoto il campo del cloud. Non serve Cloudflare.
- **Automatico**. Prepara il tuo account Cloudflare Workers Free come indicato sotto. Una volta collegati i dispositivi, basta aprire Apply quando sei online. Prima di chiudere verifica che la copia cifrata sia aggiornata. Dopo 30 giorni senza nuovi invii la copia scade. Conserva un backup separato.

## 2. Prepara la tua copia

1. Su GitHub premi **Fork → Create fork**. Mantieni il nome **apply**. Il fork è pubblico. Non aggiungerci mai il tuo archivio, file privati o credenziali.
2. In **Settings → Pages → Source** scegli **GitHub Actions**. Usa l’indirizzo predefinito del progetto, senza dominio personalizzato. Tutti i progetti Pages dello stesso proprietario condividono l’origine nel browser.
3. Apri **Actions** e abilita i workflow solo dopo aver controllato il codice che eseguirai.

### Solo per il cloud personale

Serve un account Cloudflare già attivo. GitHub non può aprirlo al tuo posto. Se hai già configurato il cloud per questa copia, mantieni lo stesso account e sottodominio.

1. Sul tuo account Workers Free individua il prefisso di `workers.dev`. Per `mio-spazio.workers.dev` userai solo `mio-spazio`. Il servizio si chiamerà `apply-<id numerico del fork>`. Il workflow crea o aggiorna quel servizio. Verifica che il nome sia libero o già dedicato a questa copia.
2. Crea un token limitato a questo account per la pubblicazione di Workers, con permesso di modifica degli script Workers. Non usare la chiave globale. La procedura non richiede un acquisto.
3. In **Settings → Environments** del fork crea **apply-cloud**. Limita la pubblicazione al ramo predefinito e imposta l’approvazione manuale se disponibile. Tra gli **Environment secrets** inserisci `CLOUDFLARE_ACCOUNT_ID` e `CLOUDFLARE_API_TOKEN`. Non incollarli nel codice, nei campi di avvio o nel QR.

Il prefisso è pubblico. Il token di pubblicazione serve solo al passaggio di deploy. Il Worker è raggiungibile da Internet. I controlli sull’origine del browser non impediscono a terzi di consumare quote del servizio. Il contenuto delle copie è cifrato sui dispositivi. Le quote gratuite sono condivise con gli altri progetti dello stesso account.

## 3. Genera i pacchetti

Apri **Actions → Apply personal → Run workflow** sul ramo predefinito. Lascia vuoto il prefisso per il trasferimento manuale oppure inserisci il tuo prefisso pubblico. Per preparare anche il telefono spunta la casella di pubblicazione. Con la casella vuota vengono creati soltanto gli installer di prova. Il QR funziona quando la pagina corrispondente è stata pubblicata.

Aspetta il completamento di tutti i controlli, inclusa la fase **phone**. In **Artifacts** scarica il pacchetto del tuo sistema ed estrailo. Il file `.sha256` permette di verificare che il download sia integro. Gli installer di anteprima non sono firmati. Rispetta gli avvisi del sistema operativo.

- **Windows**. Esegui il file che termina in `Setup.exe`. Dopo l’installazione apri Apply dal menu Start. Per chiudere il servizio usa l’icona nell’area di notifica e scegli **Quit Apply**.
- **Mac**. Apri il DMG, trascina Apply in Applicazioni e aprilo da lì. Verifica che il processore corrisponda al nome del file.
- **Debian o Ubuntu**. Installa il DEB e apri Apply dal menu delle applicazioni.

## 4. Collega il telefono

Sul computer apri **Impostazioni → Connessioni → Installa Apply sul telefono**. Leggi il QR con la fotocamera del telefono. Contiene soltanto la pagina GitHub Pages del tuo fork. Su iPhone usa Safari, **Condividi → Aggiungi alla schermata Home → Apri come app web**. Su Android usa il menu di Chrome e scegli **Installa app**. Apri Apply dalla nuova icona prima di inserire dati.

Per il cloud, premi **Ho installato Apply. Collega il telefono** sul computer. Sul telefono scegli **Altro → Connessioni → Scansiona il QR**. Controlla che il codice breve coincida, conferma e scegli **Sincronizza e ricorda** su entrambi. Se hai già installato l’app del fork, salta il QR di installazione. In modalità manuale segui le due scansioni guidate o usa i codici testuali.

## Aggiornamenti e dati

Prima di cambiare versione, esporta un backup cifrato da ogni dispositivo. Il browser e l’app installata possono avere archivi separati. Per le modifiche di versione usa **Sync fork**, controlla le modifiche, ripeti il workflow e installa il nuovo pacchetto dopo aver chiuso il precedente. Se cambia il servizio, scollega prima i dispositivi online dalla vecchia versione. Autorizza nuovamente il collegamento nella nuova. Aggiorna anche il percorso MCP nel tuo assistente se è cambiato.

## English

Use fictional records during the preview. Fork this project under the name **apply**. Enable **Settings → Pages → GitHub Actions** with the default project URL. Other Pages projects under the same owner share the browser origin. Review the workflow before enabling it. Never commit your records or credentials.

For manual transfer, leave the subdomain empty. For automatic sync, use an existing Cloudflare Workers Free account. Create the **apply-cloud** environment on the default branch. Store **CLOUDFLARE_ACCOUNT_ID** and **CLOUDFLARE_API_TOKEN** as environment secrets. Scope the token to that account and Workers script editing. Use only the public prefix of your workers.dev subdomain as input. The workflow creates or updates the Worker named `apply-<numeric fork ID>`. Verify ownership before deployment. The Worker is publicly reachable and requests count against your account quotas.

Run **Actions → Apply personal** on the default branch. Check the publication box to deploy the fork’s phone app and optional personal Worker. Leaving it unchecked only builds test installers. After all jobs succeed, download and extract the matching artifact. The preview installers are unsigned. Respect OS warnings. Run Setup on Windows, drag the app from the DMG into Applications on macOS, or install the DEB on Debian or Ubuntu.

Choose **Settings → Connections → Install Apply on your phone**. Scan the installation QR with the phone camera and add Apply to the Home Screen. Launch from that icon. Scan the separate pairing QR inside Apply, compare the short codes and confirm on both devices. A manual transfer requires both devices each time. The encrypted cloud copy expires 30 days after its last upload. Back up each device separately before switching builds. To update, review and sync your fork, rerun the workflow and install the new package. Unlink online before changing cloud accounts.
