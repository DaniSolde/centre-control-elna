/**
 * Centre de Control ELNA · backend de Google Apps Script
 * Vincula aquest projecte a un Google Sheets i executa setupELNA() una vegada.
 */

const ELNA = Object.freeze({
  VERSION: '1.1.0',
  SESSION_HOURS: 8,
  MAX_NOTE_LENGTH: 140,
  SHEETS: {
    CONFIG: ['clau', 'valor'],
    EQUIPS: ['id', 'name', 'color', 'icon', 'active', 'order'],
    SECTORS: ['id', 'code', 'title', 'summary', 'objective', 'status', 'order', 'x', 'y'],
    FASES: ['id', 'sectorId', 'code', 'title', 'subtitle', 'status', 'color', 'order'],
    PUNTS: ['id', 'phaseId', 'code', 'title', 'incident', 'objective', 'teamEvidence', 'individualEvidence', 'status', 'order'],
    CHECKS: ['id', 'pointId', 'text', 'active', 'order'],
    PROGRES: ['id', 'teamId', 'pointId', 'status', 'feedback', 'requestedAt', 'validatedAt', 'updatedAt'],
    SOLLICITUDS: ['requestId', 'teamId', 'pointId', 'status', 'note', 'createdAt', 'resolvedAt', 'resolution', 'teacherNote'],
    REGISTRE: ['timestamp', 'actor', 'action', 'details']
  }
});

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🚀 Missió ELNA')
    .addItem('1 · Preparar el full', 'setupELNA')
    .addItem('2 · Configurar contrasenya docent', 'configuraContrasenyaDocent')
    .addSeparator()
    .addItem('Obrir el panell docent', 'obrePanellDocent')
    .addToUi();
}

function setupELNA() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  if (!spreadsheet) throw new Error('Obre el projecte des d’un Google Sheets abans d’executar setupELNA().');
  PropertiesService.getScriptProperties().setProperty('ELNA_SPREADSHEET_ID', spreadsheet.getId());

  Object.keys(ELNA.SHEETS).forEach(function (name) {
    ensureSheet_(spreadsheet, name, ELNA.SHEETS[name]);
  });

  seedConfig_();
  seedSectors_();
  seedPhases_();
  seedPointsAndChecks_();
  seedTeams_();
  formatWorkbook_(spreadsheet);
  invalidatePublicCache_();
  log_('system', 'setup', 'Estructura ELNA preparada. Versió ' + ELNA.VERSION);

  SpreadsheetApp.getUi().alert(
    'Centre de Control preparat',
    'S’han creat les pestanyes i les dades inicials. Ara utilitza el menú «Missió ELNA» per configurar la contrasenya docent.',
    SpreadsheetApp.getUi().ButtonSet.OK
  );
}

function configuraContrasenyaDocent() {
  const ui = SpreadsheetApp.getUi();
  const first = ui.prompt(
    'Contrasenya del panell docent',
    'Escriu una contrasenya d’almenys 12 caràcters. No quedarà desada al full ni al codi.',
    ui.ButtonSet.OK_CANCEL
  );
  if (first.getSelectedButton() !== ui.Button.OK) return;
  const password = first.getResponseText();
  if (password.length < 12) {
    ui.alert('La contrasenya ha de tenir, com a mínim, 12 caràcters.');
    return;
  }
  const second = ui.prompt('Confirma la contrasenya', 'Torna-la a escriure.', ui.ButtonSet.OK_CANCEL);
  if (second.getSelectedButton() !== ui.Button.OK) return;
  if (second.getResponseText() !== password) {
    ui.alert('Les dues contrasenyes no coincideixen. No s’ha fet cap canvi.');
    return;
  }
  setTeacherPassword_(password);
  revokeAllSessions_();
  log_('teacher', 'password_changed', 'Contrasenya docent configurada.');
  ui.alert('Contrasenya configurada correctament.');
}

function obrePanellDocent() {
  const url = ScriptApp.getService().getUrl();
  const ui = SpreadsheetApp.getUi();
  if (!url) {
    ui.alert('Primer cal desplegar el projecte com a aplicació web. Consulta la guia inclosa.');
    return;
  }
  const safeUrl = escapeHtml_(url + '?view=admin');
  const html = HtmlService.createHtmlOutput(
    '<div style="font:14px Arial;padding:18px;line-height:1.5">' +
    '<p>Obre el panell docent en una pestanya nova:</p>' +
    '<p><a href="' + safeUrl + '" target="_blank" rel="noopener">Obre el Centre de Control docent</a></p>' +
    '<p style="color:#667">Pots desar aquesta adreça als marcadors.</p></div>'
  ).setWidth(430).setHeight(190);
  ui.showModalDialog(html, 'Panell docent ELNA');
}

function doGet(e) {
  const params = (e && e.parameter) || {};
  if (params.view === 'admin') {
    return HtmlService.createHtmlOutputFromFile('Admin')
      .setTitle('ELNA · Panell docent')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  }

  try {
    const action = params.action || 'publicState';
    if (action !== 'publicState') throw new Error('Acció pública desconeguda.');
    return publicResponse_(getPublicState_(), params.callback);
  } catch (error) {
    return publicResponse_({ ok: false, error: safeError_(error) }, params.callback);
  }
}

function doPost(e) {
  try {
    const params = (e && e.parameter) || {};
    if (params.action !== 'requestValidation') throw new Error('Acció no permesa.');
    return jsonOutput_(requestValidation_(params));
  } catch (error) {
    return jsonOutput_({ ok: false, error: safeError_(error) });
  }
}

