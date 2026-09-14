# Guia completa de configuració · Centre de Control ELNA

Aquesta guia parteix de zero i no requereix que comparteixis cap contrasenya ni donis accés al teu compte. Primer provaràs la web amb dades fictícies; després crearàs el Google Sheets, hi connectaràs Apps Script i, finalment, publicaràs la part pública a GitHub Pages.

Temps orientatiu de la primera configuració: 35–50 minuts.

## 0. Què tindràs al final

Tindràs dues adreces diferents:

| Adreça | Qui la utilitza | Què permet fer |
|---|---|---|
| `https://EL_TEU_USUARI.github.io/centre-control-elna/` | Alumnat i projecció d’aula | Consultar la missió i sol·licitar validacions |
| `https://script.google.com/macros/s/.../exec?view=admin` | Només el docent | Validar, retornar, editar equips, fases i punts |

El Google Sheets actua com a base de dades, però **no cal compartir-lo amb l’alumnat**.

## 1. Prova la web abans de configurar res

1. Descomprimeix el paquet `centre-control-elna`.
2. Entra a la carpeta resultant.
3. Fes doble clic a `index.html`.
4. Comprova que a dalt a la dreta diu `MODE DEMO`.
5. Obre un equip i consulta el seu progrés.
6. Prem `Sol·licita validació`, tria un equip disponible, marca els checks i envia la petició.
7. Recarrega la pàgina: en aquest ordinador continuarà apareixent com a sol·licitada.

En mode demo, l’estat només es desa al navegador actual. És útil per provar el disseny, però no per treballar amb la classe.

## 2. Crea el Google Sheets que desarà les dades

1. Entra a Google Drive amb el compte que utilitzaràs com a docent.
2. Crea un full de càlcul buit.
3. Anomena’l, per exemple, `Centre de Control ELNA · Dades`.
4. No el comparteixis públicament.
5. Dins del full, obre `Extensions` → `Apps Script`.

És important crear Apps Script des de dins del full: així el projecte queda vinculat al document correcte.

## 3. Copia el backend a Apps Script

### 3.1. Fitxer Code.gs

1. A l’editor d’Apps Script ja hi haurà un fitxer anomenat `Code.gs`.
2. Esborra el contingut de mostra.
3. Obre el fitxer `backend/Code.gs` del paquet.
4. Copia’n **tot** el contingut i enganxa’l al `Code.gs` d’Apps Script.
5. Desa amb la icona del disquet o `Ctrl+S` / `Cmd+S`.

### 3.2. Fitxer Admin.html

1. A la columna esquerra d’Apps Script, prem `+` al costat de `Fitxers`.
2. Tria `HTML`.
3. Escriu exactament `Admin` com a nom. L’editor hi afegirà `.html`.
4. Obre `backend/Admin.html` del paquet.
5. Copia’n tot el contingut i enganxa’l al nou fitxer.
6. Desa de nou.

Al projecte d’Apps Script han d’aparèixer, com a mínim:

- `Code.gs`
- `Admin.html`

### 3.3. Manifest opcional

No és imprescindible. El fitxer `backend/appsscript.json` només fixa la zona horària `Europe/Madrid` i el motor V8.

Si el vols utilitzar:

1. Obre `Configuració del projecte` a Apps Script.
2. Activa `Mostra el fitxer de manifest appsscript.json a l’editor`.
3. Torna a `Editor`, obre `appsscript.json` i substitueix-ne el contingut pel del paquet.
4. Desa.

Si el teu centre utilitza una altra zona horària, conserva la del compte o modifica aquest valor.

## 4. Inicialitza les pestanyes i les dades

1. A la barra superior d’Apps Script, obre el selector de funcions.
2. Selecciona `setupELNA`.
3. Prem `Executa`.
4. Google et demanarà autorització la primera vegada:
   - selecciona el teu compte;
   - revisa els permisos;
   - accepta l’accés al full de càlcul.
5. Quan acabi, torna al Google Sheets.
6. Recarrega la pestanya del navegador.

Haurien d’aparèixer aquestes pestanyes:

