// Tests de sécurité : nettoyage des données, validation des projets, absence de dépendance réseau.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const ctx = { console, localStorage: { setItem() {}, getItem() { return null; } }, document: { getElementById() { return null; } } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'js/globals.js'), 'utf8') + '\n;this.DB = DB; this.DB_DEFAULTS = DB_DEFAULTS;', ctx);

const piege = '<img src=x onerror="alert(1)">';

test('escapeHTML neutralise les balises et les guillemets', () => {
    assert.equal(ctx.escapeHTML(`<b a="1">'&`), '&lt;b a=&quot;1&quot;&gt;&#39;&amp;');
    assert.equal(ctx.escapeHTML(null), '');
});

test('sanitizeDB retire < > " ` des noms, garde apostrophes et accents', () => {
    const db = { students: [{ id: "S1');alert(1);//", nom: piege, prenom: "D'Alembert Éloïse", classe: '3<A>' }] };
    ctx.sanitizeDB(db);
    const s = db.students[0];
    assert.ok(!/[<>"`]/.test(s.nom), s.nom);
    assert.equal(s.prenom, "D'Alembert Éloïse");
    assert.equal(s.classe, '3A');
    assert.ok(!/['<>"\\]/.test(s.id), s.id);
});

test('sanitizeDB nettoie aussi les clés (répartition indexée par nom de salle)', () => {
    const db = { distribution: { ['Salle ' + piege]: [] } };
    ctx.sanitizeDB(db);
    assert.ok(Object.keys(db.distribution).every(k => !/[<>"]/.test(k)));
});

test('sanitizeDB laisse intacts logo, signature et textes de consignes', () => {
    const logo = 'data:image/png;base64,AAAA';
    const db = { config: { logo, signature: logo, convocText: 'Note < 10 : "rattrapage"' } };
    ctx.sanitizeDB(db);
    assert.equal(db.config.logo, logo);
    assert.equal(db.config.convocText, 'Note < 10 : "rattrapage"');
});

test('normalizeDB refuse un fichier qui n\'est pas un projet', () => {
    assert.throws(() => ctx.normalizeDB(null));
    assert.throws(() => ctx.normalizeDB([]));
    assert.throws(() => ctx.normalizeDB({ foo: 1 }));
});

test('normalizeDB complète un projet incomplet et corrige les types', () => {
    const db = ctx.normalizeDB({ config: { schoolName: 'Gençay' }, students: 'pas une liste', rooms: [null, { nom: 'S1' }] });
    assert.equal(db.config.schoolName, 'Gençay');
    assert.ok(Array.isArray(db.students) && db.students.length === 0);
    assert.equal(db.rooms.length, 1);
    assert.ok(Array.isArray(db.teachers));
    assert.ok(db.config.director && db.config.director.civ);
    assert.ok(Array.isArray(db.config.scienceSubjects));
    assert.ok(db.uiState.locked);
});

test('normalizeDB nettoie un fichier projet piégé', () => {
    const db = ctx.normalizeDB({ config: {}, students: [{ id: '1', nom: piege, prenom: 'X' }], rooms: [{ id: 'R1', nom: piege }] });
    assert.ok(!/[<>"]/.test(db.students[0].nom));
    assert.ok(!/[<>"]/.test(db.rooms[0].nom));
});

test('aucune ressource chargée depuis Internet (fonctionnement 100 % hors ligne)', () => {
    const files = ['index.html', 'style.css', ...fs.readdirSync(path.join(root, 'js')).filter(f => f.endsWith('.js')).map(f => 'js/' + f)];
    const interdit = /(fonts\.googleapis|fonts\.gstatic|cdnjs\.|unpkg\.com|cdn\.jsdelivr|googletagmanager)/;
    files.forEach(f => assert.ok(!interdit.test(fs.readFileSync(path.join(root, f), 'utf8')), `${f} charge une ressource en ligne`));
});