function adminLogin(password) {
  if (!verifyTeacherPassword_(String(password || ''))) {
    Utilities.sleep(350);
    throw new Error('Contrasenya incorrecta.');
  }
  cleanupExpiredSessions_();
  const token = Utilities.getUuid() + Utilities.getUuid();
  const expiresAt = Date.now() + ELNA.SESSION_HOURS * 60 * 60 * 1000;
  PropertiesService.getScriptProperties().setProperty(sessionKey_(token), String(expiresAt));
  log_('teacher', 'login', 'Sessió docent iniciada.');
  return { ok: true, token: token, expiresAt: new Date(expiresAt).toISOString() };
}

function adminLogout(token) {
  if (token) PropertiesService.getScriptProperties().deleteProperty(sessionKey_(token));
  return { ok: true };
}

function adminGetState(token) {
  const session = requireAdmin_(token);
  return getAdminState_(session.expiresAt);
}

function adminResolveRequest(token, requestId, decision, feedback) {
  requireAdmin_(token);
  const allowed = ['validated', 'revision', 'dismissed'];
  if (allowed.indexOf(decision) === -1) throw new Error('Decisió no vàlida.');
  return withLock_(function () {
    const request = findById_('SOLLICITUDS', 'requestId', requestId);
    if (!request) throw new Error('No s’ha trobat la sol·licitud.');
    if (request.status !== 'pending') throw new Error('Aquesta sol·licitud ja està resolta.');
    const now = new Date().toISOString();
    const teacherNote = cleanText_(feedback, 500);

    updateRow_('SOLLICITUDS', request._row, {
      status: 'resolved', resolvedAt: now, resolution: decision, teacherNote: teacherNote
    });

    if (decision === 'validated' || decision === 'revision') {
      upsertProgress_(request.teamId, request.pointId, {
        status: decision,
        feedback: decision === 'revision' ? (teacherNote || 'Cal revisar aquest punt abans de tornar a sol·licitar la validació.') : '',
        validatedAt: decision === 'validated' ? now : '',
        updatedAt: now
      });
    } else {
      upsertProgress_(request.teamId, request.pointId, {
        status: '', feedback: '', requestedAt: '', updatedAt: now
      });
    }

    log_('teacher', 'request_' + decision, request.teamId + ' · ' + request.pointId);
    return getAdminState_();
  });
}

function adminSetProgress(token, teamId, pointId, status, feedback) {
  requireAdmin_(token);
  const allowed = ['', 'validated', 'revision'];
  if (allowed.indexOf(status) === -1) throw new Error('Estat de progrés no vàlid.');
  assertExists_('EQUIPS', 'id', teamId, 'equip');
  assertExists_('PUNTS', 'id', pointId, 'punt de control');
  return withLock_(function () {
    const now = new Date().toISOString();
    const pending = readRows_('SOLLICITUDS').find(function (request) {
      return request.teamId === teamId && request.pointId === pointId && request.status === 'pending';
    });
    if (pending) {
      updateRow_('SOLLICITUDS', pending._row, {
        status: 'resolved',
        resolvedAt: now,
        resolution: status || 'dismissed',
        teacherNote: cleanText_(feedback, 500)
      });
    }
    upsertProgress_(teamId, pointId, {
      status: status,
      feedback: status === 'revision' ? cleanText_(feedback, 500) : '',
      requestedAt: '',
      validatedAt: status === 'validated' ? now : '',
      updatedAt: now
    });
    log_('teacher', 'progress_changed', teamId + ' · ' + pointId + ' → ' + (status || 'clear'));
    return getAdminState_();
  });
}

function adminSetReference(token, sectorId, phaseId, pointId) {
  requireAdmin_(token);
  const sector = assertExists_('SECTORS', 'id', sectorId, 'sector');
  const phase = assertExists_('FASES', 'id', phaseId, 'fase');
  const point = assertExists_('PUNTS', 'id', pointId, 'punt de control');
  if (phase.sectorId !== sector.id || point.phaseId !== phase.id) throw new Error('El sector, la fase i el punt no formen una mateixa ruta.');
  return withLock_(function () {
    setConfig_('CURRENT_SECTOR_ID', sectorId);
    setConfig_('REFERENCE_PHASE_ID', phaseId);
    setConfig_('REFERENCE_POINT_ID', pointId);
    log_('teacher', 'reference_changed', sectorId + ' · ' + phaseId + ' · ' + pointId);
    return getAdminState_();
  });
}

function adminSaveTeam(token, data) {
  requireAdmin_(token);
  data = data || {};
  return withLock_(function () {
    const id = cleanId_(data.id) || nextTeamId_();
    const record = {
      id: id,
      name: requireText_(data.name, 'Cal indicar el nom de l’equip.', 80),
      color: /^#[0-9a-f]{6}$/i.test(String(data.color || '')) ? data.color : '#57d8e7',
      icon: cleanText_(data.icon || id.replace('EQ', ''), 4),
      active: toBoolean_(data.active),
      order: positiveNumber_(data.order, nextOrder_('EQUIPS'))
    };
    upsertObject_('EQUIPS', 'id', record);
    log_('teacher', 'team_saved', id + ' · ' + record.name);
    return getAdminState_();
  });
}

