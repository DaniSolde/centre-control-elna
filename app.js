(function () {
  "use strict";

  const config = Object.assign(
    { API_URL: "", DEMO_MODE: true, REFRESH_SECONDS: 30, DEFAULT_VIEW: "sector" },
    window.ELNA_APP_CONFIG || {}
  );

  const DEMO_STORAGE_KEY = "elna-control-demo-state-v1";
  const STATUS_LABELS = {
    validated: "Validat",
    available: "Disponible",
    requested: "Validació sol·licitada",
    revision: "Cal revisar",
    locked: "Bloquejat",
    active: "Actiu",
    completed: "Completat",
    hidden: "Ocult"
  };

  let state = null;
  let selectedSectorId = null; // Sector seleccionat al mapa.
  let viewedSectorId = null; // Sector obert per aquest navegador, independent de la referència docent.
  let toastTimer = null;
  let refreshTimer = null;

  const $ = (id) => document.getElementById(id);
  const sortByOrder = (a, b) => Number(a.order || 0) - Number(b.order || 0);
  const clone = (value) => JSON.parse(JSON.stringify(value));
  const visible = (item) => item && item.status !== "hidden" && item.active !== false;

  function normalizeApiUrl(url) {
    return String(url || "").trim().replace(/\/+$/, "");
  }

  function setConnection(kind, label) {
    const node = $("connection-state");
    node.classList.remove("online", "error");
    if (kind) node.classList.add(kind);
    $("connection-label").textContent = label;
  }

  function loadDemoState() {
    try {
      const stored = localStorage.getItem(DEMO_STORAGE_KEY);
      if (stored) return JSON.parse(stored);
    } catch (error) {
      console.warn("No s’ha pogut llegir l’estat de demostració.", error);
    }
    return clone(window.ELNA_DEMO_DATA);
  }

  function saveDemoState() {
    if (!config.DEMO_MODE || !state) return;
    try {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      console.warn("No s’ha pogut desar l’estat de demostració.", error);
    }
  }

  function jsonp(url, params, timeoutMs = 12000) {
    return new Promise((resolve, reject) => {
      const callbackName = `elnaCallback_${Date.now()}_${Math.random().toString(36).slice(2)}`;
      const script = document.createElement("script");
      const search = new URLSearchParams(Object.assign({}, params, { callback: callbackName }));
      const timer = window.setTimeout(() => finish(new Error("Temps d’espera exhaurit.")), timeoutMs);

      function finish(error, value) {
        window.clearTimeout(timer);
        script.remove();
        try { delete window[callbackName]; } catch (_) { window[callbackName] = undefined; }
        if (error) reject(error); else resolve(value);
      }

      window[callbackName] = (payload) => finish(null, payload);
      script.onerror = () => finish(new Error("No s’ha pogut contactar amb Apps Script."));
      script.src = `${url}${url.includes("?") ? "&" : "?"}${search.toString()}`;
      document.head.appendChild(script);
    });
  }

  async function fetchPublicState(options = {}) {
    const previousSectorId = currentSector()?.id;
    const isManual = Boolean(options.manual);
    if (isManual) $("refresh-data").classList.add("is-loading");
    setConnection("", "CONNECTANT");

    try {
      if (config.DEMO_MODE) {
        state = loadDemoState();
        setConnection("online", "MODE DEMO");
      } else {
        const apiUrl = normalizeApiUrl(config.API_URL);
        if (!apiUrl) throw new Error("Falta configurar API_URL a config.js.");
        const payload = await jsonp(apiUrl, { action: "publicState", t: Date.now() });
        if (!payload || payload.ok !== true) throw new Error(payload?.error || "Resposta no vàlida.");
        state = payload;
        setConnection("online", "EN LÍNIA");
      }

      if (!canOpenSector(state.sectors?.find((sector) => sector.id === viewedSectorId))) viewedSectorId = null;
      if (!state.sectors?.some((sector) => sector.id === selectedSectorId && visible(sector))) {
        selectedSectorId = currentSector()?.id || null;
      }
      if (previousSectorId && previousSectorId !== currentSector()?.id && $("validation-modal").open) {
        closeDialog($("validation-modal"));
        showToast("El sector ha canviat. Obre de nou la sol·licitud de validació.");
      }
      renderAll();
      return state;
    } catch (error) {
      console.error(error);
      setConnection("error", "SENSE CONNEXIÓ");
      showToast(`No s’han pogut actualitzar les dades: ${error.message}`);
      throw error;
    } finally {
      if (isManual) $("refresh-data").classList.remove("is-loading");
    }
  }

  function canOpenSector(sector) {
    return visible(sector) && ["active", "completed"].includes(sector.status);
  }

  function currentSector() {
    const sectors = state?.sectors || [];
    return sectors.find((sector) => sector.id === viewedSectorId && canOpenSector(sector))
      || sectors.find((sector) => sector.id === state?.mission?.currentSectorId && canOpenSector(sector))
      || sectors.find((sector) => sector.status === "active" && canOpenSector(sector))
      || sectors.find(canOpenSector) || null;
  }

  function openSector(sectorId) {
    const sector = state?.sectors?.find((item) => item.id === sectorId);
    if (!canOpenSector(sector)) return false;
    viewedSectorId = sectorId;
    selectedSectorId = sectorId;
    renderAll();
    setView("sector");
    return true;
  }

  function openReferenceSector() {
    viewedSectorId = null;
    selectedSectorId = currentSector()?.id || null;
    renderAll();
    setView("sector");
  }

  function pointIsOpen(point, sectorId) {
    const sector = state?.sectors?.find((item) => item.id === sectorId);
    const phase = state?.phases?.find((item) => item.id === point?.phaseId);
    return sector?.status === "active" && phase?.sectorId === sectorId
      && visible(phase) && phase.status !== "locked" && visible(point) && point.status !== "locked";
  }

  function sectorPhases(sectorId) {
    return (state?.phases || []).filter((phase) => phase.sectorId === sectorId && visible(phase)).sort(sortByOrder);
  }

  function sectorPoints(sectorId) {
    const phaseIds = new Set(sectorPhases(sectorId).map((phase) => phase.id));
    return (state?.points || []).filter((point) => phaseIds.has(point.phaseId) && visible(point)).sort(sortByOrder);
  }

  function getTeamPointStates(team, sectorId) {
    const points = sectorPoints(sectorId);
    const progress = team?.progress || {};
    const results = [];

    points.forEach((point, index) => {
      const explicit = progress[point.id]?.status;
      let status = "locked";

      if (["validated", "requested", "revision"].includes(explicit)) {
        status = explicit;
      } else if (pointIsOpen(point, sectorId)) {
        const previousValidated = results.slice(0, index).every((entry) => entry.status === "validated");
        status = previousValidated ? "available" : "locked";
      }

      results.push({ point, status, record: progress[point.id] || {} });
    });

    return results;
  }

  function teamCurrentState(team, sectorId) {
    const entries = getTeamPointStates(team, sectorId);
    const firstUnvalidated = entries.find((entry) => entry.status !== "validated");
    if (firstUnvalidated) return firstUnvalidated;
    const lastValidated = entries[entries.length - 1];
    return lastValidated ? Object.assign({}, lastValidated, { sectorComplete: true }) : null;
  }

  function renderAll() {
    if (!state) return;
    const sector = currentSector();
    if (sector) {
      renderSectorHeader();
      renderPhases();
      renderTeams();
      const validationButton = $("open-validation");
      validationButton.disabled = sector.status !== "active";
      validationButton.closest(".validation-cta").hidden = sector.status !== "active";
      renderValidationTeamOptions();
    } else {
      setView("mission");
    }
    renderMissionMap();
    renderTimestamp();
  }

  function renderSectorHeader() {
    const sector = currentSector();
    if (!sector) return;
    $("active-sector-code").textContent = `SECTOR ${sector.code} · ${(STATUS_LABELS[sector.status] || sector.status).toUpperCase()}`;
    $("sector-title").textContent = sector.title;
    $("sector-summary").textContent = sector.summary;
    $("mission-title").textContent = state.mission?.title || "Missió ELNA";
    $("mission-briefing").textContent = state.mission?.briefing || "";

    const referencePoint = state.points?.find((point) => point.id === state.reference?.pointId);
    const referencePhase = state.phases?.find((phase) => phase.id === state.reference?.phaseId);
    $("reference-title").textContent = referencePoint ? `${referencePoint.code} · ${referencePoint.title}` : "Encara no definit";
    const referenceSector = state.sectors?.find((item) => item.id === state.reference?.sectorId);
    const referencePrefix = referenceSector && referenceSector.id !== sector.id ? `Sector ${referenceSector.code} · ` : "";
    $("reference-phase").textContent = referencePhase ? `${referencePrefix}Fase ${referencePhase.code} · ${referencePhase.title}` : "El docent encara no ha establert la referència";
  }

  function renderPhases() {
    const sector = currentSector();
    const container = $("phase-grid");
    container.replaceChildren();

    sectorPhases(sector.id).forEach((phase) => {
      const card = document.createElement("article");
      card.className = `phase-card${phase.status === "locked" ? " is-locked" : ""}`;
      card.dataset.color = phase.color || "orange";

      const header = document.createElement("header");
      header.className = "phase-card-header";
      const code = document.createElement("span");
      code.className = "phase-code";
      code.textContent = phase.code;
      const copy = document.createElement("div");
      copy.className = "phase-copy";
      const title = document.createElement("h3");
      title.textContent = phase.title;
      const subtitle = document.createElement("p");
      subtitle.textContent = phase.subtitle;
      copy.append(title, subtitle);
      const phaseState = document.createElement("span");
      phaseState.className = "phase-state";
      phaseState.textContent = STATUS_LABELS[phase.status] || phase.status;
      header.append(code, copy, phaseState);

      const route = document.createElement("ol");
      route.className = "point-route";
      (state.points || []).filter((point) => point.phaseId === phase.id && visible(point)).sort(sortByOrder).forEach((point) => {
        const item = document.createElement("li");
        const button = document.createElement("button");
        button.type = "button";
        button.className = "point-button";
        if (point.id === state.reference?.pointId) button.classList.add("is-reference");
        if (point.status === "locked") button.classList.add("is-locked");
        button.setAttribute("aria-label", `${point.code}: ${point.title}. ${STATUS_LABELS[point.status] || point.status}.`);
        const pointCode = document.createElement("span");
        pointCode.className = "point-code";
        pointCode.textContent = point.code;
        const pointName = document.createElement("span");
        pointName.className = "point-name";
        pointName.textContent = point.title;
        const marker = document.createElement("i");
        marker.className = "point-marker";
        marker.setAttribute("aria-hidden", "true");
        button.append(pointCode, pointName, marker);
        button.addEventListener("click", () => openPointModal(point));
        item.appendChild(button);
        route.appendChild(item);
      });

      card.append(header, route);
      container.appendChild(card);
    });

    if (!container.children.length) container.appendChild(emptyMessage("Aquest sector encara no té fases visibles."));
  }

  function renderTeams() {
    const sector = currentSector();
    const container = $("team-grid");
    const teams = (state.teams || []).filter((team) => team.active !== false).sort(sortByOrder);
    const points = sectorPoints(sector.id);
    container.replaceChildren();

    teams.forEach((team) => {
      const entries = getTeamPointStates(team, sector.id);
      const current = teamCurrentState(team, sector.id);
      const card = document.createElement("button");
      card.type = "button";
      card.className = "team-card";
      card.style.setProperty("--team", team.color || "#57d8e7");
      card.setAttribute("aria-label", `Consulta el progrés de ${team.name}`);

      const top = document.createElement("div");
      top.className = "team-top";
      const icon = document.createElement("span");
      icon.className = "team-icon";
      icon.textContent = team.icon || team.name.slice(0, 2).toUpperCase();
      const name = document.createElement("span");
      name.className = "team-name";
      name.textContent = team.name;
      const stateLabel = document.createElement("span");
      stateLabel.className = "team-state";
      stateLabel.textContent = current?.sectorComplete ? "Sector complet" : (STATUS_LABELS[current?.status] || "Sense dades");
      top.append(icon, name, stateLabel);

      const currentLine = document.createElement("div");
      currentLine.className = "team-current";
      const dot = document.createElement("i");
      dot.className = `status-dot ${current?.sectorComplete ? "validated" : (current?.status || "locked")}`;
      const label = document.createElement("span");
      const strong = document.createElement("strong");
      strong.textContent = current?.sectorComplete ? "Sector certificat" : (current ? `${current.point.code} · ${current.point.title}` : "Cap punt disponible");
      label.appendChild(strong);
      currentLine.append(dot, label);

      const route = document.createElement("div");
      route.className = "mini-route";
      route.style.setProperty("--route-count", Math.max(points.length, 1));
      entries.forEach((entry) => {
        const step = document.createElement("span");
        step.className = `mini-step ${entry.status}`;
        step.title = `${entry.point.code} · ${STATUS_LABELS[entry.status]}`;
        route.appendChild(step);
      });

      card.append(top, currentLine, route);
      card.addEventListener("click", () => openTeamModal(team));
      container.appendChild(card);
    });

    if (!teams.length) container.appendChild(emptyMessage("Encara no hi ha equips actius."));
  }

  function renderMissionMap() {
    const sectors = (state.sectors || []).filter(visible).sort(sortByOrder);
    const completed = sectors.filter((sector) => sector.status === "completed").length;
    $("sector-counter").textContent = `${completed} DE ${sectors.length} SECTORS VALIDATS`;
    const pins = $("map-pins");
    pins.replaceChildren();

    sectors.forEach((sector) => {
      const pin = document.createElement("button");
      pin.type = "button";
      pin.className = `map-pin ${sector.status}`;
      if (sector.id === selectedSectorId) pin.classList.add("is-selected");
      pin.style.left = `${Number(sector.x)}%`;
      pin.style.top = `${Number(sector.y)}%`;
      pin.textContent = sector.code;
      pin.setAttribute("aria-label", `Sector ${sector.code}: ${sector.title}. ${STATUS_LABELS[sector.status] || sector.status}.`);
      pin.addEventListener("click", () => {
        selectedSectorId = sector.id;
        renderMissionMap();
      });
      pins.appendChild(pin);
    });

    const selected = sectors.find((sector) => sector.id === selectedSectorId) || currentSector() || sectors[0];
    if (selected) renderSectorInspector(selected);
  }

  function renderSectorInspector(sector) {
    $("inspector-code").textContent = `SECTOR ${sector.code}`;
    $("inspector-title").textContent = sector.title;
    $("inspector-summary").textContent = sector.summary;
    $("inspector-objective").textContent = sector.objective;
    const pill = $("inspector-status");
    pill.className = `state-pill ${sector.status}`;
    pill.textContent = (STATUS_LABELS[sector.status] || sector.status).toUpperCase();

    const action = $("inspector-action");
    const canOpen = canOpenSector(sector);
    action.disabled = !canOpen;
    action.textContent = sector.status === "completed" ? "Consulta el sector completat"
      : canOpen ? "Accedeix al sector" : "Sector encara bloquejat";
    action.onclick = canOpen ? () => openSector(sector.id) : null;
  }

  function renderTimestamp() {
    const date = state.generatedAt ? new Date(state.generatedAt) : new Date();
    const formatted = Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("ca-ES", {
      day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit"
    }).format(date);
    $("last-update").textContent = `Darrera actualització: ${formatted}${config.DEMO_MODE ? " · dades de prova" : ""}`;
  }

  function openPointModal(point) {
    $("point-modal-code").textContent = `${point.code} · PUNT DE CONTROL`;
    $("point-modal-title").textContent = point.title;
    $("point-incident").textContent = point.incident;
    $("point-objective").textContent = point.objective;
    $("point-team-evidence").textContent = point.teamEvidence;
    $("point-individual-evidence").textContent = point.individualEvidence;
    const list = $("point-checks");
    list.replaceChildren();
    (point.checks || []).forEach((check) => {
      const item = document.createElement("li");
      item.textContent = check;
      list.appendChild(item);
    });
    openDialog($("point-modal"));
  }

  function openTeamModal(team) {
    const sector = currentSector();
    const entries = getTeamPointStates(team, sector.id);
    const current = teamCurrentState(team, sector.id);
    $("team-modal-title").textContent = team.name;
    const progress = $("team-modal-progress");
    progress.replaceChildren();
    progress.style.gridTemplateColumns = `repeat(${Math.max(entries.length, 1)}, minmax(0, 1fr))`;
    entries.forEach((entry) => {
      const step = document.createElement("span");
      step.className = `team-modal-step ${entry.status}`;
      step.textContent = entry.point.code;
      step.title = `${entry.point.title} · ${STATUS_LABELS[entry.status]}`;
      progress.appendChild(step);
    });

    $("team-current-point").textContent = current?.sectorComplete ? `Sector ${sector.code} certificat` : (current ? `${current.point.code} · ${current.point.title}` : "Cap punt disponible");
    $("team-current-status").textContent = current?.sectorComplete ? "Tots els punts de control han estat validats." : (STATUS_LABELS[current?.status] || "Sense dades");
    const feedback = current?.record?.feedback;
    $("team-feedback-card").hidden = !feedback;
    $("team-feedback").textContent = feedback || "";
    openDialog($("team-modal"));
  }

  function renderValidationTeamOptions() {
    const select = $("validation-team");
    const selected = select.value;
    select.replaceChildren();
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "Tria un equip";
    select.appendChild(placeholder);
    (state.teams || []).filter((team) => team.active !== false).sort(sortByOrder).forEach((team) => {
      const option = document.createElement("option");
      option.value = team.id;
      option.textContent = team.name;
      select.appendChild(option);
    });
    if ([...select.options].some((option) => option.value === selected)) select.value = selected;
    updateValidationForm();
  }

  function openValidationModal(teamId = "") {
    const sector = currentSector();
    if (sector?.status !== "active") return;
    viewedSectorId = sector.id;
    const form = $("validation-form");
    form.reset();
    $("validation-message").textContent = "";
    $("validation-message").className = "form-message";
    if (teamId) $("validation-team").value = teamId;
    updateValidationForm();
    openDialog($("validation-modal"));
  }

  function validationSelection() {
    const team = state?.teams?.find((item) => item.id === $("validation-team").value && item.active !== false);
    const sector = currentSector();
    if (!team || !sector) return { team: null, entry: null, sector };
    return { team, entry: teamCurrentState(team, sector.id), sector };
  }

  function requestProblem(team, entry, sector) {
    if (sector?.status !== "active") return "Aquest sector no admet sol·licituds de validació.";
    if (!team || !entry) return "L’equip no té cap punt disponible.";
    if (entry.sectorComplete) return "No cal enviar cap altra sol·licitud.";
    if (Object.values(team.progress || {}).some((record) => record?.status === "requested")) {
      return "Aquest equip ja té una sol·licitud pendent. Espera la validació del docent.";
    }
    if (!["available", "revision"].includes(entry.status) || !pointIsOpen(entry.point, sector.id)) {
      return "Aquest punt encara no està disponible.";
    }
    return "";
  }

  function updateValidationForm() {
    if (!state) return;
    const { team, entry, sector } = validationSelection();
    const checksFieldset = $("validation-checks");
    const declaration = $("validation-declaration");
    const submit = $("submit-validation");
    const list = $("validation-check-list");
    list.replaceChildren();

    if (!team || !entry) {
      $("validation-point-title").textContent = team ? "No hi ha cap punt disponible" : "Selecciona un equip";
      $("validation-point-status").textContent = "";
      checksFieldset.disabled = true;
      declaration.disabled = true;
      submit.disabled = true;
      return;
    }

    $("validation-point-title").textContent = entry.sectorComplete ? "Sector ja certificat" : `${entry.point.code} · ${entry.point.title}`;
    const problem = requestProblem(team, entry, sector);
    $("validation-point-status").textContent = problem || (entry.status === "revision"
      ? "Podeu tornar a demanar la validació quan hàgiu aplicat el retorn."
      : "El docent rebrà la sol·licitud i decidirà si valida el punt.");

    const canRequest = !problem;
    (entry.point?.checks || []).forEach((check, index) => {
      const label = document.createElement("label");
      label.className = "validation-check-row";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.name = "readinessCheck";
      input.value = String(index + 1);
      input.disabled = !canRequest;
      input.addEventListener("change", updateSubmitState);
      const span = document.createElement("span");
      span.textContent = check;
      label.append(input, span);
      list.appendChild(label);
    });

    checksFieldset.disabled = !canRequest;
    declaration.disabled = !canRequest;
    declaration.onchange = updateSubmitState;
    submit.disabled = true;
  }

  function updateSubmitState() {
    const { team, entry, sector } = validationSelection();
    const checks = [...document.querySelectorAll("#validation-check-list input")];
    const ready = !requestProblem(team, entry, sector)
      && checks.length > 0
      && checks.every((input) => input.checked)
      && $("validation-declaration").checked;
    $("submit-validation").disabled = !ready;
  }

  async function submitValidation(event) {
    event.preventDefault();
    const { team, entry, sector } = validationSelection();
    const message = $("validation-message");
    const button = $("submit-validation");
    const problem = requestProblem(team, entry, sector);
    if (problem) {
      message.textContent = problem;
      message.className = "form-message error";
      return;
    }

    const payload = {
      action: "requestValidation",
      requestId: createRequestId(),
      teamId: team.id,
      pointId: entry.point.id,
      declaration: "true",
      note: $("validation-note").value.trim().slice(0, 140)
    };

    button.disabled = true;
    button.textContent = "Enviant...";
    message.textContent = "Enviant la sol·licitud al Centre de Control...";
    message.className = "form-message";

    try {
      if (config.DEMO_MODE) {
        team.progress ||= {};
        team.progress[entry.point.id] = {
          status: "requested",
          requestedAt: new Date().toISOString(),
          note: payload.note
        };
        state.generatedAt = new Date().toISOString();
        saveDemoState();
        renderAll();
      } else {
        await postValidation(payload);
        await confirmRequest(team.id, entry.point.id);
      }

      message.textContent = "Sol·licitud registrada. El professor ja la pot revisar.";
      message.className = "form-message success";
      showToast(`${team.name}: validació sol·licitada per a ${entry.point.code}.`);
      window.setTimeout(() => closeDialog($("validation-modal")), 1100);
    } catch (error) {
      console.error(error);
      message.textContent = `No s’ha pogut confirmar la sol·licitud. ${error.message}`;
      message.className = "form-message error";
      button.disabled = false;
    } finally {
      button.textContent = "Envia la sol·licitud";
    }
  }

  async function postValidation(payload) {
    const apiUrl = normalizeApiUrl(config.API_URL);
    if (!apiUrl) throw new Error("Falta configurar l’adreça d’Apps Script.");
    await fetch(apiUrl, {
      method: "POST",
      mode: "no-cors",
      redirect: "follow",
      headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
      body: new URLSearchParams(payload)
    });
  }

  async function confirmRequest(teamId, pointId) {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      if (attempt) await delay(850 + attempt * 350);
      await fetchPublicState();
      const team = state.teams?.find((item) => item.id === teamId);
      if (team?.progress?.[pointId]?.status === "requested") return true;
    }
    throw new Error("Comprova la connexió i torna-ho a intentar si no apareix com a pendent.");
  }

  function createRequestId() {
    if (window.crypto?.randomUUID) return window.crypto.randomUUID();
    return `req-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
  }

  function delay(milliseconds) {
    return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
  }

  function setView(viewName) {
    const next = viewName === "mission" || (state && !currentSector()) ? "mission" : "sector";
    document.querySelectorAll(".app-view").forEach((view) => {
      const active = view.id === `${next}-view`;
      view.hidden = !active;
      view.classList.toggle("is-active", active);
    });
    document.querySelectorAll(".nav-button").forEach((button) => button.classList.toggle("is-active", button.dataset.view === next));
    history.replaceState(null, "", next === "mission" ? "#missio" : "#sector");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openDialog(dialog) {
    if (!dialog.open) dialog.showModal();
    document.body.classList.add("modal-open");
  }

  function closeDialog(dialog) {
    if (dialog.open) dialog.close();
    if (!document.querySelector("dialog[open]")) document.body.classList.remove("modal-open");
  }

  function showToast(text) {
    const toast = $("toast");
    toast.textContent = text;
    toast.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => { toast.hidden = true; }, 4200);
  }

  function emptyMessage(text) {
    const node = document.createElement("p");
    node.className = "section-note";
    node.textContent = text;
    return node;
  }

  function bindEvents() {
    document.querySelectorAll("[data-view]").forEach((button) => button.addEventListener("click", () => setView(button.dataset.view)));
    $("brand-home").addEventListener("click", openReferenceSector);
    $("open-reference-sector").addEventListener("click", openReferenceSector);
    $("refresh-data").addEventListener("click", () => fetchPublicState({ manual: true }).catch(() => {}));
    $("open-validation").addEventListener("click", () => openValidationModal());
    $("validation-team").addEventListener("change", updateValidationForm);
    $("validation-form").addEventListener("submit", submitValidation);
    document.querySelectorAll("[data-close]").forEach((button) => button.addEventListener("click", () => closeDialog($(button.dataset.close))));
    document.querySelectorAll("dialog").forEach((dialog) => {
      dialog.addEventListener("click", (event) => {
        if (event.target === dialog) closeDialog(dialog);
      });
      dialog.addEventListener("close", () => {
        if (!document.querySelector("dialog[open]")) document.body.classList.remove("modal-open");
      });
    });
  }

  function registerWebMcpTools() {
    const context = typeof document === "undefined" ? undefined : document.modelContext;
    if (!context?.registerTool) return;
    const lifecycle = new AbortController();

    const report = (error) => console.warn("No s’ha pogut registrar una eina WebMCP.", error);
    const register = (tool) => {
      try {
        void Promise.resolve(context.registerTool(tool, { signal: lifecycle.signal })).catch(report);
      } catch (error) { report(error); }
    };

    register({
      name: "get_elna_public_state",
      title: "Consulta l’estat públic d’ELNA",
      description: "Retorna el sector obert en aquest navegador, el punt de referència i el progrés públic dels equips.",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      annotations: { readOnlyHint: true, untrustedContentHint: true },
      async execute() {
        await fetchPublicState();
        return {
          sector: currentSector()?.title || null,
          sectorId: currentSector()?.id || null,
          referenceSectorId: state.reference?.sectorId || null,
          referencePointId: state.reference?.pointId || null,
          teams: (state.teams || []).filter((team) => team.active !== false).map((team) => {
            const current = currentSector() ? teamCurrentState(team, currentSector().id) : null;
            return { id: team.id, name: team.name, pointId: current?.point?.id || null, status: current?.sectorComplete ? "completed" : current?.status || null };
          })
        };
      }
    });

    register({
      name: "request_elna_validation",
      title: "Sol·licita una validació ELNA",
      description: "Envia una sol·licitud real de validació per al punt disponible d’un equip. Requereix confirmar que tots els checks es compleixen i que qualsevol membre ho pot demostrar.",
      inputSchema: {
        type: "object",
        properties: {
          teamId: { type: "string", description: "Identificador de l’equip, per exemple EQ01." },
          confirmChecks: { type: "boolean", description: "Confirma que es compleixen tots els checks del punt." },
          confirmAnyMember: { type: "boolean", description: "Confirma que qualsevol membre ho pot demostrar." },
          note: { type: "string", maxLength: 140 }
        },
        required: ["teamId", "confirmChecks", "confirmAnyMember"],
        additionalProperties: false
      },
      annotations: { readOnlyHint: false, untrustedContentHint: true },
      async execute(input) {
        if (!input || typeof input.teamId !== "string") throw new Error("Cal indicar un teamId vàlid.");
        if (input.confirmChecks !== true || input.confirmAnyMember !== true) throw new Error("Cal confirmar els checks i la declaració d’equip.");
        const team = state.teams?.find((item) => item.id === input.teamId && item.active !== false);
        if (!team) throw new Error("No s’ha trobat l’equip indicat.");
        const sector = currentSector();
        const entry = sector ? teamCurrentState(team, sector.id) : null;
        const problem = requestProblem(team, entry, sector);
        if (problem) throw new Error(problem);

        const payload = {
          action: "requestValidation",
          requestId: createRequestId(),
          teamId: team.id,
          pointId: entry.point.id,
          declaration: "true",
          note: String(input.note || "").trim().slice(0, 140)
        };
        if (config.DEMO_MODE) {
          team.progress ||= {};
          team.progress[entry.point.id] = { status: "requested", requestedAt: new Date().toISOString(), note: payload.note };
          state.generatedAt = new Date().toISOString();
          saveDemoState();
          renderAll();
        } else {
          await postValidation(payload);
          await confirmRequest(team.id, entry.point.id);
        }
        return { teamId: team.id, pointId: entry.point.id, status: "requested" };
      }
    });

    window.addEventListener("pagehide", () => lifecycle.abort(), { once: true });
  }

  async function init() {
    bindEvents();
    const hashView = location.hash === "#missio" ? "mission" : config.DEFAULT_VIEW;
    setView(hashView);
    try { await fetchPublicState(); } catch (_) { /* L’estat d’error ja és visible. */ }
    registerWebMcpTools();
    const seconds = Math.max(10, Number(config.REFRESH_SECONDS) || 30);
    refreshTimer = window.setInterval(() => fetchPublicState().catch(() => {}), seconds * 1000);
    window.addEventListener("pagehide", () => window.clearInterval(refreshTimer), { once: true });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
