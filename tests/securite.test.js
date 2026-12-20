// Tests de sécurité : nettoyage des données, validation des projets, absence de dépendance réseau.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const ctx = { console, TextDecoder, Uint8Array, localStorage: { setItem() {}, getItem() { return null; } }, document: { getElementById() { return null; } } };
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

test('répartition reliée aux fiches élèves après réouverture (bug des copies périmées)', () => {
    const db = ctx.normalizeDB(JSON.parse(JSON.stringify({
        config: {}, students: [{ id: 'S1', nom: 'MARTIN' }, { id: 'S2', nom: 'DURAND' }],
        rooms: [{ id: 'R1', nom: 'Salle 1' }],
        distribution: { 'Salle 1': [{ id: 'S1', nom: 'MARTIN' }, { id: 'S2', nom: 'DURAND' }, { id: 'S9', nom: 'SUPPRIMÉ' }], 'Zone Tampon': ['S2'] }
    })));
    db.students[0].nom = 'MARTIN-CORRIGÉ';
    assert.equal(db.distribution['Salle 1'][0].nom, 'MARTIN-CORRIGÉ');
    assert.equal(db.distribution['Salle 1'].length, 2, 'élève supprimé retiré des salles');
    assert.equal(db.distribution['Zone Tampon'][0], db.students[1], 'identifiant seul accepté');
});

test('import Cyclades : UTF-8 et Windows-1252 décodés correctement', () => {
    const texte = 'Série;Nom candidat;Prénom candidat\nGénérale;HÉLÈNE;Zoé';
    const utf8 = Buffer.from(texte, 'utf8');
    const latin = Buffer.from(texte, 'latin1'); // é, è, É : mêmes octets en Windows-1252
    assert.equal(ctx.decodeTexteImport(utf8).texte, texte);
    assert.equal(ctx.decodeTexteImport(utf8).encodage, 'UTF-8');
    assert.equal(ctx.decodeTexteImport(latin).texte, texte);
    assert.equal(ctx.decodeTexteImport(latin).encodage, 'Windows-1252');
});

test('règle des salles : scripteur seul, aides orales en salle de reformulation, dictée aménagée sans contrainte', () => {
    assert.equal(ctx.labelExigeSalleIndividuelle('SCRIPT'), true);
    assert.equal(ctx.labelExigeSalleIndividuelle('ORDI'), false);
    assert.equal(ctx.labelExigeSalleIndividuelle('LECT'), false);
    assert.equal(ctx.labelExigeSalleIndividuelle('DICT'), false);
    assert.equal(ctx.labelSalleReformulation('LECT'), true);
    assert.equal(ctx.labelSalleReformulation('MH529'), true);
    assert.equal(ctx.labelSalleReformulation('SCRIPT'), false);
    // un projet existant (anciens réglages : lecteur et dictée isolés) est mis à jour une seule fois
    const db = { config: { labels: [{ code: 'LECT', isole: true }, { code: 'DICT', isole: true }, { code: 'SCRIPT', isole: true }, { code: 'MH529', isole: true }] } };
    ctx.appliquerRegleSalles(db);
    const parCode = Object.fromEntries(db.config.labels.map(l => [l.code, l]));
    assert.equal(parCode.LECT.isole, false); assert.equal(parCode.LECT.reformulation, true);
    assert.equal(parCode.DICT.isole, false);
    assert.equal(parCode.SCRIPT.isole, true);
    assert.equal(parCode.MH529.isole, false); assert.equal(parCode.MH529.reformulation, true);
    parCode.DICT.isole = true;            // choix fait ensuite par l'utilisateur : respecté
    ctx.appliquerRegleSalles(db);
    assert.equal(parCode.DICT.isole, true);
});

test('index.html déclare une politique de sécurité de contenu stricte sur le réseau', () => {
    const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    const m = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/);
    assert.ok(m, 'balise CSP présente');
    assert.match(m[1], /connect-src 'self' file: data: blob:/);
    assert.match(m[1], /object-src 'none'/);
    assert.match(m[1], /form-action 'none'/);
    // Seule exception : le relais local « Pont PRONOTE » sur cet ordinateur (127.0.0.1:47800), jamais Internet.
    const sansRelais = m[1].replace(/ http:\/\/127\.0\.0\.1:47800(?=;)/, '');
    assert.ok(!/https?:/.test(sansRelais), 'aucun domaine extérieur autorisé');
    assert.equal((m[1].match(/https?:\/\/[^\s;]+/g) || []).join(' '), 'http://127.0.0.1:47800', 'seul le relais local est autorisé');
});
