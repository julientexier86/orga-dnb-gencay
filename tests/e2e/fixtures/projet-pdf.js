// Jeu d'essai fictif pour le contrôle de tous les PDF (tests/e2e/pdf.e2e.js).
// 112 élèves, 6 salles dont une salle individuelle, 10 professeurs, planning, anonymat, oral à 4 jurys, lots de copies.
// Corps d'une fonction exécutée dans la page : renvoie un résumé.
const out = {};
DB.config.schoolName = "Collège Jean Jaurès"; DB.config.city = "Gençay"; DB.config.year = "2027";
[['schoolName','Collège Jean Jaurès'],['schoolCity','Gençay'],['sessionYear','2027'],['dirName','DUPONT']].forEach(([id,v])=>{const el=document.getElementById(id); if(el){el.value=v; el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true}));}});
DB.config.director = { civ: "M. le Principal", name: "DUPONT" };
DB.exams.forEach((e, i) => { e.date = i < 3 ? '2027-01-12' : '2027-01-13'; });
const noms = ['MARTIN','BERNARD','THOMAS','PETIT','ROBERT','RICHARD','DURAND','DUBOIS','MOREAU','LAURENT','SIMON','MICHEL','LEFÈVRE','LEROY','ROUX','DAVID','BERTRAND','MOREL','FOURNIER','GIRARD','BONNET','DUPONT','LAMBERT','FONTAINE','ROUSSEAU','VINCENT','MÜLLER','FAURE','ANDRÉ','MERCIER'];
const prenoms = ['Léa','Hugo','Chloé','Lucas','Inès','Nathan','Zoé','Théo','Élise','Noé','Manon','Gaël','Anaïs','Jules','Maëlys'];
for (let i = 0; i < 112; i++) {
  const g = { fr: 6 + (i * 7) % 14, math: 5 + (i * 5) % 15, hg: 7 + (i * 3) % 12, emc: 8 + (i % 11), svt: 6 + (i % 13), pc: 7 + (i * 2) % 12, oral: 8 + (i % 12), genAvg: 9 + (i % 10) + 0.5 };
  DB.students.push({ id: 'S' + i, nom: noms[i % 30] + (i >= 30 ? ' ' + String.fromCharCode(65 + (i / 30 | 0)) : ''), prenom: prenoms[i % 15], classe: '3' + 'ABCD'[i % 4], sexe: i % 2 ? 'M' : 'F', tt: i % 9 === 0, labels: i % 9 === 0 ? ['TTEMPS'] : i % 17 === 0 ? ['ORDI'] : i === 5 ? ['SCRIPT'] : [], grades: g });
}
[['Salle 101',30,false,false],['Salle 102',30,false,false],['Salle 103',26,false,false],['Salle 104',26,false,false],['Salle TT 201',16,true,true],['Bureau CPE',1,false,false]].forEach(([n,c,tt,am],i)=>DB.rooms.push({ id: 'R' + i, nom: n, capacite: c, isTT: tt, isAmen: am, isSolo: n === 'Bureau CPE' }));
const profs = [['M.','MARTIN','Paul','Mathématiques'],['Mme','DURAND','Claire','Français'],['M.','PETIT','Jean','Histoire-géographie'],['Mme','LEROY','Anne','SVT'],['M.','ROUX','Marc','Physique-chimie'],['Mme','FAURE','Julie','Anglais'],['M.','BLANC','Luc','Technologie'],['Mme','GIRARD','Sophie','Français'],['M.','BONNET','Éric','EPS'],['Mme','MOREL','Inès','Espagnol']];
profs.forEach((p, i) => DB.teachers.push({ id: 'T' + i, civ: p[0], nom: p[1], prenom: p[2], matiere: p[3] }));
// répartition
wizData.selectedTTIds = DB.students.filter(s => s.tt).map(s => normalizeStudentId(s.id));
document.body.insertAdjacentHTML('beforeend', '<div hidden id="tmpwiz"><input type=radio name=wizSortMode value=alpha checked><input type=radio name=wizFillTT value=balanced checked><input type=radio name=wizFillStd value=balanced checked></div>');
try { executeDistribution(); } catch (e) { out.distribErr = e.message; }
window.__tampon = (DB.distribution['Zone Tampon']||[]).length; (DB.distribution['Zone Tampon']||[]).forEach(st=>DB.distribution['Salle 101'].push(st)); DB.distribution['Zone Tampon']=[];
out.places = Object.entries(DB.distribution).filter(([k]) => k !== 'Zone Tampon').reduce((n, [, l]) => n + l.length, 0);
// planning surveillances : à la main, en tournant sur les profs
DB.planning = {}; let k = 0;
DB.exams.forEach((e, ei) => DB.rooms.forEach(r => ['std','tt','dict'].forEach(t => { for (let s = 0; s < 4; s++) for (let v = 0; v < 2; v++) { const key = `${ei}_${r.nom}_${t}_${s}_${v}`; if (getPlanningDuty(key)) DB.planning[key] = window.getTeacherPlanningName(DB.teachers[(k++) % DB.teachers.length]); } })));
out.surveillances = Object.keys(DB.planning).length;
// anonymat
DB.students.forEach((s, i) => s.anonymat = genererCodesAnonymat(DB.students.length, '2027')[i]);
const codes = genererCodesAnonymat(DB.students.length, '2027'); DB.students.forEach((s, i) => s.anonymat = codes[i]);
// oral
try {
  integrateStudents('overwrite');
  window.oralConfig.general = Object.assign(window.oralConfig.general || {}, { date: '2027-05-20', start: '08:30', end: '16:30' });
  window.oralConfig.teachers = DB.teachers.slice(0, 8).map((t, i) => ({ id: 'O' + i, civ: t.civ, nom: t.nom, prenom: t.prenom, matiere: t.matiere, jury: String(1 + (i >> 1)), salle: 'Salle ' + (301 + (i >> 1)) }));
  (window.oralConfig.students || []).forEach((s, i) => { s.theme = ['Parcours avenir','Parcours citoyen','Parcours artistique','Parcours santé'][i % 4]; s.sujet = 'Projet ' + (i + 1); s.noteOral = 8 + (i % 12); });
  try { runOralAlgorithm(); } catch (e) { out.oralAlgoErr = e.message; }
  out.oralJurys = Object.keys(window.oralConfig.distribution || {}).length;
} catch (e) { out.oralErr = e.message; }
// lots de copies (fichier rectorat simulé)
try {
  const rows = [['Cen.Ep', 'Com Cor', 'Lot Copies-Rg', 'Libellé épreuve']];
  const ep = ['Dictée', 'Grammaire', 'Rédaction', 'Mathématiques', 'Histoire Géographie EMC', 'Sciences'];
  ep.forEach((e, ei) => { for (let i = 0; i < 112; i++) rows.push(['0860016A', 'CC' + (1 + ei % 3), (100 + ei * 10 + (i / 28 | 0)) + '-' + (1 + i % 28), e]); });
  window.__lots = parseLotsWorkbookRows(rows, '0860016A');
  out.lots = window.__lots.matchedRows; out.lotsDetect = window.__lots.detectedRnes;
} catch (e) { out.lotsErr = e.message; }
// correcteurs de mathématiques
try {
  DB.corrections = { settings: { math: { mode: 'auto', teachers: [ {id:'T0', name: window.getTeacherPlanningName(DB.teachers[0]), classes: ['3A','3B','3C','3D'], quota: 0}, {id:'T1', name: window.getTeacherPlanningName(DB.teachers[1]), classes: ['3A','3B','3C','3D'], quota: 0} ], manualMap: {} } }, lots: {} };
} catch (e) { out.corrErr = e.message; }
DB.organisation = { taches: { eleves: { fait: true } }, personnalisees: [] };
return out;
