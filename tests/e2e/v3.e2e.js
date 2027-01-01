const test=require('node:test'),assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');

test('V3 · profils, cinq stratégies, documents, historique et 190 candidats',async()=>{
 const b=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{});
 try{
 const p=await b.newPage();p.setDefaultTimeout(9000);
 const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(String(e));});
 const go=(a,i)=>p.locator('#atelier [data-a="'+a+'"]'+(i===undefined?'':'[data-i="'+i+'"]')).first().click();
 const submit=()=>p.click('dialog.opop[open] footer .primary');
 const shot=async label=>{if(process.env.SHOTS)await p.screenshot({path:path.join(process.env.SHOTS,label+'.png')});};
 await p.route('https://localhost/**',route=>{
 const name=new URL(route.request().url()).pathname.slice(1);
 if(!/^(index.html|style.css|logo-orga-exam.svg|js\/)/.test(name)||name.includes('..'))return route.abort();
 return route.fulfill({path:path.resolve(name)});
 });
 await p.goto('https://localhost/index.html#oral');
 await go('large');await p.waitForSelector('#atelier [data-a=exit]');
 console.log(await p.locator('.ometrics').innerText());
 assert.match(await p.locator('.ometrics').innerText(),/190/);
 await go('tab',4);await go('diagnose',0);await submit();await go('simulate');
 await p.waitForSelector('.opop [name=choice]');
 const scores=await p.locator('.opop tbody tr').allTextContents();console.log(scores);
 assert.equal(scores.length,6);
 for(const row of await p.locator('.opop tbody tr td:nth-child(2)').allTextContents())assert.equal(row,'190/190');
 await shot('strategies');await submit();await submit();
 await go('explain');await submit();
 await go('tab',3);await go('person',0);await p.click('.opop details summary');await p.check('.opop [name=half] >> nth=0');await submit();
 await go('undo');await go('exit');assert.equal(await p.evaluate(()=>!!DB.oralStudio),false);
 await go('demo');await go('profile');await p.selectOption('[name=profile]','dnb');
 assert.equal(await p.inputValue('.opop [name=own]'),'hard');
 await p.fill('.opop [name=prep]','4');
 await p.check('.opop [name=absorb]');await submit();await go('tab',4);
 await go('calc');await submit();await go('tab',0);
 assert.match(await p.locator('.ometrics').innerText(),/12/);
 await go('profile');await p.selectOption('.opop [name=own]','soft');await submit();
 await go('tab',4);await go('calc');await submit();await go('tab',7);await go('mail');
 assert.match(await p.inputValue('.opop textarea'),/délibération/);await go('dismiss');
 await go('assessment');await p.check('.opop [name=graded]');await submit();
 assert.equal(await p.locator('.osheet').count(),36);
 assert.match(await p.locator('.osheet').first().innerText(),/Note/);
 const waiting=p.waitForEvent('download');await go('word');const file=await waiting;
 if(process.env.SHOTS)await file.saveAs(path.join(process.env.SHOTS,'fiches.docx'));
 await p.evaluate(()=>document.body.classList.add('oral-print'));
 if(process.env.SHOTS)await p.pdf({path:path.join(process.env.SHOTS,'fiches.pdf'),format:'A4'});
 await p.evaluate(()=>document.body.classList.remove('oral-print'));
 await go('exit');await go('tab',1);
 await p.evaluate(()=>{window.showDirectoryPicker=()=>navigator.storage.getDirectory();});
 await go('folder');await p.waitForFunction(()=>document.querySelector('[data-disk]').textContent.includes('Dossier'));
 await go('bind');await p.waitForFunction(()=>document.querySelector('[data-disk]').textContent.includes('enregistrée'));
 const oldProject=await p.evaluate(()=>JSON.stringify(DB));
 await go('settings');await p.fill('.opop [name=name]','Après sauvegarde');await submit();
 await go('versions');await p.waitForSelector('.opop [name=idx]');assert.equal(await p.locator('.opop [name=idx] option').count(),2);
 await p.selectOption('.opop [name=idx]','1');await submit();await p.waitForFunction(()=>DB.oralStudio.sessions.length===2);
 const fc=p.waitForEvent('filechooser');await go('load');
 await (await fc).setFiles({name:'ancienne.data',mimeType:'application/json',buffer:Buffer.from(oldProject)});await submit();
 await go('tab',1);
 assert.equal(await p.locator('[data-a=bind]').count(),0);
 assert.match(await p.locator('[data-disk]').innerText(),/Projet changé/);
 const stored=await p.evaluate(async()=>{
 const dir=await navigator.storage.getDirectory();
 const h=await dir.getFileHandle('oral-'+DB.oralStudio.sessions[0].storageId+'.json');
 return JSON.parse(await (await h.getFile()).text()).session.name;
 });
 assert.equal(stored,'Après sauvegarde');
 assert.deepEqual(errors,[]);
 }finally{await b.close();}
});
