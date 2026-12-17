// Tests des calculs du DNB (js/calculs_dnb.js) — node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../js/calculs_dnb.js');

const proche = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);

test('validNum : nombres, textes, virgule française, vides', () => {
    assert.equal(C.validNum(12), 12);
    assert.equal(C.validNum('12.5'), 12.5);
    assert.equal(C.validNum('12,5'), 12.5);
    assert.equal(C.validNum(' 8 '), 8);
    assert.equal(C.validNum(0), 0);
    assert.equal(C.validNum(''), null);
    assert.equal(C.validNum(null), null);
    assert.equal(C.validNum(undefined), null);
    assert.equal(C.validNum('ABS'), null);
    assert.equal(C.validNum(NaN), null);
});

test('moyenne de sciences : disciplines retenues uniquement', () => {
    const g = { svt: 10, pc: 14, tech: 18 };
    proche(C.moyenneSciences(g, ['SVT', 'PC', 'TECH']), 14);
    proche(C.moyenneSciences(g, ['SVT', 'PC']), 12);
    proche(C.moyenneSciences(g, ['TECH']), 18);
    assert.equal(C.moyenneSciences({}, ['SVT']), null);
});

test('moyenne de sciences : notes saisies en texte (ancien bug de concaténation)', () => {
    proche(C.moyenneSciences({ svt: '12', pc: '14' }, ['SVT', 'PC', 'TECH']), 13);
});

test('moyenne de sciences : note « sci » directe prioritaire', () => {
    assert.equal(C.moyenneSciences({ sci: 9, svt: 20, pc: 20 }, ['SVT', 'PC']), 9);
});

test('HG/EMC : mode simple et mode séparé', () => {
    assert.equal(C.noteHGEMC({ hg: 13 }, false), 13);
    proche(C.noteHGEMC({ hg: 12, emc: 16 }, true), (12 * 1.5 + 16 * 0.5) / 2); // 13
    proche(C.noteHGEMC({ hg: 12 }, true), 9); // EMC absente comptée 0
    assert.equal(C.noteHGEMC({}, true), null);
});

test('mentions : seuils 10 / 12 / 14 / 16 / 18', () => {
    const cas = [[9.99, 'Refusé'], [10, 'Admis'], [11.99, 'Admis'], [12, 'Assez Bien'], [14, 'Bien'],
                 [15.99, 'Bien'], [16, 'Très Bien'], [17.99, 'Très Bien'], [18, 'Félicitations du jury'], [20, 'Félicitations du jury']];
    cas.forEach(([note, attendu]) => assert.equal(C.mentionDNB(note).label, attendu, `note ${note}`));
    assert.equal(C.mentionDNB(null).label, 'Refusé');
});

test('calculerDNB : écrits seuls', () => {
    const r = C.calculerDNB({ fr: 10, math: 12, hg: 14, svt: 16, pc: 16 }, { sciences: ['SVT', 'PC'] });
    proche(r.moyEcrits, 13);
    assert.equal(r.nbEcrits, 4);
    proche(r.finale, 13);
    assert.equal(r.mention.label, 'Assez Bien');
});

test('calculerDNB : 40 % contrôle continu + 60 % épreuves (écrits + oral)', () => {
    const r = C.calculerDNB({ fr: 10, math: 10, hg: 10, sci: 10, oral: 20, genAvg: 15 }, {});
    proche(r.moyEpreuves, 12);           // (10×4 + 20) / 5
    proche(r.finale, 15 * 0.4 + 12 * 0.6); // 13,2
    assert.equal(r.mention.label, 'Assez Bien');
});

test('calculerDNB : contrôle continu seul, aucune note', () => {
    proche(C.calculerDNB({ genAvg: 11 }, {}).finale, 11);
    const vide = C.calculerDNB({}, {});
    assert.equal(vide.finale, 0);
    assert.equal(vide.aDesNotes, false);
    assert.equal(vide.moyEcrits, null);
});

test('calculerDNB : moyenne officielle prioritaire seulement si demandé', () => {
    const g = { fr: 8, math: 8, hg: 8, sci: 8, finalAvg: 14.5 };
    proche(C.calculerDNB(g, {}).finale, 8);
    proche(C.calculerDNB(g, { finaleOfficielle: true }).finale, 14.5);
});

test('calculerDNB : une note à 0 compte (pas confondue avec « absent »)', () => {
    proche(C.calculerDNB({ fr: 0, math: 20 }, {}).moyEcrits, 10);
});

test('optionsDepuisConfig', () => {
    assert.deepEqual(C.optionsDepuisConfig({ scienceSubjects: ['PC'], splitHGEMC: 1 }),
        { sciences: ['PC'], hgemcSepare: true });
    assert.deepEqual(C.optionsDepuisConfig({}).sciences, ['SVT', 'PC', 'TECH']);
});
