// Pont PRONOTE : cours lus dans l'Espace Direction → lignes au format des imports EDT existants.
const test = require('node:test');
const assert = require('node:assert/strict');
process.env.TZ = 'Europe/Paris';
const P = require('../js/pont_pronote_core.js');
const J = require('../js/oral/12-jury-pp-core.js');

const c = (classe, jour, h, min, profs, matiere, annule = false, statut = '') => {
    const d = new Date(`${jour}T${h}:00`);
    return { classe, debut: d.toISOString(), fin: new Date(d.getTime() + min * 60000).toISOString(), matiere, profs, annule, statut };
};
const E1 = '2027-01-26', E2 = '2027-01-27', OR = '2027-01-28';
const COURS = [
    c('3A', E1, '08:00', 55, ['M. ALPHA P.'], 'MATHEMATIQUES', true),       // annulé à cause de l'examen → dû
    c('3A', E1, '09:00', 55, ['Mme BRAVO M.'], 'FRANCAIS'),                  // dû
    c('3A', E1, '08:00', 120, ['M. GOLF G.'], 'DNB BLANC'),                  // l'examen saisi comme un cours → écarté
    c('3B', E1, '10:15', 55, ['Mme CHARLIE C.'], 'ANGLAIS LV1'),             // groupe commun 3A/3B
    c('3A', E1, '10:15', 55, ['Mme CHARLIE C.'], 'ANGLAIS LV1'),             //   → une seule ligne
    c('4A', E1, '09:00', 55, ['M. ALPHA P.'], 'MATHEMATIQUES'),              // maintenu
    c('5A', E1, '10:15', 55, ['M. DELTA D.'], 'EPS', true),                  // annulé, autre classe → libre
    c('4A', E2, '14:30', 55, ['Mme ECHO E.'], 'SVT', false, 'Prof. absent'), // absent → écarté
    c('3ème B', E2, '13:30', 115, ['M. FOXTROT F.'], 'TECHNOLOGIE'),         // dû, 1h55, libellé « 3ème B »
    c('3A', OR, '08:00', 55, ['Mme BRAVO M.'], 'FRANCAIS', true),
    c('3A', OR, '09:00', 55, ['M. ALPHA P.'], 'MATHEMATIQUES'),
    c('4A', OR, '09:00', 55, ['Mme CHARLIE C.'], 'ANGLAIS LV1'),
    c('5A', OR, '10:15', 55, ['M. DELTA D.'], 'EPS', true)
];

test('période : du premier au dernier jour utile', () => {
    assert.deepEqual(P.periode([E2, E1, E1], OR), { du: E1, au: OR, jours: [E1, E2, OR] });
    assert.equal(P.periode([], ''), null);
});

test('classes libérées : celles des candidats, rapprochées des libellés PRONOTE, sinon les 3e', () => {
    assert.deepEqual(P.classesLiberees(['3ème A', '3e B', ''], ['3A', '3B', '4A']), ['3A', '3B']);
    assert.deepEqual(P.classesLiberees([], ['3A', '4A', '3EME B']), ['3A', '3EME B']);
});

test('surveillances : dus, maintenus, écartés', () => {
    const r = P.construireLignes(COURS, { epreuves: [E1, E2], oral: OR, liberees: ['3A', '3B'] });
    assert.deepEqual(r.annules.map(l => l.Professeur).sort(), ['M. ALPHA P.', 'M. FOXTROT F.', 'Mme BRAVO M.', 'Mme CHARLIE C.']);
    assert.deepEqual(r.maintenus.map(l => l.Professeur), ['M. ALPHA P.']);
    assert.deepEqual(r.compte, { ignoresExamen: 1, profAbsent: 1, annulesAutres: 1, sansProf: 0, doublons: 1 });
    const fox = r.annules.find(l => l.Professeur === 'M. FOXTROT F.');
    assert.equal(fox.Date, 'mercredi 27/01/2027 13h30');
    assert.equal(fox['Durée'], '1h55');
});

test('oral : lignes lues telles quelles par l\'import « un jury par classe »', () => {
    const r = P.construireLignes(COURS, { epreuves: [], oral: OR, liberees: ['3A', '3B'] });
    assert.equal(r.annules.length + r.maintenus.length, 0);
    const { cours, rapport } = J.lireCoursDuJour(r.oral, { dateOral: OR });
    assert.equal(cours.length, 4, 'le cours de 3A annulé pour l\'oral est gardé, celui de 5A annulé aussi, marqué annulé');
    assert.deepEqual(cours.filter(x => x.annule).map(x => x.classe), ['5A']);
    // Le cours annulé de 5A n'occupe pas M. DELTA : il reste disponible comme second membre
    const dispo = J.profsDisponibles({ profs: [{ id: 'd', nom: 'DELTA', prenom: 'D.' }], cours, classesOral: ['3A'], rotation: null, pps: [], debut: 615, fin: 670 });
    assert.equal(dispo.length, 1);
    assert.equal(rapport.illisibles, 0);
    const alpha = cours.find(x => x.prof === 'M. ALPHA P.');
    assert.deepEqual([alpha.classe, alpha.debut, alpha.fin], ['3A', 540, 595]);
});
