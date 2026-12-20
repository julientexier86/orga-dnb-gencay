// Oral « un jury par classe » : rationalisation des seconds membres et bilan des heures (HSE).
const test = require('node:test');
const assert = require('node:assert/strict');
const J = require('../js/oral/12-jury-pp-core.js');
const R = require('../js/oral/14-jury-rationalisation-core.js');

const P = (id, nom, prenom) => ({ id, civ: 'M.', nom, prenom });
const PROFS = [P(1, 'Pp', 'Anne'), P(2, 'Pq', 'Bea'), P(3, 'Pr', 'Cid'), P(10, 'Yves', 'Yann'), P(11, 'Zola', 'Zoe'), P(12, 'Watt', 'Will'), P(13, 'Xeno', 'Xav'), P(14, 'Vian', 'Vic'), P(15, 'Libre', 'Lou')];
const c = (prof, classe, hh) => ({ prof, classe, debut: hh * 60, fin: hh * 60 + 60, matiere: 'X' });
// 3A : 9h Y, 10h Z, 11h V — 3B : 9h X, 10h Y, 11h W — 3C : 9h Z, 10h W, 11h Y — et W a une 4e à 12h
const COURS = [
    c('M. YVES Y.', '3A', 9), c('M. ZOLA Z.', '3A', 10), c('M. VIAN V.', '3A', 11),
    c('M. XENO X.', '3B', 9), c('M. YVES Y.', '3B', 10), c('M. WATT W.', '3B', 11),
    c('M. ZOLA Z.', '3C', 9), c('M. WATT W.', '3C', 10), c('M. YVES Y.', '3C', 11),
    c('M. WATT W.', '4A', 12)
];
const CLASSES = ['3A', '3B', '3C'];
const PRES = [{ classe: '3A', prof: PROFS[0] }, { classe: '3B', prof: PROFS[1] }, { classe: '3C', prof: PROFS[2] }];
const JOUR = { debut: 540, fin: 720, pauses: [] };
const rotation = (choix = {}, passages) => J.calculerRotation({ classes: PRES.map(x => ({ classe: x.classe, pp: x.prof })), cours: COURS, profs: PROFS, debut: JOUR.debut, fin: JOUR.fin, pauses: [], choix, passages });
const params = (rot, extra = {}) => ({ rotation: rot, cours: COURS, classesOral: CLASSES, profs: PROFS, presidents: PRES, complementaires: [], jour: JOUR, ...extra });
const membres = (rot, cl) => rot.jurys[cl].map(t => t.membre && t.membre.nom);

test('Y en 3A, 3B puis 3C : reste dans un seul jury, les autres sont redistribués — plus aucun changement de salle', () => {
    const avant = rotation();
    assert.deepEqual(membres(avant, '3A'), ['M. YVES Yann', 'M. ZOLA Zoe', 'M. VIAN Vic']);
    const r = R.rationaliser(params(avant));
    assert.equal(r.avant.changements, 4);
    assert.equal(r.apres.changements, 0);
    assert.equal(r.apres.aPourvoir, 0);
    assert.equal(r.apres.modifies, 4, 'le moins de créneaux touchés possible');
    // Les désignations produites, réinjectées dans le calcul officiel, donnent la même rotation
    const apres = rotation(r.choix);
    assert.equal(apres.aPourvoir, 0);
    const salles = {};
    CLASSES.forEach(cl => membres(apres, cl).forEach(m => { (salles[m] = salles[m] || new Set()).add(cl); }));
    Object.entries(salles).forEach(([m, s]) => assert.equal(s.size, 1, `${m} reste dans un seul jury`));
    assert.equal([...salles['M. YVES Yann']].length, 1);
    assert.equal(membres(apres, [...salles['M. YVES Yann']][0]).filter(m => m === 'M. YVES Yann').length, 3, 'Y garde le même jury trois heures');
    assert.ok(r.operations.every(o => o.type === 'echange'));
});

