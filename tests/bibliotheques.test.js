// Bibliothèques livrées dans js/vendor : versions sans faille connue et lecture de fichiers piégés.
const test = require('node:test');
const assert = require('node:assert/strict');
const XLSX = require('../js/vendor/xlsx.full.min.js');

test('SheetJS est en 0.20.2 ou plus (CVE-2023-30533 et CVE-2024-22363 corrigées)', () => {
    const [a, b, c] = XLSX.version.split('.').map(Number);
    assert.ok(a > 0 || b > 20 || (b === 20 && c >= 2), 'version ' + XLSX.version);
});

test('un classeur aux en-têtes piégés ne modifie pas les objets de la page', () => {
    const ws = XLSX.utils.aoa_to_sheet([
        ['__proto__', 'constructor', 'prototype', 'nom'],
        ['{"pollue":1}', 'x', 'y', 'DUPONT'],
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    const relu = XLSX.read(XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }), { type: 'buffer' });
    const lignes = XLSX.utils.sheet_to_json(relu.Sheets[relu.SheetNames[0]]);
    assert.equal(lignes.length, 1);
    assert.equal({}.pollue, undefined);
    assert.equal(Object.prototype.pollue, undefined);
});

test("un fichier qui n'est pas un classeur est refusé sans bloquer", () => {
    const debut = Date.now();
    let lu = null;
    try { lu = XLSX.read(Buffer.from('<' + 'a'.repeat(200000)), { type: 'buffer' }); } catch { /* refus attendu ou lecture vide */ }
    assert.ok(Date.now() - debut < 3000, 'lecture trop longue');
    if (lu) assert.ok(Array.isArray(lu.SheetNames));
});
