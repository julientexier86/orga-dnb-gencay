const test=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
test('Atelier oral, de la simulation au remplacement',async()=>{
 const b=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{});
 try{
 const p=await b.newPage();p.setDefaultTimeout(3400);
 const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(String(e));});
 const go=async(a,i)=>p.locator('#atelier [data-a="'+a+'"]'+(i===undefined?'':'[data-i="'+i+'"]')).first().click();
 await p.goto(pathToFileURL(path.resolve(__dirname,'../../Oral.html')).href);
 await go('demo');
 for(const width of [1440,820,390]){
 await p.setViewportSize({width,height:900});
 for(const i of [0,1,2,3,4,5,6,7]){
 await go('tab',i);
 const overflow=await p.locator('#atelier').evaluate(el=>el.scrollWidth-el.clientWidth);
 assert.ok(overflow<=2,'débordement '+width+' '+i);
 if(width===390&&i===6)assert.equal(await p.locator('.olive button').evaluateAll(nodes=>nodes.every(el=>el.getBoundingClientRect().right<=390 && el.getBoundingClientRect().left>=0)),true);
 if(process.env.SHOTS&&[0,5,6].includes(i))await p.screenshot({path:path.join(process.env.SHOTS,'vue-'+width+'-'+i+'.png')});
 }
 }
 await p.setViewportSize({width:1440,height:950});
 await go('model',52);
 assert.equal(await p.locator('.osheet').count(),36);
 await p.evaluate(()=>document.body.classList.add('oral-print'));
 if(process.env.SHOTS)await p.pdf({path:path.join(process.env.SHOTS,'convocations.pdf'),format:'A4'});
 await p.evaluate(()=>document.body.classList.remove('oral-print'));
 const submit=()=>p.locator('dialog.opop[open] footer .primary').click();
 await go('tab',4);await go('jury',0);await p.fill('.opop [name=room]','Autre');await submit();
 assert.match(await p.locator('.opop [role=alert]').innerText(),/Confirmer/);await go('dismiss');
 await go('scenario');await submit();await go('auto');await submit();await submit();
 await go('lockday');await go('calc');await submit();
 await go('tab',6);await go('absent');await submit();await submit();
 assert.match(await p.locator('#atelier main').innerText(),/Remplacement effectué/);
 await go('undo');await go('redo');await go('exit');
 assert.equal(await p.evaluate(()=>!!DB.oralStudio),false);
 await go('tab',1);await go('new');await p.fill('.opop [name=name]','Oral de test');await p.fill('.opop [name=date]','2027-04-02');await submit();
 assert.equal(await p.evaluate(()=>DB.oralStudio.sessions.length),2);
 await p.reload();await p.waitForSelector('#atelier[open]');assert.equal(await p.evaluate(()=>DB.oralStudio.sessions.length),2);
 assert.deepEqual(errors,[]);
 }finally{await b.close();}
});
