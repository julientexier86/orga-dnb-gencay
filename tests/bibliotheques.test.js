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

test('jsPDF est en 3.0.1 ou plus (CVE-2025-29907 corrigée)', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'js', 'vendor', 'jspdf.umd.min.js'), 'utf8');
    const v = (src.match(/version="(\d+)\.(\d+)\.(\d+)"/) || []).slice(1).map(Number);
    assert.ok(v.length === 3 && (v[0] > 3 || (v[0] === 3 && (v[1] > 0 || v[2] >= 1))), 'version ' + v.join('.'));
});

test('PowerPoint et ExcelJS ne sont pas chargés au démarrage', () => {
    const html = require('fs').readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
    assert.equal(/pptxgen|exceljs/i.test(html), false);
});
