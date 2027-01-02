const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs');
const {chromium}=require('playwright'),{pathToFileURL}=require('url');
const base=pathToFileURL(process.cwd()+'/index.html').href;
const proof=process.env.PROOF35;
let b;
test.before(async()=>{b=await chromium.launch({executablePath:process.env.CHROME_PATH});});
test.after(async()=>b.close());
async function start(t){
 const p=await b.newPage(),errors=[];
 p.setDefaultTimeout(5000);p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
 t.after(async()=>{await p.close();assert.deepEqual(errors,[]);});
 await p.goto(base);
 await p.evaluate('(()=>{'+fs.readFileSync('tests/e2e/fixtures/projet-pdf.js','utf8')+'})()');
 await p.evaluate(()=>{DB.oralStudio={active:0,sessions:[OralReview.classicSnapshot()]};renderDashboard();autoSave();});
 await p.evaluate(()=>document.querySelectorAll('body > div:not([id])').forEach(e=>{if(e.style.position==='fixed')e.querySelector('button')?.click();}));
 return p;
}
const click=(p,id)=>p.locator('#desk35[open] [data-do="'+id+'"],body:not(:has(#desk35[open])) #direction35 [data-do="'+id+'"]').first().click();
const save=async(p,id,file)=>{
 const [d]=await Promise.all([p.waitForEvent('download'),click(p,id)]);
 if(proof)await d.saveAs(proof+'/'+file);
 assert.equal(await d.failure(),null);
};
test('Pilotage, recherche, présences, coûts, contrôle du destinataire',async t=>{
 const p=await start(t);
 await click(p,'tab0');
 for(let i=0;i<9;i++){
  await click(p,'tab'+i);await p.waitForTimeout(100);
  const a=await p.locator('#view35').innerText();console.log(i,a.slice(0,40),await p.locator('#desk35 [role=status]').innerText());assert.ok(a.length);
 }
 await click(p,'tab1');await p.locator('[data-index]').first().check();await click(p,'mark');
 assert.match(await p.locator('#desk35 [role=status]').innerText(),/enregistr/);
 await p.fill('#note35','Incident fictif');await click(p,'incident');await save(p,'end','jour.pdf');
 await click(p,'tab2');await click(p,'person:0');await save(p,'individual','candidat.pdf');
 await click(p,'back');await p.selectOption('#role35','p');await click(p,'filter');await p.locator('[data-do^="person:"]').first().click();await save(p,'individual','prof.pdf');
 await click(p,'tab5');await p.fill('#rate35','42.5');await click(p,'rate');await save(p,'excel','RH.xlsx');
 await click(p,'tab7');await p.check('#opt352');await click(p,'inspect');assert.match(await p.locator('#desk35 [role=status]').innerText(),/réservés/);
 await p.uncheck('#opt352');await save(p,'inspect','inspection.pdf');
});
test('Versions, scénario, contrôle intégrité et nettoyage annuel',async t=>{
 const p=await start(t);await click(p,'tab6');await click(p,'keep');
 await p.waitForSelector('[data-do="keep"]:has-text("Suspendre")');
 await click(p,'tab4');await p.fill('#label35','Scénario A');await click(p,'save');
 await p.waitForSelector('#desk35 td:has-text("Scénario A")');
 const values=await p.evaluate(async()=>{
  const v=(await Memoire35.list())[0],n=JSON.parse(Memoire35.year(2030));
  let blocked=false;try{await Memoire35.read({...v,data:v.data+' '});}catch{blocked=true;}
  return [blocked,n.students.length,n.teachers.length,n.rooms.length,n.oralStudio?.sessions?.length||0,n.exams.every(e=>!e.date),JSON.stringify(n).includes('MARTIN')];
 });assert.deepEqual(values,[true,0,0,6,0,true,false]);
 await click(p,'tab6');await click(p,'diff');assert.match(await p.innerText('#diff35'),/Identique/);
 await click(p,'erase');await p.waitForTimeout(250);assert.equal(await p.evaluate(async()=>(await Memoire35.list()).length),0);
});
test('Dossiers, persistance, affectations et pièces périmées',async t=>{
 const p=await start(t);
 const result=await p.evaluate(async()=>{
  const S=Services35;Memoire35.set(true);
  Controle.file('fictif.pdf',new Blob(['abc']));Controle.documents().clear();await Memoire35.hydrate();
  const ok=await Controle.documents().get('fictif.pdf').text();
  const rows=S.roster(),r=rows.find(x=>!x.staff&&x.slots.length),d=r.slots.find(x=>!x.p);
  S.mark(r,d,'Retard');const late=DB.examAttendance.length;S.mark(r,d,'Présent');
  S.move(d.room,'Nouvelle 108',false);
  return [ok,late,DB.examAttendance.length,getStudentRoom(r.w.id),Controle.ledger()[0].changes.length>0,rows.filter(x=>x.staff).length];
 });assert.deepEqual(result,['abc',1,0,'Nouvelle 108',true,10]);
});
test('Rechargement du scénario, données du projet, contrôle des copies',async t=>{
 const p=await start(t);
 await p.evaluate(async()=>{Memoire35.set(true);DB.direction35={rate:36};Controle.file('preuve.pdf',new Blob(['abc']));await Memoire35.hydrate();await Memoire35.save('Variante','Scénario');DB.direction35.rate=51;autoSave();});
 await click(p,'tab0');await click(p,'tab4');
 await p.locator('tr').filter({hasText:'Variante'}).getByText('Adopter').click();
 await p.waitForFunction(()=>typeof DB!=='undefined'&&DB.direction35?.rate===36&&Controle.documents().has('preuve.pdf'));
 await p.waitForTimeout(700);
 await p.goto(pathToFileURL(process.cwd()+'/Oral.html').href);
 await p.waitForSelector('#atelier[open]');
 await p.waitForFunction(()=>DB.direction35?.rate===36&&Controle.documents().has('preuve.pdf'));
 assert.equal(await p.evaluate(()=>DB.students.length),112);
 assert.ok(await p.evaluate(async()=> (await Memoire35.list()).some(v=>v.type==='Retour'&&JSON.parse(v.data).direction35.rate===51)));
});
test('Dictée unique, remplacements, dossiers et périmètre de diffusion',async t=>{
 const p=await start(t);
 const result=await p.evaluate(()=>{
  const S=Services35,s=OralReview.active();
  DB.teachers.push({id:'relais',nom:'SECOURS',prenom:'Paul'});Identites.sync();
  let rs=S.roster(),r=rs.find(x=>x.staff&&x.slots.some(d=>d.g==='planning')),d=r.slots.find(d=>d.g==='planning');
  S.substitute(r,d,rs.find(x=>x.id==='teachers:relais'));
  const unique=getPlanningDuty('0_Salle 101_dict_1_0')===null&&!!getPlanningDuty('0_Salle 101_dict_0_0');
  const a=rs.find(x=>!x.staff),w=a.slots.find(v=>!v.p);
  S.mark(a,w,'Absent');S.move(w.room,'Salle 321',false);
  const old=s.students[0];old.classe='AUTRE';
  const separate=!S.roster().some(x=>x.a===old&&x.w);
  const pdf=OralReview.candidate35(false);
  return [DB.serviceIds.planning[d.k].id,unique,DB.examAttendance[0].roomName,separate,pdf.bytes.length>100];
 });assert.deepEqual(result,['relais',true,'Salle 321',true,true]);
 await click(p,'tab2');await p.selectOption('#role35','p');await p.locator('[data-do^="person:"]').first().click();await save(p,'individual','prof2.pdf');
 await click(p,'tab3');await p.selectOption('#audience35','jury');assert.match(await p.innerText('#view35'),/destinataire individuel requis/);
});
test('Changement ciblé des affectations et régénération des pièces touchées',async t=>{
 const p=await start(t);
 const status=await p.evaluate(()=>{
  const S=Services35,r=S.roster().find(r=>!r.staff);
  Controle.file('Dossier.pdf',new Blob(['x']),{id:r.id,staff:false});
  exportPlanning();exportSignPDF();
  const s=OralReview.active();s.slots[0].members.reverse();s.events.unshift('Test');
  DB.planning['0_Salle 101_std_0_0']=getTeacherPlanningName(DB.teachers[1]);autoSave();
  return Controle.ledger().filter(f=>f.changes.length).map(f=>f.title);
 });assert.deepEqual(status,['Planning_Surveillances.pdf']);
 await click(p,'tab0');await click(p,'tab3');await save(p,'refresh','nouveau-planning.pdf');
 assert.equal(await p.evaluate(()=>Controle.ledger().filter(f=>f.changes.length).length),0);
});
test('Jour J · le changement de salle suit les convocations AESH et le bilan de la date choisie',async t=>{
 const p=await start(t);
 const result=await p.evaluate(()=>{
  const s=Services35,room=DB.rooms.find(r=>r.isTT),a=getAeshConvocationConfig().assignments;
  const key=getAeshExamKey(DB.exams[0],0);
  a[key]={enabled:true,roomName:room.nom,aeshNames:'AESH Test'};
  const other=getAeshExamKey(DB.exams[1],1);
  a[other]={enabled:true,roomName:'Autre local',aeshNames:'AESH Test'};
  s.move(room.nom,'Salle 712',false,'2027-01-12');
  const people=groupAeshAssignmentsByPerson([{exam:DB.exams[0],assignment:a[key]}]);
  return [people[0].duties[0].roomName,a[other].roomName,DB.examDayLog[0].date35];
 });
 assert.deepEqual(result,['Salle 712','Autre local','2027-01-12']);
});
