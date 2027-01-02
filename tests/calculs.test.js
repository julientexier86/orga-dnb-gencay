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
    proche(C.noteHGEMC({ hg: 12 }, true), 12); // EMC absente : non comptée (plus de 0 implicite)
    assert.deepEqual(C.detailHGEMC({ hg: 12 }, true), { note: 12, incomplet: true, manque: 'EMC' });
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
    assert.deepEqual(C.optionsDepuisConfig({ scienceSubjects: ['PC'], splitHGEMC: 1, sciencesBareme: 'sur10', nbDisciplinesCC: 12 }),
        { sciences: ['PC'], hgemcSepare: true, baremeSciences: 'sur10', nbDisciplinesCC: 12 });
    assert.deepEqual(C.optionsDepuisConfig({}).sciences, ['SVT', 'PC', 'TECH']);
});

test('sciences barème officiel : deux disciplines sur 10, note = somme', () => {
    proche(C.moyenneSciences({ svt: 7, pc: 8 }, ['SVT', 'PC', 'TECH'], 'sur10'), 15);
    proche(C.moyenneSciences({ svt: 7, pc: 8 }, ['SVT', 'PC', 'TECH'], 'sur20'), 7.5);
    proche(C.moyenneSciences({ svt: 10, pc: 10, tech: 10 }, ['SVT', 'PC', 'TECH'], 'sur10'), 20);
    proche(C.calculerDNB({ fr: 15, math: 15, hg: 15, svt: 7.5, pc: 7.5 }, { baremeSciences: 'sur10' }).moyEcrits, 15);
});

test('coefficients officiels : moyenne simple équivalente aux coefficients 2/2/1,5/0,5/2/2', () => {
    const g = { fr: 11, math: 13, hg: 9, emc: 17, sci: 14, oral: 16 };
    const officiel = (11 * 2 + 13 * 2 + 9 * 1.5 + 17 * 0.5 + 14 * 2 + 16 * 2) / 10;
    proche(C.calculerDNB(g, { hgemcSepare: true }).moyEpreuves, officiel);
});

test('enseignements facultatifs : points au-dessus de 10 ajoutés au total, plafond 20', () => {
    proche(C.controleContinu({ genAvg: 12 }, 11), 12);
    proche(C.controleContinu({ genAvg: 12, facultatif: 16.5 }, 11), 12 + 6.5 / 11);
    proche(C.controleContinu({ genAvg: 12, facultatif: 8 }, 11), 12);                 // sous 10 : rien
    proche(C.controleContinu({ genAvg: 12, facultatif: 18, facultatif2: 14 }, 12), 12 + 12 / 12);
    proche(C.controleContinu({ genAvg: 19.9, facultatif: 20, facultatif2: 20 }, 2), 20); // plafond
    const r = C.calculerDNB({ fr: 10, math: 10, hg: 10, sci: 10, oral: 10, genAvg: 12, facultatif: 21 - 1 }, { nbDisciplinesCC: 10 });
    proche(r.moyGen, 13);
    proche(r.finale, 13 * 0.4 + 10 * 0.6);
});

test('candidat individuel : 100 % épreuves, sans oral ni contrôle continu, LVE coef 2', () => {
    const g = { fr: 10, math: 12, hg: 14, sci: 8, lve: 16, oral: 20, genAvg: 20 };
    const r = C.calculerDNB(g, { individuel: true });
    proche(r.finale, (10 + 12 + 14 + 8 + 16) / 5);
    assert.equal(r.individuel, true);
    const fiche = { individuel: true, grades: g };
    proche(C.pourEleve(fiche, {}).finale, 12);
});

test('HG/EMC incomplet signalé dans le calcul', () => {
    assert.equal(C.calculerDNB({ fr: 10, hg: 12 }, { hgemcSepare: true }).incomplet, true);
    assert.equal(C.calculerDNB({ fr: 10, hg: 12, emc: 10 }, { hgemcSepare: true }).incomplet, false);
});

test('Bilan commun : sciences, zéro, données absentes et résultat officiel nul', () => {
    const config = { scienceSubjects:['SVT','PC'], sciencesBareme:'sur10' };
    const bilan = grades => C.bilan({grades},config);
    const a = { fr:9, math:9, hg:9, oral:9, svt:8, pc:8, genAvg:10 };
    proche(bilan(a).note,10.24);
    proche(bilan({fr:0,math:0,hg:0,oral:0,svt:0,pc:0,genAvg:15}).note,6);
    proche(bilan({...a,genAvg:0}).note,6.24);
    assert.equal(bilan({}).decision,'Incomplet');
    assert.equal(bilan({...a,pc:null}).note,null);
    assert.equal(C.bilan({grades:{...a,finalAvg:0}},config,true).note,0);
    const d = C.bilan({grades:{fr:10,math:9,hg:8,emc:20,oral:10,svt:5,pc:5}},{...config,splitHGEMC:true});
    assert.equal(d.hg,11);
    assert.equal(d.note,10);
});

test('Le résultat officiel HG-EMC déjà pondéré reste inchangé', () => {
    const row={officialMeta:{rawHg:8,rawEmc:20},grades:{hg:11,emc:20,finalAvg:10}};
    assert.equal(C.bilan(row,{splitHGEMC:true},true).hg,11);
});
