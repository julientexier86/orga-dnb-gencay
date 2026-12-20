// Oral « un jury par classe » : bouton « Rationaliser les jurys » et bilan des heures (HSE).
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..', '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
let server, base, browser;
test.before(async () => {
    server = http.createServer((req, res) => {
        const p = path.join(root, decodeURIComponent(req.url.split('?')[0]).replace(/^\/$/, '/index.html'));
        if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
        res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' });
        fs.createReadStream(p).pipe(res);
    });
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${server.address().port}/index.html`;
    browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH, args: ['--no-sandbox'] } : {});
});
test.after(async () => { await browser.close(); await new Promise(r => server.close(r)); });

test('rationaliser : Y ne change plus de salle, bilan HSE chiffré, annulation possible', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
    const page = await ctx.newPage();
    const erreurs = [];
    page.on('pageerror', e => erreurs.push(String(e)));
    page.on('dialog', d => d.accept());
    await page.goto(base);
    await page.waitForFunction(() => typeof window.cleanDB === 'function' && typeof jprRationaliser === 'function');
    await page.evaluate(() => {
        const P = (id, nom) => ({ id, civ: 'M.', nom, prenom: 'Alex' });
        DB.teachers.push(P('P1', 'PREMIER'), P('P2', 'SECOND'), P('P3', 'TROISIEME'), P('Y', 'YVES'), P('Z', 'ZOLA'), P('W', 'WATT'), P('X', 'XENO'), P('V', 'VIAN'));
        DB.oralConfig.general = { date: '2027-05-20', start: '09:00', end: '12:00' };
        DB.oralConfig.pauses = [];
        DB.oralConfig.students = [];
        ['3A', '3B', '3C'].forEach(cl => { for (let i = 0; i < 6; i++) DB.oralConfig.students.push({ id: cl + i, nom: 'N' + cl + i, prenom: 'P', classe: cl, parcours: 'Général' }); });
        DB.oralConfig.modeJury = 'classe';
        const c = jppConfig();
        c.pp = { '3A': 'P1', '3B': 'P2', '3C': 'P3' };
        const k = (prof, classe, hh) => ({ prof, classe, debut: hh * 60, fin: hh * 60 + 60, matiere: 'Cours' });
        c.cours = [k('M. YVES A.', '3A', 9), k('M. ZOLA A.', '3A', 10), k('M. VIAN A.', '3A', 11),
            k('M. XENO A.', '3B', 9), k('M. YVES A.', '3B', 10), k('M. WATT A.', '3B', 11),
            k('M. ZOLA A.', '3C', 9), k('M. WATT A.', '3C', 10), k('M. YVES A.', '3C', 11)];
        jppSynchroniserJurys();
    });
    await page.evaluate(() => nav('sec-oral-jurys', document.querySelector(`[onclick*="'sec-oral-jurys'"]`) || document.createElement('button')));
    await page.waitForSelector('#oral-jury-classe [data-jpr="rationaliser"]');
    // Bilan avant : chaque président 3 h sans cours annulé = 3 HSE ; Y couvert par ses 3 cours annulés
    assert.match(await page.locator('.jpr-bilan').innerText(), /M\. YVES Alex/i);
    await page.click('#oral-jury-classe [data-jpr="rationaliser"]');
    await page.waitForSelector('.jpr-box');
    const fen = await page.locator('.jpr-box').innerText();
    assert.match(fen, /Changements de salle\s+4\s+0/i);
    assert.match(fen, /Aucun professeur attendu à deux endroits/i);
    await page.click('.jpr-box [data-jpr-fen="appliquer"]');
    const apres = await page.evaluate(() => OralJuryRationalisation.rationaliser(jprParams()).avant);
    assert.equal(apres.changements, 0);
    assert.equal(apres.aPourvoir, 0);
    // Coût : 3 présidents × 3 h au taux par défaut (42,32 €) = 380,88 €
    assert.match(await page.locator('.jpr-bilan tfoot').innerText(), /9 h[\s\S]*380,88/);
    await page.fill('#oral-jury-classe [data-jpr="taux"]', '61.06');
    await page.dispatchEvent('#oral-jury-classe [data-jpr="taux"]', 'change');
    await page.waitForFunction(() => /549,54/.test(document.querySelector('.jpr-bilan tfoot').innerText));
    // Export Excel
    const dl = page.waitForEvent('download');
    await page.click('#oral-jury-classe [data-jpr="xlsx"]');
    assert.match((await dl).suggestedFilename(), /^Bilan_HSE_oral_2027-05-20\.xlsx$/);
    // Annuler : la rotation d'avant revient
    await page.click('#oral-jury-classe [data-jpr="annuler"]');
    assert.equal(await page.evaluate(() => OralJuryRationalisation.rationaliser(jprParams()).avant.changements), 4);
    assert.deepEqual(erreurs, []);
    await ctx.close();
});
