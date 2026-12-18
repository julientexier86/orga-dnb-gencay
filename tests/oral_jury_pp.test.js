// Oral du DNB blanc « un jury par classe » : PP président, second membre selon l'emploi du temps.
const test = require('node:test');
const assert = require('node:assert/strict');
const J = require('../js/oral/12-jury-pp-core.js');

const PROFS = [
    { id: 1, civ: 'Mme', nom: 'Dupont', prenom: 'Marie' },   // PP 3A, maths
    { id: 2, civ: 'M.', nom: 'Martin', prenom: 'Paul' },     // PP 3B, français
    { id: 3, civ: 'Mme', nom: 'Leroy', prenom: 'Anne' },     // histoire-géo
    { id: 4, civ: 'M.', nom: 'Bernard', prenom: 'Luc' },     // anglais
    { id: 5, civ: 'Mme', nom: 'Petit', prenom: 'Julie' },    // espagnol
    { id: 6, civ: 'M.', nom: 'Moreau', prenom: 'Hugo' },     // EPS, cours avec une 5e
    { id: 7, civ: 'Mme', nom: 'Garnier', prenom: 'Lise' }    // sans cours ce jour-là
];
const h = s => J.heureEnMinutes(s);

// Export de cours tel que le produit EDT (colonnes à la française, une ligne par cours).
const LIGNES = [
    { 'Jour': 'mardi 20/05/2027', 'Heure début': '08h30', 'Durée': '1h00', 'Professeur': 'Mme LEROY A.', 'Classe(s)': '3ème A', 'Matière': 'HIST-GEO' },
    { 'Jour': 'mardi 20/05/2027', 'Heure début': '09h30', 'Durée': '1h00', 'Professeur': 'Mme DUPONT M.', 'Classe(s)': '3ème A', 'Matière': 'MATHS' },
    { 'Jour': 'mardi 20/05/2027', 'Heure début': '10h30', 'Durée': '1h00', 'Professeur': 'M. BERNARD L., Mme PETIT J.', 'Classe(s)': '3A_ANG, 3A_ESP', 'Matière': 'LV' },
    { 'Jour': 'mardi 20/05/2027', 'Heure début': '08h30', 'Durée': '2h00', 'Professeur': 'Mme DUPONT M.', 'Classe(s)': '3ème B', 'Matière': 'MATHS' },
    { 'Jour': 'mardi 20/05/2027', 'Heure début': '10h30', 'Durée': '1h00', 'Professeur': 'Mme LEROY A.', 'Classe(s)': '3ème B', 'Matière': 'HIST-GEO' },
    { 'Jour': 'mardi 20/05/2027', 'Heure début': '08h30', 'Durée': '1h00', 'Professeur': 'M. MOREAU H.', 'Classe(s)': '5ème C', 'Matière': 'EPS' },
    { 'Jour': 'lundi 19/05/2027', 'Heure début': '08h30', 'Durée': '1h00', 'Professeur': 'Mme GARNIER L.', 'Classe(s)': '3ème A', 'Matière': 'SVT' }
];

test('classes et noms d\'emploi du temps reconnus', () => {
    assert.equal(J.normaliserClasse('3ème A'), '3A');
    assert.equal(J.normaliserClasse('3e B'), '3B');
    assert.equal(J.normaliserClasse('3°C'), '3C');
    assert.ok(J.classeCorrespond('3A_ESP, 3B_ESP', '3A'));
    assert.ok(!J.classeCorrespond('3AB', '3A'));
    assert.ok(!J.classeCorrespond('4A', '3A'));
    assert.ok(J.nomCorrespond('Mme DUPONT M.', PROFS[0]));
    assert.ok(!J.nomCorrespond('Mme DUPONT C.', PROFS[0]));
    assert.ok(J.nomCorrespond('DUPONT Marie', PROFS[0]));
});

test('lecture des cours du jour de l\'oral : autres jours écartés, cours à deux professeurs dédoublés', () => {
    const { cours, rapport } = J.lireCoursDuJour(LIGNES, { dateOral: '2027-05-20' });
    assert.equal(rapport.autreJour, 1);
    assert.equal(rapport.retenus, 6);
    assert.equal(cours.length, 7);
    const lv = cours.filter(c => c.matiere === 'LV');
    assert.deepEqual(lv.map(c => c.prof).sort(), ['M. BERNARD L.', 'Mme PETIT J.']);
    assert.equal(lv[0].debut, h('10:30'));
    assert.equal(lv[0].fin, h('11:30'));
});

test('lecture avec heure de fin, nombres Excel et colonnes manquantes', () => {
    const r = J.lireCoursDuJour([{ Date: 46527.354166, Fin: '9h30', Enseignant: 'LEROY Anne', Division: '3A' }]);
    assert.equal(r.cours[0].debut, 8 * 60 + 30);
    assert.equal(r.cours[0].fin, 9 * 60 + 30);
    const vide = J.lireCoursDuJour([{ Nom: 'x', Jour: 'lundi' }]);
    assert.equal(vide.cours.length, 0);
    assert.equal(vide.rapport.colonnes.classe, null);
});

