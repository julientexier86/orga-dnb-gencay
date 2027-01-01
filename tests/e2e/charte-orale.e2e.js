const test=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
test('Charte des sept éditions et du classeur oral',async()=>{
 const b=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{});
 try{
 const p=await b.newPage();p.setDefaultTimeout(15000);
 const errors=[];p.on('pageerror',e=>errors.push(String(e)));
 const go=(a,i)=>p.locator('#atelier [data-a="'+a+'"]'+(i===undefined?'':'[data-i="'+i+'"]')).first().click();
 await p.goto(pathToFileURL(path.resolve(__dirname,'../../Oral.html')).href);
 await go('demo');await go('tab',7);
 async function download(a,file){
  console.log(file);await p.waitForTimeout(300);const [dl]=await Promise.all([p.waitForEvent('download'),go(a)]).catch(async e=>{console.log(errors,(await p.locator('#atelier').innerText()).slice(0,480));throw e;});
  assert.equal(await dl.failure(),null);
  if(process.env.SHOTS)await dl.saveAs(path.join(process.env.SHOTS,file));
 }
 for(const [i,name] of ['planning','convocations','services','emargement','affiches','pochettes','evaluation'].entries()){
  await p.locator('.ovariants').first().evaluate(el=>el.open=true);
  await go('doc',i);
  const mark=p.locator('.osheet .omarque').first();
  assert.match(await mark.innerText(),/Collège de démonstration/);
  if(i===1){
   assert.equal(await p.locator('.ocadre').count(),72);
   assert.equal(await p.locator('.oaccueil').count(),36);
   assert.match(await p.locator('.oconv').first().innerText(),/Parcours[\s\S]*Sujet[\s\S]*JURY \d?[\s\S]*CONSIGNES IMPORTANTES/);
  }else assert.equal(await p.locator('.osheet th').first().evaluate(t=>getComputedStyle(t).backgroundColor),'rgb(0, 0, 145)');
  if(i===6){
   await p.evaluate(()=>document.fonts.ready);
   for(const width of [390,820,1440]){
    await p.setViewportSize({width,height:1450});
    const sheet=p.locator('.osheet').first();
    await sheet.evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
    assert.ok(await sheet.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    if(process.env.SHOTS)await sheet.screenshot({path:path.join(process.env.SHOTS,'apercu-'+width+'.png')});
   }
  }
  await download('pdf',name+'.pdf');await download('word',name+'.docx');
 }
 await download('excel','organisation.xlsx');
 assert.deepEqual(errors,[]);
 }finally{await b.close();}
});