`CONFIG`, `EQUIPS`, `SECTORS`, `FASES`, `PUNTS`, `CHECKS`, `PROGRES`, `SOLLICITUDS` i `REGISTRE`.

També apareixerà el menú `🚀 Missió ELNA`.

`setupELNA()` és idempotent: si l’executes de nou, crea allò que falti però no substitueix les taules que ja contenen dades. Tot i així, fes una còpia del full abans de fer canvis massius.

## 5. Configura la contrasenya docent

1. Al Google Sheets, obre `🚀 Missió ELNA`.
2. Tria `2 · Configurar contrasenya docent`.
3. Escriu una contrasenya única i llarga. Recomanació: una frase de 14 caràcters o més.
4. Repeteix-la quan se’t demani.

La contrasenya:

- no s’escriu a `Code.gs`;
- no es desa al Google Sheets;
- no s’ha de posar a `config.js`;
- es transforma en una empremta dins de les propietats privades d’Apps Script.

Si la tornes a configurar, totes les sessions docents obertes queden revocades.

## 6. Desplega Apps Script com a aplicació web

Apps Script executa `doGet` i `doPost` quan el projecte es desplega com a web app. La documentació oficial de Google és: [Web apps d’Apps Script](https://developers.google.com/apps-script/guides/web).

1. A l’editor d’Apps Script, prem `Desplega` → `Desplegament nou`.
2. Al costat de `Selecciona el tipus`, prem la roda dentada.
3. Tria `Aplicació web`.
4. Escriu una descripció, per exemple `ELNA v1`.
5. A `Executa com a`, tria **Jo**.
6. A `Qui hi té accés`, tria **Qualsevol persona**.
7. Prem `Desplega`.
8. Si Google torna a demanar permisos, accepta’ls.
9. Copia l’adreça de l’aplicació web. Ha d’acabar en `/exec`.

Exemple de forma correcta:

```text
https://script.google.com/macros/s/IDENTIFICADOR_LLARG/exec
```

No utilitzis l’adreça acabada en `/dev`: només funciona per a l’usuari que edita el projecte.

### Si no apareix “Qualsevol persona”

Alguns dominis educatius de Google Workspace impedeixen desplegaments anònims. No intentis evitar la política del centre. Demana a l’administrador que habiliti aquesta opció o que aprovi el projecte. L’opció `Qualsevol usuari amb un compte de Google` pot provocar pantalles d’inici de sessió i no és fiable per a una web pública carregada des de GitHub Pages.

## 7. Comprova el backend abans de connectar GitHub

Enganxa l’URL `/exec` al navegador i afegeix:

```text
?action=publicState
```

L’adreça completa serà semblant a:

```text
https://script.google.com/macros/s/IDENTIFICADOR/exec?action=publicState
```

Si tot funciona, veuràs text JSON que comença aproximadament així:

```json
{"ok":true,"version":"1.0.0"}
```

Després prova el panell docent afegint `?view=admin` a l’URL `/exec`:

```text
https://script.google.com/macros/s/IDENTIFICADOR/exec?view=admin
```

1. Inicia sessió amb la contrasenya que acabes de crear.
2. Comprova que veus les quatre pestanyes: `Validacions`, `Progrés i ritme`, `Equips` i `Contingut`.
3. Desa aquesta adreça als marcadors del navegador. No cal facilitar-la a l’alumnat.

## 8. Connecta la web pública amb Apps Script

Obre `config.js` amb un editor de text. Modifica només aquests dos valors:

```js
API_URL: "https://script.google.com/macros/s/IDENTIFICADOR/exec",
DEMO_MODE: false,
```

Comprova especialment que:

- l’adreça va entre cometes;
- acaba en `/exec`;
- hi ha una coma al final de la línia;
- `false` no porta cometes.

Pots deixar `REFRESH_SECONDS: 45`. La pantalla també té un botó d’actualització manual.

Ara torna a obrir `index.html`. Hauria de dir `EN LÍNIA`, no `MODE DEMO`. Si l’obres com a fitxer local i el navegador aplica alguna restricció, continua amb GitHub Pages i prova-la des de l’adreça publicada.

## 9. Publica la web amb GitHub Pages

GitHub permet publicar una branca i una carpeta concretes com a web. Consulta, si et cal, la [guia oficial de la font de publicació de GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

### Opció recomanada: fer-ho des del navegador

1. Entra a [GitHub](https://github.com/) i inicia sessió.
2. Prem `New repository`.
3. Escriu com a nom `centre-control-elna`.
4. Marca’l com a `Public`, llevat que el teu pla i la política del centre permetin GitHub Pages en repositoris privats.
5. No cal afegir plantilla, `.gitignore` ni llicència en aquest moment.
6. Prem `Create repository`.
7. A la pantalla del repositori, tria `uploading an existing file` o `Add file` → `Upload files`.
8. Arrossega **el contingut de la carpeta descomprimida**, no la carpeta contenidora ni el fitxer ZIP. `index.html` ha de quedar a l’arrel del repositori.
9. Comprova que també s’han pujat les carpetes `assets`, `backend`, `docs` i `scripts`.
10. Escriu un missatge com `Primera versió del Centre de Control ELNA`.
11. Prem `Commit changes`.
12. Entra a `Settings` del repositori.
13. Al menú lateral, entra a `Pages`.
14. A `Build and deployment`, a `Source`, tria `Deploy from a branch`.
15. A `Branch`, selecciona `main` i la carpeta `/(root)`.
16. Prem `Save`.
17. Espera uns minuts i torna a entrar a `Settings` → `Pages`.

GitHub hi mostrarà l’adreça publicada, habitualment:

```text
https://EL_TEU_USUARI.github.io/centre-control-elna/
```

El fitxer `.nojekyll` evita que GitHub intenti processar el projecte com un blog Jekyll. Si el sistema operatiu l’amaga i no el puges, aquesta aplicació igualment hauria de funcionar, perquè no utilitza carpetes amb guió baix.

### Opció alternativa: Git des de terminal

Només si ja utilitzes Git:

```bash
git init
git add .
git commit -m "Primera versió del Centre de Control ELNA"
git branch -M main
git remote add origin https://github.com/EL_TEU_USUARI/centre-control-elna.git
git push -u origin main
```

Després activa Pages des de `Settings` → `Pages` igual que a l’opció anterior.

## 10. Fes una prova completa abans de la classe

Utilitza, si és possible, dues finestres o dos dispositius.

### Finestra A: web pública

1. Obre la URL de GitHub Pages.
2. Confirma que diu `EN LÍNIA`.
3. Tria un equip que tingui el PC1 disponible.
4. Prem `Sol·licita validació`.
5. Marca tots els checks i la declaració d’equip.
6. Envia la petició.
7. El PC1 ha d’aparèixer com a `Validació sol·licitada`.

### Finestra B: panell docent

1. Obre la URL d’Apps Script acabada en `?view=admin`.
2. Inicia sessió.
3. La petició ha d’aparèixer a `Validacions`.
4. Prem `Valida`.

### Torna a la finestra A

1. Prem el botó d’actualització de la zona d’equips.
2. El PC1 ha d’aparèixer validat.
3. El PC2 s’ha d’obrir automàticament per al mateix equip.
4. Recarrega la pàgina o obre-la en un altre dispositiu: el canvi s’ha de mantenir.

Fes també una segona prova amb `Cal revisar` i comprova que el retorn apareix a la fitxa pública de l’equip.

## 11. Configuració inicial dels equips

El sistema crea nou equips de mostra: `Equip 01` a `Equip 09`.

Per canviar-los:

1. Entra al panell docent.
2. Obre `Equips`.
3. Selecciona un equip.
4. Modifica nom, color, icona curta, ordre o visibilitat.
5. Prem `Desa l’equip`.

Pots afegir o inactivar equips en qualsevol moment. No cal modificar `app.js`, `index.html` ni cap altra part del web. La graella s’adapta automàticament al nombre d’equips actius.

Per protegir la privacitat, utilitza noms com `Ares`, `Fobos`, `Helios` o simplement `Equip 01`; no hi posis noms i cognoms d’alumnes.

## 12. Com gestionar una classe

### Abans de començar una fase

1. Entra a `Contingut`.
2. Revisa l’estat de les fases i els punts:
   - `Ocult`: l’alumnat no ho veu;
   - `Bloquejat`: ho veu però encara no s’hi pot accedir;
   - `Actiu`: es pot obrir quan s’han validat els requisits anteriors;
   - `Completat`: continua visible com a tram superat.
3. Entra a `Progrés i ritme`.
4. Publica el punt de referència de la classe.

La referència només respon a “on hauríem d’estar?”. No fa avançar ni retrocedir els equips.

### Durant la classe

1. Projecta la web pública o deixa que cada equip l’obri.
2. Quan un equip completa tots els checks, envia una sol·licitud.
3. Al panell docent, observa o pregunta allò que correspongui.
4. Tria:
   - `Valida`: acredita el punt i obre el següent;
   - `Cal revisar`: manté l’equip en aquell punt i publica un retorn breu;
   - `Descarta`: tanca una petició accidental sense modificar el progrés.

No escriguis qualificacions ni informació personal al retorn, perquè aquest text apareix al taulell públic de l’equip.

### Exemple de canvi de la fase A a la B

1. A `Contingut` → `Fases`, posa la fase A com a `Completat`.
2. Posa la fase B com a `Actiu`.
3. A `Contingut` → `Punts de control`, posa PC1–PC3 com a `Completat` i PC4–PC6 com a `Actiu`.
4. A `Progrés i ritme`, estableix PC4 com a nova referència.

Els equips que encara no han validat PC1–PC3 no perden res: continuen al primer punt pendent. Els que ja els han validat poden obrir PC4.

## 13. Com afegir fases o punts sense modificar la web

Tot el contingut és dinàmic.

### Nova fase

1. Panell docent → `Contingut`.
2. Tria `Fases`.
3. Prem `Afegeix`.
4. Selecciona el sector, posa codi, títol, subtítol, color, ordre i estat.
5. Si encara l’estàs preparant, desa-la com a `Ocult`.

### Nou punt de control

1. Tria `Punts de control`.
2. Prem `Afegeix`.
3. Selecciona la fase.
4. Escriu incidència ELNA, objectiu, evidència d’equip i evidència individual.
5. Escriu un check per línia.
6. Assigna ordre i estat.
7. Desa.

La web pública el mostrarà automàticament quan deixi d’estar ocult. No cal tornar a publicar GitHub ni canviar el codi.

### Nou sector

1. Tria `Sectors` → `Afegeix`.
2. Escriu títol, resum i objectiu.
3. Indica la posició `X` i `Y` al mapa, entre 0 i 100.
4. Desa’l inicialment com a `Ocult` o `Bloquejat`.
5. Crea després les seves fases i punts.

## 14. Què cal tornar a desplegar i què no

| Canvi | Cal tornar a publicar GitHub? | Cal nova versió d’Apps Script? |
|---|---:|---:|
| Nom o nombre d’equips | No | No |
| Referència de classe | No | No |
| Validació o retorn | No | No |
| Textos, checks, fases, punts o sectors des del panell | No | No |
| Disseny o lògica de `index.html`, `styles.css` o `app.js` | Sí, fes un nou commit | No |
| URL o mode de `config.js` | Sí, fes un nou commit | No |
| Canvis a `Code.gs` o `Admin.html` | No | Sí |

Per actualitzar Apps Script després de canviar el codi:

1. Desa els fitxers.
2. `Desplega` → `Gestiona els desplegaments`.
3. Prem el llapis del desplegament actiu.
4. A `Versió`, tria `Versió nova`.
5. Prem `Desplega`.

L’URL `/exec` es manté i no cal tornar a editar `config.js`.

## 15. Seguretat i límits conscients del model

- La web pública necessita l’URL d’Apps Script per funcionar; per tant, aquesta URL no és secreta.
- El panell docent no està enllaçat des de la web pública, però la seva protecció real és la contrasenya, no el fet d’amagar l’adreça.
- Utilitza una contrasenya única i no la reutilitzis en altres serveis.
- No comparteixis el Google Sheets amb l’alumnat.
- No posis la contrasenya, ni cap dada personal, a GitHub.
- Cada sessió docent dura fins a vuit hores i queda desada només a la pestanya del navegador.
- Cada equip pot tenir una sola petició pendent, cosa que evita duplicats accidentals.
- No hi ha autenticació d’alumnes per equip, decisió presa per mantenir la dinàmica àgil. Un alumne podria seleccionar un altre equip al formulari, però **no pot validar, modificar el progrés ni entrar al panell docent**. La comprovació oral o pràctica del professor continua sent imprescindible.
- Si algun dia necessites identificació individual o qualificacions, aquest sistema s’hauria de migrar a un model d’autenticació institucional; no hi afegeixis dades sensibles tal com està.

## 16. Còpies de seguretat

Abans d’un canvi important:

1. Google Sheets → `Fitxer` → `Fes una còpia`.
2. Escriu la data al nom de la còpia.

El repositori de GitHub conserva l’historial de cada commit. Apps Script també conserva versions de desplegament, però la informació viva dels equips és al Google Sheets.

## 17. Resolució de problemes

### La web diu `MODE DEMO`

- Revisa que `DEMO_MODE` sigui `false` sense cometes.
- Comprova que has pujat o confirmat el `config.js` modificat a GitHub.
- Fes una recàrrega forçada: `Ctrl+Shift+R` o `Cmd+Shift+R`.

### La web diu `SENSE CONNEXIÓ`

- Obre directament `URL_EXEC?action=publicState`.
- Revisa que l’URL sigui `/exec`, no `/dev`.
- Revisa que el desplegament s’executi com a tu i que l’accés sigui `Qualsevol persona`.
- Si has canviat `Code.gs`, crea una versió nova del desplegament.

### El menú `Missió ELNA` no apareix al full

- Recarrega el Google Sheets.
- Confirma que el projecte s’ha creat des de `Extensions` → `Apps Script` dins d’aquell full.
- Executa `onOpen` manualment una vegada si cal i torna a recarregar.

### El panell diu que la contrasenya no està configurada

- Torna al Google Sheets.
- Menú `🚀 Missió ELNA` → `Configurar contrasenya docent`.

### La petició no arriba al panell

- Actualitza el panell docent.
- Mira si s’ha creat una fila a `SOLLICITUDS`.
- Comprova que has desplegat una versió que contingui `doPost`.
- Confirma que l’equip no tingui ja una altra petició pendent.

### He validat, però el punt següent continua bloquejat

- El punt següent ha de tenir estat global `Actiu` o `Completat`.
- Tots els punts visibles anteriors han d’estar validats.
- Actualitza la pantalla pública o espera l’actualització automàtica.

### He creat una fase i no apareix

- Si té estat `Ocult`, és el comportament correcte.
- Comprova que pertanyi al sector actiu.
- Revisa que els seus punts també tinguin un estat visible.

### GitHub Pages mostra un error 404

- Espera uns minuts després d’activar Pages.
- Revisa `Settings` → `Pages`: branca `main` i carpeta `/(root)`.
- Confirma que `index.html` és a l’arrel del repositori, no dins d’una segona carpeta.

### He canviat Apps Script però continuo veient la versió antiga

Desar el codi no actualitza automàticament un desplegament existent. Crea una `Versió nova` des de `Gestiona els desplegaments`.

## 18. Llista final de comprovació

- [ ] `setupELNA()` executat sense errors.
- [ ] Nou pestanyes creades al Google Sheets.
- [ ] Contrasenya docent configurada.
- [ ] Aplicació web desplegada com a tu i accessible per a qualsevol persona.
- [ ] URL `/exec?action=publicState` retorna `"ok":true`.
- [ ] Panell `?view=admin` accepta la contrasenya.
- [ ] `config.js` conté l’URL `/exec` i `DEMO_MODE: false`.
- [ ] GitHub Pages publica `index.html` des de `main` i `/(root)`.
- [ ] La web pública diu `EN LÍNIA`.
- [ ] Una sol·licitud de prova arriba al panell docent.
- [ ] En validar-la, el canvi persisteix després de recarregar i des d’un altre dispositiu.
- [ ] Noms i nombre d’equips revisats abans de compartir l’enllaç amb la classe.