function rotation(choix) {
    const { cours } = J.lireCoursDuJour(LIGNES, { dateOral: '2027-05-20' });
    return J.calculerRotation({
        classes: [{ classe: '3A', pp: PROFS[0] }, { classe: '3B', pp: PROFS[1] }],
        cours, profs: PROFS, debut: h('08:30'), fin: h('12:30'), pauses: [], choix
    });
}

test('le second membre est le professeur qui a la classe à cette heure', () => {
    const r = rotation();
    const a = r.jurys['3A'];
    assert.deepEqual(a.map(t => J.minutesEnHeure(t.debut)), ['08:30', '09:30', '10:30', '11:30']);
    assert.equal(a[0].membre.nom, 'Mme LEROY Anne');
    assert.equal(a[0].source, 'edt');
    // 9h30 : c'est le cours du PP → à pourvoir
    assert.equal(a[1].membre, null);
    assert.match(a[1].motif, /professeur principal/);
    // 10h30 : groupes de langue → le premier, avec signalement
    assert.equal(a[2].membre.nom, 'M. BERNARD Luc');
    assert.match(a[2].motif, /2 professeurs/);
    // 11h30 : pas de cours → à pourvoir
    assert.equal(a[3].membre, null);
});

test('le PP d\'une autre classe n\'est pas second membre : il préside déjà', () => {
    const b = rotation().jurys['3B'];
    // 8h30-10h30 : Mme DUPONT a la 3B, mais elle préside le jury de 3A
    assert.equal(b[0].membre, null);
    assert.match(b[0].motif, /préside le jury de 3A/);
    // 10h30 : Mme LEROY a la 3B → second membre
    assert.equal(b[1].membre.nom, 'Mme LEROY Anne');
});

test('un même professeur ne siège pas dans deux jurys à la fois', () => {
    const r = rotation({ '3A|11:30': { id: 3, nom: 'Mme LEROY Anne' }, '3B|11:30': { id: 3, nom: 'Mme LEROY Anne' } });
    const a = r.jurys['3A'].find(t => J.minutesEnHeure(t.debut) === '11:30');
    const b = r.jurys['3B'].find(t => J.minutesEnHeure(t.debut) === '11:30');
    assert.ok((a.membre && !b.membre) || (!a.membre && b.membre));
    assert.ok(r.alertes.some(x => /déjà second membre/.test(x)));
});

test('les heures à pourvoir sont comptées et une désignation à la main les comble', () => {
    // 3A : 9h30 (cours du PP) et 11h30 (pas cours) ; 3B : 8h30-10h30 (cours d'un autre PP) et 11h30
    assert.equal(rotation().aPourvoir, 4);
    const r2 = rotation({ '3A|11:30': { id: 7, nom: 'Mme GARNIER Lise' } });
    assert.equal(r2.aPourvoir, 3);
    const t = r2.jurys['3A'].find(x => J.minutesEnHeure(x.debut) === '11:30');
    assert.equal(t.membre.nom, 'Mme GARNIER Lise');
    assert.equal(t.source, 'choix');
});

test('professeurs proposés : libérés d\'abord, puis libres ; jamais un PP ni un prof en cours avec une autre classe', () => {
    const { cours } = J.lireCoursDuJour(LIGNES, { dateOral: '2027-05-20' });
    const r = rotation();
    const dispo = J.profsDisponibles({ profs: PROFS, cours, classesOral: ['3A', '3B'], rotation: r, pps: [PROFS[0], PROFS[1]], debut: h('08:30'), fin: h('09:30') });
    const noms = dispo.map(d => d.nom);
    assert.ok(!noms.includes('Mme DUPONT Marie') && !noms.includes('M. MARTIN Paul'), 'PP exclus');
    assert.ok(!noms.includes('M. MOREAU Hugo'), 'en cours avec une 5e');
    assert.ok(!noms.includes('Mme LEROY Anne'), 'siège déjà en 3A à 8h30');
    assert.ok(noms.includes('Mme GARNIER Lise'));
    assert.equal(dispo.find(d => d.nom === 'Mme GARNIER Lise').statut, 'libre');
});

test('second membre d\'un passage et emploi du temps d\'un second membre', () => {
    const r = rotation();
    assert.equal(J.membreA(r.jurys['3A'], h('08:45')).nom, 'Mme LEROY Anne');
    assert.equal(J.membreA(r.jurys['3A'], h('09:45')), null);
    const s = J.seancesDe(r, { id: 3, nom: 'Mme LEROY Anne' });
    assert.deepEqual(s.map(x => `${x.classe} ${J.minutesEnHeure(x.debut)}`), ['3A 08:30', '3B 10:30']);
});

