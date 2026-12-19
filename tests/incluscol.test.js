// Import INCLUSCOL : nomenclature, lecture des dates, rapprochement des élèves (données fictives).
const test = require('node:test');
const assert = require('node:assert/strict');
const { INCLUSCOL_CATALOGUE, incluscolNorm, incluscolDate, incluscolLabelPour, incluscolRapprocher } = require('../js/incluscol.js');

test('les codes reliés à un aménagement existant gardent son comportement', () => {
    assert.equal(incluscolLabelPour('MH102'), 'TTEMPS');
    assert.equal(incluscolLabelPour('MH513'), 'SCRIPT');
    assert.equal(incluscolLabelPour('MH533'), 'AESH');
    assert.equal(incluscolLabelPour('MH421'), 'ORDI');
    assert.equal(incluscolLabelPour('MH611'), 'DICT');
    assert.equal(incluscolLabelPour('MH665'), 'MH665');
    assert.equal(incluscolLabelPour('MH999'), 'MH999');
});

test('la nomenclature couvre les codes du DNB courants', () => {
    for (const c of ['MH102', 'MH139', 'MH310', 'MH402', 'MH405', 'MH421', 'MH513', 'MH523', 'MH528', 'MH529', 'MH533', 'MH534', 'MH605', 'MH611', 'MH665']) {
        assert.ok(INCLUSCOL_CATALOGUE[c] && INCLUSCOL_CATALOGUE[c].nom, c);
    }
    assert.equal(INCLUSCOL_CATALOGUE.MH220.isole, true, 'seul en salle');
    assert.equal(INCLUSCOL_CATALOGUE.MH529.reformulation, true, 'reformulation : salle commune');
    assert.equal(INCLUSCOL_CATALOGUE.MH529.isole, undefined, 'reformulation : pas de salle individuelle');
    assert.equal(INCLUSCOL_CATALOGUE.MH513.isole, true, 'scripteur : salle individuelle');
    assert.equal(INCLUSCOL_CATALOGUE.MH611.isole, undefined, 'dictée aménagée : pas de salle individuelle');
});

test('noms et dates normalisés', () => {
    assert.equal(incluscolNorm(' Léa-Rose  d\'Albret '), 'LEA ROSE D ALBRET');
    assert.equal(incluscolDate('02/10/2012'), '2012-10-02');
    assert.equal(incluscolDate('2012-10-02'), '2012-10-02');
    assert.equal(incluscolDate(''), '');
});

test('rapprochement : accents, majuscules, homonymes départagés par la date de naissance', () => {
    const eleves = [
        { id: 1, nom: 'DUPRÉ', prenom: 'Zoé', classe: '3A' },
        { id: 2, nom: 'MARTIN', prenom: 'Léo', classe: '3B', ddn: '01/02/2012' },
        { id: 3, nom: 'MARTIN', prenom: 'Léo', classe: '3C', ddn: '05/06/2012' },
        { id: 4, nom: 'BLANC', prenom: 'Ana', classe: '3A' },
        { id: 5, nom: 'BLANC', prenom: 'Ana', classe: '3D' },
    ];
    const r = incluscolRapprocher([
        { nom: 'Dupre', prenom: 'ZOE', naissance: '', codes: ['MH102'] },
        { nom: 'MARTIN', prenom: 'Leo', naissance: '2012-06-05', codes: ['MH611'] },
        { nom: 'BLANC', prenom: 'Ana', naissance: '', codes: ['MH402'] },
        { nom: 'ABSENT', prenom: 'Personne', naissance: '', codes: ['MH665'] },
    ], eleves);
    assert.equal(r[0].eleve.id, 1);
    assert.equal(r[1].eleve.id, 3);
    assert.equal(r[2].eleve, null);
    assert.equal(r[2].homonymes, true);
    assert.equal(r[3].eleve, null);
    assert.equal(r[3].homonymes, false);
});

test('chaque code fréquent dit ce qu\'il faut prévoir', () => {
    const { INCLUSCOL_A_PREVOIR } = require('../js/incluscol.js');
    for (const c of ['MH102', 'MH421', 'MH513', 'MH533', 'MH611', 'MH665', 'MH402', 'MH310', 'MH529']) assert.ok(INCLUSCOL_A_PREVOIR[c], c);
});

test("exceptions : un nouvel import conserve les ajouts et retraits de l'établissement", () => {
    global.DB = { config: { labels: [{ code: "TTEMPS" }, { code: "DICT" }] }, students: [] };
    global.saveDB = () => {};
    global.generateUniqueId = () => "x" + Math.random();
    const { incluscolAppliquer, incluscolSynchroniser, incluscolNonRetenus } = require("../js/incluscol.js");
    const s = { id: "1", nom: "A", prenom: "B", labels: [] };
    DB.students.push(s);
    incluscolAppliquer([{ eleve: s, codes: ["MH102", "MH611"] }]);
    assert.deepEqual(s.labels.sort(), ["DICT", "TTEMPS"]);
    // L'établissement retire la dictée et ajoute un séquençage
    const avant = s.incluscol.codes.slice();
    s.incluscol.codes = ["MH102", "MH529"];
    incluscolSynchroniser(s, avant);
    assert.deepEqual(s.labels.sort(), ["MH529", "TTEMPS"]);
    assert.deepEqual(incluscolNonRetenus(s), ["MH611"]);
    // Réimport du même fichier
    incluscolAppliquer([{ eleve: s, codes: ["MH102", "MH611"] }]);
    assert.deepEqual(s.labels.sort(), ["MH529", "TTEMPS"]);
    assert.equal(s.tt, true);
    // Un code nouveau dans INCLUSCOL est bien ajouté
    incluscolAppliquer([{ eleve: s, codes: ["MH102", "MH611", "MH413"] }]);
    assert.ok(s.labels.includes("ORDI"));
    assert.ok(!s.labels.includes("DICT"));
});

test('chaque code de la nomenclature a une consigne pratique, cohérente avec la règle des salles', () => {
    const { INCLUSCOL_A_PREVOIR, INCLUSCOL_CATALOGUE } = require('../js/incluscol.js');
    for (const [code, def] of Object.entries(INCLUSCOL_CATALOGUE)) {
        assert.ok(INCLUSCOL_A_PREVOIR[code], 'consigne manquante : ' + code);
        if (def.reformulation) assert.match(INCLUSCOL_A_PREVOIR[code], /salle de reformulation/, code);
        if (def.isole) assert.match(INCLUSCOL_A_PREVOIR[code], /salle individuelle/i, code);
    }
});