function adminSaveSector(token, data) {
  requireAdmin_(token);
  data = data || {};
  return withLock_(function () {
    const id = cleanId_(data.id) || nextSectorId_();
    const record = {
      id: id,
      code: cleanText_(data.code || id.replace('S', ''), 8),
      title: requireText_(data.title, 'Cal indicar el títol del sector.', 100),
      summary: cleanText_(data.summary, 500),
      objective: cleanText_(data.objective, 500),
      status: allowedContentStatus_(data.status),
      order: positiveNumber_(data.order, nextOrder_('SECTORS')),
      x: boundedNumber_(data.x, 50, 0, 100),
      y: boundedNumber_(data.y, 50, 0, 100)
    };
    upsertObject_('SECTORS', 'id', record);
    log_('teacher', 'sector_saved', id + ' · ' + record.title);
    return getAdminState_();
  });
}

function adminSavePhase(token, data) {
  requireAdmin_(token);
  data = data || {};
  assertExists_('SECTORS', 'id', data.sectorId, 'sector');
  return withLock_(function () {
    const id = cleanId_(data.id) || nextPhaseId_(data.sectorId);
    const record = {
      id: id,
      sectorId: cleanId_(data.sectorId),
      code: cleanText_(data.code || 'A', 8),
      title: requireText_(data.title, 'Cal indicar el títol de la fase.', 120),
      subtitle: cleanText_(data.subtitle, 500),
      status: allowedContentStatus_(data.status),
      color: ['orange', 'blue', 'green'].indexOf(data.color) >= 0 ? data.color : 'orange',
      order: positiveNumber_(data.order, nextOrder_('FASES'))
    };
    upsertObject_('FASES', 'id', record);
    log_('teacher', 'phase_saved', id + ' · ' + record.title);
    return getAdminState_();
  });
}

function adminSavePoint(token, data) {
  requireAdmin_(token);
  data = data || {};
  const phase = assertExists_('FASES', 'id', data.phaseId, 'fase');
  return withLock_(function () {
    const id = cleanId_(data.id) || nextPointId_(phase.sectorId);
    const record = {
      id: id,
      phaseId: cleanId_(data.phaseId),
      code: cleanText_(data.code || nextPointCode_(), 12),
      title: requireText_(data.title, 'Cal indicar el títol del punt.', 140),
      incident: cleanText_(data.incident, 1000),
      objective: cleanText_(data.objective, 1000),
      teamEvidence: cleanText_(data.teamEvidence, 1000),
      individualEvidence: cleanText_(data.individualEvidence, 1000),
      status: allowedContentStatus_(data.status),
      order: positiveNumber_(data.order, nextOrder_('PUNTS'))
    };
    upsertObject_('PUNTS', 'id', record);
    syncChecks_(id, Array.isArray(data.checks) ? data.checks : []);
    log_('teacher', 'point_saved', id + ' · ' + record.title);
    return getAdminState_();
  });
}

function getPublicState_(bypassCache) {
  const cache = CacheService.getScriptCache();
  if (!bypassCache) {
    const cached = cache.get('ELNA_PUBLIC_STATE_V1');
    if (cached) return JSON.parse(cached);
  }
  const config = getConfigMap_();
  const sectors = readRows_('SECTORS').filter(function (row) { return row.status !== 'hidden'; }).sort(sortRows_);
  const phases = readRows_('FASES').filter(function (row) { return row.status !== 'hidden'; }).sort(sortRows_);
  const points = readRows_('PUNTS').filter(function (row) { return row.status !== 'hidden'; }).sort(sortRows_);
  const checks = readRows_('CHECKS').filter(function (row) { return toBoolean_(row.active); }).sort(sortRows_);
  const progressRows = readRows_('PROGRES').filter(function (row) { return Boolean(row.status); });
  const checksByPoint = groupBy_(checks, 'pointId');
  const progressByTeam = groupBy_(progressRows, 'teamId');

  const publicPoints = points.map(function (point) {
    return {
      id: point.id,
      phaseId: point.phaseId,
      code: point.code,
      title: point.title,
      incident: point.incident,
      objective: point.objective,
      teamEvidence: point.teamEvidence,
      individualEvidence: point.individualEvidence,
      status: point.status,
      order: Number(point.order),
      checks: (checksByPoint[point.id] || []).map(function (check) { return check.text; })
    };
  });

  const teams = readRows_('EQUIPS').filter(function (team) { return toBoolean_(team.active); }).sort(sortRows_).map(function (team) {
    const progress = {};
    (progressByTeam[team.id] || []).forEach(function (row) {
      progress[row.pointId] = {
        status: row.status,
        feedback: row.status === 'revision' ? row.feedback : '',
        requestedAt: isoValue_(row.requestedAt),
        validatedAt: isoValue_(row.validatedAt),
        updatedAt: isoValue_(row.updatedAt)
      };
    });
    return {
      id: team.id,
      name: team.name,
      color: team.color,
      icon: team.icon,
      active: true,
      order: Number(team.order),
      progress: progress
    };
  });

  const result = {
    ok: true,
    version: ELNA.VERSION,
    generatedAt: new Date().toISOString(),
    mission: {
      title: config.MISSION_TITLE || 'MISSIÓ ELNA',
      briefing: config.MISSION_BRIEFING || '',
      currentSectorId: config.CURRENT_SECTOR_ID || 'S01'
    },
    reference: {
      sectorId: config.CURRENT_SECTOR_ID || 'S01',
      phaseId: config.REFERENCE_PHASE_ID || '',
      pointId: config.REFERENCE_POINT_ID || ''
    },
    sectors: sectors.map(stripRow_),
    phases: phases.map(stripRow_),
    points: publicPoints,
    teams: teams
  };
  cache.put('ELNA_PUBLIC_STATE_V1', JSON.stringify(result), 10);
  return result;
}

