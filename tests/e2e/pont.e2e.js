// Bouton « Récupérer depuis PRONOTE » : page ↔ relais local simulé (127.0.0.1:47800), sans PRONOTE réel.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..', '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
let site, relais, base, browser;
const recu = [];

const iso = (j, h, m = 55) => { const d = new Date(`${j}T${h}:00`); return [d.toISOString(), new Date(d.getTime() + m * 60000).toISOString()]; };
const cours = (classe, j, h, prof, matiere, annule = false) => { const [debut, fin] = iso(j, h); return { classe, debut, fin, matiere, profs: [prof], salles: ['101'], groupes: [], personnels: [], annule, statut: '' }; };
const REPONSE = {
    etablissement: 'Collège test', demo: false, recupereLe: new Date().toISOString(), classes: ['3A', '3B', '4A'],
    cours: [
        cours('3A', '2027-01-26', '08:00', 'Mme LEROY A.', 'HIST-GEO', true),
        cours('4A', '2027-01-26', '08:00', 'M. BERNARD L.', 'ANGLAIS'),
        cours('3A', '2027-01-28', '09:00', 'Mme LEROY A.', 'HIST-GEO'),
        cours('3B', '2027-01-28', '09:00', 'M. BERNARD L.', 'ANGLAIS')
    ]
};

test.before(async () => {
    site = http.createServer((req, res) => {
        const p = path.join(root, decodeURIComponent(req.url.split('?')[0]).replace(/^\/$/, '/index.html'));
        if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
        res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' });
        fs.createReadStream(p).pipe(res);
    });
    await new Promise(r => site.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${site.address().port}/index.html`;
    // Relais simulé : mêmes règles d'en-têtes que le vrai (Origin, X-Pont-Pronote, PIN demandé au premier essai)
    relais = http.createServer((req, res) => {
        const cors = { 'Access-Control-Allow-Origin': req.headers.origin || '', 'Content-Type': 'application/json' };
        if (req.method === 'OPTIONS') { res.writeHead(204, { ...cors, 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Content-Type, X-Pont-Pronote', 'Access-Control-Allow-Private-Network': 'true' }); return res.end(); }
        if (req.url === '/etat') { res.writeHead(200, cors); return res.end(JSON.stringify({ pont: 'pronote', version: 'test' })); }
        let b = ''; req.on('data', d => { b += d; }); req.on('end', () => {
            const j = JSON.parse(b || '{}'); recu.push({ en_tete: req.headers['x-pont-pronote'], ...j });
            if (!j.pin) { res.writeHead(401, cors); return res.end(JSON.stringify({ erreur: 'Saisissez votre code PIN de double authentification.', besoinPIN: true })); }
            res.writeHead(200, cors); res.end(JSON.stringify({ ...REPONSE, du: j.du, au: j.au }));
        });
    });
    await new Promise(r => relais.listen(47800, '127.0.0.1', r));
    browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH, args: ['--no-sandbox'] } : {});
});
test.after(async () => {
    await browser.close();
    await new Promise(r => site.close(r));
    if (relais.listening) await new Promise(r => relais.close(r));
});

test('Récupérer depuis PRONOTE : PIN demandé, planning et oral alimentés, mot de passe effacé', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    const erreurs = [], externes = [];
    page.on('pageerror', e => erreurs.push(String(e)));
    page.on('console', m => { if (m.type() === 'error' && !/status of 401/.test(m.text())) erreurs.push('console: ' + m.text()); });
    page.on('requestfinished', r => { if (!/^(http:\/\/127\.0\.0\.1|data:|blob:)/.test(r.url())) externes.push(r.url()); });
    page.on('dialog', d => d.accept());
    await page.goto(base);
    await page.waitForFunction(() => typeof window.ouvrirPontPronote === 'function');
    await page.evaluate(() => {
        DB.exams = [{ name: 'Français', date: '2027-01-26', time: '08:00', timeTT: '08:00', durStd: 180, durTT: 240, slots: { std: [], tt: [] } }];
        DB.teachers = [{ id: 1, civ: 'Mme', nom: 'Leroy', prenom: 'Anne' }, { id: 2, civ: 'M.', nom: 'Bernard', prenom: 'Luc' }];
        DB.students = [{ id: 'S1', nom: 'A', prenom: 'B', classe: '3ème A' }, { id: 'S2', nom: 'C', prenom: 'D', classe: '3ème B' }];
        DB.oralConfig = DB.oralConfig || {}; DB.oralConfig.general = Object.assign(DB.oralConfig.general || {}, { date: '2027-01-28' });
    });
    await page.evaluate(() => ouvrirPontPronote('tout'));
    await page.waitForSelector('.pont-form');
    assert.equal(await page.inputValue('.pont-form [name="liberees"]'), '3ème A, 3ème B');
    await page.fill('.pont-form [name="uai"]', '0860016a');
    await page.fill('.pont-form [name="identifiant"]', 'jtest');
    await page.fill('.pont-form [name="motDePasse"]', 'secret-de-test');
    await page.click('.pont-form [type="submit"]');
    await page.waitForFunction(() => /PIN/.test(document.querySelector('.pont-etat').textContent));
    await page.fill('.pont-form [name="pin"]', '1234');
    await page.click('.pont-form [type="submit"]');
    await page.waitForSelector('text=Emplois du temps récupérés');

    const etat = await page.evaluate(() => ({
        annules: DB.edt.cancelled.map(c => c.profName), maintenus: DB.edt.maintained.map(c => c.profName),
        oral: jppConfig().cours.map(c => `${c.prof}|${c.classe}|${c.debut}`), mdp: [...document.querySelectorAll('input[type=password]')].map(i => i.value).join('')
    }));
    assert.deepEqual(etat.annules, ['Mme LEROY A.']);
    assert.deepEqual(etat.maintenus, ['M. BERNARD L.']);
    assert.deepEqual(etat.oral.sort(), ['M. BERNARD L.|3B|540', 'Mme LEROY A.|3A|540']);
    assert.equal(etat.mdp, '', 'plus aucun mot de passe dans la page');
    assert.equal(recu.length, 2);
    assert.ok(recu.every(r => r.en_tete === '1' && r.uai === '0860016A' && r.du === '2027-01-26' && r.au === '2027-01-28'));
    assert.deepEqual(erreurs, []);
    assert.deepEqual(externes, []);
    await ctx.close();
});

test('relais absent : explication et repli sur l\'import par fichier', async () => {
    await new Promise(r => relais.close(r));
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.goto(base);
    await page.waitForFunction(() => typeof window.ouvrirPontPronote === 'function');
    await page.click('[data-pont-pronote="planning"]', { force: true }).catch(() => page.evaluate(() => ouvrirPontPronote('planning')));
    await page.waitForSelector('text=ne répond pas sur cet ordinateur');
    assert.ok(await page.isVisible('text=installer-relais.command'));
    assert.match(await page.getAttribute('a[href$="Pont-PRONOTE.zip"]', 'href'), /pont-pronote\/Pont-PRONOTE\.zip$/);
    await ctx.close();
});
