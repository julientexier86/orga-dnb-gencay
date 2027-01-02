// Garde-fou des PDF de sortie (npm run test:e2e).
// Génère les 59 documents PDF de l'application sur un projet fictif complet et vérifie :
//   - aucun générateur ne plante ni ne reste muet ;
//   - aucun texte « undefined », « NaN », « [object … » ni date au format américain ;
//   - l'année de session affichée est toujours celle du projet ;
//   - pas de libellé doublé (« Salle Salle ») ;
//   - le bloc-marque de l'État figure sur chaque document (sauf planches d'étiquettes et Local 86) ;
//   - le pied de page numéroté est présent (sauf documents à découper, plier ou afficher) ;
//   - aucun texte n'est écrit hors de la page.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..', '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const PROJET = fs.readFileSync(path.join(__dirname, 'fixtures', 'projet-pdf.js'), 'utf8');
const GENERATEURS = require('./fixtures/generateurs-pdf.js');
const SANS_BLOC = /^(Etiquettes|Local_86)/;
const SANS_PIED = /^(Etiquettes|listes_affichage|Local_86)|Pochettes?_|Couvertures?_|Affichages?_|Signaletique|Coupons?_/i;

// Clique le bouton de validation d'une fenêtre de choix restée ouverte (tri, options…).
const VALIDER_FENETRE = `(() => {
  const vis = e => { if (!e) return false; const s = getComputedStyle(e); const r = e.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0; };
  const ok = document.getElementById('sc-ok'); if (vis(ok)) { ok.click(); return 'sc-ok'; }
  const zones = [...document.querySelectorAll('[id^=modal], .modal, .modal-overlay, .fen-overlay, .custom-modal, [class*=overlay], body > div')]
    .filter(vis).filter(z => { const s = getComputedStyle(z); return s.position === 'fixed' && parseInt(s.zIndex || 0) >= 100; });
  for (const z of zones.reverse()) {
    const c = [...z.querySelectorAll('button, [onclick], div, label')]
      .filter(e => e.tagName === 'BUTTON' || e.hasAttribute('onclick') || getComputedStyle(e).cursor === 'pointer')
      .filter(vis).filter(b => !/Annuler|Fermer|Retour|✕|×/i.test(b.textContent) && b.textContent.trim());
    const b = c.find(b => /(Générer|Télécharger|Exporter|Valider|Lancer|PDF|Confirmer|Imprimer|Créer|Continuer|Alphab|OK\\b)/i.test(b.textContent)) || c.find(b => b.tagName === 'BUTTON') || c[0];
    if (b) { b.click(); return 'fenetre'; }
  }
  return null;
})()`;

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
test.after(async () => { await browser.close(); server.close(); });

