// Copies locales séparées des fichiers de projet et des paramètres synchronisés.
window.Memoire35=(()=>{
 'use strict';
 const pref='DNB_conservation35',enabled=()=>localStorage.getItem(pref)==='oui';
 const set=v=>localStorage.setItem(pref,v?'oui':'non');
 let link,previous='',last=0,queue=Promise.resolve(),failure='';
 const warn=e=>{failure='Copie locale indisponible · '+e.message;showToast(failure,'warning');};
 function open(){
  if(!link)link=new Promise((resolve,reject)=>{
   const r=indexedDB.open('OrgaExam35',1);
   r.onupgradeneeded=()=>['versions','pieces'].forEach(k=>r.result.createObjectStore(k,{keyPath:'key'}));
   r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  });
  return link;
 }
 async function request(store,op,arg){
  const tx=(await open()).transaction(store,op.startsWith('get')?'readonly':'readwrite');
  const r=tx.objectStore(store)[op](...(arg===undefined?[]:[arg]));
  return new Promise((ok,ko)=>{tx.oncomplete=()=>ok(r.result);tx.onabort=()=>ko(tx.error||Error('Écriture annulée'));});
 }
 const list=async()=> (await request('versions','getAll')).sort((a,b)=>b.at-a.at);
 const remove=key=>request('versions','delete',key);
 const hash=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(data)))).join('.');
 function validate(data){
  const d=JSON.parse(data);
  if(!d?.config||typeof d.config!=='object'||Array.isArray(d.config)||!['students','rooms','teachers','exams'].every(k=>Array.isArray(d[k])&&d[k].every(x=>x&&typeof x==='object'))||
   !d.distribution||!Object.values(d.distribution).every(Array.isArray)||!d.planning||typeof d.planning!=='object')throw Error('Copie incomplète. Session conservée.');
  for(const s of d.oralStudio?.sessions||[])OralPlan.stats(s);
  return normalizeDB(d);
 }
 async function read(v){
  if(!v||await hash(v.data)!==v.sum)throw Error('Copie altérée. Session conservée.');
  return validate(v.data);
 }
 async function save(label,type='Manuel',data=JSON.stringify(DB),metrics=Services35.metrics()){
  validate(data);
  const v={at:Date.now(),key:crypto.randomUUID(),label,type,metrics,data,sum:await hash(data)};
  await request('versions','put',v);
  if(type==='Auto')for(const old of (await list()).filter(x=>x.type==='Auto').slice(12))await remove(old.key);
  return v;
 }
 function auto(data){
  if(!enabled()||previous===data||OralReview.isExercise()||Date.now()-last<60000)return;
  last=Date.now();previous=data;
  try{
   const metrics=Services35.metrics();
   queue=queue.then(()=>save('Reprise automatique','Auto',data,metrics)).catch(warn);
  }catch(e){warn(e);}
 }
 function retain(key,blob,title){
  if(!enabled())return;
  queue=queue.then(async()=>{
   await request('pieces','put',{key,blob,title,at:Date.now()});
   const all=await request('pieces','getAll');
   for(const v of all.sort((a,b)=>b.at-a.at).slice(100))await request('pieces','delete',v.key);
  }).catch(warn);
 }
 async function hydrate(){
  if(!enabled())return;
  const owner=DB;await queue;
  for(const f of Controle.ledger()){
   if(!f.key||f.provisional||Controle.documents().has(f.title))continue;
   const hit=await request('pieces','get',f.key);
   if(owner!==DB)return;
   if(hit?.title===f.title&&DB.pilotage34.files.some(v=>v.key===hit.key))Controle.documents().set(f.title,hit.blob);
  }
 }
 async function clear(){
  set(false);await queue;
  for(const k of ['versions','pieces'])await request(k,'clear');
  previous='';last=0;failure='';
 }
 async function replace(data){
  if(Controle.locked()||OralReview.isExercise()||awaitingChoice||document.querySelector('#atelier').open)throw Error('Revenir au projet actif déverrouillé.');
  const next=validate(data),before=JSON.stringify(DB);
  await save('Avant changement de session','Retour',before);
  const serialized=JSON.stringify(next);
  if(JSON.stringify(DB)!==before||!replaceCurrentProject(serialized))throw Error('Projet modifié ou espace insuffisant. Changement annulé.');
  // Basculer la base avant toute nouvelle tâche d’enregistrement différé.
  DB=next;
  document.getElementById('desk35').close();
  acceptProjectChoice();refreshRestoredProject();renderDashboard();
  await hydrate();
 }
 function year(year){
  if(!Number.isInteger(year)||year<1900||year>2200||year===+DB.config.year)throw Error('Vérifier l’année cible.');
  const n=structuredClone(DB_DEFAULTS);
  for(const k of ['schoolName','academie','examType','customExamName','nbSurv','scienceSubjects','logo','labels','regleSalles'])
   if(DB.config[k]!=null)n.config[k]=structuredClone(DB.config[k]);
  n.config.year=String(year);
  n.rooms=DB.rooms.map(r=>Object.fromEntries(['id','nom','capacite','capacity','isTT','nbSurv','isSolo','isSpecial'].filter(k=>k in r).map(k=>[k,r[k]])));
  n.exams=DB.exams.map(e=>({name:e.name,date:'',time:e.time,timeTT:e.timeTT,durStd:e.durStd,durTT:e.durTT,slots:{std:[],tt:[]}}));
  n.direction35={rate:DB.direction35?.rate||0};return JSON.stringify(n);
 }
 window.addEventListener('load',async()=>{
  try{
   if(!awaitingChoice){await hydrate();window.Controle?.refresh35?.();}
  }catch(e){warn(e);}
 });
 return {auto,save,list,read,validate,remove,enabled,set,clear,retain,hydrate,replace,year,error:()=>failure};
})();
