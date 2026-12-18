// Organisation de l'équipe : rétroplanning, équité des surveillances, agenda .ics
const test = require('node:test');
const assert = require('node:assert/strict');
const OE = require('../js/organisation_core.js');

const exams = [{ date: '2027-06-29' }, { date: '2027-06-26' }, { date: '' }];

test('jalon : première épreuve écrite', () => {
    assert.equal(OE.premiereEpreuve(exams), '2027-06-26');
    assert.equal(OE.premiereEpreuve([]), null);
});

test('rétroplanning : dates calculées à rebours depuis la 1re épreuve', () => {
    const { jalons, taches } = OE.genererRetroplanning({ exams, aujourdHui: '2027-05-01' });
    assert.equal(jalons.E, '2027-06-26');
    const t = id => taches.find(x => x.id === id);
    assert.equal(t('eleves').date, '2027-05-15');       // J-42
    assert.equal(t('convoc-eleves').date, '2027-06-12'); // J-14
    assert.equal(t('veille').date, '2027-06-25');       // J-1
    assert.equal(t('notes').date, '2027-07-10');        // J+14
    assert.ok(!taches.some(x => x.jalon === 'O'), 'pas de tâches d\'oral sans date d\'oral');
    assert.deepEqual(taches.map(x => x.date), [...taches.map(x => x.date)].sort(), 'triées par date');
});

test('rétroplanning : tâches de l\'oral si la date est fixée', () => {
    const { taches } = OE.genererRetroplanning({ exams, oralDate: '2027-05-20', aujourdHui: '2027-01-10' });
    assert.equal(taches.find(x => x.id === 'oral-jurys').date, '2027-04-22');
    assert.equal(taches.find(x => x.id === 'oral-notes').date, '2027-05-23');
});

test('rétroplanning : statuts retard / cette semaine / à venir / fait (manuel ou constaté)', () => {
    const { taches } = OE.genererRetroplanning({
        exams, aujourdHui: '2027-06-10',
        etat: { taches: { 'convoc-profs': { fait: true } } }, auto: { repartition: true }
    });
    const t = id => taches.find(x => x.id === id);
    assert.equal(t('eleves').statut, 'retard');
    assert.equal(t('eleves').joursRestants, -26);
    assert.equal(t('convoc-eleves').statut, 'semaine'); // 12/06 : dans 2 jours
    assert.equal(t('veille').statut, 'avenir');
    assert.equal(t('convoc-profs').statut, 'fait');
    assert.equal(t('repartition').statut, 'fait');
    assert.equal(t('repartition').auto, true);
});

test('rétroplanning : responsable modifié et tâches personnalisées', () => {
    const { taches } = OE.genererRetroplanning({
        exams, aujourdHui: '2027-06-01',
        etat: { taches: { sujets: { responsable: 'Mme Martin', note: 'Sujets A3' } }, personnalisees: [{ id: 'perso-1', titre: 'Réserver la salle polyvalente', date: '2027-06-20', responsable: 'Vie scolaire' }, { id: 'x', titre: 'sans date' }] }
    });
    assert.equal(taches.find(x => x.id === 'sujets').responsable, 'Mme Martin');
    assert.equal(taches.find(x => x.id === 'sujets').note, 'Sujets A3');
    const p = taches.find(x => x.id === 'perso-1');
    assert.equal(p.personnalisee, true);
    assert.equal(p.responsable, 'Vie scolaire');
    assert.ok(!taches.some(x => x.id === 'x'), 'tâche sans date ignorée');
});

test('rétroplanning : aucune date d\'épreuve → aucune tâche', () => {
    assert.deepEqual(OE.genererRetroplanning({ exams: [], aujourdHui: '2027-01-01' }).taches, []);
});

test('équité : cible au prorata de la quotité, exemptés hors calcul', () => {
    const r = OE.calculerEquite([
        { nom: 'A', minutes: 600 }, { nom: 'B', minutes: 300, quotite: 50 }, { nom: 'C', minutes: 0, exempte: true }
    ]);
    const l = n => r.lignes.find(x => x.nom === n);
    assert.equal(r.totalMinutes, 900);
    assert.equal(r.nbEligibles, 2);
    assert.equal(Math.round(l('A').cible), 600);
    assert.equal(Math.round(l('B').cible), 300);
    assert.equal(l('A').statut, 'ok');
    assert.equal(l('C').statut, 'exempte');
    assert.equal(r.indice, 100, 'parfaitement équilibré à temps plein');
});

test('équité : surcharge et sous-sollicitation détectées, indice dégradé', () => {
    const r = OE.calculerEquite([{ nom: 'A', minutes: 900 }, { nom: 'B', minutes: 120 }, { nom: 'C', minutes: 480 }]);
    const l = n => r.lignes.find(x => x.nom === n);
    assert.equal(l('A').statut, 'surcharge');
    assert.equal(l('B').statut, 'sous');
    assert.equal(l('C').statut, 'ok');
    assert.ok(r.indice < 80, `indice ${r.indice}`);
});

test('équité : petit écart (< 1 h) non signalé', () => {
    const r = OE.calculerEquite([{ nom: 'A', minutes: 150 }, { nom: 'B', minutes: 90 }]);
    assert.ok(r.lignes.every(x => x.statut === 'ok'));
});

test('agenda .ics : tâches restantes, rappel la veille, caractères échappés', () => {
    const { taches } = OE.genererRetroplanning({ exams, aujourdHui: '2027-06-01', etat: { taches: { eleves: { fait: true, note: 'a, b; c' } } } });
    const ics = OE.versIcs(taches, { maintenant: '2027-06-01T08:00:00Z', nomAgenda: 'Rétroplanning DNB' });
    assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
    assert.match(ics, /END:VCALENDAR\r\n$/);
    assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, taches.length - 1, 'tâche faite exclue');
    assert.match(ics, /DTSTART;VALUE=DATE:20270612\r\nDTEND;VALUE=DATE:20270613/);
    assert.match(ics, /TRIGGER:-PT15H/);
    assert.ok(ics.split('\r\n').every(l => l.length <= 75), 'lignes pliées à 75 caractères');
    const avecVirgule = OE.versIcs([{ id: 'x', titre: 'A, B; C', date: '2027-01-02', responsable: 'Dir', fait: false }], { maintenant: '2027-01-01T00:00:00Z' });
    assert.match(avecVirgule, /SUMMARY:\[DNB\] A\\, B\\; C/);
});