test('PDF : les 59 documents sont complets, homogènes et conformes à la charte', { timeout: 600000 }, async () => {
    const ctx = await browser.newContext({ locale: process.env.ORGATEST_LOCALE || 'en-US', viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    const erreurs = [];
    page.on('pageerror', e => erreurs.push(String(e).slice(0, 200)));
    page.on('dialog', d => d.accept());
    await page.goto(base);
    await page.waitForFunction(() => typeof window.cleanDB === 'function' && window.PDF_CHARTE);

    assert.deepEqual(await page.evaluate(() => [
        addMinutes('11:00', 120), addMinutes('14:30', '160'), addMinutes('23:45', 15),
        addMinutes('00:10', -20), addMinutes('', 30)
    ]), ['13:00', '17:10', '00:00', '23:50', '??:??']);

    // Espion : chaque document enregistre ses textes, ses images et son nom, sans téléchargement.
    await page.evaluate(() => {
        window.__docs = [];
        window.jspdf.jsPDF.API.events.push(['initialized', function () {
            const doc = this, journal = { textes: [], images: [], nom: null, pages: 0, formats: [] };
            const text = doc.text;
            doc.text = function (t, x, y, ...r) {
                const p = doc.internal.getCurrentPageInfo().pageNumber;
                const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
                journal.textes.push({ t: Array.isArray(t) ? t.join('\n') : String(t), x, y, p, W, H });
                return text.call(this, t, x, y, ...r);
            };
            const img = doc.addImage;
            doc.addImage = function (...a) { journal.images.push(String(a[6] || '')); return img.apply(this, a); };
            // Comme l'enregistrement de PDF_CHARTE (nom propre + pied de page), sans téléchargement.
            doc.save = function (nom) {
                const propre = PDF_CHARTE.nomFichier(nom);
                PDF_CHARTE.finaliser(this, propre);
                journal.nom = propre;
                journal.pages = this.getNumberOfPages();
                window.__docs.push(journal);
                return this;
            };
        }]);
    });
    const resume = await page.evaluate(`(() => { ${PROJET} })()`);
    assert.ok(resume.places >= 100 && resume.oralJurys >= 2, JSON.stringify(resume));
    await page.evaluate(() => document.querySelectorAll('button').forEach(b => { if (b.offsetParent && /^OK$/.test(b.textContent.trim())) b.click(); }));

    const muets = [];
    for (const g of GENERATEURS) {
        const schedule = await page.evaluate(()=>{
            const times = [];
            for(const e of DB.exams)for (const type of ['std','tt']){
                for(const slot of window.getComputedSlots(e,type))times.push(slot.start,slot.end);
                const dict=getDictationSlot(e,type);
                if(dict)times.push(dict.start,dict.end);
            }
            const o=DB.oralConfig;
            times.push(o.general.start,o.general.end);
            for(const segment of Object.values(o.distribution||{}).flat())times.push(segment.startTime,segment.endTime);
            for(const pause of o.pauses||[])times.push(pause.start,pause.end);
            return [...new Set(times)];
        });
        const avant = await page.evaluate(() => window.__docs.length);
        await page.evaluate(`(() => { ${g.js} })()`);
        for (let i = 0; i < 6; i++) {
            await page.waitForTimeout(400);
            if (await page.evaluate(() => window.__docs.length) > avant) break;
            await page.evaluate(VALIDER_FENETRE);
        }
        await page.evaluate(() => {
            document.querySelectorAll('[id^=modal]').forEach(m => { m.style.display = 'none'; });
            document.querySelectorAll('.fen-overlay, .modal-overlay').forEach(m => { if (m.id) m.style.display = 'none'; else m.remove(); });
        });
        if(process.env.NAMES35)fs.writeFileSync(path.join(process.env.NAMES35,g.id+'.json'),JSON.stringify(await page.evaluate(i=>({docs:window.__docs.slice(i),people:Services35.roster(),oral:DB.oralConfig,exams:DB.exams}),avant)));
        const extracted=await page.evaluate(i=>window.__docs.slice(i).flatMap(d=>d.textes.map(x=>x.t)),avant);
        const extra=await page.evaluate(id=>{
            const times=[],o=DB.oralConfig;
            if(id.startsWith('52_'))for(const slot of Object.values(o.distribution).flat())
                times.push(getArrivalTime(slot.startTime,Number(o.convocParams?.offset??15)));
            if(id.startsWith('58_')||id.startsWith('59_')){
                for(const row of Object.values(oralRotation().jurys).flat())times.push(minToTime(row.debut),minToTime(row.fin));
                for(const j of jppComplementaires()){
                    const h=jppHoraires(j);times.push(h.debut,h.fin);
                }
            }
            return times;
        },g.id);
        // Les deux bilans de charge expriment des durées cumulées avec la lettre h.
        const duration=/^(13|38)_/.test(g.id);
        const marks=extracted.flatMap(t=>[...t.matchAll(/\b([01]?\d|2[0-3])\s*([:h])\s*([0-5]\d)\b/g)]
            .filter(m=>!duration||m[2]===':').map(m=>m[1].padStart(2,'0')+':'+m[3]));
        const unknown=[...new Set(marks.filter(t=>!schedule.includes(t)&&!extra.includes(t)))];
        if(process.env.CHECK_TIMES) console.log('HORAIRES',g.id,marks.length,JSON.stringify(unknown));
        assert.deepEqual(unknown,[],g.id+' · horaires hors planning');
        if (await page.evaluate(() => window.__docs.length) === avant) muets.push(g.id);
    }
    const docs = await page.evaluate(() => window.__docs);
    await ctx.close();

    assert.deepEqual(erreurs, [], 'erreurs JavaScript pendant la génération');
    assert.deepEqual(muets, [], 'générateurs sans PDF');
    assert.ok(docs.length >= GENERATEURS.length, `${docs.length} PDF`);

    const defauts = [];
    for (const d of docs) {
        const tout = d.textes.map(t => t.t).join('\n');
        const bad = tout.match(/undefined|NaN|\[object /);
        if (bad) defauts.push(`${d.nom} : « ${bad[0]} »`);
        const us = tout.match(/\b(0?[1-9]|1[0-2])\/(1[3-9]|2\d|3[01])\/20\d\d\b/);
        if (us) defauts.push(`${d.nom} : date au format américain ${us[0]}`);
        for (const m of tout.matchAll(/session\s*:?\s*(20\d\d)/gi)) if (m[1] !== '2027') defauts.push(`${d.nom} : « ${m[0]} »`);
        if (/Salle\s+Salle/i.test(tout)) defauts.push(`${d.nom} : « Salle Salle »`);
        if (!SANS_BLOC.test(d.nom) && !d.images.includes('charte-bloc-marque')) defauts.push(`${d.nom} : bloc-marque absent`);
        if (!SANS_PIED.test(d.nom) && !new RegExp(`Page 1 / ${d.pages}`).test(tout)) defauts.push(`${d.nom} : pied de page absent`);
        const hors = d.textes.filter(t => typeof t.x === 'number' && typeof t.y === 'number' && (t.y < 0 || t.y > t.H || t.x < 0 || t.x > t.W));
        if (hors.length) defauts.push(`${d.nom} : texte hors page (« ${hors[0].t.slice(0, 30)} » p.${hors[0].p})`);
        if (/[^A-Za-z0-9_.-]/.test(d.nom)) defauts.push(`${d.nom} : nom de fichier non normalisé`);
    }
    assert.deepEqual(defauts, []);
});
