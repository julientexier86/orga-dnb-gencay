window.Direction35=(()=>{
 'use strict';
 const S=Services35,M=Memoire35,E=escapeHTML,desk=document.querySelector('#desk35'),home=document.querySelector('#direction35');
 const tabs=['Direction','Jour J','Dossiers individuels','Documents','Scénarios et années','Bilan RH','Reprise','Inspection','Guide'];
 const btn=(id,label,primary=false)=>'<button type="button" class="btn btn-'+(primary?'primary':'secondary')+'" data-do="'+E(id)+'">'+E(label)+'</button>';
 const line=(...x)=>'<div class="line35">'+x.join('')+'</div>';
 const card=(title,body)=>'<article><h3>'+E(title)+'</h3>'+body+'</article>';
 const table=(headers,rows)=>'<div class="scroll35" tabindex="0" role="region" aria-label="'+E(headers.join(', '))+'"><table><thead><tr>'+headers.map(h=>'<th scope="col">'+E(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
 const pick=(id,label,options,selected)=>'<label>'+E(label)+' <select id="'+id+'">'+options.map(([k,v])=>'<option value="'+E(k)+'" '+(String(k)===String(selected)?'selected':'')+'>'+E(v)+'</option>').join('')+'</select></label>';
 const input=(id,label,value='',type='text')=>'<label>'+E(label)+' <input id="'+id+'" type="'+type+'" value="'+E(value)+'"></label>';
 const val=id=>desk.querySelector('#'+id)?.value||'';
 const msg=t=>{desk.querySelector('[role=status]').textContent=t;};
 const stamp=v=>new Date(v).toLocaleString('fr-FR');
 const normal=v=>String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const today=()=>new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
 const files=()=>Controle.ledger();
 const events=()=>DB.examDayLog||[];
 const statuses=['À pointer','Présent','Absent','Retard'];
 const heads=['Année','Candidats','Jurys','Personnels','Salles','HSE est.','Coût (€)','Fin'];
 const rh=['Personnel','Catégorie','Écrit (min)','Oral (min)','Substitué (min)','HSE est.','Coût (€)','Total (min)'];
 const row=t=>[t.person,t.role,t.written,t.oralMinutes,t.covered,t.hours,t.cost,t.total];
 const filters=()=>{try{return JSON.parse(localStorage.getItem('DNB_filtres35'))||{};}catch{return {};}};
 let page=0,rows=[],entries=[],versions=[],date='',search='',role='',state='',person=-1,guide=0,records=[],seq=0;
 const plan=r=>r.slots.map(d=>[d.date,d.title,d.start+' – '+d.end,d.room,d.p?d.passage:'']);
 const cols=['Date','Épreuve ou service','Présence','Salle','Passage oral'];
 const days=()=>[...new Set([...DB.exams,...(S.oral()?.days||[])].map(e=>e.date).filter(Boolean))].sort();
 function summary(status){
  const next=days().find(d=>d>=today()),n=next?Math.round((Date.parse(next)-Date.parse(today()))/86400000):null;
  const steps=getPreparationSteps(status),done=steps.filter(x=>x.done).length;
  home.innerHTML=line('<strong>Direction · V3.5</strong>',E(next?(n?'J − '+n:'Aujourd’hui')+' · '+next:'Aucune date à venir'),done+' / '+steps.length+' étapes de préparation',btn('tab0','Piloter la session',true),btn('tab1','Jour J'),btn('tab2','Rechercher'),btn('tab6','Reprise'));
 }
 function direction(){
  const st=getDashboardStatus(),s=S.oral(),steps=getPreparationSteps(st);
  const items=DB.exams.map((e,i)=>{
   const rooms=DB.rooms.filter(r=>DB.distribution[r.nom]?.length);
   const covered=rooms.length&&rooms.every(r=>{
    const type=r.isTT===true||r.isTT==='true'?'tt':'std';
    return getComputedSlots(e,type).every((_,j)=>Array.from({length:+(r.nbSurv||DB.config.nbSurv||1)},(_,k)=>DB.planning[[i,r.nom,type,j,k].join('_')]).every(x=>x&&!x.startsWith('À identifier')));
   });
   const checks=[e.date&&e.time&&e.durStd&&e.durTT,DB.students.length,DB.students.length&&DB.students.every(p=>getStudentRoom(p.id)&&rooms.some(r=>r.nom===getStudentRoom(p.id))),covered];
   return [e.date,e.name,25*checks.filter(Boolean).length+' %',checks.map((v,k)=>v?'':['Horaires','Effectifs','Salles','Surveillance'][k]).filter(Boolean).join(', ')||'Vérifier les contrôles'];
  });
  if(s)for(const d of s.days){
   const count=new Set(s.slots.flatMap(v=>v.ids)).size;
   items.push([d.date,s.name,(s.students.length?Math.round(count*100/s.students.length):0)+' %',s.slots.filter(p=>p.date===d.date).length+' passages ce jour · taux de placement de la session']);
  }
  const due=window.echeances35().taches.filter(t=>!t.fait).slice(0,6);
  return card('Préparation par épreuve',table(['Date','Épreuve','Avancement','À vérifier'],items.map(x=>x.map(E)))+'<p>Écrit · quatre critères de même poids. Le centre de contrôle vérifie les autres contraintes.</p>'+line(btn('alerts',st.readyErrors+' blocages · '+st.readyWarnings+' vigilances',true),btn('tab3',files().length+' éditions suivies'),btn('tab8','Parcours guidé')))+
   card('Actions restantes',line(...steps.filter(t=>!t.done).map(t=>btn('go:'+t.target,t.label))))+
   card('Échéances du rétroplanning',due.map(t=>'<p>'+E(t.date+' · '+t.titre)+'</p>').join('')+btn('go:equipe','Ouvrir le rétroplanning'));
 }
 const match=(r,d)=>normal([r.label,r.t.classe,d.title,d.room,d.date].join(' ')).includes(normal(search));
 function find(live){
  const dates=days();if(!dates.includes(date))date=dates.find(d=>d>=today())||dates[0]||today();
  entries=rows.flatMap(r=>r.slots.map(d=>({r,d}))).filter(({r,d})=>d.date===date);
  const bar=line(input('query35','Nom, classe, jury, salle',search),pick('role35','Public',[['','Tous'],['p','Personnels'],['c','Candidats']],role),
   live?pick('date35','Journée',(dates.length?dates:[date]).map(v=>[v,v]),date)+pick('state35','Pointage',[['','Tous'],...statuses.map(v=>[v,v])],state):'',btn('filter','Filtrer',true),btn('reset','Réinitialiser'));
  const allowed=r=>!role||r.staff===(role==='p');
  if(!live){
   const list=rows.map((r,i)=>[r,i]).filter(([r])=>allowed(r)&&(match(r,{})||r.slots.some(d=>match(r,d))));
   const r=rows[person];
   return card('Recherche globale',bar+(r?'<h4>'+E(r.label)+'</h4>'+table(cols,plan(r).map(x=>x.map(E)))+line(btn('individual','Vérifier et exporter le dossier PDF',true),btn('back','Retour à la liste')):
    table(['Personne','Public','Affectations','Dossier'],list.map(([r,i])=>[E(r.label),r.staff?'Personnel':'Candidat',E(r.slots.map(x=>x.title+' · '+x.room).join(' / ')),btn('person:'+i,'Ouvrir')]))));
  }
  const list=entries.map((v,i)=>({...v,i})).filter(({r,d})=>allowed(r)&&match(r,d)&&(!state||S.status(r,d)===state));
  const rooms=[...new Set(entries.map(({d})=>(d.p?'O':'E')+d.room).filter(v=>v.length>1&&v!=='ERéserve'))];
  return card('Feuille de présence',bar+line(btn('oral','Remplacer sur une plage orale'),btn('end','Bilan de la journée'),btn('tab3','Documents à actualiser'))+
   '<p>'+list.length+' affectations visibles · '+entries.filter(({r,d})=>S.status(r,d)==='À pointer').length+' à pointer sur la journée</p>'+
   line('<label><input type="checkbox" id="all35"> Sélectionner la liste visible</label>',pick('mark35','Pointage',statuses.map(v=>[v,v]),'Présent'),btn('mark','Appliquer la sélection',true))+
   '<div class="list35">'+table(['Choix','Horaire','Personne','Poste','Présence','Action'],list.map(({r,d,i})=>['<input type="checkbox" aria-label="'+E(r.label+' '+d.start)+'" data-index="'+i+'">',E(d.start+'–'+d.end),E(r.label),E(d.title+' · '+d.room),E(S.status(r,d)),r.staff?btn('sub:'+i,'Remplacer'):''] ))+'</div>')+
   card('Incident ou décision',line(input('note35','Fait constaté'),btn('incident','Consigner'))+history())+
   card('Déplacer tous les services d’une salle',line(pick('room35','Salle actuelle',rooms.map(k=>[k,(k[0]==='O'?'Oral':'Écrit')+' · '+k.slice(1)])),input('new35','Nouvelle salle libre'),btn('move','Déplacer'))+'<p>Le changement concerne toutes les journées du module sélectionné. Vérifier la capacité et les équipements.</p>');
 }
 function history(){return events().filter(v=>!v.date35||v.date35===date).map(v=>'<p>'+E(stamp(v.createdAt)+' · '+v.subject+' · '+v.note)+'</p>').join('');}
 function documents(){
  const audience=val('audience35')||'interne';
  records=files();
  return card('Diffusion et confidentialité',line(pick('audience35','Destinataire',[['interne','Direction'],['jury','Jury'],['personnel','Personnel concerné'],['famille','Famille'],['public','Affichage public']],audience),btn('assess','Contrôler'),btn('refresh','Régénérer les éditions concernées',true),btn('studio','Modèles de l’oral'))+
   '<p>Contrôle préventif par type de pièce. Les textes libres et les fichiers modifiés à l’extérieur exigent une relecture. Le suivi de diffusion est déclaratif. Aucun envoi automatique.</p>'+
   table(['Document','État','Diffusion','Actions'],records.map((f,i)=>{
    const seen=DB.direction35?.sent?.[f.key]&&f.key;
    return [E(f.title),E(f.provisional?'Brouillon':f.changes.join(' · ')||'À jour'),E(risk(f,audience)),line(Controle.documents().has(f.title)&&!f.changes.length?btn('get:'+i,'Télécharger'):'',seen?'Diffusé':btn('sent:'+i,'Marquer diffusé'))];
   }))+'<p>Régénération automatique des dossiers, des principales listes et convocations de surveillance, du bilan RH et des modèles historiques PDF et Word de l’atelier dont les paramètres sont connus. Les autres pièces restent à rééditer depuis leur rubrique.</p>');
 }
 function risk(f,to){
  if(f.provisional||f.changes.length)return 'Diffusion bloquée · réviser';
  const n=f.recipe?.model;
  if(to==='interne')return 'Interne · vérifier les destinataires';
  if(f.recipe?.id)return to===(f.recipe.staff?'personnel':'famille')?'Remise individuelle uniquement':'Restreint · destinataire individuel requis';
  if([46,47,48,49,50,64].includes(n)||/note|résultat|aménagement|incident|rh|service/i.test(f.title))return 'Restreint · données sensibles';
  if(to==='jury'&&[40,44,45,51,54,55,56,58,59].includes(n))return 'Séparer par jury';
  if(to==='famille'&&n===52)return 'Séparer par candidat';
  return 'Restreint · vérifier les données nominatives';
 }
 function hr(){
  const data=S.finance(rows),avg=data.reduce((a,t)=>a+t.total,0)/(data.length||1);
  return card('Charges cumulées et estimation',line(input('rate35','Taux estimatif par HSE (€)',DB.direction35?.rate??S.oral()?.rate??0,'number'),btn('rate','Recalculer'),btn('excel','Exporter Excel',true))+
   '<p>Durées en minutes. Les cours annulés recouvrant une surveillance et les cours substitués de l’atelier sont déduits. Sans EDT, vérifier les heures avant paiement. Direction et personnels hors HSE exclus du coût.</p>'+
   table([...rh,'Écart à la moyenne (min)'],data.map(t=>[...row(t),Math.round(t.total-avg)].map(E)))+
   table(['Catégorie','Effectif','Minutes','HSE est.','Coût (€)'],[...new Set(data.map(t=>t.role)),'Ensemble'].map(k=>{
    const group=data.filter(t=>k==='Ensemble'||k===t.role);
    return [k,group.length,...['total','hours','cost'].map(id=>group.reduce((a,t)=>a+t[id],0).toFixed(2))].map(E);
   })));
 }
 function library(){
  const sim=page===4;
  const list=versions.map((v,i)=>[v,i]).filter(([v])=>!sim||['Scénario','Année'].includes(v.type));
  const select=label=>pick('cmp'+label,'Copie '+label,[['','Session active'],...list.map(([v,i])=>[i,v.label+' · '+stamp(v.at)])]);
  return card(sim?'Comparer les organisations':'Reprendre après une interruption',
   (sim?'<p>Enregistrer une variante, ajuster la session active avec les outils habituels puis enregistrer la variante suivante. Adopter une copie crée automatiquement un point de retour.</p>':
    '<p>Les copies manuelles restent dans ce navigateur. Option automatique · 12 versions au plus, espacées d’au moins une minute, et 100 éditions confidentielles. Données locales non chiffrées. Réserver cette option à un profil personnel. Exporter aussi une copie .data sur un support protégé.</p>'+
    line(btn('keep',M.enabled()?'Suspendre la conservation automatique':'Activer la conservation automatique'),btn('erase','Effacer les copies et éditions locales'))+
    '<p>'+E(M.error())+'</p><label>Vérifier un projet .data ou une archive contrôlée .oe35 <input type="file" id="import35" accept=".data,.json,.oe35"></label>')+
   line(input('label35','Nom de la copie'),btn('save',sim?'Enregistrer un scénario':'Créer un point de retour',true))+
   table(['Copie',...heads,'Opérations'],[['Active',...S.metrics().map(E),'—'],...list.map(([v,i])=>[E(v.type+' · '+v.label+' · '+stamp(v.at)),...v.metrics.map(E),line(btn('apply:'+i,sim?'Adopter':'Restaurer'),btn('export:'+i,'Archive'),btn('del:'+i,'Supprimer'))])])+
   line(select('A'),select('B'),btn('diff','Comparer'))+'<div id="diff35"></div>')+
   (sim?card('Nouvelle année',line(input('year35','Session',Number(DB.config.year)+1,'number'),btn('year','Archiver et préparer l’année'))+'<p>Conserve établissement, logo, épreuves sans dates, paramètres généraux, salles et taux. Réinitialise les personnes, affectations, notes, textes nominatifs, signatures et sessions orales. Vérifier les libellés personnalisés.</p>'):'');
 }
 const inspectionOptions=['Effectifs et moyens','Avancement et contrôles','Décisions et incidents nominatifs','HSE et coût global'];
 function inspection(){
  return card('Dossier de synthèse',pick('recipient35','Public',[['extérieur','Inspection · sans identités'],['direction','Direction · confidentiel']])+
   inspectionOptions.map((v,i)=>'<p><label><input id="opt35'+i+'" type="checkbox" '+(i===2?'':'checked')+'> '+v+'</label></p>').join('')+btn('inspect','Contrôler et créer le PDF',true));
 }
 function walkthrough(){
  const steps=getPreparationSteps(getDashboardStatus()),t=steps[guide];
  return card('Étape '+(guide+1)+' sur '+steps.length+' · '+t.label,'<p>'+E(t.detail)+'</p><p>'+E(t.done?'Étape renseignée':'Étape à compléter')+'</p>'+line(btn('previous','Précédent'),btn('go:'+t.target,'Ouvrir cette rubrique',true),btn('next','Suivant')))+card('Oral et vérification',line(btn('sessions','Choisir une session orale'),btn('alerts','Examiner les anomalies'),btn('tab6','Sauvegarder et restaurer')));
 }
 async function show(i=page,note=''){
  const token=++seq;page=i;
  if(!desk.open)desk.showModal();
  desk.innerHTML='<header>'+line('<h2 id="titre35" tabindex="-1">Orga Exam · '+tabs[i]+'</h2>',btn('close','Fermer'))+'</header><nav aria-label="Pilotage">'+line(...tabs.map((t,k)=>btn('tab'+k,t,i===k)))+'</nav><section><p role="status"></p><div id="view35"></div></section>';
  desk.scrollTop=0;desk.querySelector('h2').focus();
  desk.querySelector('[data-do="tab'+i+'"]').setAttribute('aria-current','page');
  if(i===4||i===6)versions=await M.list();
  if(i===3)await M.hydrate();
  if(token!==seq)return;
  rows=S.roster();
  desk.querySelector('#view35').innerHTML=[direction,()=>find(true),()=>find(false),documents,library,hr,library,inspection,walkthrough][i]();
  msg(note);
 }
 function download(blob,title){
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=title;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 }
 function pdf(title,blocks,filename,recipe){
  const doc=new window.jspdf.jsPDF();
  let y=PDF_CHARTE.enTete(doc,{titre:title});
  for(const [head,body] of blocks){
   if(!body.length)continue;
   if(y>250){doc.addPage();y=15;}
   doc.autoTable({head:[head],body,startY:y,margin:{bottom:20},styles:{fontSize:9},headStyles:{fillColor:[22,21,65]}});
   y=doc.lastAutoTable.finalY+8;
  }
  const result=PDF_CHARTE.produire(()=>doc.save(filename));
  const blob=new Blob([result.bytes],{type:'application/pdf'});
  download(blob,Controle.file(filename,blob,recipe));
 }
 function individual(r){
  if(!r?.slots.length)throw Error('Aucune affectation à éditer.');
  if(rows.filter(x=>x.id===r.id).length!==1)throw Error('Identifiant en double. Vérifier les personnes avant édition.');
  if(r.slots.some(v=>!v.date||!v.start||!v.end||!v.room))throw Error('Affectation incomplète.');
  const blocks=[[['Destinataire unique','Session'],[[r.label,DB.config.year]]],[cols,plan(r)]];
  if(r.staff)blocks.push([rh.slice(1),[row(S.finance([r])[0]).slice(1)]]);
  else{
   const codes=new Set([...(r.w?.labels||[]),...(r.a?.labels||[])]);
   if(r.w?.tt||r.a?.tt)codes.add('TTEMPS');
   const extra=r.a?.extra;
   if(codes.size||extra)blocks.push([['Aménagements individuels'],[...[...codes].map(k=>[definitionLabel(k)?.name||k]),...(extra?[[extra+' minutes supplémentaires à l’oral']]:[])]]);
  }
  const title='Dossier-'+(r.staff?'personnel':'candidat')+'-'+encodeURIComponent(r.id)+'.pdf';
  pdf('Convocations et '+(r.staff?'bilan de service':'aménagements')+' · confidentiel',blocks,title,{id:r.id,staff:r.staff});
 }
 async function refresh(){
  if(Controle.draft())throw Error('Désactiver le mode brouillon avant régénération.');
  const failures=[];let total=0;
  for(const f of files().filter(v=>v.changes.length&&!v.provisional)){
   try{
    const r=f.recipe,n=r?.model,s=OralReview.active();
    if(S.generators.has(f.title)){S.generators.get(f.title)();if(files().some(v=>v.title===f.title&&v.changes.length))throw Error('Revoir la rubrique');total++;continue;}
    if(f.title==='Bilan-RH-confidentiel.xlsx'){await action('excel');total++;continue;}
    if(r?.id){individual(rows.find(x=>x.id===r.id));total++;continue;}
    if(!n||!s||r.session!==DB.oralStudio.active||!OralModeles.titles.has(n))throw Error('Ouvrir la rubrique d’origine');
    const d=s.days.find(x=>x.date===r.date);if(!d&&n!==52)throw Error('Journée déplacée');
    const word=f.title.endsWith('.docx');
    const result=n===52?OralReview.candidate35(word):OralModeles.produce(n,s,d,false,OralReview.classicSnapshot(),{...r.options,word});
    if(word)await OralWordLayout.download(result,f.title.slice(0,-5),r);
    else{const blob=new Blob([result.bytes],{type:'application/pdf'});download(blob,Controle.file(f.title,blob,r));}
    total++;
   }catch(e){failures.push(f.title+' · '+e.message);}
  }
  await show(3,total+' éditions générées. '+failures.join(' / '));
 }
 function compare(a,b){
  const sections=['students','teachers','rooms','exams','planning','planningReserve','distribution','oralConfig','oralStudio','examAttendance','examDayLog','config','edt','direction35','officialResults','organisation','serviceIds'];
  const labels=['Candidats','Personnels','Salles','Épreuves','Surveillances','Réserves','Répartition','Oral classique','Atelier Oral','Pointage','Journal','Paramètres','Emploi du temps','Pilotage et taux','Résultats officiels','Équipe','Identités'];
  return table(['Rubrique','Différence de contenu'],sections.map((k,i)=>[labels[i],JSON.stringify(a[k])===JSON.stringify(b[k])?'Identique':'Modifiée']));
 }
 function report(end){
  const blocks=[],st=getDashboardStatus();
  if(end){
   blocks.push([['Statut','Affectations'],statuses.map(v=>[v,entries.filter(({r,d})=>S.status(r,d)===v).length])],
    [['Personne','Service','Heure','Salle','Pointage'],entries.map(({r,d})=>[r.label,d.title,d.start,d.room,S.status(r,d)])],
    [['Horodatage','Fait'],events().filter(v=>(v.date35||v.createdAt?.slice(0,10))===date).map(v=>[stamp(v.createdAt),v.note])]);
  }else{
   const metrics=S.metrics(),on=i=>desk.querySelector('#opt35'+i).checked;
   if(on(0))blocks.push([heads.slice(0,5),[metrics.slice(0,5)]]);
   if(on(1))blocks.push([['Contrôles','Nombre'],[['Blocages',st.readyErrors],['Vigilances',st.readyWarnings],['Décisions consignées',events().length]]],[['Préparation','État'],getPreparationSteps(st).map(t=>[t.label,t.done?'Prêt':'À compléter'])]);
   if(on(2)){
    if(val('recipient35')!=='direction')throw Error('Les incidents nominatifs sont réservés à la direction.');
    blocks.push([['Horodatage','Décision interne'],events().map(v=>[stamp(v.createdAt),v.note])]);
   }
   if(on(3))blocks.push([heads.slice(5,7),[metrics.slice(5,7)]]);
  }
  if(!blocks.some(v=>v[1].length))throw Error('Aucune rubrique renseignée.');
  const title=end?'Bilan interne du '+date:'Dossier de synthèse · '+val('recipient35');
  if(confirm(title+' · vérifier les destinataires avant diffusion. Générer le PDF ?'))pdf(title,blocks,title.replace(/[^a-zA-Z0-9-]+/g,'-')+'.pdf');
 }
 function substitute(i){
  const {r,d}=entries[i];
  const options=rows.map((t,k)=>[k,t]).filter(([,t])=>t!==r&&t.staff&&(d.p?t.a:t.w)&&!t.slots.some(v=>S.overlap(v,d))&&
   (d.p||!isTeacherBusyInMaintainedEdt(t.w,DB.exams[d.i],d))).map(([k,t])=>[k,t.label]);
  if(!options.length)throw Error('Aucun remplaçant disponible dans la liste.');
  desk.querySelector('#view35').innerHTML=card('Remplacer '+r.label+' · '+d.title+' · '+d.start,
   '<p>Cette affectation uniquement. Confirmer la disponibilité avec le collègue et vérifier les cours.</p>'+line(pick('who35','Remplaçant',options),btn('replace:'+i,'Confirmer le remplacement',true),btn('tab1','Annuler')));
 }
 function changed(text){
  const saved=autoSave();
  if(saved&&OralReview.active())OralReview.saveLinked35();
  renderDashboard();return show(page,saved?text:'Modification en mémoire seulement. Exporter le projet .data avant de recharger.');
 }
 async function action(id){
  const [op,arg]=id.split(':'),i=+arg,v=versions[i];
  if(op==='close'){desk.close();return;}
  if(Controle.locked()||OralReview.isExercise()||awaitingChoice)throw Error('Ouvrir une session de travail déverrouillée.');
  if(/^tab[0-8]$/.test(op)){person=-1;return show(+op.slice(3));}
  if(op==='go'){desk.close();Controle.go(arg);return;}
  if(op==='alerts'){desk.close();Controle.open('alerts');return;}
  if(['sessions','studio','oral'].includes(op)){desk.close();OralReview.go({sessions:1,studio:7,oral:6}[op]);return;}
  switch(op){
  case 'filter':case 'reset':
   search=op==='filter'?val('query35'):'';role=op==='filter'?val('role35'):'';state=op==='filter'?val('state35'):'';
   date=val('date35')||date;person=-1;localStorage.setItem('DNB_filtres35',JSON.stringify({role,state,date}));return show();
  case 'person':person=i;return show();
  case 'back':person=-1;return show();
  case 'individual':
   if(confirm('Destinataire unique · '+rows[person].label+'. Ce dossier contient des données personnelles. Confirmer la remise individuelle ?'))individual(rows[person]);return;
  case 'sub':return substitute(i);
  case 'replace':
   S.substitute(entries[i].r,entries[i].d,rows[+val('who35')]);refreshRestoredProject();return changed('Remplacement enregistré. Vérifier les documents.');
  case 'mark':{
   if(val('date35')!==date)throw Error('Appliquer le filtre de journée avant le pointage.');
   const set=[...desk.querySelectorAll('[data-index]:checked')].map(e=>entries[+e.dataset.index]);
   if(!set.length)throw Error('Cocher les lignes à pointer.');
   if(set.some(({r,d})=>!r.staff&&d.p&&!OralReview.active()))throw Error('Enregistrer la session dans l’atelier Oral avant le pointage.');
   if(set.length>1&&!confirm('Appliquer « '+val('mark35')+' » à '+set.length+' lignes ?'))return;
   for(const {r,d} of set)S.mark(r,d,val('mark35'));
   return changed(set.length+' pointages enregistrés.');
  }
  case 'incident':
   if(!val('note35').trim())throw Error('Décrire le fait.');
   S.incident(date,val('note35').trim());return changed('Incident consigné.');
  case 'move':{
   const room=val('room35');
   if(confirm('Déplacer toutes les affectations de '+room.slice(1)+' vers '+val('new35')+' pour toutes les journées de ce module ?')){
    createActionBackup('Avant changement de salle');S.move(room.slice(1),val('new35'),room[0]==='O',date);refreshRestoredProject();return changed('Salle modifiée.');
   }return;
  }
  case 'rate':{
   const n=Number(val('rate35'));if(!Number.isFinite(n)||n<0||!val('rate35'))throw Error('Taux invalide.');
   S.config().rate=n;return changed('Taux enregistré.');
  }
  case 'excel':{
   const wb=XLSX.utils.book_new();
   XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([rh,...S.finance(rows).map(row)]),'Services');
   XLSX.writeFile(wb,'Bilan-RH-confidentiel.xlsx');return;
  }
  case 'end':case 'inspect':return report(op==='end');
  case 'assess':desk.querySelector('#view35').innerHTML=documents();return;
  case 'refresh':if(confirm('Régénérer les pièces prises en charge sur ce poste confidentiel ?'))return refresh();return;
  case 'get':case 'sent':{
   const f=records[i],advice=risk(f,val('audience35'));
   if(!f.key||!files().some(x=>x.key===f.key&&!x.changes.length&&!x.provisional)||/^(Restreint|Diffusion bloquée)/.test(advice))throw Error('Diffusion refusée. '+advice);
   if(!confirm(f.title+' · '+advice+'. Confirmer la vérification ?'))return;
   if(op==='get')return download(Controle.documents().get(f.title),f.title);
   (S.config().sent??={})[f.key]=new Date().toISOString();return changed('Diffusion enregistrée.');
  }
  case 'keep':M.set(!M.enabled());if(M.enabled())for(const f of files())if(f.key&&Controle.documents().has(f.title))M.retain(f.key,Controle.documents().get(f.title),f.title);
   autoSave();return show();
  case 'erase':if(confirm('Supprimer toutes les versions, scénarios, années et éditions conservés dans le stockage V3.5 de ce navigateur ?')){await M.clear();Controle.documents().clear();return show();}return;
  case 'save':await M.save(val('label35').trim()||stamp(Date.now()),page===4?'Scénario':'Manuel');return show(page,'Copie conservée dans ce navigateur.');
  case 'apply':await M.read(v);if(confirm('Ouvrir '+v.label+' ? Le projet courant sera conservé dans Reprise.'))return M.replace(v.data);return;
  case 'del':if(confirm('Supprimer la copie '+v.label+' ?')){await M.remove(v.key);return show();}return;
  case 'export':await M.read(v);return download(new Blob([JSON.stringify(v)],{type:'application/json'}),'Archive-confidentielle-'+v.at+'.oe35');
  case 'diff':{
   const get=k=>val('cmp'+k)===''?DB:M.read(versions[+val('cmp'+k)]);
   desk.querySelector('#diff35').innerHTML=compare(await get('A'),await get('B'));return;
  }
  case 'year':{
   const data=M.year(+val('year35'));
   if(confirm('Archiver la session complète et ouvrir une année vierge ?')){await M.save('Session '+DB.config.year,'Année');return M.replace(data);}return;
  }
  case 'previous':guide=Math.max(0,guide-1);return show();
  case 'next':guide=Math.min(getPreparationSteps(getDashboardStatus()).length-1,guide+1);return show();
  }
 }
 const fail=e=>{if(desk.open)msg(e.message);else showToast(e.message,'warning');};
 function click(e){
  const id=e.target.closest('[data-do]')?.dataset.do;if(!id)return;
  if(!desk.open){const f=filters();role=f.role||'';state=f.state||'';date=f.date||'';search='';}
  action(id).catch(fail);
 }
 home.addEventListener('click',click);desk.addEventListener('click',click);
 desk.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='query35')action('filter').catch(fail);});
 desk.addEventListener('change',async e=>{
  try{
   if(e.target.id==='all35')desk.querySelectorAll('[data-index]').forEach(x=>x.checked=e.target.checked);
   if(['date35','state35','role35'].includes(e.target.id))await action('filter');
   if(e.target.id==='audience35')await action('assess');
   if(e.target.id==='import35'){
    const f=e.target.files[0];if(!f)return;
    const raw=await f.text(),v=JSON.parse(raw),signed=f.name.endsWith('.oe35');
    const d=signed?await M.read(v):M.validate(raw);
    if(confirm((signed?'Empreinte vérifiée':'Structure vérifiée, sans empreinte')+' · '+d.config.year+' · '+d.students.length+' candidats. Restaurer cette copie de confiance ?'))await M.replace(signed?v.data:raw);
   }
  }catch(err){fail(err);}
 });
 desk.addEventListener('close',()=>{desk.innerHTML='';versions=[];rows=[];entries=[];records=[];search='';renderDashboard();});
 return {summary};
})();
