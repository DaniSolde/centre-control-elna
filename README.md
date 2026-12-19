# Centre de Control · Missió ELNA

Aplicació de seguiment de la Missió ELNA per a Tecnologia de 2n d’ESO.

La solució separa clarament dues peces:

- **Web pública a GitHub Pages:** mostra els sectors actius, permet accedir-hi des del mapa, mostra la ruta i el progrés de cada sector i permet sol·licitar una validació.
- **Google Sheets + Apps Script:** desa les dades, manté els estats entre dispositius i ofereix un panell docent protegit amb contrasenya.

## Prova immediata

Obre `index.html`. La configuració inicial utilitza dades de demostració i no necessita cap compte ni servidor.

En mode demostració, les modificacions només es desen al navegador actual. Per activar la persistència real:

1. Segueix `docs/GUIA_CONFIGURACIO.md`.
2. Desplega `backend/Code.gs` i `backend/Admin.html` com a aplicació web d’Apps Script.
3. Enganxa l’URL acabada en `/exec` a `config.js`.
4. Canvia `DEMO_MODE` a `false`.
5. Publica els fitxers amb GitHub Pages.

## Estructura

```text
centre-control-elna/
├── index.html                 web pública
├── styles.css                 disseny responsiu
├── app.js                     lògica i connexió amb Apps Script
├── config.js                  URL del backend i opcions
├── demo-data.js               dades per provar sense servidor
├── assets/
│   ├── favicon.svg
│   └── mapa-elna.webp
├── backend/
│   ├── Code.gs                backend i model de dades
│   ├── Admin.html             panell docent protegit
│   └── appsscript.json        manifest opcional
├── docs/
│   ├── GUIA_CONFIGURACIO.md
│   └── MODEL_DE_DADES.md
└── scripts/
    └── validate.mjs
```

## Decisions de funcionament

- Nou equips inicials, amb noms, colors, ordre i visibilitat editables.
- Sectors, fases, punts de control i checks creats a partir de dades: se’n poden afegir sense tocar la web.
- Una sola sol·licitud pendent per equip.
- Una sol·licitud **no valida res**: la decisió sempre és docent.
- La referència general de la classe determina el sector inicial, però no limita l’accés: poden coexistir diversos sectors actius. El mapa permet obrir els sectors actius i consultar els completats; els bloquejats no es poden obrir.
- Cada equip avança pels punts de control del sector que està treballant. Les sol·licituds només són possibles si el sector és actiu i el punt està disponible.
- El panell docent permet consultar i corregir el progrés de qualsevol sector sense modificar la referència general de la classe.
- No es publiquen noms d’alumnes ni s’adjunten fitxers.
- La contrasenya docent no es desa al repositori ni al full de càlcul.

Consulta la guia completa abans de posar-la en producció.

## Actualització 1.1: diversos sectors actius

En una instal·lació existent cal actualitzar `app.js` i `index.html` a GitHub Pages, substituir `backend/Code.gs` i `backend/Admin.html` en el projecte original d’Apps Script i editar la implementació web existent per publicar una versió nova. No cal executar `setupELNA`, modificar cap capçalera ni crear un altre full. Es mantenen les dades, la contrasenya i els registres existents. Cada sector es pot activar independentment des de Contingut, i les fases i els punts es continuen obrint amb els seus estats habituals.

