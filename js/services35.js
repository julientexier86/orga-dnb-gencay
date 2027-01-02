window.Services35=(()=>{
 'use strict';
 const name=t=>[t.nom,t.prenom].filter(Boolean).join(' ');
 const config=()=>DB.direction35??={};
 const num=x=>Math.round(x*100)/100;
 const day=d=>new Date(d+'T00:00:00').getTime();
 const oral=()=>OralReview.active()||(DB.oralConfig&&Object.keys(DB.oralConfig.distribution||{}).length?OralReview.classicSnapshot():null);
 const overlap=(a,b)=>a.date===b.date&&a.start<b.end&&a.end>b.start;
 function roster(){
  const s=oral(),rows=[];
  for(const staff of [false,true]){
   const group=staff?'teachers':'students',base=DB[group],people=s?.[group]||[];
   const assigned=new Set(staff?s?.slots.flatMap(x=>x.members):[]);
   const pool=people.filter(a=>!(staff&&s.classicCopy&&!assigned.has(a.id)&&base.some(w=>String(w.id)===a.id&&oralNomCle(w)===oralNomCle(a))&&
     base.filter(w=>oralNomCle(w)===oralNomCle(a)).length===1&&people.filter(b=>assigned.has(b.id)&&oralNomCle(b)===oralNomCle(a)).length===1&&
     DB.oralConfig?.teachers?.filter(w=>oralNomCle(w)===oralNomCle(a)).length===1));
   const local=base.map(t=>({t,staff,w:t,slots:[],id:group+':'+t.id,label:name(t)}));
   for(const a of pool){
    const same=local.filter(r=>r.w&&oralNomCle(a)!=='|'&&oralNomCle(r.t)===oralNomCle(a));
    const collision=base.some(w=>String(w.id)===String(a.id)&&oralNomCle(w)!==oralNomCle(a));
    const exact=same.filter(r=>String(r.t.id)===String(a.id));
    const match=exact.length===1?exact[0]:same.length===1&&pool.filter(p=>oralNomCle(p)===oralNomCle(a)).length===1?same[0]:null;
    const incompatible=!staff&&match?.w.classe&&a.classe&&match.w.classe!==a.classe;
    if(match&&!match.a&&!collision&&!incompatible)match.a=a;
    else local.push({staff,t:a,a,slots:[],id:group+':oral:'+a.id,label:name(a)});
   }
   for(const r of local){
    if(r.w&&!staff){
     const place=getStudentPlacementDetails(r.w);
     if(place.room)DB.exams.forEach((e,i)=>r.slots.push({date:e.date,...getDashboardExamSlot(e,place.isTT),room:place.roomName,title:e.name,i}));
    }
    if(r.w&&staff)for(const g of ['planning','planningReserve']){
     for(const [k,v] of Object.entries(DB[g]||{})){
      if(!v||normalizePlanningTeacherName(v)!==getTeacherPlanningName(r.w))continue;
      const d=g==='planning'?getPlanningDuty(k):getReserveDuty(k);
      if(d)r.slots.push({g,k,i:d.examIdx,date:d.exam.date,...d.slot,room:d.roomName||'Réserve',title:(d.type==='dict'?'Dictée · ':'')+d.exam.name});
     }
    }
    if(r.a)for(const p of s.slots){
     if(!(staff?p.members:p.ids).includes(r.a.id))continue;
     const j=s.juries.find(x=>x.id===p.jury),timing=OralPlan.timing(s,p);
     r.slots.push({p,date:p.date,start:staff?timing.arrival:p.start,end:staff?timing.finish:p.end,room:j?.room||'',title:'Jury '+p.jury,passage:p.start+'–'+p.end});
    }
    r.slots.sort((x,y)=>(x.date+x.start).localeCompare(y.date+y.start));
    r.label+=(r.t.classe?' · '+r.t.classe:'');
    if(local.some(v=>v!==r&&oralNomCle(v.t)===oralNomCle(r.t)))r.label+=' · '+r.id;
    rows.push(r);
   }
  }
  return rows;
 }
 function finance(rows=roster()){
  const s=oral(),loads=s?OralPlan.stats(s).loads:[],rate=Number(DB.direction35?.rate??s?.rate??0);
  return rows.filter(r=>r.staff).map(r=>{
   const duty=r.slots.filter(v=>!v.p),load=loads.find(x=>x.id===r.a?.id);
   let written=0,covered=0;
   for(const d of duty){
    const a=day(d.date)+timeToMin(d.start)*60000,b=day(d.date)+timeToMin(d.end)*60000;
    written+=timeToMin(d.end)-timeToMin(d.start);
    let cursor=a;
    for(const c of (DB.edt?.cancelled||[]).filter(c=>matchesEdtTeacher(r.w,c)===true).sort((x,y)=>new Date(x.start)-new Date(y.start))){
     const stop=Math.min(b,+new Date(c.end));
     if(stop>cursor){covered+=Math.max(0,stop-Math.max(cursor,+new Date(c.start)))/60000;cursor=stop;}
    }
   }
   const oralMinutes=load?.minutes||0,dir=r.w?.direction||r.a?.direction,excluded=dir||r.w?.noHSE||r.a?.noHSE;
   const hours=excluded?0:num((written-covered)/60+(load?.hours||0));
   return {id:r.id,person:r.label,role:dir?'Direction':excluded?'Hors HSE':'Enseignant',written,oralMinutes,covered:num(covered+(load?.covered||0)),hours,cost:num(rate*hours),total:written+oralMinutes};
  });
 }
 function metrics(){
  const rows=roster(),staff=finance(rows),slots=rows.flatMap(r=>r.slots);
  return [DB.config.year,rows.filter(r=>!r.staff).length,new Set(slots.filter(v=>v.p).map(v=>v.p.jury)).size,staff.filter(t=>t.total).length,new Set(slots.map(v=>v.room).filter(v=>v&&v!=='Réserve')).size,num(staff.reduce((a,t)=>a+t.hours,0)),num(staff.reduce((a,t)=>a+t.cost,0)),slots.map(v=>v.date+' '+v.end).sort().pop()||'—'];
 }
 function signature(id){
  const r=roster().find(t=>t.id===id);if(!r)return '';
  const content=[r.label,r.slots.map(d=>[d.date,d.start,d.end,d.room,d.title,d.passage]),r.staff?finance([r]):[r.a?.tt,r.a?.extra,r.w?.tt,r.w?.labels,r.a?.labels]];
  return JSON.stringify(content).split('').reduce((h,c)=>Math.imul(h^c.charCodeAt(0),16777619)>>>0,2166136261);
 }
 const generators=new Map([
  ['listes_affichage.pdf',()=>exportDisplayPDF()],['feuilles_emargement.pdf',()=>exportSignPDF()],
  ['Convocations_Profs_Oral_Et_Surveillances.pdf',()=>exportConvocationTeachers(true)],
  ['Convocations_Profs_Surveillances.pdf',()=>exportConvocationTeachers(false)],
  ['Emargement_Remise_Convocations_Profs.pdf',()=>exportTeachersReceiptSheet()],
  ['Bilan_HSE_Professeurs.pdf',()=>exportTeacherHoursPDF()],['Tableau_Surveillances_DNB.pdf',()=>exportPlanningSummaryPDF()],
  ['Planning_Surveillances.pdf',()=>exportPlanning()]
 ]);
 function impact(f,changes){
  if(!changes.length)return changes;
  if(f.recipe?.id&&f.recipe.signature===signature(f.recipe.id))return changes.filter(k=>k==='Session');
  if(f.recipe?.model||f.recipe?.id||generators.has(f.title))changes=changes.filter(k=>k!=='Pointages et incidents'&&k!=='Taux RH'||k==='Taux RH'&&f.recipe?.staff);
  if(generators.has(f.title)){
   const combined=f.title.includes('Oral_Et');
   return changes.filter(k=>!['Notes','Résultats officiels'].includes(k)&&(combined||!/(classiques|oraux|Grilles|passages|Journées|Jurys|Horaires et membres|Équipe orale|Aménagements et candidats)/.test(k))&&(!['listes_affichage.pdf','feuilles_emargement.pdf'].includes(f.title)||!['Surveillances','Emploi du temps','Examinateurs'].includes(k)));
  }
  const n=f.recipe?.model;
  if(!n)return changes;
  // Les modèles historiques peuvent inclure des textes libres. Rester prudent en cas de doute.
  return changes.filter(k=>{
   if(['Surveillances','Épreuves et horaires','Répartition','Salles','Emploi du temps'].includes(k))return false;
   if(['Notes','Résultats officiels'].includes(k)&&![48,49,50,64].includes(n))return false;
   if(['Horaires et membres','Jurys et salles','Équipe orale'].includes(k)&&[41,62].includes(n))return false;
   if(k==='Membres des passages'&&[42,43,52,53,55,62].includes(n))return false;
   return true;
  });
 }
 const key=(r,d)=>JSON.stringify([r.id,d.date,d.p?'oral'+DB.oralStudio?.active:d.title,d.start]);
 const entry=(r,d)=>DB.examAttendance?.find(v=>v.examIdx===d.i&&String(v.studentId)===String(r.w.id));
 function status(r,d){
  if(!r.staff&&d.p)return oral()?.attendance?.[r.a.id]||'À pointer';
  return (!r.staff&&entry(r,d)?.status)||DB.direction35?.presence?.[key(r,d)]||'À pointer';
 }
 function mark(r,d,value){
  if(!r.staff&&d.p){
   if(!OralReview.active())throw Error('Enregistrer la session dans l’atelier Oral avant le pointage.');
   (oral().attendance??={})[r.a.id]=value;return;
  }
  const store=config().presence??={};store[key(r,d)]=value;
  if(!r.staff){
   const old=entry(r,d),at=new Date().toISOString();
   if(['Absent','Retard'].includes(value)){
    store[key(r,d)]='À pointer';
    if(old)Object.assign(old,{status:value,updatedAt:at});
    else ensureExamAttendance().unshift({id:crypto.randomUUID(),studentId:String(r.w.id),examIdx:d.i,roomName:d.room,status:value,note:'',updatedAt:at,createdAt:at});
   }else if(old){
    incident(d.date,r.label+' · '+d.title+' · '+old.status+' → '+value+' '+old.note);
    DB.examAttendance=DB.examAttendance.filter(v=>v!==old);
   }
  }
 }
 function incident(date,text){
  ensureExamDayLog().unshift({id:crypto.randomUUID(),createdAt:new Date().toISOString(),type:'Incident',subject:date||'Session',date35:date,note:text});
 }
 function substitute(r,d,t){
  if(!t?.staff||t===r||t.slots.some(v=>overlap(v,d)))throw Error('Conflit de service.');
  if(d.p){
   const s=OralReview.active();
   if(!s||!t.a||d.p.fixed)throw Error('Utiliser l’atelier Oral pour ce passage.');
   const v=structuredClone(s),q=v.slots[s.slots.indexOf(d.p)];
   q.members=q.members.map(id=>id===r.a.id?t.a.id:id);
   const issues=OralPlan.check(v,q);if(issues.length)throw Error(issues.join(' · '));
   d.p.members=q.members;d.p.fixed=true;d.p.lock=true;
   s.events.unshift(d.date+' '+d.start+' · '+r.label+' → '+t.label);
  }else{
   if(!t.w||isTeacherBusyInMaintainedEdt(t.w,DB.exams[d.i],d))throw Error('Vérifier la disponibilité et les cours maintenus.');
   DB[d.g][d.k]=getTeacherPlanningName(t.w);delete DB.serviceIds?.[d.g]?.[d.k];Identites.sync();
  }
  incident(d.date,d.title+' '+d.start+' · '+r.label+' → '+t.label);
 }
 function move(old,next,isOral,date=''){
  next=next.trim();
  if(!old||!next||['__proto__','constructor','prototype'].includes(next)||DB.rooms.some(x=>x.nom===next)||oral()?.juries.some(x=>x.room===next)||Object.hasOwn(DB.distribution,next))throw Error('Indiquer une nouvelle salle libre.');
  if(isOral){
   const s=OralReview.active();if(!s)throw Error('Ouvrir la session dans l’atelier Oral.');
   for(const j of s.juries.filter(j=>j.room===old))j.room=next;
  }else{
   const room=DB.rooms.find(r=>r.nom===old);if(!room)throw Error('Salle introuvable.');
   room.nom=next;
   for(const a of Object.values(DB.config.aeshConvocations?.assignments||{})){
    if(a?.roomName===old)a.roomName=next;
   }
   for(const att of DB.examAttendance||[])if(att.roomName===old)att.roomName=next;
   if(Object.hasOwn(DB.distribution,old)){DB.distribution[next]=DB.distribution[old];delete DB.distribution[old];}
   for(const map of [DB.planning,DB.serviceIds?.planning])for(const k of Object.keys(map||{})){
    const p=parsePlanningKey(k);if(p?.roomName!==old)continue;
    map[[p.examIdx,next,p.type,p.slotIdx,p.survIdx].join('_')]=map[k];delete map[k];
   }
  }
  incident(date,(isOral?'Oral':'Écrit')+' · '+old+' → '+next);
 }
 return {generators,signature,roster,finance,metrics,impact,oral,config,key,mark,status,incident,substitute,move,overlap};
})();
