const test=require('node:test'), assert=require('node:assert/strict');
const {create}=require('../js/oral/19-dossier');
function folder(){
 const files=new Map(),folders=new Map();
 return {name:'Fictif',files,async getDirectoryHandle(k,o){
  if(!folders.has(k)){if(!o?.create)throw Error();folders.set(k,folder());}return folders.get(k);
 },async *values(){for(const k of files.keys())yield this.getFileHandle(k);},
 async getFileHandle(k,o){
  if(!files.has(k)){if(!o?.create)throw Object.assign(Error(),{name:'NotFoundError'});files.set(k,'');}
  return {name:k,kind:'file',getFile:async()=>({size:files.get(k).length,text:async()=>files.get(k)}),
   createWritable:async()=>{let value;return {write:async v=>{value=v;},close:async()=>files.set(k,value),abort:async()=>{}};}};
 }};
}
const session={storageId:'s1',name:'A',students:[],slots:[],teachers:[]};
test('Dossier · historique, conflit entre deux postes, aucun écrasement',async()=>{
 const dir=folder(),a=create(()=>{}),b=create(()=>{});
 await a.connect(dir);await b.connect(dir);await a.bind(session);await b.bind(session);
 await a.save({...session,name:'B'});await b.save({...session,name:'C'});
 assert.equal(b.state('s1'),'blocked');
 const rows=await a.list();assert.equal(rows.length,2);
 assert.equal((await a.restore(rows.find(v=>v.history))).name,'A');
 assert.equal((await a.restore(rows.find(v=>!v.history))).name,'B');
 await assert.rejects(b.bind(session));
});
test('Dossier · perte d’accès et écritures rapprochées', async()=>{
 const dir=folder(),a=create(()=>{});await a.connect(dir);await a.bind(session);
 await Promise.all(['B','C','D'].map(name=>a.save({...session,name})));
 assert.equal(JSON.parse(dir.files.get('oral-s1.json')).session.name,'D');
 dir.getFileHandle=async()=>{throw Error('Permission retirée');};await a.save(session);
 assert.equal(a.state('s1'),'blocked');assert.equal(a.busy(),false);
});