test('débordement : un passage commencé à 9h50 en 3A retient Y au-delà de 10h → repéré et résolu', () => {
    const passages = { '3A': [540, 570, 590], '3B': [600], '3C': [600] };
    const rot = rotation({}, passages);
    const p = params(rot, { passages, dureePassage: 20 });
    const ch = R.chevauchements(p);
    assert.ok(ch.some(x => x.prof === 'M. YVES Yann' && x.deborde && x.minutes === 10), JSON.stringify(ch.map(x => [x.prof, x.minutes])));
    const r = R.rationaliser(p);
    assert.equal(r.apres.chevauchements, 0);
    assert.equal(r.chevauchementsRestants.length, 0);
});

test('bilan : cours annulés, temps en jury, HSE et coût', () => {
    const r = R.rationaliser(params(rotation()));
    const y = r.bilanApres.find(l => l.nom === 'M. YVES Yann');
    assert.equal(y.minutesJury, 180);
    assert.deepEqual(y.coursAnnules.map(x => x.classe), ['3A', '3B', '3C']);
    assert.equal(y.minutesHSE, 0, 'ses 3 heures en jury sont couvertes par ses 3 cours annulés');
    const pp = r.bilanApres.find(l => l.nom === 'M. PP Anne');
    assert.equal(pp.minutesJury, 180);
    assert.equal(pp.heuresHSE, 3, 'président toute la matinée sans cours annulé');
    assert.equal(pp.cout, 126.96);
    // Un professeur libre désigné à la main sur une heure : 1 HSE
    const rot = rotation({ '3B|09:00': { id: 15, nom: 'M. LIBRE Lou' } });
    const b = R.bilan(params(rot, { taux: 61.06 }));
    const lou = b.find(l => l.nom === 'M. LIBRE Lou');
    assert.equal(lou.heuresHSE, 1);
    assert.equal(lou.cout, 61.06);
    // Calcul en volume : X a un cours annulé à 9h (3B) ; s'il siège 1 h à 11h, rien à payer
    const rotX = rotation({ '3B|09:00': { id: 15, nom: 'M. LIBRE Lou' }, '3A|11:00': { id: 13, nom: 'M. XENO Xav' } });
    const bx = R.bilan(params(rotX)).find(l => l.nom === 'M. XENO Xav');
    assert.equal(bx.minutesJury, 60);
    assert.equal(bx.minutesCouvertes, 60);
    assert.equal(bx.minutesHSE, 0, 'une heure de jury à 11h compensée par son cours annulé de 9h');
    const x = b.find(l => l.nom === 'M. XENO Xav');
    assert.equal(x, undefined, 'X n\'est plus sollicité');
});

test('un professeur qui a cours avec une autre classe n\'est jamais déplacé sur cette heure', () => {
    // W a cours en 4A à 12h : la journée s'arrête à 12h, aucune proposition ne l'y met ; et un président n'est jamais second membre
    const r = R.rationaliser(params(rotation()));
    r.affectations.forEach(a => {
        if (!a.membre) return;
        assert.notEqual(a.membre.id, 1); assert.notEqual(a.membre.id, 2); assert.notEqual(a.membre.id, 3);
    });
});

