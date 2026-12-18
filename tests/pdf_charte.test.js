// Socle PDF de la charte de l'État : couleurs, dates, noms de fichiers, libellés.
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../js/pdf_charte.js');

test('les anciennes couleurs passent dans la palette de l\'État', () => {
    assert.deepEqual(C.convertir('fill', 44, 62, 80), [0, 0, 145]);      // gris-bleu → Bleu France
    assert.deepEqual(C.convertir('text', 142, 68, 173), [0, 0, 145]);    // violet de l'oral → Bleu France
    assert.deepEqual(C.convertir('fill', 26, 188, 156), [0, 0, 145]);    // vert d'eau → Bleu France
    assert.deepEqual(C.convertir('text', 192, 57, 43), [225, 0, 15]);    // rouge → Rouge Marianne
    assert.deepEqual(C.convertir('fill', 248, 249, 250), [246, 246, 246]);
    assert.deepEqual(C.convertir('text', 39, 174, 96), [24, 117, 60]);
});

test('les couleurs de la charte et les gris lisibles restent inchangés', () => {
    assert.deepEqual(C.convertir('fill', 0, 0, 145), [0, 0, 145]);
    assert.deepEqual(C.convertir('text', 0, 0, 0), [0, 0, 0]);
    assert.deepEqual(C.convertir('text', 255, 255, 255), [255, 255, 255]);
    assert.deepEqual(C.convertir('text', 100, 100, 100), [100, 100, 100]);
    assert.deepEqual(C.convertir('draw', 200, 200, 200), [200, 200, 200]);
});

test('un texte gris trop clair est assombri pour rester lisible (≥ 4,5:1)', () => {
    assert.deepEqual(C.convertir('text', 150, 150, 150), [102, 102, 102]);
    assert.deepEqual(C.convertir('text', 170, 170, 170), [102, 102, 102]);
});

test('dates à la française', () => {
    assert.equal(C.dateFR(new Date(2026, 11, 18)), '18/12/2026');
    assert.equal(C.dateFR('2027-01-05T12:00:00'), '05/01/2027');
    assert.equal(C.dateFR('pas une date'), '');
});

test('noms de fichiers : un seul format, sans accents ni caractères refusés', () => {
    assert.equal(C.nomFichier('Récapitulatif_Jurys_Parcours_Détaillé_Collège Jean Jaurès_2027.pdf'), 'Recapitulatif_Jurys_Parcours_Detaille_College_Jean_Jaures_2027.pdf');
    assert.equal(C.nomFichier('Fiche_room_Salle 101_2027.pdf'), 'Fiche_salle_Salle_101_2027.pdf');
    assert.equal(C.nomFichier('a/b:c*?.pdf'), 'a_b_c.pdf');
    assert.equal(C.nomFichier(''), 'document.pdf');
});

test('libellé de salle sans doublon', () => {
    assert.equal(C.salle('101'), 'Salle 101');
    assert.equal(C.salle('Salle 101'), 'Salle 101');
    assert.equal(C.salle('Bureau CPE'), 'Bureau CPE');
    assert.equal(C.salle('CDI'), 'CDI');
});

test('assainissement du texte sans police (Helvetica) : texte inchangé', () => {
    assert.equal(C.assainir('12\u202f345 élèves ✅'), '12\u202f345 élèves ✅');
});