function getAdminState_(expiresAt) {
  const publicState = getPublicState_(true);
  const allChecks = readRows_('CHECKS');
  publicState.admin = true;
  publicState.sessionExpiresAt = expiresAt ? new Date(expiresAt).toISOString() : null;
  publicState.allTeams = readRows_('EQUIPS').sort(sortRows_).map(stripRow_);
  publicState.allSectors = readRows_('SECTORS').sort(sortRows_).map(stripRow_);
  publicState.allPhases = readRows_('FASES').sort(sortRows_).map(stripRow_);
  publicState.allPoints = readRows_('PUNTS').sort(sortRows_).map(function (point) {
    const output = stripRow_(point);
    output.checks = allChecks.filter(function (check) {
      return check.pointId === point.id && toBoolean_(check.active);
    }).sort(sortRows_).map(function (check) { return check.text; });
    return output;
  });
  publicState.requests = readRows_('SOLLICITUDS').sort(function (a, b) {
    if (a.status === 'pending' && b.status !== 'pending') return -1;
    if (a.status !== 'pending' && b.status === 'pending') return 1;
    return String(b.createdAt).localeCompare(String(a.createdAt));
  }).slice(0, 200).map(stripRow_);
  return publicState;
}

function requestValidation_(params) {
  return withLock_(function () {
    const requestId = cleanText_(params.requestId, 100);
    const teamId = cleanId_(params.teamId);
    const pointId = cleanId_(params.pointId);
    if (!requestId || !teamId || !pointId) throw new Error('La sol·licitud és incompleta.');
    if (String(params.declaration) !== 'true') throw new Error('Cal confirmar la declaració d’equip.');

    const repeated = findById_('SOLLICITUDS', 'requestId', requestId);
    if (repeated) return { ok: true, requestId: requestId, duplicate: true };

    const team = assertExists_('EQUIPS', 'id', teamId, 'equip');
    if (!toBoolean_(team.active)) throw new Error('Aquest equip no està actiu.');
    const point = assertExists_('PUNTS', 'id', pointId, 'punt de control');
    const phase = assertExists_('FASES', 'id', point.phaseId, 'fase');
    const sector = assertExists_('SECTORS', 'id', phase.sectorId, 'sector');
    if (sector.status !== 'active') throw new Error('Aquest sector no admet sol·licituds de validació.');

    const pending = readRows_('SOLLICITUDS').find(function (request) {
      return request.teamId === teamId && request.status === 'pending';
    });
    if (pending) throw new Error('L’equip ja té una sol·licitud pendent.');

    const actionable = getActionablePoint_(teamId, sector.id);
    if (!actionable || actionable.id !== pointId) throw new Error('Aquest no és el punt disponible de l’equip. Actualitza la pàgina.');

    const now = new Date().toISOString();
    appendObject_('SOLLICITUDS', {
      requestId: requestId,
      teamId: teamId,
      pointId: pointId,
      status: 'pending',
      note: cleanText_(params.note, ELNA.MAX_NOTE_LENGTH),
      createdAt: now,
      resolvedAt: '',
      resolution: '',
      teacherNote: ''
    });
    upsertProgress_(teamId, pointId, {
      status: 'requested', requestedAt: now, validatedAt: '', updatedAt: now
    });
    log_('public', 'validation_requested', teamId + ' · ' + pointId);
    return { ok: true, requestId: requestId, teamId: teamId, pointId: pointId, status: 'pending' };
  });
}

function getActionablePoint_(teamId, sectorId) {
  const sector = findById_('SECTORS', 'id', sectorId);
  if (!sector || sector.status !== 'active') return null;
  const phases = readRows_('FASES').filter(function (phase) {
    return phase.sectorId === sectorId && phase.status !== 'hidden';
  });
  const phaseIds = phases.map(function (phase) { return phase.id; });
  const phasesById = phases.reduce(function (output, phase) { output[phase.id] = phase; return output; }, {});
  const points = readRows_('PUNTS').filter(function (point) {
    return phaseIds.indexOf(point.phaseId) >= 0 && point.status !== 'hidden';
  }).sort(sortRows_);
  const progress = {};
  readRows_('PROGRES').filter(function (row) { return row.teamId === teamId; }).forEach(function (row) {
    progress[row.pointId] = row.status;
  });

  for (let i = 0; i < points.length; i += 1) {
    const point = points[i];
    const explicit = progress[point.id];
    if (explicit === 'validated') continue;
    // La primera fita no validada condiciona les següents dins del seu sector.
    if (explicit === 'requested' || point.status === 'locked' || phasesById[point.phaseId].status === 'locked') return null;
    return point;
  }
  return null;
}

function setTeacherPassword_(password) {
  const salt = Utilities.getUuid() + Utilities.getUuid();
  const hash = hash_(salt + password);
  PropertiesService.getScriptProperties().setProperties({
    TEACHER_PASSWORD_SALT: salt,
    TEACHER_PASSWORD_HASH: hash
  });
}

function verifyTeacherPassword_(password) {
  const props = PropertiesService.getScriptProperties();
  const salt = props.getProperty('TEACHER_PASSWORD_SALT');
  const expected = props.getProperty('TEACHER_PASSWORD_HASH');
  if (!salt || !expected) throw new Error('La contrasenya docent encara no està configurada.');
  return slowEqual_(hash_(salt + password), expected);
}