test('pause de l\'oral : un cours pendant la pause n\'ouvre pas d\'heure de jury et ne compte pas comme libéré', () => {
    // Chorale de 3A à 13h00-13h30 pendant la pause 12h00-13h30 ; F siège ensuite de 13h30 à 14h25
    const cours = [{ prof: 'M. FUMEAU L.', classe: '3A', debut: 780, fin: 810, matiere: 'CHORALE' }, { prof: 'M. FUMEAU L.', classe: '3A', debut: 810, fin: 865, matiere: 'MUSIQUE' }];
    const profs = [P(1, 'Pp', 'Anne'), P(20, 'Fumeau', 'Laurent')];
    const pauses = [{ debut: 720, fin: 810 }];
    const rot = J.calculerRotation({ classes: [{ classe: '3A', pp: profs[0] }], cours, profs, debut: 600, fin: 865, pauses, choix: {} });
    const t = rot.jurys['3A'].find(x => x.debut === 780);
    assert.ok(t && t.pause && !t.membre, 'la tranche 13h00-13h30 est une pause, sans second membre');
    const b = R.bilan({ rotation: rot, cours, classesOral: ['3A'], profs, presidents: [{ classe: '3A', prof: profs[0] }], complementaires: [], jour: { debut: 600, fin: 865, pauses } });
    const f = b.find(l => l.nom === 'M. FUMEAU Laurent');
    assert.equal(f.minutesJury, 55);
    assert.equal(f.minutesLiberees, 55, 'la chorale pendant la pause n\'est pas comptée');
    assert.equal(f.minutesHSE, 0);
    assert.equal(f.coursAnnules.find(c => c.matiere === 'CHORALE').minutesPause, 30);
});

test('président : une heure de cours avec une autre classe qu\'il perd est substituée, pas payée en HSE', () => {
    // P1 préside 3A de 9h à 12h et devait avoir la 4A de 10h à 11h : 3 h de jury, 1 h substituée, 2 h d'HSE
    const cours = COURS.concat([{ prof: 'M. PP A.', classe: '4A', debut: 600, fin: 660, matiere: 'MATHS' }]);
    const rot = J.calculerRotation({ classes: PRES.map(x => ({ classe: x.classe, pp: x.prof })), cours, profs: PROFS, debut: JOUR.debut, fin: JOUR.fin, pauses: [], choix: {} });
    const b = R.bilan({ rotation: rot, cours, classesOral: CLASSES, profs: PROFS, presidents: PRES, complementaires: [], jour: JOUR });
    const pp = b.find(l => l.nom === 'M. PP Anne');
    assert.equal(pp.minutesJury, 180);
    assert.equal(pp.minutesSubstituees, 60);
    assert.deepEqual(pp.coursSubstitues.map(c => c.classe), ['4A']);
    assert.equal(pp.minutesHSE, 120);
    assert.equal(pp.cout, 84.64);
    // Un cours d'une autre classe en dehors des heures du jury ne change rien
    const cours2 = COURS.concat([{ prof: 'M. PP A.', classe: '4A', debut: 780, fin: 840, matiere: 'MATHS' }]);
    const b2 = R.bilan({ rotation: rot, cours: cours2, classesOral: CLASSES, profs: PROFS, presidents: PRES, complementaires: [], jour: JOUR });
    assert.equal(b2.find(l => l.nom === 'M. PP Anne').minutesHSE, 180);
});

test('président : son cours d\'une autre classe déjà annulé dans PRONOTE compte comme substitué', () => {
    const cours = COURS.concat([{ prof: 'M. PP A.', classe: '4A', debut: 600, fin: 660, matiere: 'MATHS', annule: true }]);
    const rot = J.calculerRotation({ classes: PRES.map(x => ({ classe: x.classe, pp: x.prof })), cours, profs: PROFS, debut: JOUR.debut, fin: JOUR.fin, pauses: [], choix: {} });
    const b = R.bilan({ rotation: rot, cours, classesOral: CLASSES, profs: PROFS, presidents: PRES, complementaires: [], jour: JOUR });
    const pp = b.find(l => l.nom === 'M. PP Anne');
    assert.equal(pp.minutesSubstituees, 60);
    assert.equal(pp.minutesHSE, 120);
});

