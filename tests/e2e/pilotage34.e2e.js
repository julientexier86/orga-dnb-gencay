const test=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs');
const out=process.env.PROOFS;
let browser;
test.before(async()=>{browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{});});
test.after(async()=>browser.close());
async function setup(t){
 const p=await browser.newPage({viewport:{width:1280,height:840}});
 p.setDefaultTimeout(6500);
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 t.after(async()=>{await p.close();assert.deepEqual(errors,[]);});
 await p.goto(pathToFileURL('index.html').href);
 await p.evaluate(()=>{
  DB.config.schoolName='TEST';DB.config.director.name='DIRECTION';DB.config.year='2027';
  DB.students=[{id:'a',nom:'ELEVE',prenom:'Test',classe:'3A'}];
  DB.rooms=[{id:'r',nom:'101',capacite:30,capacity:30,nbSurv:1,isTT:false}];
  DB.distribution={'101':DB.students};DB.teachers=[{id:'p',nom:'MARTIN',prenom:'Lou'}];
  DB.exams=[{name:'Mathématiques',date:'2027-06-11',time:'08:00',durStd:120,durTT:160,slots:{std:[],tt:[]}}];
  DB.planning={'0_101_std_0_0':'MARTIN Lou'};renderDashboard();autoSave();
 });
 return p;
}
const cmd=(p,id)=>p.click('#controle34 [data-control="'+id+'"]');
const download=async(p,fn,name)=>{
 const [d]=await Promise.all([p.waitForEvent('download'),fn()]);
 if(out)await d.saveAs(out+'/'+name);
 return d;
};
test('Identités, réserve et migration après renommage, réimport et inversion',async t=>{
 const p=await setup(t);
 assert.deepEqual(await p.evaluate(()=>{
  DB.planningReserve={'0_reserve_0':'MARTIN Lou'};Identites.sync();
  DB.teachers[0].nom='RENOM';DB.teachers.unshift({id:'q',nom:'MARTIN',prenom:'Lou'});
  DB=normalizeDB(JSON.parse(JSON.stringify(DB)));Identites.sync();
  return [DB.planning['0_101_std_0_0'],DB.planningReserve['0_reserve_0'],DB.serviceIds.planning['0_101_std_0_0'].id];
 }),['RENOM Lou','RENOM Lou','p']);
 await p.evaluate(()=>{
  delete DB.serviceIds;DB.teachers[1].nom='MARTIN';DB.planningReserve={};DB.planning['0_101_std_0_0']='MARTIN Lou';
  cleanupPlanningAssignments();Controle.open('edt');
 });
 await p.selectOption('[data-person="s0"]','1');await cmd(p,'apply');
 assert.equal(await p.evaluate(()=>DB.serviceIds.planning['0_101_std_0_0'].id),'p');
});
test('EDT, changement explicite d’année et identité',async t=>{
 const p=await setup(t);
 await p.evaluate(()=>{
  DB.edt={cancelled:[{profName:'INCONNU',start:new Date(2026,5,11,8),end:new Date(2026,5,11,9)}],maintained:[]};
  Controle.open('edt');
 });
 await p.selectOption('[data-person="e0"]','0');await cmd(p,'apply');
 await cmd(p,'shift');await cmd(p,'yes');
 assert.deepEqual(await p.evaluate(()=>[DB.edt.cancelled[0].profId,getTeacherHoursData()[0].minutesDue]),['p',60]);
});
test('Validation, fichier figé, rechargement et déverrouillage',async t=>{
 const p=await setup(t);
 await p.evaluate(()=>Controle.open());
 await cmd(p,'lock');
 const d=await download(p,()=>cmd(p,'yes'),'validation.data');
 const raw=JSON.parse(fs.readFileSync(await d.path(),'utf8'));
 assert.ok(raw.pilotage34.validation);
 await p.keyboard.press('Escape');
 assert.equal(await p.isVisible('#controle34'),true);
 await p.reload();await p.click('#restore-current-project');await p.click('#sc-ok');
 await cmd(p,'unlock');await cmd(p,'yes');
 assert.equal(await p.evaluate(()=>Controle.locked()),false);
 assert.equal(await p.evaluate(()=>DB.students.length),1);
});
test('Notes, filigrane, caducité et journal',async t=>{
 const p=await setup(t);
 await p.evaluate(()=>{
  DB.students[0].grades={fr:0,math:'ABS',hg:'DISP',oral:10,genAvg:15};
  renderSimulation();Controle.open();
 });
 await cmd(p,'draft');await cmd(p,'close');
 const pdf=await download(p,()=>p.evaluate(()=>exportRelevesNotes('class','all')),'notes.pdf');
 assert.match(pdf.suggestedFilename(),/BROUILLON/);
 await download(p,()=>p.evaluate(()=>exportSimulationXLSX()),'simulation.xlsx');
 await download(p,()=>p.evaluate(()=>exportAllGradesExcel()),'notes.xlsx');
 await p.evaluate(()=>{DB.exams[0].time='09:00';autoSave();Controle.open('files');});
 assert.match(await p.innerText('#controle34'),/À revérifier/);
 await cmd(p,'history');
 assert.match(await p.innerText('#controle34'),/09:00/);
});
test('Oral, stratégie bloquée, contraintes, session à plusieurs dates et notes préservées',async t=>{
 const p=await setup(t);
 await p.evaluate(()=>{
  setupOralDatabase();DB.oralConfig.general.date='2027-06-11';
  DB.oralConfig.students=[{...DB.students[0],tt:true,noteOral:14}];
  DB.oralConfig.teachers=[{...DB.teachers[0],jury:'1',salle:'101'}];
  DB.oralConfig.distribution={'1':[{startTime:'08:00',endTime:'08:15',students:DB.oralConfig.students}]};
  OralReview.go(4);
 });
 await p.click('[data-a="simulate"]');
 assert.match(await p.innerText('#atelier'),/Confirmer les durées/);
 assert.deepEqual(await p.evaluate(()=>{
  const v=OralReview.active();v.students[0].ttReview=false;
  v.teachers[0].max=1;v.days.push({...v.days[0],date:'2027-06-12'});
  v.juries[0].room='102';OralReview.go(7);
  const dif=OralReview.differences(v);
  return [dif.includes('dates et pauses'),dif.includes('salles'),dif.includes('contraintes des examinateurs')];
 }),[true,true,true]);
 await p.click('[data-a="bridge"]');
 assert.match(await p.innerText('#atelier'),/une seule journée/);
 assert.equal(await p.evaluate(()=>DB.oralConfig.students[0].noteOral),14);
});
test('Filigrane Word modifiable et PDF Oral',async t=>{
 const p=await setup(t);
 await p.evaluate(()=>Controle.open());await cmd(p,'draft');await cmd(p,'close');
 await p.click('#atelier-open');await p.click('[data-a="demo"]');await p.click('[data-a="tab"][data-i="7"]');
 await p.click('[data-a="model"][data-i="52"]');
 await download(p,()=>p.click('[data-a="editable"]'),'oral.docx');
 await download(p,()=>p.click('[data-a="pdf"]'),'oral.pdf');
 await p.click('[data-a="model"][data-i="44"]');
 await download(p,()=>p.click('[data-a="original"]'),'pochette.pdf');
 await download(p,()=>p.click('[data-a="editable"]'),'pochette.docx');
});
test('L’export classique depuis une copie ne sauvegarde jamais sa base de rendu',async t=>{
 const p=await setup(t);
 await p.evaluate(()=>{
  setupOralDatabase();DB.oralConfig.general.date='2027-06-11';DB.oralConfig.students=[{...DB.students[0],noteOral:14}];
  DB.oralConfig.teachers=[{...DB.teachers[0],jury:'1',salle:'101'}];
  DB.oralConfig.distribution={'1':[{startTime:'08:00',endTime:'08:15',students:DB.oralConfig.students}]};
  OralReview.go(7);OralReview.saveProject();autoSave();
 });
 await download(p,()=>p.evaluate(()=>document.querySelector('[data-a="xmodel"][data-i="62"]').click()),'candidats.xlsx');
 assert.deepEqual(await p.evaluate(()=>{
  const copy=JSON.parse(localStorage.DNB_Manager_Current);
  return [copy.exams.length,copy.oralStudio.sessions.length,copy.oralConfig.students[0].noteOral,copy.pilotage34.files[0].title.endsWith('xlsx')];
 }),[1,1,14,true]);
});
test('Lignes orphelines conservées, session vide ou sans date non validable',async t=>{
 const p=await setup(t);
 assert.deepEqual(await p.evaluate(()=>{
  DB.exams[0].date='';const bad=getDashboardStatus().readyErrors>0;
  DB.exams=[];cleanupPlanningAssignments();
  return [bad,!!DB.planning['0_101_std_0_0'],Identites.sync().length,getDashboardStatus().readyErrors>0];
 }),[true,true,1,true]);
});
test('Validation avec documents, changement détecté et archive interne',async t=>{
 const p=await setup(t);
 const make=()=>download(p,()=>p.evaluate(()=>exportPlanningSummaryPDF()),'planning.pdf');
 await make();
 await p.evaluate(()=>{DB.exams[0].time='09:15';autoSave();Controle.open();});
 await cmd(p,'lock');
 assert.match(await p.innerText('#controle34'),/Régénérer/);
 await cmd(p,'close');await make();
 await p.evaluate(()=>Controle.open());
 await cmd(p,'lock');await download(p,()=>cmd(p,'yes'),'session.data');
 const zip=await download(p,()=>cmd(p,'bundle'),'archive.zip');
 const data=fs.readFileSync(await zip.path()).toString('base64');
 assert.equal(await p.evaluate(v=>XLSX.CFB.read(v,{type:'base64'}).FullPaths.filter(k=>/\.(pdf|data)$/i.test(k)).length,data),2);
});
