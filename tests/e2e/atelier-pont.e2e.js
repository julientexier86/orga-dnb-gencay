const test=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
test('Session active · PRONOTE simulé avec PIN, EDT, annulation et verrous',async()=>{
 const b=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{});
 try{
 const p=await b.newPage();p.setDefaultTimeout(4500);
 const errors=[];p.on('pageerror',e=>errors.push(String(e)));
 let attempts=0;
 await p.route('http://127.0.0.1:47800/**',async route=>{
 const req=route.request(),headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-private-network':'true'};
 if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
 if(req.url().endsWith('/etat'))return route.fulfill({headers,json:{pont:'pronote'}});
 const data=req.postDataJSON();attempts++;
 assert.equal(data.du,'2027-03-26');assert.equal(data.au,data.du);
 if(!data.pin)return route.fulfill({headers,status:401,json:{besoinPIN:true,erreur:'PIN requis'}});
 return route.fulfill({headers,json:{classes:['3A'],cours:[{debut:'2027-03-26T09:00:00',fin:'2027-03-26T10:00:00',classe:'3A',profs:['Mme TESSIER A.']}]}});});
 await p.goto(pathToFileURL(path.resolve('index.html')).href);
 await p.evaluate(()=>{
 setupOralDatabase();DB.oralConfig.general.date='2027-03-26';
 DB.oralConfig.teachers=[{id:'p',nom:'Tessier',prenom:'Anne',jury:'J1',salle:'104'}];
 DB.oralConfig.students=[{id:'t',nom:'Test',classe:'3A'}];
 DB.oralConfig.distribution={J1:[{students:DB.oralConfig.students,startTime:'10:00',endTime:'10:15'}]};
 });
 const go=a=>p.locator('#atelier [data-a="'+a+'"]').first().click();
 await p.click('#atelier-open');await p.click('#atelier nav [data-i="3"]');
 const before=await p.evaluate(()=>JSON.stringify(DB.oralConfig));
 await go('pronote');
 for(const [k,v] of Object.entries({uai:'0860016A',identifiant:'fictif',motDePasse:'nonstocke'}))await p.fill('.pont-box [name='+k+']',v);
 await p.click('.pont-form [type=submit]');await p.waitForSelector('.pont-etat.pont-alerte');
 await p.fill('.pont-box [name=pin]','1234');await p.click('.pont-form [type=submit]');
 const apply=()=>p.click('dialog[open].opop footer .primary');
 await apply();assert.equal(attempts,2);
 const state=()=>p.evaluate(()=>DB.oralStudio.sessions[0]);
 assert.equal((await state()).courses[0].id,'p');
 assert.equal((await state()).slots[0].lock,true);
 assert.equal(await p.evaluate(()=>JSON.stringify(DB).includes('nonstocke')),false);
 await p.evaluate(()=>DB.oralStudio.sessions[0].courses.push({id:'p',date:'2027-03-27',classe:'4B',start:'10:00',end:'11:00'}));
 const csv='Jour;Heure début;Durée;Professeur;Classe\n26/03/2027;09h00;1h00;TESSIER;3A\n;11h00;0h55;TESSIER;3B';
 const choose=p.waitForEvent('filechooser');await go('edt');
 await (await choose).setFiles({name:'edt.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
 await apply();await p.check('.oimport [name=confirmDate]');await apply();
 assert.equal((await state()).courses.length,3);
 await go('undo');assert.equal((await state()).courses.length,2);
 await go('redo');assert.equal((await state()).courses.length,3);
 assert.equal(await p.evaluate(()=>JSON.stringify(DB.oralConfig)),before);
 const bytes=await p.evaluate(()=>{
 const wb=XLSX.utils.book_new();
 XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([['Jour','Heure début','Durée','Professeur','Classe'],['26/03/2027',14/24,55/1440,'Mme Martin','3A']]),'Cours');
 return Array.from(new Uint8Array(XLSX.write(wb,{type:'array',bookType:'xlsx'})));
 });
 const second=p.waitForEvent('filechooser');await go('edt');
 await (await second).setFiles({name:'edt.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:Buffer.from(bytes)});
 await p.selectOption('.oimport [name=prof0]','new:');await apply();
 assert.equal((await state()).courses.at(-1).end,'14:55');
 await p.evaluate(()=>{const v=DB.oralStudio.sessions[0];v.classMode=true;v.juries[0].classe='3A';});
 await p.click('#atelier nav [data-i="4"]');await go('rotations');await apply();
 assert.equal((await state()).juries[0].rotation[0].start,'14:00');
 assert.equal((await state()).slots[0].lock,true);
 assert.deepEqual(errors,[]);
 }finally{await b.close();}
});