test('après répartition, une heure sans passage n\'est plus à pourvoir', () => {
    const { cours } = J.lireCoursDuJour(LIGNES, { dateOral: '2027-05-20' });
    const r = J.calculerRotation({
        classes: [{ classe: '3A', pp: PROFS[0] }, { classe: '3B', pp: PROFS[1] }],
        cours, profs: PROFS, debut: h('08:30'), fin: h('12:30'),
        passages: { '3A': [h('08:30'), h('08:50'), h('09:40')], '3B': [h('10:30'), h('11:40')] }
    });
    // 3A : 9h30 (passage à 9h40) à pourvoir, 11h30 après le dernier passage : inutile.
    // 3B : 8h30-10h30 sans passage mais avant le dernier passage (trou dans la journée) → à pourvoir ; 11h30 à pourvoir
    assert.equal(r.aPourvoir, 3);
    assert.equal(r.jurys['3A'].find(t => J.minutesEnHeure(t.debut) === '11:30').sansPassage, true);
});

test('intercours de 5 à 10 minutes rattachés au cours, désignations conservées', () => {
    // Cours de 55 min, intercours de 5 min, récréation 10h25-10h40 déclarée en pause de 10h25 à 10h30
    const L = [
        ['08h30', '0h55', 'Mme LEROY A.'], ['09h30', '0h55', 'M. BERNARD L.'], ['10h40', '0h55', 'Mme PETIT J.']
    ].map(([h, d, p]) => ({ Jour: '20/05/2027', 'Heure début': h, 'Durée': d, Professeur: p, Classe: '3A' }));
    const { cours } = J.lireCoursDuJour(L, { dateOral: '2027-05-20' });
    const r = J.calculerRotation({
        classes: [{ classe: '3A', pp: PROFS[0] }], cours, profs: PROFS,
        debut: h('08:30'), fin: h('11:35'), pauses: [{ debut: h('10:25'), fin: h('10:30') }],
        choix: { '3A|10:40': { id: 7, nom: 'Mme GARNIER Lise' } }
    });
    const t = r.jurys['3A'].map(x => `${J.minutesEnHeure(x.debut)}-${J.minutesEnHeure(x.fin)} ${x.pause ? 'pause' : (x.membre ? x.membre.nom : '?')}`);
    assert.deepEqual(t, [
        '08:30-09:30 Mme LEROY Anne',      // 09:25-09:30 rattaché au cours qui précède
        '09:30-10:25 M. BERNARD Luc',
        '10:25-10:30 pause',
        '10:30-11:35 Mme GARNIER Lise'     // 10:30-10:40 rattaché au cours qui suit ; choix posé à 10:40 retrouvé
    ]);
    assert.equal(r.aPourvoir, 0);
});

test('après répartition, une heure fermée faute de second membre reste à pourvoir tant que des candidats attendent', () => {
    const { cours } = J.lireCoursDuJour(LIGNES, { dateOral: '2027-05-20' });
    const base = { classes: [{ classe: '3A', pp: PROFS[0] }], cours, profs: PROFS, debut: h('08:30'), fin: h('12:30'), passages: { '3A': [h('08:30'), h('08:50'), h('09:10'), h('10:30'), h('10:50')] } };
    // 9h30 : trou entre deux passages → à pourvoir ; 11h30 : 4 candidats attendent → à pourvoir
    let r = J.calculerRotation({ ...base, restants: { '3A': 4 } });
    assert.equal(r.aPourvoir, 2);
    // tout le monde est placé : 11h30, après le dernier passage, n'a plus besoin de second membre
    r = J.calculerRotation({ ...base, restants: { '3A': 0 } });
    assert.equal(r.aPourvoir, 1);
    assert.equal(r.jurys['3A'].find(t => J.minutesEnHeure(t.debut) === '11:30').sansPassage, true);
});

test('un professeur d\'un jury complémentaire n\'est ni second membre ni proposé pendant ses heures', () => {
    const { cours } = J.lireCoursDuJour(LIGNES, { dateOral: '2027-05-20' });
    const occupes = [{ id: 3, nom: 'Mme LEROY Anne', debut: h('08:30'), fin: h('12:30'), motif: 'Mme LEROY Anne siège dans le jury complémentaire C1' }];
    const r = J.calculerRotation({ classes: [{ classe: '3A', pp: PROFS[0] }, { classe: '3B', pp: PROFS[1] }], cours, profs: PROFS, debut: h('08:30'), fin: h('12:30'), occupes });
    const a830 = r.jurys['3A'][0];
    assert.equal(a830.membre, null);
    assert.match(a830.motif, /jury complémentaire C1/);
    const dispo = J.profsDisponibles({ profs: PROFS, cours, classesOral: ['3A', '3B'], rotation: r, pps: [PROFS[0], PROFS[1]], debut: h('11:30'), fin: h('12:30'), occupes });
    assert.ok(!dispo.some(d => d.id === 3));
});
