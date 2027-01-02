const {chromium}=require('playwright');
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
test('Documents classiques sur le planning de travail, hors ligne',async()=>{
 const b=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{});
 try{
 const p=await b.newPage();p.setDefaultTimeout(9000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',async d=>{errors.push(d.message());await d.dismiss();});
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,200));});
 await p.goto(pathToFileURL(path.resolve(__dirname,'../../Oral.html')).href);
 const go=(a,i)=>p.locator('#atelier [data-a="'+a+'"]'+(i===undefined?'':'[data-i="'+i+'"]')).first().click();
 await go('demo');await go('tab',7);
 await p.evaluate(()=>{DB.config.schoolName='Établissement confidentiel';DB.config.city='Ville confidentielle';DB.config.director={name:'NOMCONFIDENTIEL'};});
 await p.waitForFunction(()=>Array.isArray(DB.examDayLog));
 const before=await p.evaluate(()=>JSON.stringify(DB));
 // Word doit ancrer chaque ligne sur le premier glyphe, même avec la
 // réserve de largeur des cadres. Les cellules gardent leur alignement natif.
 const anchors=await p.evaluate(()=>{
  const doc=new window.jspdf.jsPDF({unit:'mm'});
  const pages=OralWordLayout.capture(doc);
  doc.text(['Test','WW'],100,20,{align:'center'});
  doc.text('Droite',190,40,{align:'right'});
  return pages[0].objects.map((o,i)=>[o.align,o.x+(i===2?1:0.5)*doc.getTextWidth(o.lines[0])]);
 });
 assert.equal(anchors.length,3);
 anchors.forEach(([align,x],i)=>{
  assert.equal(align,'left');
  assert.ok(Math.abs(x-(i===2?190:100))<0.001);
 });
 const view=p.locator('[data-original-view]');
 async function download(action,file){
  const [dl]=await Promise.all([p.waitForEvent('download'),action()]);
  assert.equal(await dl.failure(),null);
  if(file.endsWith('-modifiable.docx')){
   const data=require('node:fs').readFileSync(await dl.path()).toString('base64');
   const check=await p.evaluate(encoded=>{
    const zip=XLSX.CFB.read(encoded,{type:'base64'});
    const xml=new TextDecoder().decode(zip.FileIndex[zip.FullPaths.findIndex(n=>n.endsWith('/word/document.xml'))].content);
    const dom=new DOMParser().parseFromString(xml,'application/xml');
    const count=k=>dom.getElementsByTagNameNS('*',k).length;
    return {ok:!count('parsererror'),text:count('txbxContent'),cells:count('tc'),leak:/NOMCONFIDENTIEL|Ville confidentielle/.test(xml)};
   },data);
   assert.ok(check.ok&&check.text>0&&!check.leak);
   if(file.startsWith('44'))assert.ok(check.cells>10);
  }
  if(process.env.SHOTS)await dl.saveAs(path.join(process.env.SHOTS,file));
 }
 for(const i of [40,41,42,43,44,45,46,47,51,53,54,55,56,57]){
  await go('model',i);
  await view.locator('canvas').waitFor();
  assert.ok(await p.locator('[data-a=original]').isEnabled());
  if(process.env.SHOTS)await download(()=>go('original'),i+'.pdf');
  if([40,44,47,53,56].includes(i))await download(()=>go('editable'),i+'-modifiable.docx');
  if(i===44){
   await view.getByText('Suivante').click();
   await view.locator('canvas[aria-label*="Page 2"]').waitFor();
   await download(()=>view.getByText('Word (fac-similé)').click(),'A3.docx');
  }
  if(i===45){
   await p.uncheck('[name=modelSujet]');
   await view.locator('canvas').waitFor();
  }
  if(i===43)for(const width of [390,820,1440]){
   await p.setViewportSize({width,height:900});
   assert.ok(await p.locator('#atelier').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   await p.locator('#atelier').evaluate(el=>el.scrollTop=0);
   if(process.env.SHOTS)await p.screenshot({path:path.join(process.env.SHOTS,'vue-'+width+'.png')});
  }
 }
 await go('model',52);await download(()=>go('editable'),'52-modifiable.docx');
 await p.locator('.ovariants').last().evaluate(el=>el.open=true);
 for(const k of [61,62,63])await download(()=>go('xmodel',k),k+'.xlsx');
 assert.deepEqual(errors,[]);
 assert.equal(before,await p.evaluate(()=>JSON.stringify(DB)));
 }finally{await b.close();}
});
test('Une convocation par examinateur présent, bons passages et rotations par date',async()=>{
 const b=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{});
 try{
  const p=await b.newPage();
  await p.goto(pathToFileURL(path.resolve(__dirname,'../../index.html')).href);
  const out=await p.evaluate(()=>{
   const days=['2027-06-11','2027-06-12'].map(date=>({date,start:'08:00',end:'12:00',pauses:[]}));
   const students=['Alpha','Bravo','Charlie'].map((nom,id)=>({id:String(id),nom,classe:'3A'}));
   const teachers=['Président','Absent','Remplaçant'].map(nom=>({id:nom,nom}));
   const slots=students.map((t,i)=>({ids:[t.id],date:days[i===2?1:0].date,jury:'Jury 1',start:i===1?'09:30':'08:30',end:i===1?'09:45':'08:45',members:['Président',i===1?'Remplaçant':'Absent']}));
   const s={name:'Oral',days,students,teachers,slots,prep:5,juries:[{id:'Jury 1',room:'Salle 303',members:['Président','Absent']}]};
   let pages;
   window.jspdf.jsPDF.API.events.push(['initialized',function(){
    const draw=this.text;
    this.text=function(t,...args){
     const n=this.internal.getCurrentPageInfo().pageNumber-1;
     pages[n]=(pages[n]||'')+t+' ';
     return draw.call(this,t,...args);
    };
   }]);
   function run(n,i){
    pages=[];
    const result=OralModeles.produce(n,s,days[i],true,null);
    return {pages,nom:result.nom};
   }
   const before=JSON.stringify(DB);
   const one=run(54,0),two=run(54,1);
   s.classMode=true;
   s.juries[0].classe='3A';s.juries[0].members=['Président'];
   s.juries[0].rotation=[{date:days[0].date,start:'08:00',end:'10:00',id:'Absent'}];
   const rotation=run(58,0),seconds=run(59,0);
   let blocked=false;
   try{run(48,0);}catch{blocked=true;}
   return {one,two,rotation,seconds,blocked,unchanged:JSON.stringify(DB)===before};
  });
  assert.equal(out.one.pages.length,3);
  assert.match(out.one.nom,/2027-06-11/);
  assert.match(out.one.pages[1],/ALPHA/);
  assert.doesNotMatch(out.one.pages[1],/BRAVO|REMPLAÇANT|CHARLIE/);
  assert.match(out.one.pages[2],/BRAVO/);
  assert.doesNotMatch(out.one.pages[2],/ALPHA|ABSENT|CHARLIE/);
  assert.equal(out.two.pages.length,2);
  assert.match(out.two.pages[0],/CHARLIE/);
  assert.match(out.rotation.pages[0],/remplaçant/i);
  assert.equal(out.seconds.pages.length,2);
  assert.ok(out.blocked&&out.unchanged);
 }finally{await b.close();}
});