function requireAdmin_(token) {
  token = String(token || '');
  if (!token) throw new Error('Cal iniciar sessió.');
  const key = sessionKey_(token);
  const props = PropertiesService.getScriptProperties();
  const expiresAt = Number(props.getProperty(key));
  if (!expiresAt || expiresAt <= Date.now()) {
    props.deleteProperty(key);
    throw new Error('La sessió ha caducat. Torna a iniciar sessió.');
  }
  return { expiresAt: expiresAt };
}

function sessionKey_(token) {
  return 'SESSION_' + hash_(String(token));
}

function revokeAllSessions_() {
  const props = PropertiesService.getScriptProperties();
  const all = props.getProperties();
  Object.keys(all).filter(function (key) { return key.indexOf('SESSION_') === 0; }).forEach(function (key) {
    props.deleteProperty(key);
  });
}

function cleanupExpiredSessions_() {
  const props = PropertiesService.getScriptProperties();
  const all = props.getProperties();
  Object.keys(all).filter(function (key) { return key.indexOf('SESSION_') === 0; }).forEach(function (key) {
    if (Number(all[key]) <= Date.now()) props.deleteProperty(key);
  });
}

function hash_(text) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8)
    .map(function (byte) { return ('0' + ((byte + 256) % 256).toString(16)).slice(-2); })
    .join('');
}

function slowEqual_(a, b) {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i += 1) result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return result === 0;
}

function getDb_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('ELNA_SPREADSHEET_ID');
  if (id) return SpreadsheetApp.openById(id);
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (!active) throw new Error('No s’ha configurat el Google Sheets. Executa setupELNA().');
  props.setProperty('ELNA_SPREADSHEET_ID', active.getId());
  return active;
}

function ensureSheet_(spreadsheet, name, headers) {
  let sheet = spreadsheet.getSheetByName(name);
  if (!sheet) sheet = spreadsheet.insertSheet(name);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  } else {
    const current = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), headers.length)).getValues()[0];
    headers.forEach(function (header, index) {
      if (!current[index]) sheet.getRange(1, index + 1).setValue(header);
    });
  }
  sheet.setFrozenRows(1);
  return sheet;
}

function readRows_(sheetName) {
  const sheet = getDb_().getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() < 2) return [];
  const values = sheet.getDataRange().getValues();
  const headers = values[0].map(String);
  return values.slice(1).map(function (row, rowIndex) {
    const output = { _row: rowIndex + 2 };
    headers.forEach(function (header, columnIndex) { output[header] = normalizeCell_(row[columnIndex]); });
    return output;
  }).filter(function (row) {
    return headers.some(function (header) { return row[header] !== ''; });
  });
}

function normalizeCell_(value) {
  if (value instanceof Date) return value.toISOString();
  return value;
}

function appendObject_(sheetName, object) {
  const sheet = getDb_().getSheetByName(sheetName);
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
  sheet.appendRow(headers.map(function (header) { return object[header] === undefined ? '' : object[header]; }));
}

function updateRow_(sheetName, rowNumber, patch) {
  const sheet = getDb_().getSheetByName(sheetName);
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
  const row = sheet.getRange(rowNumber, 1, 1, headers.length).getValues()[0];
  headers.forEach(function (header, index) {
    if (Object.prototype.hasOwnProperty.call(patch, header)) row[index] = patch[header];
  });
  sheet.getRange(rowNumber, 1, 1, headers.length).setValues([row]);
}

function upsertObject_(sheetName, idField, object) {
  const existing = findById_(sheetName, idField, object[idField]);
  if (existing) updateRow_(sheetName, existing._row, object);
  else appendObject_(sheetName, object);
}

function findById_(sheetName, idField, id) {
  return readRows_(sheetName).find(function (row) { return String(row[idField]) === String(id); }) || null;
}

function assertExists_(sheetName, idField, id, label) {
  const row = findById_(sheetName, idField, cleanId_(id));
  if (!row) throw new Error('No s’ha trobat el ' + label + ' indicat.');
  return row;
}

function upsertProgress_(teamId, pointId, patch) {
  const id = teamId + '|' + pointId;
  const existing = findById_('PROGRES', 'id', id);
  const base = existing ? stripRow_(existing) : {
    id: id, teamId: teamId, pointId: pointId, status: '', feedback: '', requestedAt: '', validatedAt: '', updatedAt: ''
  };
  Object.keys(patch).forEach(function (key) { base[key] = patch[key]; });
  upsertObject_('PROGRES', 'id', base);
}

function getConfigMap_() {
  const output = {};
  readRows_('CONFIG').forEach(function (row) { output[row.clau] = row.valor; });
  return output;
}

function setConfig_(key, value) {
  const existing = findById_('CONFIG', 'clau', key);
  if (existing) updateRow_('CONFIG', existing._row, { valor: value });
  else appendObject_('CONFIG', { clau: key, valor: value });
}

function seedConfig_() {
  const defaults = {
    MISSION_TITLE: 'MISSIÓ ELNA',
    MISSION_BRIEFING: 'ELNA és una estació robòtica autònoma enviada a Mart per estudiar l’entorn, provar tecnologia i preparar futures missions sense exposar persones a riscos innecessaris.',
    CURRENT_SECTOR_ID: 'S01',
    REFERENCE_PHASE_ID: 'S01-FA',
    REFERENCE_POINT_ID: 'S01-PC01'
  };
  const current = getConfigMap_();
  Object.keys(defaults).forEach(function (key) { if (current[key] === undefined) setConfig_(key, defaults[key]); });
}

