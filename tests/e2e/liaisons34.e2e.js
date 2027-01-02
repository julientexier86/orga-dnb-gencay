const test=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
async function open(t){
 const b=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{});
 const p=await b.newPage();p.setDefaultTimeout(5000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 t.after(async()=>{await b.close();assert.deepEqual(errors,[]);});
 await p.goto(pathToFileURL('index.html').href);
 return p;
}
test('Transfert Oral · date différente refusée, planning compatible et note conservée',async t=>{
 const p=await open(t);
 await p.evaluate(()=>{
  setupOralDatabase();
  const o=DB.oralConfig;
  Object.assign(o.general,{date:'2027-06-11',start:'08:00',end:'16:00'});
  o.students=[{id:'a',nom:'TEST',prenom:'Camille',classe:'3A',noteOral:14}];
  o.teachers=['UN','DEUX'].map(nom=>({id:nom,nom,prenom:'Lou',salle:'101',jury:'1'}));
  o.distribution={'1':[{startTime:'08:30',endTime:'08:45',students:o.students}]};
  OralReview.go(7);
  const c=OralReview.active();
  c.days[0].date=c.slots[0].date='2027-06-12';OralReview.refresh();
 });
 await p.click('[data-a="bridge"]');
 assert.match(await p.innerText('#atelier'),/date diffère/);
 await p.evaluate(()=>{
  const c=OralReview.active();
  c.days[0].date=c.slots[0].date='2027-06-11';
  c.slots[0].start='09:00';c.slots[0].end='09:15';OralReview.refresh();
 });
 await p.click('[data-a="bridge"]');
 const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#atelier dialog[open] footer .primary')]);
 assert.equal(await dl.failure(),null);
 assert.deepEqual(await p.evaluate(()=>[DB.oralConfig.students[0].noteOral,DB.oralConfig.distribution['1'][0].startTime]),[14,'09:00']);
});
test('Import avec année explicite et deux ordres d’homonymes',async t=>{
 const p=await open(t);
 const result=await p.evaluate(()=>{
  DB.edt={};DB.exams[0].date='2027-06-11';
  processEdtData([{Professeur:'TEST Lou',Date:'vendredi 11/06/2026 à 08h30',Durée:'1h00'}],'edt_cancelled');
  const course=DB.edt.cancelled[0];
  const rows=['1','2'].map(id=>({id,nom:'TEST',prenom:'Lou',classe:'3'+id}));
  const order=[rows,[...rows].reverse()].map(list=>{
   DB=normalizeDB(JSON.parse(JSON.stringify({...DB,students:list})));
   setupOralDatabase();DB.oralConfig.distribution={};
   list.forEach(t=>{DB.oralConfig.distribution['J'+t.id]=[{students:[t],startTime:'10:00',endTime:'10:15'}]});
   return rows.map(t=>getStudentOralAssignment(t).juryName);
  });
  return [course.start.getFullYear(),course.start.getHours(),order];
 });
 assert.deepEqual(result,[2026,8,[['J1','J2'],['J1','J2']]]);
});
