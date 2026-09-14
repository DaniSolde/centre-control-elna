import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root = path.resolve(import.meta.dirname, '..');
const required = [
  'index.html', 'styles.css', 'app.js', 'config.js', 'demo-data.js',
  'assets/favicon.svg', 'assets/mapa-elna.webp',
  'backend/Code.gs', 'backend/Admin.html', 'backend/appsscript.json',
  'docs/GUIA_CONFIGURACIO.md', 'docs/MODEL_DE_DADES.md'
];

const errors = [];
const assert = (condition, message) => { if (!condition) errors.push(message); };

for (const file of required) assert(fs.existsSync(path.join(root, file)), `Falta ${file}`);

const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
for (const asset of ['styles.css', 'config.js', 'demo-data.js', 'app.js', 'assets/favicon.svg', 'assets/mapa-elna.webp']) {
  assert(index.includes(asset), `index.html no referencia ${asset}`);
}

const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(root, 'demo-data.js'), 'utf8'), sandbox);
const data = sandbox.window.ELNA_DEMO_DATA;
assert(data?.ok === true, 'Les dades demo no són vàlides');
assert(data?.teams?.length === 9, 'Calen nou equips inicials al mode demo');
assert(data?.points?.length === 9, 'El Sector 01 ha de contenir PC1–PC9');
assert(data?.phases?.length === 3, 'El Sector 01 ha de contenir tres fases');
assert(data?.sectors?.length === 7, 'El mapa ha de contenir S00–S06');

for (const collection of ['teams', 'points', 'phases', 'sectors']) {
  const ids = (data?.[collection] || []).map(item => item.id);
  assert(new Set(ids).size === ids.length, `Hi ha identificadors duplicats a ${collection}`);
}
const phaseIds = new Set(data.phases.map(item => item.id));
const pointIds = new Set(data.points.map(item => item.id));
assert(phaseIds.has(data.reference.phaseId), 'La fase de referència no existeix');
assert(pointIds.has(data.reference.pointId), 'El punt de referència no existeix');
for (const point of data.points) {
  assert(phaseIds.has(point.phaseId), `${point.id} apunta a una fase inexistent`);
  assert(Array.isArray(point.checks) && point.checks.length >= 1, `${point.id} no té checks`);
}

function infer(team, phases, points) {
  const output = [];
  for (const point of points.sort((a, b) => a.order - b.order)) {
    const explicit = team.progress?.[point.id]?.status;
    const phase = phases.find(item => item.id === point.phaseId);
    let status = 'locked';
    if (['validated', 'requested', 'revision'].includes(explicit)) status = explicit;
    else if (point.status !== 'locked' && phase?.status !== 'locked' && output.every(item => item.status === 'validated')) status = 'available';
    output.push({ id: point.id, status });
  }
  return output;
}

const emptyTeam = { progress: {} };
let inferred = infer(emptyTeam, clone(data.phases), clone(data.points));
assert(inferred[0].status === 'available', 'Un equip nou ha de començar amb PC1 disponible');
assert(inferred[1].status === 'locked', 'PC2 ha de continuar bloquejat abans de validar PC1');

const oneValidated = { progress: { 'S01-PC01': { status: 'validated' } } };
inferred = infer(oneValidated, clone(data.phases), clone(data.points));
assert(inferred[1].status === 'available', 'PC2 s’ha d’obrir després de validar PC1');

const phaseAValidated = { progress: {
  'S01-PC01': { status: 'validated' }, 'S01-PC02': { status: 'validated' }, 'S01-PC03': { status: 'validated' }
} };
inferred = infer(phaseAValidated, clone(data.phases), clone(data.points));
assert(inferred[3].status === 'locked', 'PC4 ha de quedar bloquejat mentre la fase B sigui bloquejada');
const openPhases = clone(data.phases);
openPhases.find(item => item.id === 'S01-FB').status = 'active';
const openPoints = clone(data.points);
openPoints.find(item => item.id === 'S01-PC04').status = 'active';
inferred = infer(phaseAValidated, openPhases, openPoints);
assert(inferred[3].status === 'available', 'PC4 s’ha d’obrir en activar la fase B');

const backend = fs.readFileSync(path.join(root, 'backend/Code.gs'), 'utf8');
for (const functionName of ['setupELNA', 'doGet', 'doPost', 'adminLogin', 'adminGetState', 'adminResolveRequest', 'adminSetReference']) {
  assert(new RegExp(`function\\s+${functionName}\\s*\\(`).test(backend), `Falta la funció ${functionName} al backend`);
}

const backendContext = {
  Object, Array, String, Number, Boolean, Date, Math, JSON,
  Utilities: {}, SpreadsheetApp: {}, PropertiesService: {}, ScriptApp: {}, HtmlService: {}, ContentService: {}, LockService: {}
};
vm.createContext(backendContext);
vm.runInContext(backend, backendContext);
const backendPoints = backendContext.defaultPoints_();
assert(backendPoints.length === data.points.length, 'El backend i el mode demo no tenen el mateix nombre de punts');
for (let index = 0; index < data.points.length; index += 1) {
  assert(backendPoints[index].id === data.points[index].id, `Desajust d’identificador al punt ${index + 1}`);
  assert(backendPoints[index].title === data.points[index].title, `Desajust de títol a ${data.points[index].id}`);
  assert(backendPoints[index].checks.length === data.points[index].checks.length, `Desajust de checks a ${data.points[index].id}`);
}

const admin = fs.readFileSync(path.join(root, 'backend/Admin.html'), 'utf8');
assert(admin.includes("gas('adminLogin'"), 'El panell docent no connecta amb adminLogin');
assert(admin.includes("adminResolveRequest"), 'El panell docent no resol sol·licituds');

if (errors.length) {
  console.error(errors.map(error => `✗ ${error}`).join('\n'));
  process.exit(1);
}
console.log(`✓ Paquet ELNA validat: ${data.sectors.length} sectors, ${data.phases.length} fases, ${data.points.length} punts i ${data.teams.length} equips demo.`);

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}