function seedTeams_() {
  if (readRows_('EQUIPS').length) return;
  const colors = ['#ff6b3d', '#efb33d', '#45c9b8', '#5da9ff', '#8f7dff', '#72d36e', '#e871b3', '#52b4d9', '#d78d52'];
  for (let i = 1; i <= 9; i += 1) {
    appendObject_('EQUIPS', {
      id: 'EQ' + String(i).padStart(2, '0'),
      name: 'Equip ' + String(i).padStart(2, '0'),
      color: colors[i - 1],
      icon: String(i).padStart(2, '0'),
      active: true,
      order: i
    });
  }
}

function seedSectors_() {
  if (readRows_('SECTORS').length) return;
  const rows = [
    ['S00','00','Arribada i activació','ELNA ha aterrat i envia la primera telemetria a la Terra.','Confirmar l’aterratge i iniciar el Centre de Control.','completed',0,10,84],
    ['S01','01','Distribució d’energia','Cal certificar el bus de 5 V, la llum de la cambra de mostres i la balisa d’estat.','Comprendre, calcular, simular, muntar i validar els circuits elèctrics de baixa tensió.','active',1,50,20],
    ['S02','02','Rover autònom','El rover haurà de desplaçar-se i evitar obstacles de manera autònoma.','Programar i comprovar el comportament del 3DBot.','locked',2,11,49],
    ['S03','03','Som makers!','El sistema necessitarà peces dissenyades i fabricades per l’equip.','Dissenyar, fabricar i validar una solució mitjançant fabricació digital.','locked',3,13,14],
    ['S04','04','Intel·ligència artificial','ELNA haurà d’interpretar informació i prendre decisions senzilles.','Entrenar i provar un sistema bàsic d’intel·ligència artificial.','locked',4,91,77],
    ['S05','05','Dades i comunicacions','La base ha d’enviar dades útils al Centre de Control.','Recollir, representar i comunicar dades d’objectes connectats.','locked',5,90,30],
    ['S06','06','Impacte a la Terra','La tecnologia creada a la missió es transferirà a un problema real.','Desenvolupar un projecte final amb impacte social.','locked',6,95,6]
  ];
  rows.forEach(function (r) { appendObject_('SECTORS', objectFromArray_(ELNA.SHEETS.SECTORS, r)); });
}

function seedPhases_() {
  if (readRows_('FASES').length) return;
  const rows = [
    ['S01-FA','S01','A','Comprendre i calcular','Interpretem els circuits i dimensionem una solució segura.','active','orange',1],
    ['S01-FB','S01','B','Simular i comparar','Provem els dissenys i contrastem les prediccions amb dades.','locked','blue',2],
    ['S01-FC','S01','C','Diagnosticar, muntar i validar','Traslladem el disseny al sistema real i el certifiquem.','locked','green',3]
  ];
  rows.forEach(function (r) { appendObject_('FASES', objectFromArray_(ELNA.SHEETS.FASES, r)); });
}

function seedPointsAndChecks_() {
  if (readRows_('PUNTS').length) return;
  const points = defaultPoints_();
  points.forEach(function (point) {
    const copy = Object.assign({}, point);
    delete copy.checks;
    appendObject_('PUNTS', copy);
    point.checks.forEach(function (text, index) {
      appendObject_('CHECKS', {
        id: point.id + '-C' + String(index + 1).padStart(2, '0'),
        pointId: point.id,
        text: text,
        active: true,
        order: index + 1
      });
    });
  });
}

