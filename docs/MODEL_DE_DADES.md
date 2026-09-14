# Model de dades i regles de progrés

## Què controla cada pestanya del Google Sheets

| Pestanya | Funció | Edició recomanada |
|---|---|---|
| `CONFIG` | Títol, explicació general, sector actiu i referència de classe | Referència des del panell; textos globals directament al full si cal |
| `EQUIPS` | Nom, color, icona, ordre i visibilitat dels equips | Panell docent |
| `SECTORS` | Mapa global de la missió | Panell docent |
| `FASES` | Blocs de treball dins d’un sector | Panell docent |
| `PUNTS` | Objectiu, incidència i evidències de cada punt | Panell docent |
| `CHECKS` | Llista d’autocomprovació de cada punt | Panell docent |
| `PROGRES` | Estat oficial de cada equip en cada punt | Automàtica / panell docent |
| `SOLLICITUDS` | Cua i historial de peticions de validació | Automàtica / panell docent |
| `REGISTRE` | Registre bàsic de canvis importants | Automàtica |

No canviïs els encapçalaments de la fila 1. Si necessites fer una correcció massiva directament al full, fes abans una còpia de seguretat.

## Estats del contingut

| Estat | Sector | Fase o punt |
|---|---|---|
| `hidden` | No apareix al mapa | No apareix a la ruta |
| `locked` | Apareix bloquejat | Es mostra, però cap equip no el pot activar encara |
| `active` | Sector de treball | Pot esdevenir disponible segons el progrés de l’equip |
| `completed` | Sector ja superat | Continua visible i es considera accessible |

Per preparar contingut futur sense publicar-lo, utilitza `hidden`. Per ensenyar que existirà però impedir-hi l’accés, utilitza `locked`.

## Estats del progrés d’un equip

| Estat | Significat | Qui el genera |
|---|---|---|
| Sense estat | Encara no s’ha acreditat el punt | Sistema o docent |
| `available` | És el primer punt accessible no validat | Calculat automàticament |
| `requested` | L’equip ha demanat la revisió | Formulari públic |
| `revision` | El docent ha demanat canvis | Panell docent |
| `validated` | El docent ha acreditat el punt | Panell docent |
| `locked` | Hi ha algun requisit anterior o el contingut és bloquejat | Calculat automàticament |

`available` i `locked` no es desen al full: es calculen a partir de l’ordre, l’estat global del contingut i els punts ja validats.

## Regla per obrir el punt següent

Un punt queda disponible per a un equip quan es compleixen les dues condicions:

1. el punt té estat global `active` o `completed`;
2. tots els punts anteriors visibles d’aquell sector estan validats per l’equip.

La referència de la classe és només orientativa. Per exemple, la classe pot estar treballant el PC3 mentre un equip encara té disponible el PC2.

## Sol·licituds

- Cada equip només pot tenir una petició pendent.
- El servidor comprova que el punt demanat és realment el primer punt disponible.
- En validar, `PROGRES` passa a `validated` i el punt següent s’obre automàticament.
- En demanar revisió, `PROGRES` passa a `revision` i es publica el retorn docent.
- En descartar, la petició es tanca sense acreditar el punt.

## Privacitat

Utilitza noms d’equip ficticis o neutres. No introdueixis noms d’alumnes, dades personals o qualificacions als textos públics. Les observacions que escriu l’equip només són visibles al panell docent.
