window.ELNA_DEMO_DATA = {
  ok: true,
  demo: true,
  generatedAt: "2026-09-14T09:30:00.000Z",
  mission: {
    title: "MISSIÓ ELNA",
    briefing: "ELNA és una estació robòtica autònoma enviada a Mart per estudiar l’entorn, provar tecnologia i preparar futures missions sense exposar persones a riscos innecessaris.",
    currentSectorId: "S01"
  },
  reference: {
    sectorId: "S01",
    phaseId: "S01-FA",
    pointId: "S01-PC03"
  },
  sectors: [
    { id: "S00", code: "00", title: "Arribada i activació", summary: "ELNA ha aterrat i envia la primera telemetria a la Terra.", objective: "Confirmar l’aterratge i iniciar el Centre de Control.", status: "completed", order: 0, x: 10, y: 84 },
    { id: "S01", code: "01", title: "Distribució d’energia", summary: "Cal certificar el bus de 5 V, la llum de la cambra de mostres i la balisa d’estat.", objective: "Comprendre, calcular, simular, muntar i validar els circuits elèctrics de baixa tensió.", status: "active", order: 1, x: 50, y: 20 },
    { id: "S02", code: "02", title: "Rover autònom", summary: "El rover haurà de desplaçar-se i evitar obstacles de manera autònoma.", objective: "Programar i comprovar el comportament del 3DBot.", status: "locked", order: 2, x: 11, y: 49 },
    { id: "S03", code: "03", title: "Som makers!", summary: "El sistema necessitarà peces dissenyades i fabricades per l’equip.", objective: "Dissenyar, fabricar i validar una solució mitjançant fabricació digital.", status: "locked", order: 3, x: 13, y: 14 },
    { id: "S04", code: "04", title: "Intel·ligència artificial", summary: "ELNA haurà d’interpretar informació i prendre decisions senzilles.", objective: "Entrenar i provar un sistema bàsic d’intel·ligència artificial.", status: "locked", order: 4, x: 91, y: 77 },
    { id: "S05", code: "05", title: "Dades i comunicacions", summary: "La base ha d’enviar dades útils al Centre de Control.", objective: "Recollir, representar i comunicar dades d’objectes connectats.", status: "locked", order: 5, x: 90, y: 30 },
    { id: "S06", code: "06", title: "Impacte a la Terra", summary: "La tecnologia creada a la missió es transferirà a un problema real.", objective: "Desenvolupar un projecte final amb impacte social.", status: "locked", order: 6, x: 95, y: 6 }
  ],
  phases: [
    { id: "S01-FA", sectorId: "S01", code: "A", title: "Comprendre i calcular", subtitle: "Interpretem els circuits i dimensionem una solució segura.", status: "active", color: "orange", order: 1 },
    { id: "S01-FB", sectorId: "S01", code: "B", title: "Simular i comparar", subtitle: "Provem els dissenys i contrastem les prediccions amb dades.", status: "locked", color: "blue", order: 2 },
    { id: "S01-FC", sectorId: "S01", code: "C", title: "Diagnosticar, muntar i validar", subtitle: "Traslladem el disseny al sistema real i el certifiquem.", status: "locked", color: "green", order: 3 }
  ],
  points: [
    {
      id: "S01-PC01", phaseId: "S01-FA", code: "PC1", title: "Inventari i circuit bàsic", status: "active", order: 1,
      incident: "La telemetria inicial no permet identificar tots els elements del bus elèctric d’ELNA. Cal reconstruir-ne l’inventari i el circuit mínim.",
      objective: "Identificar components, interpretar símbols i justificar quan funciona un circuit.",
      teamEvidence: "Fitxa d’inventari, esquema normalitzat i explicació oral del recorregut del corrent.",
      individualEvidence: "E1 · Components anotats i esquema propi d’un circuit simple.",
      checks: [
        "Hem identificat la font, els conductors, l’interruptor, la bombeta, el LED i la resistència.",
        "Hem classificat cada component segons la seva funció.",
        "Hem identificat els components que tenen polaritat.",
        "Hem justificat si diferents circuits estan oberts, tancats o mal connectats.",
        "Hem dibuixat un circuit simple amb símbols elèctrics."
      ]
    },
    {
      id: "S01-PC02", phaseId: "S01-FA", code: "PC2", title: "Magnituds i efecte sobre la llum", status: "active", order: 2,
      incident: "Les proves de la cambra de mostres donen llums diferents. Cal explicar quina magnitud ha canviat i quin efecte produeix.",
      objective: "Relacionar tensió, intensitat i resistència amb la brillantor d’un receptor.",
      teamEvidence: "Taula V–I–R amb unitats i prediccions contrastades.",
      individualEvidence: "E2 · Taula de magnituds i una predicció raonada.",
      checks: [
        "Hem explicat què representen la tensió, la intensitat i la resistència.",
        "Hem relacionat cada magnitud amb el seu símbol i la seva unitat.",
        "Hem interpretat correctament 5 V, 20 mA i 220 Ω.",
        "Hem predit què passa amb la intensitat i la llum quan augmenta la tensió.",
        "Hem predit què passa quan augmenta la resistència."
      ]
    },
    {
      id: "S01-PC03", phaseId: "S01-FA", code: "PC3", title: "LED protegit", status: "active", order: 3,
      incident: "El LED de la balisa d’estat podria rebre massa corrent. Cal dimensionar una resistència perquè funcioni de manera segura.",
      objective: "Aplicar la Llei d’Ohm i escollir la resistència de protecció d’un LED.",
      teamEvidence: "Càlcul complet, resistència escollida i justificació tècnica.",
      individualEvidence: "E3 · Càlcul individual de la resistència de protecció.",
      checks: [
        "Hem identificat l’ànode, el càtode i el sentit correcte del LED.",
        "Hem explicat per què un LED no es connecta directament a la font.",
        "Hem aplicat R = (Vfont − VLED) / I i convertit els mA a A.",
        "Hem escollit el valor comercial igual o immediatament superior.",
        "Hem justificat que la resistència limita el corrent."
      ]
    },
    {
      id: "S01-PC04", phaseId: "S01-FB", code: "PC4", title: "Prototip virtual del mòdul", status: "locked", order: 4,
      incident: "Cap circuit es pot autoritzar per al muntatge físic sense superar abans una prova virtual.",
      objective: "Construir, simular i documentar a Tinkercad un circuit LED protegit.",
      teamEvidence: "Enllaç o captura del circuit funcionant i registre de mesures inicials.",
      individualEvidence: "E4 · Captura anotada del prototip virtual.",
      checks: [
        "Hem inserit una font de 5 V, un interruptor, un LED i una resistència.",
        "Hem configurat correctament tots els valors.",
        "Hem connectat el LED amb la polaritat correcta.",
        "Hem comparat el funcionament amb resistència i sense.",
        "Hem simulat, mesurat i preparat una captura accessible."
      ]
    },
    {
      id: "S01-PC05", phaseId: "S01-FB", code: "PC5", title: "Prova de connexió en sèrie", status: "locked", order: 5,
      incident: "Una proposta connecta dos sistemes en una sola línia. Cal comprovar la llum disponible i l’efecte d’una avaria.",
      objective: "Predir, simular i mesurar el comportament de dos receptors en sèrie.",
      teamEvidence: "Taula de predicció, càlcul, brillantor, mesures i prova de desconnexió.",
      individualEvidence: "E5 · Circuit en sèrie anotat i conclusió funcional.",
      checks: [
        "Hem dibuixat i simulat dos receptors en un únic recorregut.",
        "Hem predit la brillantor abans de simular.",
        "Hem calculat la resistència total i la intensitat prevista.",
        "Hem comprovat que la intensitat és comuna i la tensió es reparteix.",
        "Hem comprovat que una interrupció atura tot el circuit."
      ]
    },
    {
      id: "S01-PC06", phaseId: "S01-FB", code: "PC6", title: "Distribució en paral·lel", status: "locked", order: 6,
      incident: "La cambra de mostres i la balisa han de funcionar de manera independent.",
      objective: "Dissenyar branques independents i justificar per què són adequades per a ELNA.",
      teamEvidence: "Taula sèrie–paral·lel, mesures per branques i prova d’independència.",
      individualEvidence: "E6 · Circuit en paral·lel i justificació de l’arquitectura.",
      checks: [
        "Hem dibuixat i simulat dues branques en paral·lel.",
        "Hem comparat la brillantor en sèrie i en paral·lel.",
        "Hem comprovat la tensió de les branques i la suma d’intensitats.",
        "Hem obert una branca i verificat que l’altra continua funcionant.",
        "Hem col·locat una resistència pròpia a cada branca amb LED."
      ]
    },
    {
      id: "S01-PC07", phaseId: "S01-FC", code: "PC7", title: "Diagnosi amb multímetre", status: "locked", order: 7,
      incident: "Un mòdul no respon. Cal localitzar l’avaria mitjançant mesures, sense substituir components a l’atzar.",
      objective: "Mesurar V, I i R i diagnosticar avaries a Tinkercad.",
      teamEvidence: "Informe de diagnosi amb mesura, avaria identificada i correcció.",
      individualEvidence: "E7 · Captures del multímetre i diagnosi d’una avaria.",
      checks: [
        "Hem seleccionat la funció i els terminals adequats del multímetre.",
        "Hem connectat el voltímetre en paral·lel i l’amperímetre en sèrie.",
        "Hem mesurat la resistència sense alimentació.",
        "Hem localitzat una avaria a partir de mesures.",
        "Hem corregit el circuit i verificat la reparació."
      ]
    },
    {
      id: "S01-PC08", phaseId: "S01-FC", code: "PC8", title: "Panell ELNA muntat", status: "locked", order: 8,
      incident: "El disseny virtual ja està autoritzat. Ara cal integrar-lo en un panell físic verificable.",
      objective: "Traslladar el disseny aprovat al tauler físic tallat amb làser.",
      teamEvidence: "Panell funcional, fotografia anotada i comprovació de les branques.",
      individualEvidence: "E8 · Fotografia anotada i explicació d’una comprovació personal.",
      checks: [
        "Hem seguit l’esquema aprovat abans de connectar.",
        "Hem muntat el bus de 5 V i dues branques independents.",
        "Hem protegit cada LED i respectat la polaritat.",
        "Hem revisat connexions i curtcircuits abans d’alimentar.",
        "Hem verificat que cada branca funciona independentment."
      ]
    },
    {
      id: "S01-PC09", phaseId: "S01-FC", code: "PC9", title: "Certificació del Sector 01", status: "locked", order: 9,
      incident: "El sector només entrarà en servei si compleix els requisits, supera una prova d’avaria i queda documentat amb mesures.",
      objective: "Comparar valors teòrics, simulats i reals i defensar la solució.",
      teamEvidence: "Acta de certificació amb càlculs, mesures, prova d’avaria i conclusions.",
      individualEvidence: "E9 · Taula comparativa, diferències i reflexió final.",
      checks: [
        "Hem registrat la tensió i la intensitat de cada branca.",
        "Hem comparat valors teòrics, simulats i reals.",
        "Hem verificat que cap LED supera el corrent màxim.",
        "Hem provat que una branca continua activa si l’altra falla.",
        "Cada membre ha justificat una decisió tècnica amb dades."
      ]
    }
  ],
  teams: [
    { id: "EQ01", name: "Equip 01", color: "#ff6b3d", icon: "01", active: true, order: 1, progress: { "S01-PC01": { status: "validated" }, "S01-PC02": { status: "validated" }, "S01-PC03": { status: "requested", requestedAt: "2026-09-14T09:22:00.000Z" } } },
    { id: "EQ02", name: "Equip 02", color: "#efb33d", icon: "02", active: true, order: 2, progress: { "S01-PC01": { status: "validated" }, "S01-PC02": { status: "validated" }, "S01-PC03": { status: "revision", feedback: "Reviseu la conversió de 15 mA a amperes abans de repetir el càlcul." } } },
    { id: "EQ03", name: "Equip 03", color: "#45c9b8", icon: "03", active: true, order: 3, progress: { "S01-PC01": { status: "validated" }, "S01-PC02": { status: "validated" }, "S01-PC03": { status: "validated" } } },
    { id: "EQ04", name: "Equip 04", color: "#5da9ff", icon: "04", active: true, order: 4, progress: { "S01-PC01": { status: "validated" }, "S01-PC02": { status: "requested", requestedAt: "2026-09-14T09:27:00.000Z" } } },
    { id: "EQ05", name: "Equip 05", color: "#8f7dff", icon: "05", active: true, order: 5, progress: { "S01-PC01": { status: "validated" }, "S01-PC02": { status: "validated" } } },
    { id: "EQ06", name: "Equip 06", color: "#72d36e", icon: "06", active: true, order: 6, progress: { "S01-PC01": { status: "validated" } } },
    { id: "EQ07", name: "Equip 07", color: "#e871b3", icon: "07", active: true, order: 7, progress: { "S01-PC01": { status: "validated" }, "S01-PC02": { status: "validated" }, "S01-PC03": { status: "validated" }, "S01-PC04": { status: "validated" }, "S01-PC05": { status: "requested", requestedAt: "2026-09-14T09:29:00.000Z" } } },
    { id: "EQ08", name: "Equip 08", color: "#52b4d9", icon: "08", active: true, order: 8, progress: {} },
    { id: "EQ09", name: "Equip 09", color: "#d78d52", icon: "09", active: true, order: 9, progress: { "S01-PC01": { status: "validated" }, "S01-PC02": { status: "validated" } } }
  ]
};