function defaultPoints_() {
  return [
    {id:'S01-PC01',phaseId:'S01-FA',code:'PC1',title:'Inventari i circuit bàsic',incident:'La telemetria inicial no permet identificar tots els elements del bus elèctric d’ELNA. Cal reconstruir-ne l’inventari i el circuit mínim.',objective:'Identificar components, interpretar símbols i justificar quan funciona un circuit.',teamEvidence:'Fitxa d’inventari, esquema normalitzat i explicació oral del recorregut del corrent.',individualEvidence:'E1 · Components anotats i esquema propi d’un circuit simple.',status:'active',order:1,checks:['Hem identificat la font, els conductors, l’interruptor, la bombeta, el LED i la resistència.','Hem classificat cada component segons la seva funció.','Hem identificat els components que tenen polaritat.','Hem justificat si diferents circuits estan oberts, tancats o mal connectats.','Hem dibuixat un circuit simple amb símbols elèctrics.']},
    {id:'S01-PC02',phaseId:'S01-FA',code:'PC2',title:'Magnituds i efecte sobre la llum',incident:'Les proves de la cambra de mostres donen llums diferents. Cal explicar quina magnitud ha canviat i quin efecte produeix.',objective:'Relacionar tensió, intensitat i resistència amb la brillantor d’un receptor.',teamEvidence:'Taula V–I–R amb unitats i prediccions contrastades.',individualEvidence:'E2 · Taula de magnituds i una predicció raonada.',status:'active',order:2,checks:['Hem explicat què representen la tensió, la intensitat i la resistència.','Hem relacionat cada magnitud amb el seu símbol i la seva unitat.','Hem interpretat correctament 5 V, 20 mA i 220 Ω.','Hem predit què passa amb la intensitat i la llum quan augmenta la tensió.','Hem predit què passa quan augmenta la resistència.']},
    {id:'S01-PC03',phaseId:'S01-FA',code:'PC3',title:'LED protegit',incident:'El LED de la balisa d’estat podria rebre massa corrent. Cal dimensionar una resistència perquè funcioni de manera segura.',objective:'Aplicar la Llei d’Ohm i escollir la resistència de protecció d’un LED.',teamEvidence:'Càlcul complet, resistència escollida i justificació tècnica.',individualEvidence:'E3 · Càlcul individual de la resistència de protecció.',status:'active',order:3,checks:['Hem identificat l’ànode, el càtode i el sentit correcte del LED.','Hem explicat per què un LED no es connecta directament a la font.','Hem aplicat R = (Vfont − VLED) / I i convertit els mA a A.','Hem escollit el valor comercial igual o immediatament superior.','Hem justificat que la resistència limita el corrent.']},
    {id:'S01-PC04',phaseId:'S01-FB',code:'PC4',title:'Prototip virtual del mòdul',incident:'Cap circuit es pot autoritzar per al muntatge físic sense superar abans una prova virtual.',objective:'Construir, simular i documentar a Tinkercad un circuit LED protegit.',teamEvidence:'Enllaç o captura del circuit funcionant i registre de mesures inicials.',individualEvidence:'E4 · Captura anotada del prototip virtual.',status:'locked',order:4,checks:['Hem inserit una font de 5 V, un interruptor, un LED i una resistència.','Hem configurat correctament tots els valors.','Hem connectat el LED amb la polaritat correcta.','Hem comparat el funcionament amb resistència i sense.','Hem simulat, mesurat i preparat una captura accessible.']},
    {id:'S01-PC05',phaseId:'S01-FB',code:'PC5',title:'Prova de connexió en sèrie',incident:'Una proposta connecta dos sistemes en una sola línia. Cal comprovar la llum disponible i l’efecte d’una avaria.',objective:'Predir, simular i mesurar el comportament de dos receptors en sèrie.',teamEvidence:'Taula de predicció, càlcul, brillantor, mesures i prova de desconnexió.',individualEvidence:'E5 · Circuit en sèrie anotat i conclusió funcional.',status:'locked',order:5,checks:['Hem dibuixat i simulat dos receptors en un únic recorregut.','Hem predit la brillantor abans de simular.','Hem calculat la resistència total i la intensitat prevista.','Hem comprovat que la intensitat és comuna i la tensió es reparteix.','Hem comprovat que una interrupció atura tot el circuit.']},
    {id:'S01-PC06',phaseId:'S01-FB',code:'PC6',title:'Distribució en paral·lel',incident:'La cambra de mostres i la balisa han de funcionar de manera independent.',objective:'Dissenyar branques independents i justificar per què són adequades per a ELNA.',teamEvidence:'Taula sèrie–paral·lel, mesures per branques i prova d’independència.',individualEvidence:'E6 · Circuit en paral·lel i justificació de l’arquitectura.',status:'locked',order:6,checks:['Hem dibuixat i simulat dues branques en paral·lel.','Hem comparat la brillantor en sèrie i en paral·lel.','Hem comprovat la tensió de les branques i la suma d’intensitats.','Hem obert una branca i verificat que l’altra continua funcionant.','Hem col·locat una resistència pròpia a cada branca amb LED.']},
    {id:'S01-PC07',phaseId:'S01-FC',code:'PC7',title:'Diagnosi amb multímetre',incident:'Un mòdul no respon. Cal localitzar l’avaria mitjançant mesures, sense substituir components a l’atzar.',objective:'Mesurar V, I i R i diagnosticar avaries a Tinkercad.',teamEvidence:'Informe de diagnosi amb mesura, avaria identificada i correcció.',individualEvidence:'E7 · Captures del multímetre i diagnosi d’una avaria.',status:'locked',order:7,checks:['Hem seleccionat la funció i els terminals adequats del multímetre.','Hem connectat el voltímetre en paral·lel i l’amperímetre en sèrie.','Hem mesurat la resistència sense alimentació.','Hem localitzat una avaria a partir de mesures.','Hem corregit el circuit i verificat la reparació.']},
    {id:'S01-PC08',phaseId:'S01-FC',code:'PC8',title:'Panell ELNA muntat',incident:'El disseny virtual ja està autoritzat. Ara cal integrar-lo en un panell físic verificable.',objective:'Traslladar el disseny aprovat al tauler físic tallat amb làser.',teamEvidence:'Panell funcional, fotografia anotada i comprovació de les branques.',individualEvidence:'E8 · Fotografia anotada i explicació d’una comprovació personal.',status:'locked',order:8,checks:['Hem seguit l’esquema aprovat abans de connectar.','Hem muntat el bus de 5 V i dues branques independents.','Hem protegit cada LED i respectat la polaritat.','Hem revisat connexions i curtcircuits abans d’alimentar.','Hem verificat que cada branca funciona independentment.']},
    {id:'S01-PC09',phaseId:'S01-FC',code:'PC9',title:'Certificació del Sector 01',incident:'El sector només entrarà en servei si compleix els requisits, supera una prova d’avaria i queda documentat amb mesures.',objective:'Comparar valors teòrics, simulats i reals i defensar la solució.',teamEvidence:'Acta de certificació amb càlculs, mesures, prova d’avaria i conclusions.',individualEvidence:'E9 · Taula comparativa, diferències i reflexió final.',status:'locked',order:9,checks:['Hem registrat la tensió i la intensitat de cada branca.','Hem comparat valors teòrics, simulats i reals.','Hem verificat que cap LED supera el corrent màxim.','Hem provat que una branca continua activa si l’altra falla.','Cada membre ha justificat una decisió tècnica amb dades.']}
  ];
}

