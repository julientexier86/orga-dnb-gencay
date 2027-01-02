// Adaptateur synchrone. Les éditions lisent une copie et ne valident aucun transfert.
window.OralModeles=(()=>{
 'use strict';
 const groups=[
  ['Organisation',[[40,'Planning par jury'],[51,'Composition des jurys'],[55,'Parcours et sujets'],[58,'Rotation des jurys'],[59,'Seconds membres']]],
  ['Convocations',[[52,'Candidats'],[53,'Pochettes par classe · A3'],[54,'Examinateurs avec planning'],[56,'Lettre simple'],[57,'Émargement du retrait']]],
  ['Jour J',[[42,'Liste chronologique'],[43,'Affichage par salle'],[44,'Pochettes de jury · A3'],[45,'Émargement par jury'],[46,'Bordereaux de notation']]],
  ['Évaluation',[[41,'Grille vierge'],[47,'Fiches préremplies'],[48,'Procès-verbal des résultats'],[49,'Harmonisation'],[50,'Statistiques']]]
 ];
 const titles=new Map(groups.flatMap(g=>g[1]));
 const excel=[[61,'Matrice de saisie'],[62,'Candidats'],[63,'Répartition'],[64,'Résultats']];
 const global=n=>[41,48,49,50,52,61,62,64].includes(n);
 const grades=n=>[48,49,50,64].includes(n);
 const min=t=>Number(t.slice(0,2))*60+Number(t.slice(3,5));
 const clone=x=>JSON.parse(JSON.stringify(x));
 function rotation(s,o,day,people){
  const c=o.juryClasse={pp:{},salles:{},complementaires:[],cours:[],choix:{}};
  const jurys=Object.create(null);
  for(const j of s.juries){
   const key=j.classe||j.id;
   const slots=s.slots.filter(p=>p.date===day.date&&p.jury===j.id);
   if(j.complement){
    const t=people.get(j.members[0]);
    c.complementaires.push({nom:j.id,president:j.members[0],membre:j.members[1],salle:j.room,debut:t?.startTime||day.start,fin:t?.endTime||day.end});
    continue;
   }
   c.pp[key]=slots[0]?.members[0]??j.members[0];c.salles[key]=j.room;
   const ranges=(j.rotation||[]).filter(r=>r.date===day.date);
   const lines=jurys[key]=[];
   for(const r of ranges){
    const matches=slots.filter(p=>p.start>=r.start&&p.start<r.end);
    if(matches.some(p=>p.members[1]!==r.id)){
     for(const p of matches){
      const actual=people.get(p.members[1]);
      lines.push({debut:min(p.start),fin:min(p.end),membre:actual?{id:actual.id,nom:OralJuryPP.libelleProf(actual)}:null,passages:1});
     }
     continue;
    }
    const t=people.get(r.id);
    lines.push({debut:min(r.start),fin:min(r.end),membre:t?{id:t.id,nom:OralJuryPP.libelleProf(t)}:null,passages:matches.length,sansPassage:!matches.length});
   }
   for(const p of slots){
    if(ranges.some(r=>p.start>=r.start&&p.start<r.end))continue;
    const t=people.get(p.members[1]);
    lines.push({debut:min(p.start),fin:min(p.end),membre:t?{id:t.id,nom:OralJuryPP.libelleProf(t)}:null,passages:1});
   }
   lines.sort((a,b)=>a.debut-b.debut);
  }
  o.rotationEdition={jurys,alertes:[],aPourvoir:0};
 }
 function prepare(s,day,n,exercise,base){
  const config=exercise?{schoolName:'Collège fictif',city:'Ville de démonstration',academie:'Exercice',examType:'CUSTOM'}:clone(DB.config);
  config.schoolName=s.heading||config.schoolName;
  if(s.sign)config.director={...config.director,name:s.sign};
  const original=exercise?{}:DB.oralConfig||{};
  const sameDay=!exercise&&s.days.length===1&&day.date===original.general?.date;
  const compare=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const roster=x=>x.students.map(t=>[t.id,t.nom,t.prenom,t.classe]).sort();
  const schedule=x=>x.slots.map(p=>[p.jury,p.start,p.end,p.ids]).sort();
  const linked=sameDay&&base&&compare(roster(s),roster(base))&&compare(schedule(s),schedule(base));
  const unchanged=sameDay&&!s.profile&&['students','teachers','juries','slots','classMode','days','name'].every(k=>JSON.stringify(s[k])===JSON.stringify(base?.[k]));
  if(!sameDay||s.profile||s.name!==base?.name){
   config.year=day.date?.slice(0,4)||config.year;
   config.examType='CUSTOM';config.customExamName=s.name;
  }
  if(unchanged||(grades(n)&&linked))return {config,oralConfig:clone(original),students:clone(DB.students||[]),teachers:clone(DB.teachers||[])};
  if(grades(n))throw Error('Les notes sont liées au planning classique. Vérifier le transfert et la saisie des notes avant d’éditer les résultats.');
  const stage=s.profile==='stage'||(!s.profile&&/oral de stage/i.test(s.name));
  const o={editionStage:stage,general:{name:s.name,date:day.date,start:day.start,end:day.end},pauses:day.pauses||[],
   distribution:Object.create(null),modeJury:s.classMode?'classe':'fixe',teachers:[],students:[],
   grille:original.grille,profConvocParams:original.profConvocParams,simpleConvocParams:original.simpleConvocParams,
   themes:original.themes,languages:original.languages};
  const pupils=new Map(s.students.map(t=>[t.id,{...t,prenom:t.prenom||'',langue:t.langue||'',parcours:t.parcours||'Non précisé',sexe:t.sexe||'?'}]));
  const people=new Map(s.teachers.map(t=>[t.id,{...t,prenom:t.prenom||''}]));
  const slots=s.slots.filter(p=>global(n)||p.date===day.date).sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start));
  const planned=new Set(slots.flatMap(p=>p.ids));
  o.students=[...pupils.values()].filter(t=>n!==53||planned.has(t.id));
  for(const j of s.juries){
   const list=slots.filter(p=>p.jury===j.id);
   const key=s.classMode&&!j.complement?j.classe||j.id:j.id.replace(/^jury[- ]+(?=\d+$)/i,'');
   if(['constructor','prototype','__proto__'].includes(key)||Object.hasOwn(o.distribution,key))throw Error('Vérifier les identifiants des jurys.');
   const rows=list.map(p=>{
    const students=p.ids.map(id=>pupils.get(id));
    if(!students.length||students.some(x=>!x))throw Error('Candidat absent de la liste. Vérifier le planning.');
    return {startTime:p.start,endTime:p.end,students,type:students.length>1?'group':'indiv',theme:students[0].parcours||'Général',
      sujet:[...new Set(students.map(t=>t.sujet).filter(Boolean))].join(' / '),langue:students[0].langue||null};
   });
   if(rows.length)o.distribution[key]=rows;
   if(n===63)rows.forEach((row,i)=>{row.membresEdition=list[i].members.map(id=>people.get(id)).filter(Boolean).map(t=>t.nom.toUpperCase()+' '+t.prenom).join(' / ');});
   if(!list.length&&slots.length&&[54,56,57].includes(n))continue;
   const ids=list.length?[...new Set(list.flatMap(p=>p.members))]:j.members;
   for(const id of ids){
    const t=people.get(id);
    if(!t)continue;
    if(s.classMode&&!j.complement&&![54,56,57,63].includes(n)&&!(list.length?list.some(p=>p.members[0]===id):j.members.includes(id)))continue;
    if(n===54&&!list.length)continue;
    const teacher={...t,jury:key,salle:j.room,isReserve:false};
    if(n===54){
     teacher.passagesEdition=rows.filter((r,i)=>list[i].members.includes(id));
     const peers=new Set(list.filter(p=>p.members.includes(id)).flatMap(p=>p.members));
     teacher.colleguesEdition=[...peers].filter(k=>k!==id).map(k=>people.get(k)).filter(Boolean).map(u=>u.nom.toUpperCase()+' '+u.prenom);
    }
    o.teachers.push(teacher);
   }
  }
  if(!exercise&&[54,56,57].includes(n)){
   const active=new Set(o.teachers.map(t=>t.id));
   for(const t of original.teachers||[]){
    if(t.isReserve&&people.has(String(t.id))&&!active.has(String(t.id)))o.teachers.push({...people.get(String(t.id)),jury:'',isReserve:true});
   }
  }
  if(s.classMode)rotation(s,o,day,people);
  if(s.slots.some(p=>p.date===day.date&&!s.juries.some(j=>j.id===p.jury)))throw Error('Un passage est sans jury. Vérifier le planning.');
  if(stage&&!o.simpleConvocParams)o.simpleConvocParams={body:DEFAULT_SIMPLE_CONVOC_BODY.replace("l'épreuve orale du diplôme national du brevet","l'oral de stage")};
  return clone({config,oralConfig:o,students:o.students,teachers:[...people.values()]});
 }
 function produce(n,s,day,exercise,base,opts={}){
  if(!day&&!global(n))throw Error('Choisir une journée dans Sessions.');
  const db=prepare(s,day||{},n,exercise,base);
  const old=DB,alias=window.oralConfig;
  try{
   window.Controle?.beginEdition();
   DB=db;setupOralDatabase();
   const o=db.oralConfig;
   if([61,62,64].includes(n)&&!o.students.length)throw Error('Aucun candidat à exporter.');
   if(!global(n)&&![51,56,57,58,59].includes(n)&&!Object.values(o.distribution).some(a=>a.length))throw Error('Aucun passage pour cette journée.');
   if([51,54,56,57].includes(n)&&!o.teachers.some(t=>t.jury||t.isReserve))throw Error('Aucun examinateur affecté.');
   if([58,59].includes(n)&&!s.classMode)throw Error('Cette édition est réservée aux jurys par classe.');
   if(n===59&&!Object.values(oralRotation().jurys).some(a=>a.some(t=>t.membre&&!t.sansPassage))&&!jppComplementaires().length)throw Error('Aucun second membre pour cette journée.');
   const simple=o.simpleConvocParams||{};
   const generate={
    40:exportOralPlannings,41:exportGrillePDF,42:exportOralDisplayGlobal,43:exportOralDisplayByRoom,
    44:exportOralJuryPochettes,45:()=>exportOralSignLists(opts.parcours,opts.sujet),46:exportOralNotationSheets,
    47:exportPrefilledEvalSheets,48:exportOralResultsPDF,49:exportOralHarmonisationPDF,50:exportOralDataVizPDF,
    51:exportOralJurysPDF,53:exportOralPochettesEleves,54:()=>exportOralConvocProfs(o.profConvocParams),
    55:()=>exportOralParcoursJury(opts.sujet),56:()=>exportOralSimpleConvocs({body:simple.body||DEFAULT_SIMPLE_CONVOC_BODY,politesse:simple.politesse||DEFAULT_SIMPLE_CONVOC_POLITESSE}),
    57:exportOralConvocSignSheet,58:exportOralRotationPDF,59:exportOralSecondsMembresPDF,
    61:exportOralDataEntryTemplate,62:exportOralStudentsData,63:exportOralDistributionExcel,64:exportOralResultsExcel
   }[n];
   if(!generate)throw Error('Édition inconnue.');
   if(n>=61)return generate();
   if(opts.word)return PDF_CHARTE.produire(generate,true);
   const pdf=PDF_CHARTE.produire(generate);
   if(s.days.length>1&&!global(n))pdf.nom=pdf.nom.replace(/\.pdf$/i,'_'+day.date+'.pdf');
   return pdf;
  }finally{DB=old;window.oralConfig=alias;window.Controle?.endEdition();}
 }
 return {groups,titles,excel,global,grades,produce};
})();
