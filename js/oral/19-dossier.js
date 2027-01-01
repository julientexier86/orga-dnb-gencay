// Une liaison explicite par session. Les autorisations ne sont jamais exportées.
(function(root){
 'use strict';
 const fileName=id=>'oral-'+id+'.json';
 const historyName='Historique-Oral';
 async function read(dir,name){
  try{return await (await (await dir.getFileHandle(name)).getFile()).text();}
  catch(e){if(e.name==='NotFoundError')return null;throw e;}
 }
 async function write(dir,name,text,before){
  const handle=await dir.getFileHandle(name,{create:true});
  const stream=await handle.createWritable({mode:'exclusive'});
  try{
   if((await handle.getFile()).size!==0||before!==null){
    if(await read(dir,name)!==before)throw Error('Changement détecté pendant la sauvegarde.');
   }
   await stream.write(text);await stream.close();
  }catch(e){try{await stream.abort();}catch{}throw e;}
 }
 const decode=text=>{
  const data=JSON.parse(text);
  if(data.kind!=='orga-oral-3'||!data.session||!Array.isArray(data.session.students)||!Array.isArray(data.session.slots)||!Array.isArray(data.session.teachers))throw Error('Fichier de session non reconnu.');
  return data;
 };
 function create(status){
  let folder=null,queue=Promise.resolve(),pending=0,generation=0;
  const links=new Map();
  async function connect(dir){
   const current=++generation;await queue;if(current!==generation)return;links.clear();folder=dir;status('Dossier ouvert. Choisir les sessions à enregistrer.');
  }
  async function list(){
   const out=[];
   for(const dir of [folder,await folder.getDirectoryHandle(historyName).catch(()=>null)]){
    if(!dir)continue;
    for await(const entry of dir.values()){
     if(entry.kind!=='file'||!/^oral-[\w-]+\.json$/.test(entry.name))continue;
     try{
      const data=decode(await (await entry.getFile()).text());
      out.push({dir,filename:entry.name,title:data.session.name,when:data.when,history:dir!==folder});
     }catch{ /* laisser intacts les fichiers non reconnus */ }
    }
   }
   return out.sort((a,b)=>String(b.when).localeCompare(String(a.when)));
  }
  function save(session){
   const id=session.storageId,link=links.get(id);
   if(!link||link.blocked)return queue;
   const body=JSON.stringify(session);
   pending++;status('Enregistrement en cours…');
   queue=queue.then(async()=>{
    if(link.blocked||links.get(id)!==link)return;
    const name=fileName(id),dir=link.dir;
    const old=await read(dir,name);
    if(old!==link.last)throw Error('Conflit de versions. Le fichier du dossier a changé. Aucun écrasement.');
    if(body!==link.body){
     if(old!==null){
      const hist=await dir.getDirectoryHandle(historyName,{create:true});
      await write(hist,'oral-'+id+'-'+Date.now()+'-'+crypto.randomUUID()+'.json',old,null);
     }
     const text=JSON.stringify({kind:'orga-oral-3',when:new Date().toISOString(),session:JSON.parse(body)});
     await write(dir,name,text,old);link.last=text;link.body=body;
    }
    status('Session enregistrée à '+new Date().toLocaleTimeString('fr-FR')+' · '+dir.name);
   }).catch(e=>{link.blocked=true;status('Sauvegarde suspendue. '+e.message+' Exporter le projet ou enregistrer une nouvelle copie.');}).finally(()=>pending--);
   return queue;
  }
  async function bind(session){
   const current=generation;
   await queue;
   if(current!==generation||!folder)return;
   const id=session.storageId;
   if(!/^[a-zA-Z0-9_-]+$/.test(id))throw Error('Identifiant de session invalide.');
   const old=await read(folder,fileName(id));
   if(current!==generation)return;
   if(old!==null&&JSON.stringify(decode(old).session)!==JSON.stringify(session))throw Error('Une version différente existe. Ouvrir la version du dossier ou créer une copie.');
   links.set(id,{dir:folder,last:old,body:old===null?null:JSON.stringify(session)});
   await save(session);
  }
  return {connect,bind,list,save,disconnect:()=>{generation++;links.clear();folder=null;},busy:()=>pending>0,
   state:id=>links.get(id)?.blocked?'blocked':links.has(id)?'active':'off',
   folder:()=>folder?(folder.name||'Dossier local'):null,stop:id=>links.delete(id),
   restore:async row=>decode(await read(row.dir,row.filename)).session};
 }
 const api={create,decode};
 if(typeof module!=='undefined')module.exports=api;else root.OralFolder=api;
})(globalThis);