function syncChecks_(pointId, checks) {
  const existing = readRows_('CHECKS').filter(function (row) { return row.pointId === pointId; }).sort(sortRows_);
  const normalized = checks.map(function (text) { return cleanText_(text, 500); }).filter(Boolean);
  normalized.forEach(function (text, index) {
    const record = {
      id: existing[index] ? existing[index].id : pointId + '-C' + String(index + 1).padStart(2, '0'),
      pointId: pointId,
      text: text,
      active: true,
      order: index + 1
    };
    upsertObject_('CHECKS', 'id', record);
  });
  existing.slice(normalized.length).forEach(function (row) { updateRow_('CHECKS', row._row, { active: false }); });
}

function formatWorkbook_(spreadsheet) {
  const tabColors = {
    CONFIG: '#7c8f9b', EQUIPS: '#57d8e7', SECTORS: '#ff9b2f', FASES: '#6baeff',
    PUNTS: '#55d99a', CHECKS: '#9f8cff', PROGRES: '#efb33d', SOLLICITUDS: '#ff6f6f', REGISTRE: '#607985'
  };
  Object.keys(ELNA.SHEETS).forEach(function (name) {
    const sheet = spreadsheet.getSheetByName(name);
    sheet.setTabColor(tabColors[name]);
    const width = ELNA.SHEETS[name].length;
    sheet.getRange(1, 1, 1, width).setBackground('#0d1c27').setFontColor('#ffffff').setFontWeight('bold');
    sheet.autoResizeColumns(1, width);
    for (let column = 1; column <= width; column += 1) {
      if (sheet.getColumnWidth(column) > 360) sheet.setColumnWidth(column, 360);
    }
  });
}

function log_(actor, action, details) {
  try {
    appendObject_('REGISTRE', { timestamp: new Date().toISOString(), actor: actor, action: action, details: details });
  } catch (_) { /* El registre no ha de bloquejar una acció principal. */ }
}

function withLock_(callback) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const result = callback();
    invalidatePublicCache_();
    return result;
  } finally { lock.releaseLock(); }
}

function invalidatePublicCache_() {
  try { CacheService.getScriptCache().remove('ELNA_PUBLIC_STATE_V1'); } catch (_) {}
}

function publicResponse_(payload, callback) {
  const safeCallback = String(callback || '');
  if (safeCallback && /^[A-Za-z_$][0-9A-Za-z_$]*$/.test(safeCallback)) {
    return ContentService.createTextOutput(safeCallback + '(' + JSON.stringify(payload) + ');')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return jsonOutput_(payload);
}

function jsonOutput_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(ContentService.MimeType.JSON);
}

function stripRow_(row) {
  const output = {};
  Object.keys(row).forEach(function (key) { if (key !== '_row') output[key] = row[key]; });
  return output;
}

function groupBy_(rows, key) {
  return rows.reduce(function (groups, row) {
    const value = row[key];
    if (!groups[value]) groups[value] = [];
    groups[value].push(row);
    return groups;
  }, {});
}

function sortRows_(a, b) { return Number(a.order || 0) - Number(b.order || 0); }

function objectFromArray_(headers, values) {
  const output = {};
  headers.forEach(function (header, index) { output[header] = values[index]; });
  return output;
}

function cleanText_(value, maxLength) {
  return String(value === undefined || value === null ? '' : value).replace(/[<>]/g, '').trim().slice(0, maxLength || 500);
}

function requireText_(value, message, maxLength) {
  const text = cleanText_(value, maxLength);
  if (!text) throw new Error(message);
  return text;
}

function cleanId_(value) {
  return String(value || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 40);
}

function toBoolean_(value) {
  return value === true || String(value).toLowerCase() === 'true' || value === 1;
}

function positiveNumber_(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : fallback;
}

function boundedNumber_(value, fallback, min, max) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

function allowedContentStatus_(status) {
  return ['hidden', 'locked', 'active', 'completed'].indexOf(status) >= 0 ? status : 'locked';
}

function nextOrder_(sheetName) {
  return readRows_(sheetName).reduce(function (max, row) { return Math.max(max, Number(row.order || 0)); }, 0) + 1;
}

function nextTeamId_() {
  const max = readRows_('EQUIPS').reduce(function (current, row) {
    const match = String(row.id).match(/^EQ(\d+)$/);
    return match ? Math.max(current, Number(match[1])) : current;
  }, 0);
  return 'EQ' + String(max + 1).padStart(2, '0');
}

function nextSectorId_() {
  const max = readRows_('SECTORS').reduce(function (current, row) {
    const match = String(row.id).match(/^S(\d+)$/);
    return match ? Math.max(current, Number(match[1])) : current;
  }, 0);
  return 'S' + String(max + 1).padStart(2, '0');
}

function nextPhaseId_(sectorId) {
  const letters = readRows_('FASES').filter(function (row) { return row.sectorId === sectorId; }).length;
  return sectorId + '-F' + String.fromCharCode(65 + Math.min(letters, 25));
}

function nextPointId_(sectorId) {
  const max = readRows_('PUNTS').reduce(function (current, row) {
    const match = String(row.id).match(/-PC(\d+)$/);
    return match ? Math.max(current, Number(match[1])) : current;
  }, 0);
  return sectorId + '-PC' + String(max + 1).padStart(2, '0');
}

function nextPointCode_() {
  return 'PC' + String(readRows_('PUNTS').length + 1);
}

function isoValue_(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toISOString();
}

function safeError_(error) {
  return cleanText_(error && error.message ? error.message : error, 500) || 'Error inesperat.';
}

function escapeHtml_(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}