test('choix du second membre : tous les enseignants, avec leur situation à l\'heure', () => {
    const profs = [
        { id: 1, nom: 'UN', prenom: 'U.' }, { id: 2, nom: 'DEUX', prenom: 'D.' }, { id: 3, nom: 'TROIS', prenom: 'T.' },
        { id: 4, nom: 'QUATRE', prenom: 'Q.' }, { id: 5, nom: 'CINQ', prenom: 'C.' }, { id: 6, nom: 'SIX', prenom: 'S.' }, { id: 7, nom: 'SEPT', prenom: 'S.' }
    ];
    const cours = [
        { prof: 'UN U.', classe: '3A', debut: 600, fin: 660 },               // libéré
        { prof: 'DEUX D.', classe: '4B', debut: 480, fin: 540 },             // trou entre deux cours
        { prof: 'DEUX D.', classe: '5C', debut: 720, fin: 780 },
        { prof: 'TROIS T.', classe: '6A', debut: 480, fin: 540 },            // trou après son dernier cours
        { prof: 'CINQ C.', classe: '4B', debut: 600, fin: 660, matiere: 'SVT' }, // cours avec une autre classe
        { prof: 'SEPT S.', classe: '4B', debut: 600, fin: 660, annule: true } // cours annulé : pas là de la journée
    ];
    const s = J.situationProfs({ profs, cours, classesOral: ['3A'], rotation: null, presidents: [{ classe: '3A', prof: profs[5] }], debut: 600, fin: 660, occupes: [] });
    const st = Object.fromEntries(s.map(x => [x.id, x.statut]));
    assert.deepEqual(st, { 1: 'libere', 2: 'entre', 3: 'trou', 4: 'absent', 5: 'cours', 6: 'pris', 7: 'absent' });
    assert.match(s.find(x => x.id === 2).detail, /trou entre 4B \(fin 9 h 00\) et 5C \(12 h 00\)/);
    assert.match(s.find(x => x.id === 5).detail, /cours avec 4B · SVT/);
    assert.equal(s.find(x => x.id === 6).detail, 'président 3A');
});

test('désignation à la main d\'un professeur qui a la classe à cette heure : reste « emploi du temps »', () => {
    const profs = [{ id: 1, nom: 'PP', prenom: 'P.' }, { id: 2, nom: 'UN', prenom: 'U.' }, { id: 3, nom: 'DEUX', prenom: 'D.' }];
    const cours = [{ prof: 'UN U.', classe: '3A', debut: 480, fin: 540 }, { prof: 'DEUX D.', classe: '3A', debut: 480, fin: 540 }];
    const base = { classes: [{ classe: '3A', pp: profs[0] }], cours, profs, debut: 480, fin: 540, pauses: [] };
    const a = J.calculerRotation({ ...base, choix: { '3A|08:00': { id: 3, nom: 'DEUX D.' } } }).jurys['3A'][0];
    assert.equal(a.source, 'choix'); assert.equal(a.duCours, true);
    const b = J.calculerRotation({ ...base, cours: cours.slice(0, 1), choix: { '3A|08:00': { id: 3, nom: 'DEUX D.' } } }).jurys['3A'][0];
    assert.equal(b.duCours, false);
});

test('direction (PERDIR) : proposée à part et jamais payée en HSE', () => {
    const perdir = { id: 'PERDIR1', nom: 'PERDIR 1', prenom: '', direction: true };
    const s = J.situationProfs({ profs: [perdir], cours: [], classesOral: ['3A'], rotation: null, presidents: [], debut: 600, fin: 660, occupes: [] });
    assert.equal(s[0].statut, 'direction');
    const profs = PROFS.concat([perdir]);
    const pres = [{ classe: '3A', prof: perdir }].concat(PRES.filter(x => x.classe !== '3A'));
    const rot = J.calculerRotation({ classes: pres.map(x => ({ classe: x.classe, pp: x.prof })), cours: COURS, profs, debut: JOUR.debut, fin: JOUR.fin, pauses: [], choix: {} });
    const b = R.bilan({ rotation: rot, cours: COURS, classesOral: CLASSES, profs, presidents: pres, complementaires: [], jour: JOUR });
    const l = b.find(x => x.nom === 'PERDIR 1');
    assert.ok(l.minutesJury > 0);
    assert.equal(l.direction, true);
    assert.equal(l.minutesHSE, 0);
    assert.equal(l.cout, 0);
});
