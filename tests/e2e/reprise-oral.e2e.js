const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

test('Reprise Oral depuis .data puis depuis le navigateur, EDT et convocations écrites', async () => {
    const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
    try {
        const url = process.env.ORGA_AUDIT_URL || pathToFileURL(path.resolve('index.html')).href;
        const seed = await browser.newPage();
        await seed.goto(url);
        await seed.evaluate('(()=>{' + fs.readFileSync(path.join(__dirname,'fixtures/projet-pdf.js'),'utf8') + '})()');
        const data = await seed.evaluate(() => {
            const course = (h, profName) => ({
                start: new Date(2027, 5, 11, h), end: new Date(2027, 5, 11, h+1), profName
            });
            DB.edt = { maintained:[course(8,'MARTIN')], cancelled:[course(8,'BERNARD')] };
            DB.config.schoolName = 'Collège Test Reprise';
            DB.config.director.name = 'DIRECTION TEST';
            return JSON.stringify(DB);
        });
        await seed.close();
        const p = await browser.newPage();
        const errors = [];
        p.on('pageerror', e => errors.push(e.message));
        // Une tentative de reprise invalide doit préserver le stockage jusqu'à l'import valide.
        await p.goto(url);
        const broken = await p.evaluate(data => {
            const db = JSON.parse(data);
            db.edt.maintained[0].start = 'date illisible';
            localStorage.setItem('DNB_Manager_Current', JSON.stringify(db));
            return JSON.stringify(db);
        }, data);
        await p.goto(url + '?reprise=1#oral');
        await p.waitForSelector('#atelier[data-restored="failed"]');
        assert.equal(await p.evaluate(() => { autoSave(); return localStorage.getItem('DNB_Manager_Current'); }),broken);
        await p.waitForSelector('#atelier[open]');
        const [file] = await Promise.all([p.waitForEvent('filechooser'),p.click('#atelier [data-a=load]')]);
        await file.setFiles({ name:'audit.data', mimeType:'application/json', buffer:Buffer.from(data) });
        await p.click('dialog.opop[open] footer .primary');
        for (const mode of ['fichier','automatique']) {
            if (mode === 'automatique') await p.reload();
            await p.click('#atelier [data-a=close]');
            for (const key of ['Maintained','Cancelled']) {
                assert.equal(await p.textContent('#edtStatus_' + key), '1 cours chargé');
            }
            const result = await p.evaluate(() => {
                const status = nom => getProfStatusForSlot({nom},'2027-06-11T08:00:00','2027-06-11T09:00:00').code;
                return [status('MARTIN'),status('BERNARD'),status('TESTLIBRE'),
                    ...['schoolName','sessionYear','schoolCity','dirName'].map(id=>document.getElementById(id).value)];
            });
            assert.deepEqual(result,['BUSY_CLASS','DUE','FREE','Collège Test Reprise','2027','Gençay','DIRECTION TEST'],mode);
            const [pdf] = await Promise.all([p.waitForEvent('download'),p.evaluate(()=>exportConvocationTeachers())]);
            assert.equal(await pdf.failure(),null);
            if (process.env.ORGA_AUDIT_DIR) await pdf.saveAs(path.join(process.env.ORGA_AUDIT_DIR, mode+'.pdf'));
            const saved = await p.evaluate(() => {
                autoSave();
                const {config,edt} = JSON.parse(localStorage.getItem('DNB_Manager_Current'));
                return [config.schoolName,config.year,config.director.name,edt];
            });
            assert.deepEqual(saved,['Collège Test Reprise','2027','DIRECTION TEST',JSON.parse(data).edt]);
            assert.equal(await p.locator('#restore-current-project').count(),0);
        }
        assert.deepEqual(errors,[]);
    } finally { await browser.close(); }
});
