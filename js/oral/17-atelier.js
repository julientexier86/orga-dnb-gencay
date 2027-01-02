// Atelier Oral : les sessions de travail sont des copies, jamais des références à oralConfig.
(() => {
'use strict';
const app=document.getElementById('atelier'), E=escapeHTML, copy=x=>JSON.parse(JSON.stringify(x));
const $=q=>app.querySelector(q), all=q=>[...app.querySelectorAll(q)];
const hm=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
const min=t=>Number(t.slice(0,2))*60+Number(t.slice(3,5));
const date=d=>d?new Date(d+'T12:00').toLocaleDateString('fr-FR',{weekday:'short',day:'numeric',month:'short',year:'numeric'}):'Date à définir';
const money=n=>Number(n||0).toLocaleString('fr-FR',{style:'currency',currency:'EUR'});
const uid=()=>crypto.randomUUID?.()||generateUniqueId();
const label=t=>[t?.prenom,t?.nom].filter(Boolean).join(' ')||'À pourvoir';
const btn=(a,t,c='',i='')=>`<button type="button" class="${c}" data-a="${a}" data-i="${E(i)}">${t}</button>`;
const icon=i=>`<i class="fas fa-${i}" aria-hidden="true"></i> `;
const field=(k,l,v='',type='text',extra='')=>`<label>${l}<input name="${k}" type="${type}" value="${E(v)}" ${extra}></label>`;
const select=(k,l,rows,value,multi='')=>`<label>${l}<select name="${k}" ${multi}>${rows.map(([id,n])=>`<option value="${E(id)}" ${(Array.isArray(value)?value:[value]).includes(id)?'selected':''}>${E(n)}</option>`).join('')}</select></label>`;
const tick=(k,l,on)=>`<label class="otick"><input name="${k}" type="checkbox" ${on?'checked':''}>${l}</label>`;
const table=(heads,rows)=>`<div class="otable" role="region" aria-label="Tableau · ${E(heads.slice(0,2).join(' et '))}" tabindex="0"><table><thead><tr>${heads.map(h=>'<th>'+h+'</th>').join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+r.map(t=>'<td>'+t+'</td>').join('')+'</tr>').join('')}</tbody></table>${rows.length?'':'<p>Aucune ligne pour cette sélection.</p>'}</div>`;
const tabs=['Pilotage','Sessions','Candidats','Examinateurs','Jurys','Planning','Jour J','Documents'];
const glyphs=['chart-pie','calendar-days','user-graduate','users','scale-balanced','table-cells','clock','file-lines'];
let book,s,exercise=false,tab=0,day=0,filter='',undo=[],redo=[],stats,notice='',view='board',doc='',drag=-1;
const blank=(name='Nouvel oral',d='')=>({name,days:[{date:d,start:'08:30',end:'16:30',pauses:[{start:'12:00',end:'13:30'}]}],indiv:15,group:25,gap:5,size:2,rate:0,students:[],teachers:[],juries:[],courses:[],slots:[],scenarios:[],events:[],classMode:false,heading:'',message:'Présentez-vous à l’heure indiquée avec cette convocation.',sign:''});
const person=(p,i)=>({id:String(p.id??i),nom:p.nom||'',prenom:p.prenom||'',langue:p.langue||'',off:[],avoid:[]});
// Outils accessibles depuis les huit espaces existants.
const strategies=[['equity','Équité'],['cost','Économie'],['school','Continuité pédagogique'],['comfort','Confort des personnels'],['balanced','Compromis']];
const models=[['stage','Oral de stage'],['blanc','Oral blanc du DNB'],['dnb','Oral officiel du DNB'],['custom','Personnalisé']];
const levels=[['hard','Obligatoire'],['soft','Souhaitable'],['off','Désactivée']];
const rules={own:'Éviter ses propres élèves',pair:'Séparer les examinateurs incompatibles',cap:'Plafond de candidats par examinateur',avoid:'Exclusions par élève ou classe',language:'Compétence linguistique'};
const rule=(k,v=s)=>v.rules?.[k]||(k==='own'?'off':'hard');
const modelName=()=>models.find(([id])=>id===s.profile)?.[1]||'Personnalisé';
function profile(){
 const box=modal('Profil et règles',
 select('profile','Modèle de départ',models,s.profile||'custom')+
 '<p>Les modèles proposent des réglages modifiables. Changer de modèle ne recompose pas les jurys existants.</p>'+
 tick('classMode','Un jury par classe avec président et rotation',s.classMode)+
 select('strategy','Priorité de calcul',strategies,s.strategy||'balanced')+
 '<h3>Contraintes</h3><div class="ogrid">'+Object.entries(rules).map(([k,l])=>select(k,l,levels,rule(k))).join('')+'</div>'+
 '<p>Les classes enseignées sont déduites des cours importés et des fiches des examinateurs. Compléter les classes absentes de l’emploi du temps du jour. Une préférence peut être écartée, avec signalement.</p>'+
 '<h3>Aménagements</h3>'+field('prep','Préparation avec présence du jury (min)',s.prep||0,'number','min="0" max="180" required')+
 tick('late','Privilégier la fin de demi-journée pour les temps majorés',s.late)+
 tick('absorb','Réduire la délibération après un temps majoré, jusqu’à zéro',s.absorb)+
 '<p>Le temps supplémentaire reste intégral. Vérifier la délibération minimale souhaitée avant d’activer cette option.</p>',f=>{
 change(()=>Object.assign(s,{profile:f.profile,classMode:!!f.classMode,rules:Object.fromEntries(Object.keys(rules).map(k=>[k,f[k]])),strategy:f.strategy,prep:+f.prep,absorb:!!f.absorb,late:!!f.late}),
 'Règles enregistrées. Vérifier les alertes et recalculer les passages modifiables si nécessaire.');
 });
 const form=box.querySelector('form').elements;
 form.profile.onchange=()=>{
  const id=form.profile.value;if(id==='custom')return;
  form.classMode.checked=id!=='dnb';form.strategy.value=id==='dnb'?'equity':'cost';
  for(const k of Object.keys(rules))form[k].value='hard';
  form.own.value=id==='dnb'?'hard':'off';form.language.value=id==='stage'?'soft':'hard';
 };
}
function strategyCard(){
 const name=strategies.find(([id])=>id===s.strategy)?.[1]||'Standard';
 const prefs=s.slots.flatMap(p=>OralPlan.preferences(s,p).map(a=>p.jury+' · '+p.start+' · '+a));
 return '<article class="v3rules">'+heading(modelName(),name+' · '+(s.prep||0)+' min de préparation · '+prefs.length+' préférence(s) non satisfaite(s)',btn('profile','Profil et règles')+btn('simulate','Comparer les 5 stratégies','primary'))+
 (prefs.length?'<details><summary>Voir les écarts</summary>'+prefs.map(t=>'<p>'+E(t)+'</p>').join('')+'</details>':'')+
 (s.classMode?'<p>Définir un membre permanent par classe dans Jurys, puis proposer les seconds membres depuis les cours. Les présidents et rotations déjà importés sont conservés.</p>':'')+'</article>';
}
function diagnose(i){
 const j=s.juries[i];if(!j)return;
 const list=OralPlan.diagnose(s,j.id);
 modal('Diagnostic · '+j.id,'<ul>'+list.map(x=>'<li>'+E(x)+'</li>').join('')+'</ul><p>Les disponibilités et les cours dépendent des données présentes dans cette session.</p>',()=>{},'Fermer');
}
function simulate(){
 if(!s.days[0]?.date||!s.students.length||!s.juries.length)return warn('Renseigner les jours, les candidats et les jurys.');
 const ref=s;
 const busy=modal('Comparaison en cours','<p role="status">Calcul des cinq répartitions sur les mêmes jurys…</p>',()=>{},'Arrêter');
 const results=[];
 function step(){
  if(!busy.open||ref!==s)return;
  if(results.length<strategies.length){
   const [strategy,name]=strategies[results.length];
   const v={...s,strategy,scenarios:[]};v.slots=OralPlan.plan(v);
   results.push({name,v});busy.querySelector('[role=status]').textContent=name+' · '+results.length+' / 5';
   setTimeout(step,12);return;
  }
  busy.close();
  modal('Comparer les stratégies',compare([{name:'Actuel',v:s},...results])+
   '<p>Les jurys et les verrous restent identiques. Les algorithmes cherchent une amélioration locale. Plusieurs stratégies peuvent aboutir au même résultat. Vérifier les non-placés en priorité.</p>'+
   select('choice','Proposition à examiner',results.map((r,i)=>[i,r.name]),0),f=>{
    const a=results[+f.choice];propose(a.v,a.name);
   },'Examiner les changements');
 }
 setTimeout(step,10);
}
function largeDemo(){
 const v=blank('Oral du DNB · 190 candidats','2027-06-08');
 Object.assign(v,{profile:'dnb',strategy:'balanced',rules:{own:'hard',cap:'hard'},heading:'Collège fictif des Trois Rives',rate:40,prep:5,late:true});
 v.days=['2027-06-08','2027-06-09','2027-06-10'].map(date=>({...v.days[0],date,pauses:[{start:'10:15',end:'10:30'},{start:'12:00',end:'13:30'}]}));
 const cl=i=>'3'+String.fromCharCode(65+i%8);
 const number=i=>String(i+1).padStart(3,'0');
 v.students=Array.from({length:190},(_,i)=>({...person({id:'c'+i,nom:'Élève '+number(i)}),classe:cl(i),extra:i%13===0?5:0,
  groupId:i<32?'G'+i%16:'',langue:i>=32&&i%11===0?'Anglais':'',sujet:['Architecture','Biodiversité','Mémoire du territoire'][i%3],
  off:v.days.filter((_,k)=>k!==(i<32?i%16:i)%3).map(d=>({date:d.date,start:d.start,end:d.end}))}));
 v.teachers=Array.from({length:60},(_,i)=>({...person({id:'t'+i,nom:'Examinateur '+number(i)}),langue:i%4===0?'Anglais':'',classes:[cl(i)],max:14,matiere:['Anglais','Histoire','Mathématiques','Lettres'][i%4]}));
 v.juries=Array.from({length:30},(_,i)=>({id:'Jury '+number(i),room:'Salle '+(101+i),members:['t'+(2*i),'t'+(2*i+1)]}));
 v.courses=v.teachers.flatMap((t,i)=>v.days.map(d=>({id:t.id,date:d.date,classe:cl(i),start:i%3?'08:30':'10:30',end:i%3?'10:15':'12:00'})));
 v.slots=OralPlan.plan(v);return v;
}
let diskNote='',linkedProject=null;
const disk=OralFolder.create(msg=>{
 diskNote=msg;const t=$('[data-disk]');if(t&&!exercise)t.textContent=msg;
});
function diskPanel(){
 if(exercise)return '';
 const state=disk.state(s.storageId);
 return '<article>'+heading('Dossier de travail',disk.folder()?E(disk.folder())+' · '+({off:'Session non reliée',active:'Enregistrement automatique actif',blocked:'Conflit ou accès perdu'})[state]:'Choisir un dossier local, éventuellement synchronisé par Nuage.',
 btn('folder',disk.folder()?'Changer de dossier':'Choisir un dossier','primary')+(disk.folder()?btn('versions','Sessions et historique')+(state==='active'?btn('stopDisk','Suspendre'):btn('bind','Relier cette session'))+btn('diskCopy','Créer une copie reliée'):''))
 +'<p>Une autorisation par ouverture. Les fichiers contiennent des données nominatives. Les versions antérieures sont conservées dans Historique-Oral. Le fichier .data reste la sauvegarde du projet complet.</p></article>';
}
function detachProject(){
 if(linkedProject && linkedProject!==DB){
  disk.disconnect();linkedProject=null;diskNote='Projet changé. Choisir à nouveau le dossier et relier la session pour enregistrer automatiquement.';
 }
}
async function folder(){
 if(!window.showDirectoryPicker)return warn('La sélection de dossier nécessite un navigateur compatible, par exemple Chrome ou Edge. La sauvegarde .data reste disponible.');
 try{
 const ref=DB;const dir=await window.showDirectoryPicker({mode:'readwrite',id:'orga-oral'});
 if(ref!==DB||exercise||!app.open)return;linkedProject=DB;await disk.connect(dir);render();
 }catch(e){if(e.name!=='AbortError')warn('Accès au dossier refusé. '+e.message);}
}
async function bindDisk(duplicate=false){
 if(exercise)return;
 try{
 if(duplicate){const v=copy(s);v.name+=' · copie';v.storageId=uid();addSession(v);}
 s.storageId ||=uid();saveDBReference();
 await disk.bind(s);render();
 }catch(e){warn(e.message);}
}
function saveDBReference(){DB.oralStudio=book;saveDB();}
async function versions(){
 try{
 const ref=s,rows=await disk.list();if(s!==ref||exercise)return;
 if(!rows.length)return warn('Aucune session Orga Exam dans ce dossier. Relier une première session.');
 const box=modal('Sessions et historique',select('idx','Version à récupérer',rows.map((r,i)=>[i,(r.history?'Historique':'Courante')+' · '+r.title+' · '+new Date(r.when).toLocaleString('fr-FR')]),0)+
 '<p>Le fichier est ouvert dans une session indépendante. Pour continuer sur le fichier courant d’un autre poste, choisir ensuite Relier cette session. Une version historique reçoit toujours un nouvel identifiant.</p>',f=>{
  const row=rows[+f.idx];disk.restore(row).then(v=>{
   if(s!==ref||exercise||!app.open)return;
   OralPlan.stats(v);
   if(row.history||book.sessions.some(q=>q.storageId===v.storageId)){v.storageId=uid();v.name+=' · restauration';}
   addSession(v);
  }).catch(()=>warn('Version illisible ou inaccessible. Aucune session remplacée.'));
 },'Ouvrir en copie');
 box.querySelector('select').focus();
 }catch(e){warn('Lecture du dossier impossible. '+e.message);}
}
window.addEventListener('beforeunload',event=>{if(disk.busy()){event.preventDefault();event.returnValue='';}});

const defaultCriteria=['Clarté de la présentation','Maîtrise du sujet','Échange avec le jury'];
function assessment(){
 modal('Fiche remise au candidat',field('title','Intitulé',s.feedback?.title||'Bilan de l’oral','text','required')+
 '<label>Critères, un par ligne (1 à 8)<textarea rows="6" name="criteria" required>'+E((s.feedback?.criteria||defaultCriteria).join('\n'))+'</textarea></label>'+
 tick('graded','Prévoir une note sur la fiche',s.feedback?.graded)+field('outOf','Barème',s.feedback?.outOf||20,'number','min="1" max="200" required'),f=>{
 const criteria=f.criteria.split('\n').map(t=>t.trim()).filter(Boolean);
 if(!criteria.length||criteria.length>8)return 'Saisir entre un et huit critères.';
 change(()=>{s.feedback={criteria,title:f.title,outOf:+f.outOf,graded:!!f.graded};doc='6';});
 });
}
function feedbackSheets(rows,sheet){
 const config=s.feedback||{title:'Bilan de l’oral',criteria:defaultCriteria};
 return rows.flatMap(p=>p.ids.map(id=>{
 const t=s.students.find(q=>q.id===id);
 return sheet(config.title,'<h3>'+E(label(t)+' · '+(t?.classe||''))+'</h3><p>'+E(date(p.date)+' · '+p.jury+' · '+room(p))+'</p>'+
 '<p>Sujet · '+E(t?.sujet||'__________________________________________')+'</p>'+
 table(['Critère','Observations du jury'],config.criteria.map(c=>[E(c),'________________________________']))+
 '<h3>Points forts</h3><p class="oreponse">__________________________________________________</p><h3>Pour progresser</h3><p class="oreponse">__________________________________________________</p>'+
 (config.graded?'<h3>Note · ______ / '+E(config.outOf)+'</h3>':''));
 })).join('');
}
function emailDraft(){
 const teachers=s.teachers.filter(t=>s.slots.some(p=>p.members.includes(t.id)));
 if(!teachers.length)return warn('Aucun examinateur affecté.');
 const box=modal('Convocation individuelle',
 select('teacher','Examinateur',teachers.map((t,i)=>[i,label(t)]),0)+
 field('address','Adresse professionnelle','','email','required')+field('subject','Objet','Convocation · '+s.name)+
 '<label>Message à vérifier<textarea name="body" rows="11"></textarea></label><p>Ouverture d’un brouillon dans votre messagerie. Aucun envoi automatique. Les noms des candidats ne sont pas inclus.</p>',f=>{
 if(/[\r\n,;?]/.test(f.address))return 'Renseigner une seule adresse.';
 const uri='mailto:'+encodeURIComponent(f.address)+'?subject='+encodeURIComponent(f.subject.replace(/[\r\n]/g,' '))+'&body='+encodeURIComponent(f.body);
 if(uri.length>1900)return 'Message long. Copier le texte dans la messagerie ou le raccourcir.';
 location.href=uri;
 },'Ouvrir la messagerie');
 const el=box.querySelector('form').elements;
 function fill(){
  const t=teachers[+el.teacher.value];el.address.value=t.email||'';
  const ranges=[];
  for(const p of ordered().filter(x=>x.members.includes(t.id))){
   const {arrival,finish}=OralPlan.timing(s,p),last=ranges.at(-1),where=p.jury+' · '+room(p);
   if(last&&p.date===last.date&&last.where===where&&arrival===last.finish)last.finish=finish;
   else ranges.push({date:p.date,where,arrival,finish});
  }
  el.body.value=['Bonjour '+label(t)+',','','Vous êtes convoqué pour les passages de la session « '+s.name+' ». Les horaires comprennent la préparation et la délibération.','',...ranges.map(r=>date(r.date)+' · '+r.arrival+'–'+r.finish+' · '+r.where),'','Merci de signaler toute difficulté au secrétariat.','','Cordialement,',s.sign||s.heading].join('\n');
 }
 el.teacher.onchange=fill;fill();
}
async function word(){
 try{await OralWord($('.oprint'),docNames[+doc],editionMeta());}catch(e){warn('Export Word impossible. '+e.message);}
}
function halfDays(person){
 return '<details><summary>Indisponibilités par demi-journée</summary>'+s.days.filter(d=>d.date).map(d=>{
 const pause=d.pauses.find(p=>p.start<='12:30'&&p.end>='12:30');
 const parts=[[d.start,pause?.start||'12:00'],[pause?.end||'12:00',d.end]];
 return parts.map(([a,b],k)=>{
 const start=a<d.start?d.start:a,end=b>d.end?d.end:b;
 if(start>=end)return '';
 const val=d.date+' '+start+'-'+end;
 return '<label class="otick"><input type="checkbox" name="half" value="'+E(val)+'" '+(person.off.some(r=>forms([r])===val)?'checked':'')+'>'+E(date(d.date)+' · '+(k?'Après-midi':'Matin')+' · '+start+'–'+end)+'</label>';
 }).join('');
 }).join('')+'</details>';
}
function teacherFields(p){
 const classes=[...new Set(s.courses.filter(c=>c.id===p.id).map(c=>c.classe))];
 return field('email','Adresse professionnelle',p.email||'','email')+field('max','Plafond de candidats (vide si illimité)',p.max||'','number','min="1" max="9999"')+
 field('classes','Classes enseignées à ajouter (virgules)',(p.classes||[]).join(', '))+
 '<p>Classes des cours importés · '+E(classes.join(', ')||'non renseignées')+'</p>'+
 select('pairs','Collègues à ne pas réunir avec cette personne',personRows().filter(([id])=>id!==p.id),p.pairs||[],'multiple');
}
function conflict(person,ids){
 return ids.some(id=>person.pairs?.includes(id)||s.teachers.find(t=>t.id===id)?.pairs?.includes(person.id));
}
function explain(i){
 const p=s.slots[i],bounds=OralPlan.timing(s,p);
 const other=s.slots.filter(q=>q!==p);
 const list=s.juries.map(j=>{
 const q={...p,jury:j.id,members:j.id===p.jury?p.members:membersAt(j,p.date,p.start)};
 const v={...s,slots:other.concat(q)};
 const e=OralPlan.check(v,q),prefs=OralPlan.preferences(v,q);
 return [E(j.id)+(j.id===p.jury?' · actuel':''),E(e.length?e.join(' · '):'Compatible'),E(prefs.join(' · ')||'—')];
 });
 modal('Pourquoi ce jury ?','<p>'+E(students(p)+' · '+date(p.date)+' · '+range(p))+'</p><p>Présence du jury de '+E(bounds.arrival)+' à '+E(bounds.finish)+'. Comparaison à horaire constant. Un jury compatible peut être moins prioritaire selon la stratégie choisie.</p>'+table(['Jury','Contraintes','Préférences non satisfaites'],list),()=>{},'Fermer');
}

function flagged(p){
 const general=(DB.students||[]).find(t=>p.id!=null&&String(t.id)===String(p.id));
 return [p.tt,general?.tt].some(v=>[true,1,'1','true'].includes(v));
}
function needsReview(p){
 if(exercise||p.ttReview===false)return false;
 if(p.ttReview===true)return true;
 // Anciennes copies sans métadonnées de provenance.
 const linked=[...(DB.oralConfig?.students||[]),...(DB.students||[])].find(t=>
  t.id!=null&&String(t.id)===String(p.id)&&oralNomCle(t)===oralNomCle(p));
 return Boolean(linked&&flagged(linked));
}
function classicSnapshot(){
 const original=DB,alias=window.oralConfig;
 try{
  DB={config:original.config,oralConfig:copy(original.oralConfig||{}),teachers:original.teachers,students:original.students};
  return source();
 }finally{DB=original;window.oralConfig=alias;}
}
function differences(v,base=classicSnapshot()){
 const fields=(rows,keys)=>rows.map(r=>JSON.stringify(keys.map(k=>r[k]??null))).sort();
 const dif=[];
 const check=(name,a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))dif.push(name);};
 const rows=(label,key,cols)=>check(label,fields(v[key]||[],cols),fields(base[key]||[],cols));
 check('dates et pauses',v.days,base.days);
 rows('passages','slots',['jury','date','start','end','ids','members']);
 rows('candidats','students',['id','nom','prenom','classe','groupId','sujet','parcours','langue','sexe']);
 rows('aménagements','students',['id','tt','extra']);
 rows('examinateurs','teachers',['id','nom','prenom','civ','matiere','langue','noHSE']);
 rows('salles','juries',['id','room']);
 rows('jurys et rotations','juries',['id','members','rotation','classe','complement']);
 rows('contraintes des candidats','students',['id','off','avoid']);
 rows('contraintes des examinateurs','teachers',['id','off','avoid','pairs','classes','max','startTime','endTime']);
 rows('cours','courses',['id','date','start','end','classe','annule']);
 const config=['rules','classMode','indiv','group','gap','size','late','prep','absorb','profile','strategy','rate'];
 check('règles et durées',config.map(k=>v[k]),config.map(k=>base[k]));
 return dif;
}
function linkStatus(){
 if(exercise)return '';
 const g=DB.oralConfig?.general||{},origin=s.classicCopy;
 const dif=differences(s);
 const pending=s.students.filter(needsReview).length;
 return '<p class="onote">'+(origin?'Copie de '+E(origin.name)+' du '+E(new Date(origin.at).toLocaleString('fr-FR'))+' · ':'Session autonome · ')+
 'Oral classique '+E(g.date||'sans date')+' · '+(dif.length?'Écarts à vérifier dans Documents · '+E(dif.join(', '))+'.':'Organisation concordante.')+
 ' Le rétroplanning et les convocations générales utilisent le classique.</p>'+
 (pending?'<p role="alert" class="owarn">'+pending+' aménagement(s) à vérifier dans Candidats avant répartition. '+btn('tab','Vérifier','',2)+'</p>':'');
}
function source(){
 setupOralDatabase();
 const o=DB.oralConfig,g=o.general||{},x=blank(g.name||'Oral du DNB',g.date||'');
 x.heading=DB.config?.schoolName||'';
 x.classicCopy={name:x.name,at:new Date().toISOString()};
 Object.assign(x.days[0],{start:g.start||'08:30',end:g.end||'16:30',pauses:copy(o.pauses||[])});
 x.students=(o.students.length?o.students:DB.students||[]).map((p,i)=>({...person(p,i),sexe:p.sexe||'',classe:p.classe||'',groupId:p.groupId||'',sujet:p.sujet||'',parcours:p.parcours||'',tt:flagged(p),ttReview:flagged(p),extra:Number(p.extra)||0}));
 x.classMode=o.modeJury==='classe';
 const pool=new Map();
 for(const p of [...(DB.teachers||[]),...(x.classMode?JPP_DIRECTION:[]),...o.teachers]){
   const id=String(p.id??pool.size);pool.set(id,{...pool.get(id),...p,id});
 }
 x.teachers=[...pool.values()].map(p=>({...person(p),civ:p.civ||'',matiere:p.matiere||'',direction:!!p.direction,noHSE:!!(p.noHSE||p.direction),startTime:p.startTime||'',endTime:p.endTime||''}));
 const rotation=x.classMode?oralRotation().jurys:{};
 for(const p of o.teachers.filter(t=>t.jury)){
   const id=String(p.jury);let j=x.juries.find(q=>q.id===id);
   if(!j){j={id,room:p.salle||'',members:[]};x.juries.push(j);
     if(x.classMode){j.complement=jppEstComplementaire(id);if(!j.complement){j.classe=id;j.rotation=(rotation[id]||[]).filter(r=>r.membre?.id!=null).map(r=>({date:g.date,start:hm(r.debut),end:hm(r.fin),id:String(r.membre.id)}));}}
   }
   j.members.push(String(p.id));
 }
 for(const c of o.juryClasse?.cours||[]){
   const matches=[...pool.values()].filter(p=>OralJuryPP.nomCorrespond(c.prof,p));
   if(matches.length===1)x.courses.push({id:matches[0].id,date:g.date,start:hm(c.debut),end:hm(c.fin),classe:c.classe,annule:!!c.annule});
   else x.unmatched=(x.unmatched||0)+1;
 }
 for(const [jury,slots] of Object.entries(o.distribution||{})){
   const j=x.juries.find(q=>q.id===jury);
   for(const a of slots||[]){
    if(!a.students?.length||!a.startTime||!a.endTime)continue;
    const second=j?.rotation?.find(r=>a.startTime>=r.start&&a.startTime<r.end);
    x.slots.push({ids:a.students.map(p=>String(p.id)),jury,date:g.date||'',start:a.startTime,end:a.endTime,lock:true,fixed:false,members:[...(j?.members||[]),...(second?[second.id]:[])]});
   }
 }
 return x;
}
function demo(){
 const x=blank('Oral de stage · Exercice','2027-03-26');x.rate=40;x.heading='Collège de démonstration';
 x.students=Array.from({length:36},(_,i)=>({id:'c'+i,nom:'Élève '+String(i+1).padStart(2,'0'),classe:'3'+('ABC'[i%3]),sujet:['Architecture','Environnement','Santé'][i%3],groupId:[0,3].includes(i)?'Projet A':'',extra:i===5?5:0,off:[],avoid:[]}));
 x.teachers=Array.from({length:10},(_,i)=>({id:'t'+i,nom:'Examinateur '+(i+1),off:[],avoid:[],matiere:['Lettres','Sciences','Histoire'][i%3]}));
 x.juries=Array.from({length:3},(_,i)=>({id:'Jury '+(i+1),room:'Salle '+(101+i),members:['t'+(2*i),'t'+(2*i+1)]}));
 x.courses=x.teachers.map((t,i)=>({id:t.id,date:x.days[0].date,start:'08:30',end:'10:30',classe:i%2?'3B':'4A'}));
 x.slots=OralPlan.plan(x);return x;
}
const names=(ids,arr=s.teachers)=>ids.map(id=>label(arr.find(t=>t.id===id))).join(' · ');
const students=p=>names(p.ids,s.students);
const room=p=>s.juries.find(j=>j.id===p.jury)?.room||'Salle à préciser';
const ordered=()=>s.slots.slice().sort((a,b)=>(a.date+a.start+a.jury).localeCompare(b.date+b.start+b.jury));
const current=()=>ordered().filter(p=>p.date===s.days[day]?.date);
const key=p=>JSON.stringify([...p.ids].sort());
const pending=()=>s.students.filter(t=>!s.slots.some(p=>p.ids.includes(t.id)));
function save(){
 if(!exercise&&!window.Controle?.locked()){detachProject();saveDBReference();if(s.storageId)disk.save(s);}
}
function use(b){book=b;s=book.sessions[book.active];day=0;filter='';doc='';}
function change(fn,msg='Modification enregistrée'){
 undo.push(copy(book));if(undo.length>24)undo.shift();redo=[];fn();s=book.sessions[book.active];save();notice=msg;render();
}
function open(){
 detachProject();exercise=false;undo=[];redo=[];tab=0;
 use(DB.oralStudio?.sessions?.length?DB.oralStudio:{active:0,sessions:[source()]});
 app.showModal();render();
}
function modal(title,html,done,action='Valider'){
 const box=document.createElement('dialog');box.className='opop';app.append(box);
 box.innerHTML=`<form><h2>${E(title)}</h2><div class="obody">${html}</div><p role="alert"></p><footer>${btn('dismiss','Annuler')}<button class="primary">${action}</button></footer></form>`;
 box.querySelector('[data-a=dismiss]').onclick=()=>box.close();
 box.onclose=()=>box.remove();
 box.querySelector('form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);
 const err=done(Object.fromEntries(f),f);if(typeof err==='string'){box.querySelector('[role=alert]').textContent=err;return;}if(box.open)box.close();};
 box.showModal();return box;
}
function heading(t,sub,actions=''){return `<div class="ohead"><div><h2>${t}</h2><p>${sub}</p></div><div class="orow">${actions}</div></div>`;}
function days(){return `<div class="orow">${s.days.map((d,i)=>btn('day',E(date(d.date)),day===i?'on':'',i)).join('')}</div>`;}
function issues(){
 const out=[...stats.issues];
 if(rule('own')!=='off'){
 const unknown=s.teachers.filter(t=>!t.classes?.length&&!s.courses.some(c=>c.id===t.id&&c.classe));
 if(unknown.length)out.push(unknown.length+' examinateur(s) sans classe connue. Vérifier leurs classes avant de valider les exclusions.');
 }
 if(!s.days[0].date)out.unshift('Choisir la date de la session.');
 if(!s.juries.length)out.push('Constituer les jurys avant de calculer les passages.');
 if(s.unmatched)out.push(s.unmatched+' cours sans correspondance unique, exclus de l’estimation.');
 for(const j of s.juries)if(!j.room)out.push(j.id+' · salle à renseigner.');else if(j.room.startsWith('Salle proposée '))out.push(j.id+' · salle provisoire à confirmer.');
 return [...new Set(out)];
}
function dashboard(){
 const count=s.students.length,pct=count?Math.round(stats.placed/count*100):0,list=issues();
 const metrics=[['Candidats',count,2],['Jurys',s.juries.length,4],['Passages',s.slots.length,5],['À placer',pending().length,5]];
 return `<div class="ohero"><div><small>${exercise?'EXERCICE · DONNÉES FICTIVES':'ORGANISATION DES ÉPREUVES'}</small><h1>${E(s.name)}</h1><p>${E(date(s.days[0].date))} · ${s.days.length} jour${s.days.length>1?'s':''} · ${s.classMode?'Un jury par classe':'Jurys libres'}</p><div class="orow">${btn('tab',count?'Voir le planning':'Configurer la session','light',count?5:1)}${exercise?'':btn('demo','Exercice · 36','ghost')+btn('large','Exercice · 190','ghost')}</div></div><div class="oring" style="--pct:${pct}%"><strong>${pct} %</strong><span>affectés</span></div></div>
 <div class="ometrics">${metrics.map(([l,n,i])=>btn('tab',icon(glyphs[i])+'<b>'+n+'</b>'+l,'',i)).join('')}</div>
 <div class="orow v3sub">${btn('profile',E(modelName())+' · Régler les contraintes')}${btn('tab','Scénarios et diagnostics','',4)}</div><div class="ocol"><article>${heading('À vérifier',list.length+' point'+(list.length>1?'s':'')+' de contrôle',btn('tab','Ouvrir les jurys','',4))}${list.length?'<ul>'+list.map(a=>'<li>'+E(a)+'</li>').join('')+'</ul>':'<p class="ogood">Aucune anomalie détectée par le moteur.</p>'}</article>
 <article>${heading('Charge des jurys','Nombre de passages par jury')}${s.juries.map(j=>{const n=s.slots.filter(p=>p.jury===j.id).length;return `<p>${E(j.id)} · ${n}</p><progress value="${n}" max="${Math.max(1,...s.juries.map(k=>s.slots.filter(p=>p.jury===k.id).length))}"></progress>`}).join('')||'<p>Ajoutez les examinateurs et composez vos jurys.</p>'}</article></div>`;
}
const personRows=()=>s.teachers.map(t=>[t.id,label(t)]);
const juryRows=()=>s.juries.map(j=>[j.id,j.id+' · '+j.room]);
const dayRows=()=>s.days.map(d=>[d.date,date(d.date)]);
const range=r=>r.start+'–'+r.end;
const forms=(v)=>v.map(r=>r.date+' '+r.start+'-'+r.end).join(', ');
function parseRanges(text){
 const rows=text.split(',').filter(t=>t.trim()).map(t=>t.trim().match(/^(\d{4}-\d\d-\d\d) (\d\d:\d\d)-(\d\d:\d\d)$/));
 if(rows.some(r=>!r||!s.days.some(d=>d.date===r[1])||!valid(r[2],r[3])))return null;
 return rows.map(([,date,start,end])=>({date,start,end}));
}
function valid(a,b){return [a,b].every(t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t))&&a<b;}
function sessions(){
 return heading('Sessions','Chaque session conserve ses propres candidats et passages.',btn('new','Nouvelle session','primary')+btn('duplicate','Dupliquer les réglages')+(exercise?'':btn('copy','Copier l’oral classique')))+
 `<article>${table(['Session','Jours','Candidats',''],book.sessions.map((v,i)=>[E(v.name),v.days.length,v.students.length,btn('switch',i===book.active?'Active':'Ouvrir',i===book.active?'on':'',i)]))}</article>
 <article>${heading(E(s.name),s.indiv+' min en individuel · '+s.group+' min en groupe · '+s.gap+' min de délibération · '+s.size+' membre(s) minimum',btn('profile','Profil et règles')+btn('settings','Réglages')+btn('editday','Ajouter une journée','primary',-1))}
 ${table(['Date','Horaires','Pauses',''],s.days.map((d,i)=>[E(date(d.date)),E(range(d)),E(d.pauses.map(range).join(' · ')),btn('editday','Modifier','',i)+(s.days.length>1?btn('dropday','Retirer','',i):'')]))}</article>
 ${diskPanel()}<article><h3>Reprise des données</h3><p>« Copier l’oral classique » crée une nouvelle session à partir du projet chargé, y compris les groupes, les cours reconnus et les rotations. Les deux versions sont ensuite indépendantes. Les aménagements horaires sont à vérifier individuellement.</p>${exercise?'':btn('load','Ouvrir un projet .data')+btn('tab','Emplois du temps PRONOTE / EDT','',3)}</article>`;
}
function settings(newSession=false){
 const v=newSession?blank(''):s;
 modal(newSession?'Nouvelle session':'Réglages',field('name','Intitulé',v.name,'text','required list="omodel"')+'<datalist id="omodel"><option>Oral de stage</option><option>Oral blanc</option><option>Oral du DNB</option></datalist>'+
 (newSession?field('date','Première journée','','date','required'):'')+
 '<div class="ogrid">'+[['indiv','Individuel (min)',1],['group','Groupe (min)',1],['gap','Délibération (min)',0],['size','Membres minimum',1],['rate','Taux estimatif HSE (€)',0]].map(([k,l,m])=>field(k,l,v[k],'number','required min="'+m+'" max="600" step="'+(k==='rate'?'0.01':'1')+'"')).join('')+'</div>'+tick('classMode','Un jury par classe avec jurys complémentaires',v.classMode),f=>{
  if(!f.name.trim())return 'Indiquer un intitulé.';
  change(()=>{if(newSession){book.active=book.sessions.push(v)-1;day=0;v.days[0].date=f.date;}
  v.name=f.name.trim();v.classMode=!!f.classMode;for(const k of ['indiv','group','gap','size','rate'])v[k]=+f[k];});
 });
}
function editDay(i){
 const d=s.days[i]||blank().days[0];
 modal('Journée d’épreuve',field('date','Date',d.date,'date','required')+field('start','Ouverture',d.start,'time','required')+field('end','Fermeture',d.end,'time','required')+field('pauses','Pauses · 10:00-10:15, 12:00-13:00',d.pauses.map(p=>p.start+'-'+p.end).join(', ')),f=>{
 if(!valid(f.start,f.end)||s.days.some((q,k)=>k!==i&&q.date===f.date))return 'Vérifier la date unique et les horaires.';
 if(i>=0&&f.date!==d.date&&s.slots.some(p=>p.date===d.date))return 'Retirer les passages de cette date avant de la changer.';
 const pauses=f.pauses.split(',').filter(t=>t.trim()).map(t=>{const [start,end]=t.trim().split('-');return {start,end};});
 if(pauses.some(p=>!valid(p.start,p.end)||p.start<f.start||p.end>f.end))return 'Vérifier les pauses et leurs horaires.';
 change(()=>{s.days[i<0?s.days.length:i]={...f,pauses};s.days.sort((a,b)=>a.date.localeCompare(b.date));day=0;});
 });
}
function coursePanel(){
 if(exercise)return '';
 return '<article>'+heading('Emplois du temps','Les cours alimentent les estimations de service et de coût. Les passages et les membres déjà affectés sont conservés.',
 btn('pronote','Récupérer depuis PRONOTE','primary')+btn('edt','Importer un fichier EDT'))+
 '<div class="orow">'+select('courseDate','Journée de la session',dayRows(),s.days[day].date)+
 '<p>'+s.courses.filter(c=>c.date===s.days[day].date).length+' cours enregistrés pour cette journée</p></div>'+
 (s.classMode?'<p>Les rotations restent celles de la session. Pour préparer les seconds membres, utiliser les propositions par classe.</p>'+btn('rotations','Proposer les seconds membres'):'')+'</article>';
}
function startCourses(fromWeb){
 const target=s,d=s.days[day].date;
 if(!d)return warn('Indiquer la date de l’oral dans Sessions avant de lire les cours.');
 function preview(rows,origin){
  if(target!==s||!app.open||exercise||!s.days.some(x=>x.date===d))return;
  try{previewCourses(OralEDT.read(rows,d,s.teachers),d,origin);}
  catch{warn('Lecture impossible. Vérifier les colonnes Professeur, Classe, Jour, Heure début et Durée ou Heure fin.');}
 }
 if(fromWeb){
  ouvrirPontPronote('oral',{parent:app,date:d,classes:[...new Set(s.students.map(t=>t.classe).filter(Boolean))],preview});
  return;
 }
 const file=document.createElement('input');file.type='file';file.accept='.xlsx,.xls,.csv,.txt';
 file.onchange=async()=>{
  if(!file.files.length)return;
  try{
   const f=file.files[0],bytes=new Uint8Array(await f.arrayBuffer());
   let wb;
   if(/\.(csv|txt)$/i.test(f.name)){
    let text;
    try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{text=new TextDecoder('windows-1252').decode(bytes);}
    wb=XLSX.read(text,{type:'string',raw:true});
   }else wb=XLSX.read(bytes,{type:'array'});
   if(target!==s||!app.open||exercise)return;
   const read=name=>preview(XLSX.utils.sheet_to_json(wb.Sheets[name],{defval:''}),'EDT');
   if(wb.SheetNames.length===1)read(wb.SheetNames[0]);
   else modal('Feuille de cours',select('sheet','Choisir la feuille',wb.SheetNames.map(n=>[n,n])),v=>read(v.sheet),'Vérifier');
  }catch{warn('Impossible de lire cet export EDT. Utiliser un fichier Excel ou CSV.');}
 };
 file.click();
}
function previewCourses({groups,undated,invalid,other},d,origin){
 const summary=other+' hors date · '+invalid+' illisibles · '+undated+' sans date';
 if(!groups.length)return warn('Aucun cours importable le '+date(d)+'. '+summary+'. Vérifier les colonnes Professeur, Classe, Jour, Heure début et Durée ou Heure fin. Les données restent inchangées.');
 const rows=groups.map((g,i)=>[E(g.prof)+(g.ambiguous?'<p class="owarn">Homonymes</p>':''),
 '<details><summary>'+g.lessons.length+' cours</summary>'+g.lessons.map(c=>'<p>'+E(range(c)+' · '+c.classe+' '+c.matiere+(c.annule?' · annulé':''))+'</p>').join('')+'</details>',
 select('prof'+i,'Associer à',[['','Ignorer'],['new:','Ajouter à la session'],...s.teachers.map((t,k)=>['id:'+t.id,label(t)+' · '+(t.matiere||'fiche')+' n° '+(k+1)])],g.match?'id:'+g.match:'')]);
 const box=modal(origin+' · '+date(d),'<div class="oimport"><p>'+summary+'. Les noms sans correspondance unique sont ignorés jusqu’à votre choix.</p>'+
 table(['Nom dans la source','Horaires','Examinateur'],rows)+
 (undated?tick('confirmDate','Affecter les lignes sans date au '+E(date(d)),false):'')+
 select('mode','Traitement des cours',[['merge','Compléter sans doublon'],['replace','Remplacer les cours des personnes sélectionnées ce jour uniquement']],'merge')+
 '<p class="result" role="status"></p></div>',f=>{
  if(undated&&!f.confirmDate)return 'Confirmer la journée des lignes non datées.';
  const v=proposal(f);if(!v.picked)return 'Associer au moins un nom à une fiche ou choisir Ajouter à la session.';
  change(()=>{s.teachers=v.teachers;s.courses=v.courses;
   s.events.unshift(origin+' · '+date(d)+' · '+v.picked+' cours sélectionnés, '+v.skipped+' ignorés.');},
   origin+' · '+v.picked+' cours sélectionnés, '+v.skipped+' ignorés. Planning conservé. Annulation possible.');
 },'Appliquer à la session');
 function proposal(f){
  const teachers=s.teachers.slice(),lessons=[],ids=new Set();let skipped=0;
  groups.forEach((g,i)=>{
   const value=f['prof'+i];if(!value){skipped+=g.lessons.length;return;}
   const id=value==='new:'?uid():value.slice(3);
   if(value==='new:')teachers.push({...person({id,nom:g.prof}),matiere:g.lessons[0]?.matiere||''});
   ids.add(id);for(const c of g.lessons)lessons.push({...c,id});
  });
  const retained=s.courses.filter(c=>f.mode!=='replace'||c.date!==d||!ids.has(c.id));
  const signature=c=>JSON.stringify([c.date,c.id,c.start,c.end,PontPronote.normaliserClasse(c.classe)]);
  const unique=new Map(retained.map(c=>[signature(c),c]));
  for(const c of lessons)if(!unique.has(signature(c)))unique.set(signature(c),c);
  const added=[...unique.values()].slice(new Set(retained.map(signature)).size);
  return {teachers,courses:retained.concat(added),picked:lessons.length,skipped,added:added.length,removed:s.courses.length-retained.length};
 }
 function update(){
  const v=proposal(Object.fromEntries(new FormData(box.querySelector('form'))));
  const next=OralPlan.stats({...s,...v});
  box.querySelector('.result').textContent=v.added+' cours ajoutés · '+v.removed+' retirés · '+v.skipped+' ignorés · HSE estimées de '+stats.hours+' à '+next.hours+'.';
 }
 box.addEventListener('change',update);update();
}
function suggestRotations(){
 const d=s.days[day],v=copy(s),rows=[];
 const reserved=new Set(s.juries.flatMap(j=>j.members));
 for(const j of v.juries){
  if(j.complement||j.members.length!==1||!j.classe)continue;
  const lessons=s.courses.filter(c=>c.date===d.date&&!c.annule&&!reserved.has(c.id)&&OralJuryPP.classeCorrespond(c.classe,j.classe));
  const existing=j.rotation||[];
  const proposals=[];
  for(const c of lessons){
   const start=c.start>d.start?c.start:d.start,end=c.end<d.end?c.end:d.end;
   if(start>=end||d.pauses.some(p=>start>=p.start&&end<=p.end))continue;
   const overlaps=q=>q.date===d.date&&q.start<end&&q.end>start;
   if([...existing,...proposals].some(overlaps))continue;
   const t=s.teachers.find(p=>p.id===c.id);
   if(!t||t.avoid.includes(j.classe)||t.off.some(overlaps)||(t.startTime&&t.startTime>start)||(t.endTime&&t.endTime<end))continue;
   if(v.juries.some(other=>other.rotation?.some(q=>q.id===c.id&&overlaps(q)))||
      s.slots.some(p=>p.jury!==j.id&&p.members.includes(c.id)&&p.date===d.date&&min(OralPlan.timing(s,p).arrival)<min(end)&&min(OralPlan.timing(s,p).finish)>min(start)))continue;
   proposals.push({date:d.date,start,end,id:c.id});rows.push([E(j.id),E(start+'–'+end),E(label(t))]);
  }
  if(proposals.length)j.rotation=existing.concat(proposals);
 }
 if(!rows.length)return warn('Aucune plage supplémentaire disponible. Vérifier les cours et les jurys de classe ayant un seul membre permanent.');
 modal('Seconds membres · '+date(d.date),'<p>Compléter les plages libres à partir des cours de la classe. Les rotations et passages existants restent en place. Les nouvelles plages serviront au prochain calcul.</p>'+table(['Jury','Plage','Proposition'],rows),()=>change(()=>{s.juries=v.juries;}),'Compléter les rotations');
}

function directory(){
 const student=tab===2,list=student?s.students:s.teachers;
 return heading(tabs[tab]+' · '+list.length,'Horaires, groupes et incompatibilités',btn('person','Ajouter','primary',-1)+(exercise?'':btn('old','Import classique','',student?1:2)))+
 (student?'':coursePanel())+'<article>'+field('search','Rechercher un nom, une classe ou une discipline',filter,'search')+
 table([student?'Candidat':'Examinateur',student?'Classe · groupe':'Discipline','Langue',student?'Temps en plus':'Service','Indisponibilités',''],list.map((p,i)=>[E(label(p)),E(student?[p.classe,p.groupId].filter(Boolean).join(' · '):p.matiere),E(p.langue),student?(needsReview(p)?'À vérifier · ':'')+(+p.extra||0)+' min':(p.noHSE?'Hors HSE':(s.courses.filter(c=>c.id===p.id).length+' cours')),E(forms(p.off)),btn('person','Modifier','',i)]))+'</article>';
}
function editPerson(i){
 const student=tab===2,list=student?s.students:s.teachers,p=list[i]||person({id:uid()});
 modal(student?'Candidat':'Examinateur','<div class="ogrid">'+field('nom','Nom',p.nom,'text','required')+field('prenom','Prénom',p.prenom)+field('langue','Langue',p.langue)+
 (student?field('classe','Classe',p.classe)+field('sujet','Sujet',p.sujet)+field('parcours','Parcours',p.parcours)+field('groupId','Code du groupe',p.groupId||'')+field('extra','Temps supplémentaire (min)',p.extra||0,'number','min="0" max="300"')+(needsReview(p)?'<label class="otick"><input type="checkbox" name="verified" required>Je confirme la durée supplémentaire pour cet oral, y compris si elle est nulle.</label>':'')+select('avoid','Examinateurs exclus',personRows(),p.avoid,'multiple'):
 teacherFields(p)+field('matiere','Discipline',p.matiere)+field('startTime','Disponible dès',p.startTime,'time')+field('endTime','Jusqu’à',p.endTime,'time')+field('avoid','Classes exclues (virgules)',p.avoid.join(', '))+tick('noHSE','Hors HSE',p.noHSE))+'</div>'+field('off','Indisponibilités · AAAA-MM-JJ 09:00-10:00, …',forms(p.off))+halfDays(p)+
 (!student?field('lessons','Cours · AAAA-MM-JJ 09:00-10:00 3A, …',s.courses.filter(c=>c.id===p.id).map(c=>forms([c])+' '+c.classe).join(', ')):''),
 (f,data)=>{
 const off=parseRanges(f.off);if(!off)return 'Utiliser les dates de la session et le format indiqué.';
 const courses=[];
 delete f.half;
 for(const val of data.getAll('half'))if(!off.some(r=>forms([r])===val))off.push(...parseRanges(val));
 if(!student){
 f.classes=f.classes.split(',').map(t=>t.trim()).filter(Boolean);f.max=+f.max||0;f.pairs=data.getAll('pairs');
 if(f.startTime&&f.endTime&&!valid(f.startTime,f.endTime))return 'Vérifier la plage de disponibilité.';
 for(const val of f.lessons.split(',').filter(t=>t.trim())){
 const r=parseRanges(val.trim().slice(0,22));if(!r?.length)return 'Vérifier chaque cours et sa date.';
 const classe=val.trim().slice(22).trim();
 const previous=s.courses.find(c=>c.id===p.id&&c.date===r[0].date&&c.start===r[0].start&&c.end===r[0].end&&c.classe===classe);
 courses.push({...previous,...r[0],id:p.id,classe});}delete f.lessons;}
 if(student&&needsReview(p)){if(!f.verified)return 'Confirmer la durée.';delete f.verified;f.ttReview=false;}
 const avoid=student?data.getAll('avoid'):f.avoid.split(',').map(t=>t.trim()).filter(Boolean);
 change(()=>{list[i<0?list.length:i]={...p,...f,off,avoid,noHSE:!!f.noHSE,extra:+f.extra||0};
 if(!student)s.courses=s.courses.filter(c=>c.id!==p.id).concat(courses);});
 });
}
function editJury(i){
 const j=s.juries[i]||{id:'Jury '+(s.juries.length+1),members:[]};
 const affected=s.slots.filter(q=>q.jury===j.id);
 const total=affected.reduce((n,q)=>n+q.ids.length,0);
 modal('Composition du jury',field('id','Jury',j.id,'text',i>=0?'readonly':'required')+field('room','Salle',j.room,'text','required')+(j.room&&total?tick('ack','En cas de changement de salle, je confirme la réédition de '+total+' convocation(s), dont '+affected.filter(q=>q.lock||q.fixed).reduce((n,q)=>n+q.ids.length,0)+' verrouillée(s).',false):'')+field('classe','Classe de rattachement',j.classe)+tick('complement','Jury complémentaire',j.complement)+
 '<p>Membres permanents</p><div class="ogrid">'+personRows().map(([id,n])=>`<label class="otick"><input type="checkbox" name="members" value="${E(id)}" ${j.members.includes(id)?'checked':''}>${E(n)}</label>`).join('')+'</div>'+
 (j.rotation?'<p>'+j.rotation.length+' plages de rotation importées.</p>'+tick('remove','Convertir en jury fixe',false):'')+'<p>Les passages déjà calculés conservent leurs membres jusqu’au prochain calcul.</p>',(f,data)=>{
 if(!f.room.trim())return 'Préciser la salle.';
 if(f.room.trim()!==j.room&&j.room&&total&&!f.ack)return 'Confirmer le changement de salle et la réédition des convocations.';
 if(!f.id.trim()||s.juries.some((q,k)=>k!==i&&q.id===f.id.trim())||['__proto__','constructor','prototype'].includes(f.id.trim()))return 'Choisir un nom de jury unique.';
 const ids=data.getAll('members');
 if(rule('pair')==='hard'&&ids.some((id,k)=>conflict(s.teachers.find(t=>t.id===id),ids.slice(0,k))))return 'Cette paire d’examinateurs est exclue dans les règles.';
 change(()=>{const q={...j,id:f.id.trim(),room:f.room.trim(),classe:f.classe,complement:!!f.complement,members:data.getAll('members')};if(f.remove)delete q.rotation;s.juries[i<0?s.juries.length:i]=q;});
 });
}
function compare(items){
 return table(['Organisation','Placés','Jurys','Personnes','Cours touchés','HSE est.','Coût est.','Temps morts','Salles','Dernière fin','Alertes',''],items.map(({name,v,action})=>{
 const r=OralPlan.stats(v);return [E(name),r.placed+'/'+v.students.length,v.juries.length,r.people,r.cancelled,r.hours,v.rate?money(r.cost):'Taux à saisir',r.idle+' min',r.rooms,E(r.end||'—'),r.issues.length,action||''];}));
}
function requiredMinutes(v){
 const groups=new Map();
 for(const p of v.students){const k=p.groupId?'g'+p.groupId:'s'+p.id;const g=groups.get(k)||[];g.push(p);groups.set(k,g);}
 return [...groups.values()].reduce((sum,g)=>{
 const extra=Math.max(...g.map(p=>Number(p.extra)||0));
 return sum+(v.prep||0)+(g.length>1?v.group:v.indiv)+extra+Math.max(0,v.gap-(v.absorb?extra:0));
 },0);
}
function juryPage(){
 const needed=requiredMinutes(s);
 const per=s.days.reduce((n,d)=>n+min(d.end)-min(d.start)-d.pauses.reduce((a,p)=>a+min(p.end)-min(p.start),0),0);
 return heading('Jurys et scénarios',needed+' min de passages et délibérations · '+(per>0?Math.ceil(needed/per):'—')+' jury(s) au minimum théorique, avant contraintes.',btn('auto','Composer automatiquement')+btn('jury','Ajouter un jury','',-1)+btn('calc','Calculer','primary'))+
 strategyCard()+coursePanel()+'<article>'+table(['Jury','Salle','Membres permanents','Rotations','Passages',''],s.juries.map((j,i)=>[E(j.id),E(j.room),E(names(j.members)),j.rotation?'<details><summary>'+j.rotation.length+' plages</summary>'+j.rotation.map(r=>E(range(r)+' '+names([r.id]))).join('<br>')+'</details>':'Fixe',s.slots.filter(p=>p.jury===j.id).length,btn('diagnose','Diagnostic','',i)+btn('jury','Modifier','',i)+btn('dropjury','Retirer','',i)]))+'</article>'+
 '<article>'+heading('Comparer les organisations','Enregistrer une variante avant de modifier les horaires ou la composition.',btn('scenario','Mémoriser ce scénario','primary'))+
 compare([{name:'En cours',v:s},...s.scenarios.map((v,i)=>({name:v.title,v,action:btn('restore','Examiner','',i)+btn('removeScenario','Retirer','',i)}))])+
 '<p>Les cours touchés sont ceux qui chevauchent la présence en jury. Les HSE estiment le temps en jury hors cours, délibérations comprises, hors personnels exonérés. Les emplois du temps incomplets peuvent majorer le coût. '+s.courses.length+' cours pris en compte.</p></article>'+
 '<article>'+heading('Équité entre examinateurs','Temps cumulé, délibérations incluses')+table(['Examinateur','Passages','Présence','Temps morts','HSE est.'],stats.loads.map(l=>[E(names([l.id])),l.count,l.minutes+' min',l.idle+' min',l.hours]))+'</article>';
}
function propose(v,title,restore=false){
 if(s.students.some(needsReview)||v.students.some(needsReview))return warn('Confirmer les durées supplémentaires dans Candidats.');
 const r=OralPlan.stats(v);
 const dif=v.slots.filter(p=>!s.slots.some(q=>key(q)===key(p)&&q.date===p.date&&q.jury===p.jury&&q.start===p.start&&q.end===p.end&&String(p.members)===String(q.members)));
 const lost=s.slots.filter(p=>!v.slots.some(q=>key(q)===key(p)));
 modal(title,compare([{name:'Actuel',v:s},{name:'Proposé',v}])+'<p>'+dif.length+' passage(s) ajouté(s) ou modifié(s), '+lost.length+' retiré(s). '+(restore?'La restauration reprend aussi les candidats, contraintes, incidents et réglages du scénario, y compris les verrouillages.':'Les passages verrouillés restent en place.')+'</p>'+
 '<details><summary>Changements et contrôles</summary>'+[...dif.map(p=>date(p.date)+' · '+p.start+' · '+p.jury+' · '+names(p.ids,v.students)),...lost.map(p=>'Retrait · '+students(p)),...r.issues].map(x=>'<p>'+E(x)+'</p>').join('')+'</details>',()=>{
 change(()=>{book.sessions[book.active]={...copy(v),storageId:s.storageId,scenarios:s.scenarios};day=0;tab=5;},'Proposition appliquée. Annulation possible.');
 },'Appliquer la proposition');
}
function automatic(){
 const max=Math.floor(s.teachers.length/s.size);
 if(!max)return warn('Ajouter suffisamment d’examinateurs.');
 if(s.slots.some(p=>p.lock||p.fixed))return warn('La recomposition changerait les jurys verrouillés. Dupliquer les réglages ou lever les verrous.');
 const box=modal('Simuler une composition',field('n','Nombre de jurys',Math.min(max,s.juries.length||1),'number','required min="1" max="'+max+'"')+'<p>Les salles existantes sont reprises. Les nouvelles salles numérotées sont des hypothèses à confirmer. La simulation remplace les rotations par des équipes fixes, en répartissant les compétences linguistiques.</p>',f=>{
 const classes=[...new Set(s.students.map(p=>p.classe))];
 const v=copy(s);v.juries=Array.from({length:+f.n},(_,i)=>({id:'Jury '+(i+1),room:s.juries[i]?.room||'Salle proposée '+(i+1),members:[],classe:classes[i]||'',complement:i>=classes.length}));
 const pool=s.teachers.slice().sort((a,b)=>Number(!!b.langue)-Number(!!a.langue));
 for(let k=0;k<s.size;k++)for(const j of v.juries){
 const allowed=t=>rule('pair')!=='hard'||!conflict(t,j.members);
 let index=pool.findIndex(t=>allowed(t)&&(rule('pair')==='off'||!conflict(t,j.members))&&(rule('avoid')!=='hard'||!t.avoid.includes(j.classe))&&(!t.langue||!j.members.some(id=>s.teachers.find(u=>u.id===id)?.langue===t.langue)));
 if(index<0)index=pool.findIndex(allowed);
 if(index<0)return 'Aucune paire compatible dans cette composition. Modifier les jurys manuellement ou réduire leur nombre.';
 j.members.push(pool.splice(index,1)[0].id);}
 v.slots=OralPlan.plan(v);box.close();propose(v,'Simulation · '+f.n+' jurys');
 },'Simuler');
}
function warn(msg){notice=msg;render();}
function calc(){
 if(!s.days[0].date||!s.juries.length||!s.students.length)return warn('Renseigner dates, candidats et jurys avant le calcul.');
 propose({...s,slots:OralPlan.plan(s)},'Répartition proposée');
}
function board(){
 const list=current(),juries=s.juries.filter(j=>!filter||j.id===filter);
 const cards=j=>list.filter(p=>p.jury===j.id).map(p=>{
 const i=s.slots.indexOf(p),errs=OralPlan.check(s,p);
 return `<div class="oslot ${errs.length?'bad':''} ${p.lock||p.fixed?'locked':''}" draggable="${!p.lock&&!p.fixed}" data-p="${i}"><strong>${E(range(p))}</strong><b>${E(students(p))}</b><small>${E(names(p.members))}</small>${errs.length?'<small>'+E(errs.join(' · '))+'</small>':''}<div class="orow">${btn('move','Détails','',i)+btn('explain','Pourquoi ?','',i)}${btn('lock',p.lock?'Libérer':'Verrouiller','',i)}${p.fixed?'<small>Membres fixés</small>':''}</div></div>`;
 }).join('');
 const unplaced=pending();
 return heading('Planning',list.length+' passages ce jour · '+unplaced.length+' candidat(s) sans créneau',btn('calc','Recalculer et équilibrer','primary')+btn('view',view==='board'?'Liste':'Colonnes')+btn('lockday',list.length&&list.every(p=>p.lock)?'Libérer la journée':'Verrouiller la journée'))+
 days()+'<div class="orow">'+select('juryFilter','Jury',[['','Tous les jurys'],...juryRows()],filter)+btn('free','Chercher une place libre')+'</div>'+
 (unplaced.length?'<details class="owarn"><summary>'+unplaced.length+' candidat(s) à placer</summary>'+unplaced.map(p=>btn('place',E(label(p)),'',s.students.indexOf(p))).join('')+'</details>':'')+
 (view==='board'?'<div class="oboard">'+juries.map(j=>`<section class="ojury" data-j="${E(j.id)}"><h3>${E(j.id)} · ${E(j.room)}</h3>${btn('lockjury','Verrouiller / libérer','',s.juries.indexOf(j))}${cards(j)||'<p>Aucun passage</p>'}</section>`).join('')+'</div>':
 table(['Horaire','Jury','Salle','Candidats','Examinateurs',''],list.filter(p=>!filter||p.jury===filter).map(p=>[E(range(p)),E(p.jury),E(room(p)),E(students(p)),E(names(p.members)),btn('move','Détails','',s.slots.indexOf(p))])))+
 (!s.juries.length?btn('tab','Préparer les jurys','primary',4):'');
}
function membersAt(j,d,t){
 const r=j.rotation?.find(a=>a.date===d&&a.start<=t&&t<a.end);return [...j.members,...(r?[r.id]:[])];
}
function move(i,jury,at){
 const p=s.slots[i];
 if(!p)return;
 const html=select('jury','Jury',juryRows(),jury||p.jury)+select('date','Jour',dayRows(),p.date)+field('start','Début',at||p.start,'time','required')+
 tick('lock','Verrouiller la convocation',p.lock)+tick('fixed','Conserver les membres actuels et figer ce passage',p.fixed)+
 '<p>Pour déplacer un passage déjà verrouillé, libérer d’abord ses verrous. Le recalcul conserve tout passage portant au moins un verrou.</p>'+btn('seek','Autres places libres','',i)+btn('unplace','Retirer du planning','',i);
 modal(students(p),html,f=>{
 const diff=p.date!==f.date||p.start!==f.start||p.jury!==f.jury;
 if(diff&&(p.lock||p.fixed))return 'Libérer les verrous avant de déplacer le passage.';
 const j=s.juries.find(q=>q.id===f.jury);
 const q={...p,...f,lock:!!f.lock,fixed:!!f.fixed,end:hm(min(f.start)+min(p.end)-min(p.start)),members:!diff||f.fixed?p.members:membersAt(j,f.date,f.start)};
 const errs=OralPlan.check({...s,slots:s.slots.filter(a=>a!==p)},q);
 if(diff&&errs.length)return errs.join(' · ');
 change(()=>{s.slots[i]=q;day=s.days.findIndex(d=>d.date===f.date);});
 });
}
function free(i,placed=false){
 const old=placed?s.slots[i]:null;
 if(old&&(old.lock||old.fixed))return warn('Libérer les verrous de ce passage en premier.');
 const t=s.students[i];
 if(!old&&!t)return warn('Sélectionner un candidat à placer ou ouvrir les détails d’un passage.');
 const ids=old?old.ids:s.students.filter(q=>q===t||t.groupId&&q.groupId===t.groupId).map(q=>q.id);
 const options=[];
 const js=filter?s.juries.filter(j=>j.id===filter):s.juries;
 for(const d of s.days)for(const j of js){
 const v={...s,students:s.students.filter(p=>ids.includes(p.id)),days:[d],juries:[j],slots:s.slots.filter(p=>p!==old).map(p=>({...p,lock:true}))};
 const a=OralPlan.plan(v).find(p=>p.ids.includes(ids[0])&&p.ids.length===ids.length);
 if(a&&!OralPlan.check({...s,slots:s.slots.filter(p=>p!==old)},a).length)options.push(a);
 }
 if(!options.length)return warn('Aucune place compatible. Vérifier les pauses, les langues, les exclusions, les membres et les salles.');
 modal(names(ids,s.students),select('pos','Première place compatible par jury et par jour',options.map((p,n)=>[n,date(p.date)+' · '+range(p)+' · '+p.jury]),0)+tick('lock','Verrouiller après placement',true),f=>{
 change(()=>{const q=options[+f.pos];q.lock=!!f.lock;s.slots=s.slots.filter(p=>p!==old).concat(q);day=s.days.findIndex(d=>d.date===q.date);});
 },'Placer');
}
function live(){
 return heading('Jour J','Les remplacements préservent les convocations des candidats.',btn('absent','Remplacer un examinateur','primary')+btn('incident','Consigner un incident'))+days()+
 '<article class="olive">'+table(['Horaire','Jury · salle','Candidats','Examinateurs','Pointage'],current().map(p=>[E(range(p)),E(p.jury+' · '+room(p)),E(students(p)),E(names(p.members)),p.ids.map(id=>btn('attend',E(names([id],s.students))+' · '+E(s.attendance?.[id]||'À pointer'),'',s.students.findIndex(t=>t.id===id))).join('')]))+'</article>'+
 '<article><h3>Journal de session</h3>'+s.events.map(t=>'<p>'+E(t)+'</p>').join('')+'</article>';
}
function absence(){
 const d=s.days[day],ids=new Set(current().flatMap(p=>p.members));
 if(!ids.size)return warn('Aucune permanence prévue ce jour.');
 const box=modal('Signaler une absence',select('id','Personne absente',personRows().filter(([id])=>ids.has(id)))+field('start','Début',d.start,'time','required')+field('end','Fin',d.end,'time','required'),f=>{
 if(!valid(f.start,f.end))return 'Plage horaire invalide.';
 const hits=current().filter(p=>p.members.includes(f.id)&&min(OralPlan.timing(s,p).arrival)<min(f.end)&&min(OralPlan.timing(s,p).finish)>min(f.start));
 if(!hits.length)return 'Aucun passage concerné sur cette plage.';
 if(hits.some(p=>p.fixed))return 'Composition figée. Libérer les membres dans les détails du planning.';
 const options=s.teachers.filter(t=>t.id!==f.id).map(t=>{
 const v=copy(s),changed=hits.map(p=>v.slots[s.slots.indexOf(p)]);
 for(const q of changed)q.members=q.members.map(id=>id===f.id?t.id:id);
 const issues=[...new Set(changed.flatMap(q=>OralPlan.check(v,q)))];
 const r=issues.length?null:OralPlan.stats(v);
 const lessons=s.courses.filter(c=>c.id===t.id&&c.date===d.date);
 return {t,issues,r,lessons};
 }).sort((a,b)=>a.issues.length-b.issues.length||(a.r?.hours||0)-(b.r?.hours||0));
 const ok=options.filter(a=>!a.issues.length);
 box.close();
 modal('Remplacer '+names([f.id]),'<p>'+hits.length+' passages · '+E(date(d.date))+' · '+E(range(f))+'. Les passages modifiés seront figés. Vérifier la disponibilité auprès du collègue.</p>'+
 table(['Heure','Salle','Jury'],hits.map(p=>[E(range(p)),E(room(p)),E(p.jury)]))+
 select('who','Remplaçant pour toute la plage',[['','Laisser à arbitrer'],...ok.map(a=>[a.t.id,label(a.t)])],ok[0]?.t.id||'')+
 table(['Personne','Disponibilité / conflit','Écart HSE','Écart coût'],options.map(a=>[E(label(a.t)),E(a.issues.join(' · ')||(a.lessons.length?'EDT renseigné · '+(a.r.cancelled-stats.cancelled)+' cours touché(s) en plus':'EDT inconnu')),a.r?(a.r.hours-stats.hours).toFixed(2):'—',a.r&&s.rate?money(a.r.cost-stats.cost):'—'])),g=>{
 change(()=>{
 s.teachers.find(t=>t.id===f.id).off.push({date:d.date,start:f.start,end:f.end});
 for(const p of hits){p.lock=true;if(g.who){p.members=p.members.map(id=>id===f.id?g.who:id);p.fixed=true;}}
 s.events.unshift(date(d.date)+' · '+range(f)+' · '+names([f.id])+' → '+(g.who?names([g.who]):'À arbitrer')+' · '+hits.length+' passages. Rééditer le service des examinateurs et les listes des jurys concernés.');
 },g.who?'Remplacement effectué. Les horaires des candidats sont inchangés.':'Absence enregistrée. Remplacement à arbitrer.');
 },'Confirmer');
 },'Chercher des remplaçants');
}
const docNames=['Planning général','Convocations des candidats','Services des examinateurs','Émargement par jury','Affichage des salles','Pochettes de jury','Fiches d’évaluation'];
function instructions(show,minutes){
 return "Le candidat devra se présenter muni d'une pièce d'identité et de la présente convocation."+
  (show&&minutes?" Il est impératif d'arriver au moins "+minutes+" minutes avant l'heure de passage indiquée.":'');
}
function convocSettings(){
 const legacy=exercise?null:DB.oralConfig?.convocParams;
 const showArrival=s.showArrival??legacy?.showArrival??true;
 const offset=Math.max(+s.prep||0,+(s.offset??legacy?.offset??15)||0);
 const standard=instructions(showArrival,offset);
 let custom=s.message;
 if(!s.customConvoc&&s.message==='Présentez-vous à l’heure indiquée avec cette convocation.'){
  custom=legacy?.text;
  if(custom===instructions(true,15)||custom===instructions(legacy?.showArrival,legacy?.offset))custom=null;
 }
 return {offset,showArrival,text:custom??standard,standard,sign:s.sign};
}
function customize(){
 const c=convocSettings();
 const box=modal('Documents',field('heading','Établissement',s.heading)+
 tick('showArrival','Afficher l’heure de convocation',c.showArrival)+
 field('offset','Accueil avant le passage (min)',c.offset,'number','required min="'+(+s.prep||0)+'" max="360"')+
 '<p>Prévoir au moins la durée de préparation ('+(+s.prep||0)+' min). Le planning des jurys reste inchangé.</p>'+
 '<label>Consignes importantes<textarea rows="5" name="message">'+E(c.text)+'</textarea></label>'+
 field('sign','Signataire',s.sign),f=>change(()=>Object.assign(s,{...f,offset:+f.offset,showArrival:!!f.showArrival,
 message:f.message===standard()?null:f.message,customConvoc:true})));
 const fields=box.querySelector('form').elements;
 let last=c.standard;
 function standard(){
  return instructions(fields.showArrival.checked,+fields.offset.value);
 }
 box.oninput=()=>{if(fields.message.value===last)fields.message.value=standard();last=standard();};
}
function candidateLetters(){
 const cfg=exercise?{}:DB.config,opts=convocSettings();
 if(s.profile==='stage'||(!s.profile&&/oral de stage/i.test(s.name)))opts.title='CONVOCATION - ORAL DE STAGE';
 else if(s.profile==='custom'&&!/dnb/i.test(s.name))opts.title='CONVOCATION - ÉPREUVE ORALE';
 const pupils=new Map(s.students.map(t=>[t.id,t]));
 const rows=ordered().flatMap(p=>p.ids.map(id=>({t:pupils.get(id),p}))).filter(x=>x.t);
 rows.sort((a,b)=>(a.t.classe||'').localeCompare(b.t.classe||'','fr')||a.t.nom.localeCompare(b.t.nom,'fr'));
 return rows.map(({t,p})=>oralConvocationData(t,{date:p.date,jury:p.jury,room:room(p),start:p.start},cfg,opts));
}
function candidateSheet(m,mark,c){
 return '<section class="osheet oconv">'+mark+'<h2>'+E(c.title)+'</h2><div class="odate">Épreuve orale · Date de l’épreuve : '+E(c.date)+'</div>'+
 '<div class="ocadre"><strong>'+E(c.identity)+'</strong><div>Classe : '+E(c.classe)+'</div><b>Parcours : '+E(c.parcours)+'</b><div><b>Sujet : </b>'+E(c.sujet)+'</div></div>'+
 '<div class="ocadre"><b>'+E(c.jury)+'</b>'+(c.arrival?'<div class="oaccueil">HEURE DE CONVOCATION : '+E(c.arrival)+'</div>':'')+'<strong>Heure de passage : '+E(c.start)+'</strong></div>'+
 (c.text?'<div class="oconsignes"><b>CONSIGNES IMPORTANTES :</b><br>'+E(c.text)+'</div>':'')+
 '<div class="osign">'+E(c.place)+'<br><b>'+E(c.director)+'<br>'+E(c.sign)+'</b>'+
 (/^data:image\/(png|jpe?g);base64,/i.test(c.signature)?'<img alt="Signature" src="'+E(c.signature)+'">':'')+'</div>'+
 '<footer>'+E(m.footerName)+' · '+E(m.session)+'</footer></section>';
}
function editionMeta(){
 const e=exercise?{nom:'Collège fictif',academie:'',rne:''}:PDF_CHARTE.etablissement();
 const nom=s.heading||e.nom;
 return {nom:nom+(e.ville&&!nom.includes(e.ville)?' – '+e.ville:''),academie:e.academie,rne:e.rne,
 logo:!exercise&&/^data:image\/(png|jpe?g);base64,/i.test(DB.config.logo)?DB.config.logo:'',footerName:nom,
 session:doc==='1'&&!exercise&&!s.profile&&s.name==='Oral du DNB'?PDF_CHARTE.libelleSession():s.name,index:doc,letters:doc==='1'?candidateLetters():[]};
}
function sheets(){
 const rows=ordered(),m=editionMeta();
 const info=[m.academie,m.rne?'RNE '+m.rne:''].filter(Boolean).join(' · ');
 const mark='<header class="omarque"><img alt="République française" src="'+CHARTE_ETAT_RESSOURCES.blocMarque+'"><div><strong>'+E(m.nom)+'</strong><br>'+E(info)+(doc==='1'?'<br>'+E(m.session):'')+'</div>'+(m.logo?'<img alt="" src="'+E(m.logo)+'">':'')+'</header>';
 function sheet(title,body){return '<section class="osheet" data-edition="'+doc+'">'+mark+'<h2>'+E(title)+'</h2><h3 class="osession">'+E(m.session)+'</h3>'+body+'<p>'+E(s.sign)+'</p>'+(['4','5'].includes(doc)?'':'<footer>'+E(m.nom)+' · '+E(m.session)+'</footer>')+'</section>';}
 if(doc==='6')return feedbackSheets(rows,sheet);
 const line=p=>[E(date(p.date)),E(OralPlan.timing(s,p).arrival),E(range(p)),E(p.jury),E(room(p))];
 const cols=['Jour','Arrivée','Passage','Jury','Salle'];
 if(doc==='1')return m.letters.map(c=>candidateSheet(m,mark,c)).join('');
 if(doc==='2')return s.teachers.map(t=>{const ps=rows.filter(p=>p.members.includes(t.id));return ps.length?sheet('Service · '+label(t),table([...cols,'Fin avec délibération','Candidats'],ps.map(p=>[...line(p),E(OralPlan.timing(s,p).finish),E(students(p))]))):'';}).join('');
 if(['3','4','5'].includes(doc))return s.days.flatMap(d=>s.juries.map(j=>{
 const ps=rows.filter(p=>p.jury===j.id&&p.date===d.date);
 if(!ps.length)return '';
 const extra=doc==='3'?['Signature']:doc==='5'?['Sujet','Examinateurs']:[];
 return sheet(docNames[+doc]+' · '+j.id+' · '+j.room+' · '+date(d.date),table(['Arrivée','Passage','Candidat',...extra],ps.flatMap(p=>p.ids.map(id=>[E(OralPlan.timing(s,p).arrival),E(p.start),E(names([id],s.students)),...(doc==='3'?['________________']:doc==='5'?[E(s.students.find(t=>t.id===id)?.sujet),E(names(p.members))]:[])]))));
 })).join('');
 return sheet('Planning général',table([...cols,'Candidats','Examinateurs'],rows.map(p=>[...line(p),E(students(p)),E(names(p.members))])));
}
const modelOptions={parcours:true,sujet:true};
let edition;
function generateModel(n,word=false){
 const base=exercise?null:classicSnapshot();
 return OralModeles.produce(n,s,s.days[day],exercise,base,{...modelOptions,word});
}
async function editableModel(){
 const button=$('[data-a="editable"]');
 button.disabled=true;button.textContent='Préparation du Word…';
 try{
  const candidate=doc==='1';
  const pages=candidate?PDF_CHARTE.produire(()=>OralCharte.pdf($('.oprint'),docNames[1],editionMeta()),true):generateModel(+doc,true);
  await OralWordLayout.download(pages, candidate?'Convocations des candidats':edition.nom.replace(/\.pdf$/i,''),candidate?{model:52}:recipe());
 }catch(e){warn('Export Word impossible. '+e.message);}
 finally{button.disabled=false;button.textContent='Word modifiable';}
}
function recipe(){return {model:+doc,date:s.days[day]?.date,options:{...modelOptions},session:DB.oralStudio?.active};}
function downloadOriginal(){
 if(!edition)return;
 if(window.Controle?.draft())previewModel();
 if(!edition)return;
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([edition.bytes],{type:'application/pdf'}));
 a.download=window.Controle?.file(edition.nom,new Blob([edition.bytes]),recipe())||edition.nom;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
function previewModel(){
 edition=null;
 const zone=$('[data-original-view]');
 if(!zone)return;
 try{
  edition=generateModel(+doc);
  $('[data-a="original"]').disabled=false;
  $('[data-a="editable"]').disabled=false;
  OralRendu.mount(zone,edition.bytes,OralModeles.titles.get(+doc));
 }catch(e){zone.textContent=e.message;zone.className='owarn';}
}
function documents(){
 const M=OralModeles,n=+doc;
 const visible=k=>(s.classMode||![58,59].includes(k))&&(!exercise||!M.grades(k));
 const classic=M.groups.map(([title,list])=>'<section><h3>'+title+'</h3>'+list.filter(([k])=>visible(k)).map(([k,name])=>btn('model',name,(k===52?n===1:k===n)?'on':'',k)).join('')+'</section>').join('');
 const selection=M.titles.has(n)?'<article class="omodel">'+heading(M.titles.get(n),M.global(n)?'Session entière':date(s.days[day]?.date),'<button class="primary" data-a="original" disabled>Télécharger le PDF</button><button data-a="editable" disabled>Word modifiable</button>')+
 (!M.global(n)&&s.days.length>1?days():'')+
 ([45,55].includes(n)?'<div class="orow">'+(n===45?tick('modelParcours','Parcours',modelOptions.parcours):'')+tick('modelSujet','Sujets',modelOptions.sujet)+'</div>':'')+
 ([41,47].includes(n)&&!exercise&&!DB.oralConfig?.grille?.prestation?.criteres?.length&&!DB.oralConfig?.grille?.contenu?.criteres?.length?'<p class="owarn">Aucun critère enregistré. Compléter la grille dans le module classique avant diffusion.</p>':'')+
 (n===54&&s.prep?'<p>La convocation indique le début du passage. Les horaires de préparation et de fin de service figurent dans Services des examinateurs.</p>':'')+
 '<div data-original-view></div></article>':
 (doc!==''&&s.slots.length?'<div class="orow">'+btn('pdf','Télécharger le PDF','primary')+btn('print','Imprimer')+(n===1?btn('editable','Word modifiable')+btn('word','Word simplifié'):btn('word','Word modifiable'))+'</div><div class="oprint">'+sheets()+'</div>':'');
 return heading('Documents et résultats','Choisir une édition pour la prévisualiser.',btn('assessment','Régler la fiche')+btn('mail','Courriels')+btn('texts','Personnaliser')+btn('excel','Classeur Excel'))+
 (issues().length?'<p class="owarn">Contrôles en attente. Vérifier les anomalies dans Pilotage avant diffusion.</p>':'')+
 '<article class="ocatalog">'+classic+'</article>'+
 '<details class="ovariants" '+(n>0&&n<7&&n!==1||doc==='0'?'open':'')+'><summary>Éditions complémentaires et Word modifiable</summary><div class="orow">'+docNames.map((name,i)=>btn('doc',i===6?'Bilan personnalisé':name,doc===String(i)?'on':'',i)).join('')+'</div></details>'+
 '<details class="ovariants"><summary>Tableaux Excel du module classique</summary><div class="orow">'+M.excel.filter(([k])=>visible(k)).map(([k,name])=>btn('xmodel',name,'',k)).join('')+'</div>'+(s.days.length>1?'<p>Journée de la répartition</p>'+days():'')+'</details>'+
 selection+
 (exercise?'':'<article>'+heading('Module classique','Les réglages des grilles et la saisie des notes restent accessibles ici. Vérifier le planning avant tout transfert.',btn('bridge','Vérifier le transfert'))+'<div class="orow">'+[4,5,6,7,8,9].map(i=>btn('old',['Grilles','Secrétariat','Notes','Résultats','Harmonisation','Statistiques'][i-4],'',i)).join('')+'</div></article>');
}
function excel(){
 const tables=[],add=(name,rows)=>tables.push({name,rows});
 add('Passages',[['Date','Arrivée','Début','Fin','Fin du service','Jury','Salle','Candidats','Examinateurs'],...ordered().map(p=>[p.date,OralPlan.timing(s,p).arrival,p.start,p.end,OralPlan.timing(s,p).finish,p.jury,room(p),students(p),names(p.members)])]);
 add('Services',[['Nom','Passages','Minutes','Temps morts','HSE estimées'],...stats.loads.map(l=>[names([l.id]),l.count,l.minutes,l.idle,l.hours])]);
 add('Scénarios',[['Organisation','Placés','Personnes','Cours touchés','HSE est.','Coût est.','Fin','Salles','Temps morts'],...[s,...s.scenarios].map(q=>{const r=OralPlan.stats(q);return [q.title||q.name,r.placed,r.people,r.cancelled,r.hours,q.rate?r.cost:'',r.end,r.rooms,r.idle];})]);
 OralCharte.excel(tables,editionMeta()).catch(e=>warn('Export Excel impossible. '+e.message));
}
function bridge(){
 if(s.prep||s.absorb)return warn('Le module classique ne gère pas ces horaires de préparation ou de délibération. Utiliser les documents de cette session.');
 const base=source(),o=DB.oralConfig;
 if(s.days.length!==1)return warn('Le module classique accepte une seule journée. Utiliser les documents de cette session.');
 if(!s.slots.length)return warn('Aucun passage à transférer.');
 if(stats.issues.length)return warn('Corriger les anomalies dans Pilotage avant le transfert.');
 if(s.days[0].date!==base.days[0].date)return warn('La date diffère de celle du classique. Vérifier les deux sessions.');
 const same=(a,b)=>JSON.stringify(a.slice().sort())===JSON.stringify(b.slice().sort());
 if(!same(s.students.map(t=>t.id),o.students.map(t=>String(t.id)))||s.slots.some(p=>{
 const j=base.juries.find(q=>q.id===p.jury);return !j||j.room!==room(p)||!same(p.members,membersAt(j,p.date,p.start));
 }))return warn('Candidats, salles ou rotations différents du classique. Utiliser les documents de cette session.');
 modal('Transférer au module classique','<p>Écarts relevés · '+E(differences(s,base).join(', ')||'aucun')+'</p><p>Seule la répartition des passages sera remplacée dans cette copie. Une sauvegarde complète sera téléchargée avant transfert. Les notes et fiches des candidats restent celles du module classique. Ce transfert est indépendant de l’annulation de l’atelier.</p>',()=>{
 saveGlobalData();
 const out=Object.create(null);
 for(const p of ordered()){
 const list=p.ids.map(id=>o.students.find(t=>String(t.id)===id));
 (out[p.jury]??=[]).push({type:list.length>1?'group':'indiv',theme:list[0].parcours||'',langue:list[0].langue||null,students:list,startTime:p.start,endTime:p.end});
 }
 const previous=o.distribution;o.distribution=out;const after=source();
 if(o.modeJury==='classe'&&s.slots.some(p=>{const j=after.juries.find(q=>q.id===p.jury);return !j||!same(p.members,membersAt(j,p.date,p.start));})){o.distribution=previous;return 'Les rotations recalculées diffèrent. Transfert annulé.';}
 save();warn('Répartition transférée dans la copie classique.');
 },'Sauvegarder et transférer');
}
function render(){
 if(day<0||day>=s.days.length)day=0;
 stats=OralPlan.stats(s);
 const y=app.scrollTop;
 app.innerHTML=`<header class="otop"><strong>${icon('microphone-lines')}Orga / Oral</strong><span>${exercise?'EXERCICE · ':''}${E(s.name)}</span><div class="orow">
 ${undo.length?btn('undo','Annuler'):''}${redo.length?btn('redo','Rétablir'):''}
 ${exercise?btn('exit','Quitter l’exercice','primary'):btn('load','Ouvrir')+btn('save','Sauvegarder','primary')+btn('center',window.Controle?.draft()?'Brouillon · Contrôles':'Contrôles')+btn('close','Orga Exam')}</div></header>
 <nav aria-label="Espaces de l’oral">${tabs.map((t,i)=>btn('tab',icon(glyphs[i])+t,i===tab?'on':'',i)).join('')}</nav>
 <main>${linkStatus()}${exercise?'':'<p role="status" data-disk>'+E(diskNote)+'</p>'}${notice?'<p class="onote" role="status">'+E(notice)+'</p>':''}${[dashboard,sessions,directory,directory,juryPage,board,live,documents][tab]()}</main>`;
 notice='';app.scrollTop=y;const active=$('nav .on');active.setAttribute('aria-current','page');active.parentElement.scrollLeft=Math.max(0,active.offsetLeft-active.parentElement.clientWidth/2);
 if(tab===2||tab===3)search();
 if(tab===7)previewModel();else edition=null;
}
function search(){all('tbody tr').forEach(r=>r.hidden=!r.textContent.toLowerCase().includes(filter.toLowerCase()));}
function jump(i){tab=i;filter='';doc='';render();app.scrollTop=0;$('nav .on').focus({preventScroll:true});}
function addSession(v){change(()=>{book.active=book.sessions.push(v)-1;day=0;tab=1;filter='';});}
function switchDemo(on,large=false){
 if(on){exercise=true;use({active:0,sessions:[large?largeDemo():demo()]});}else{exercise=false;use(DB.oralStudio||{active:0,sessions:[source()]});}
 undo=[];redo=[];jump(0);
}
function load(){
 const input=document.createElement('input');input.type='file';input.accept='.data,.json';
 input.onchange=async()=>{
 try{
 const raw=normalizeDB(JSON.parse(await input.files[0].text()));
 const sessions=raw.oralStudio?.sessions;
 if(sessions){for(const v of sessions)OralPlan.stats(v);if(!sessions[raw.oralStudio.active])throw Error('session absente');}
 modal('Ouvrir une sauvegarde','<p>Le projet de cette copie sera remplacé. Sauvegarder d’abord les changements à conserver. Le fichier d’origine restera intact.</p>',()=>{
 const old=DB;
 try{
  DB=raw;
  refreshRestoredProject();
  use(DB.oralStudio||{active:0,sessions:[source()]});
  detachProject();
  undo=[];redo=[];
  notice='Projet chargé depuis le fichier.';
  acceptProjectChoice();jump(0);save();
 app.dataset.restored='true';
 document.getElementById('restore-current-project')?.remove();}
 catch(e){DB=old;refreshRestoredProject();use(DB.oralStudio||{active:0,sessions:[source()]});return 'Projet incompatible. '+e.message;}
 },'Ouvrir la copie');
 }catch(e){warn('Lecture impossible. '+e.message);}
 };input.click();
}
const actions={
 center:()=>window.Controle.open(),profile,simulate,diagnose,large:()=>switchDemo(true,true),assessment,mail:emailDraft,word,explain,
 folder,versions,bind:()=>bindDisk(),diskCopy:()=>bindDisk(true),
 stopDisk:()=>{disk.stop(s.storageId);diskNote='Liaison suspendue pour cette session.';render();},
 pronote:()=>startCourses(true),edt:()=>startCourses(false),rotations:suggestRotations,
 tab:jump,close:()=>app.close(),demo:()=>switchDemo(true),exit:()=>switchDemo(false),save:()=>{save();saveGlobalData();},load,
 old:i=>{app.close();document.querySelectorAll('#oralDNBMenu button')[i].click();},
 new:()=>settings(true),settings:()=>settings(),copy:()=>addSession(source()),
 duplicate:()=>{const x=blank(s.name+' · copie');for(const k of ['days','indiv','group','gap','size','rate','classMode','heading','message','sign','rules','profile','prep','absorb','late','strategy','feedback'])if(s[k]!==undefined)x[k]=copy(s[k]);addSession(x);},
 switch:i=>{use({...book,active:i});save();jump(0);},editday:editDay,
 dropday:i=>s.slots.some(p=>p.date===s.days[i].date)?warn('Cette journée contient des passages.'):change(()=>{s.days.splice(i,1);day=0;}),
 person:editPerson,jury:editJury,dropjury:i=>s.slots.some(p=>p.jury===s.juries[i].id)?warn('Ce jury a encore des passages.'):change(()=>s.juries.splice(i,1)),
 auto:automatic,calc,scenario:()=>modal('Mémoriser le scénario',field('title','Nom du scénario','Variante '+(s.scenarios.length+1),'text','required'),f=>change(()=>s.scenarios.push(copy({...s,title:f.title,scenarios:[]})))),
 restore:i=>propose(s.scenarios[i],'Reprendre ce scénario',true),removeScenario:i=>change(()=>s.scenarios.splice(i,1)),
 view:()=>{view=view==='board'?'list':'board';render();},day:i=>{day=i;render();},
 lock:i=>change(()=>s.slots[i].lock=!s.slots[i].lock),
 lockday:()=>toggle(current()),lockjury:i=>toggle(current().filter(p=>p.jury===s.juries[i].id)),
 move:i=>move(i),place:i=>free(i),seek:i=>{$('.opop').close();free(i,true);},
 free:()=>{const t=pending()[0];if(t)free(s.students.indexOf(t));else warn('Tous les candidats sont placés. Ouvrir un passage pour rechercher un autre horaire.');},
 unplace:i=>{if(s.slots[i].fixed||s.slots[i].lock){$('.opop [role=alert]').textContent='Libérer les verrous au préalable.';return;}change(()=>s.slots.splice(i,1));},
 absent:absence,attend:i=>change(()=>{const id=s.students[i].id;s.attendance??={};s.attendance[id]=({'Présent':'Absent','Absent':'À pointer'})[s.attendance[id]]||'Présent';}),
 incident:()=>modal('Incident',field('info','Fait constaté et action prise','','text','required maxlength="300"'),f=>change(()=>s.events.unshift(date(s.days[day].date)+' · '+new Date().toLocaleTimeString('fr-FR')+' · '+f.info))),
 model:i=>{doc=String(i===52?1:i);render();($('.omodel')||$('.oprint')?.previousElementSibling)?.scrollIntoView({block:'start'});},
 editable:editableModel,original:downloadOriginal,xmodel:i=>{try{generateModel(i);}catch(e){warn(e.message);}},
 texts:customize,
 doc:i=>{doc=String(i);render();},excel,bridge,pdf:()=>{try{OralCharte.pdf($('.oprint'),docNames[+doc],editionMeta());}catch(e){warn('Export PDF impossible. '+e.message);}},print:()=>{document.body.classList.add('oral-print');window.print();},
 undo:()=>history(undo,redo),redo:()=>history(redo,undo)
};
function toggle(rows){const v=!rows.every(p=>p.lock);change(()=>rows.forEach(p=>p.lock=v));}
function history(a,b){if(!a.length)return;b.push(copy(book));use(a.pop());save();render();}
app.addEventListener('click',e=>{const b=e.target.closest('button[data-a]');if(!b)return;if(['simulate','calc','auto','bridge','place','free','seek','restore','move'].includes(b.dataset.a)&&s.students.some(needsReview)){
 warn('Confirmer les durées supplémentaires dans Candidats avant cette opération.');return;
 }
 const fn=actions[b.dataset.a];if(fn)fn(Number(b.dataset.i));});
app.addEventListener('input',e=>{if(e.target.name==='half'){
 const input=e.target.form.elements.off;
 const values=new Set(input.value.split(',').map(x=>x.trim()).filter(Boolean));
 if(e.target.checked)values.add(e.target.value);else values.delete(e.target.value);
 input.value=[...values].join(', ');
 }
 if(e.target.name==='search'){filter=e.target.value;search();}});
app.addEventListener('change',e=>{
 if(e.target.name==='modelParcours'||e.target.name==='modelSujet'){
  modelOptions[e.target.name==='modelParcours'?'parcours':'sujet']=e.target.checked;
  $('[data-a="original"]').disabled=true;previewModel();
 }
 if(e.target.name==='courseDate'){day=s.days.findIndex(d=>d.date===e.target.value);render();}if(e.target.name==='juryFilter'){filter=e.target.value;render();}});
app.addEventListener('dragstart',e=>{const el=e.target.closest('[data-p]');if(el){drag=+el.dataset.p;e.dataTransfer.setData('text/plain',String(drag));}});
app.addEventListener('dragover',e=>{if(e.target.closest('[data-j]'))e.preventDefault();});
app.addEventListener('drop',e=>{const j=e.target.closest('[data-j]');if(!j||drag<0)return;if(s.students.some(needsReview))return warn('Confirmer les durées dans Candidats.');e.preventDefault();const p=e.target.closest('[data-p]');move(drag,j.dataset.j,p?s.slots[+p.dataset.p].start:null);drag=-1;});
app.addEventListener('dragend',()=>{drag=-1;});
app.addEventListener('keydown',e=>{
 if(e.target.matches('.otable')&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&['ArrowLeft','ArrowRight'].includes(e.key)){
  e.preventDefault();e.target.scrollLeft+=e.key==='ArrowRight'?48:-48;
 }
});
app.addEventListener('keydown',e=>{if(app.open&&(e.ctrlKey||e.metaKey)&&['y','z'].includes(e.key.toLowerCase())&&!$('.opop')&&!e.target.matches('input,select,textarea')){e.preventDefault();actions[e.shiftKey||e.key.toLowerCase()==='y'?'redo':'undo']();}});
app.addEventListener('cancel',e=>{if(exercise&&e.target===app){e.preventDefault();switchDemo(false);}});
window.addEventListener('afterprint',()=>document.body.classList.remove('oral-print'));
window.OralReview={classicSnapshot,
 candidate35(word){
  const before={s,doc,exercise};
  try{
   s=DB.oralStudio.sessions[DB.oralStudio.active];doc='1';exercise=false;
   return PDF_CHARTE.produire(()=>OralCharte.pdf(null,docNames[1],editionMeta()),word);
  }finally{s=before.s;doc=before.doc;exercise=before.exercise;}
 },
 saveLinked35(){const v=DB.oralStudio?.sessions?.[DB.oralStudio.active];if(linkedProject===DB&&v?.storageId)disk.save(v);},
 refresh:render,saveProject:saveDBReference,
 differences,
 isExercise:()=>exercise&&app.open,
 active:()=>app.open&&!exercise?s:DB.oralStudio?.sessions?.[DB.oralStudio.active],
 pending:v=>v.students.filter(p=>p.ttReview===true||(p.ttReview==null&&[...(DB.oralConfig?.students||[]),...(DB.students||[])].some(t=>String(t.id)===String(p.id)&&oralNomCle(t)===oralNomCle(p)&&flagged(t)))).length,
 go:i=>{if(!app.open)open();jump(i);}
};
document.getElementById('atelier-open').onclick=open;
window.addEventListener('load',()=>{
 if(location.hash!=='#oral')return;
 const initial=DB;
 try{
 const cached=localStorage.getItem('DNB_Manager_Current');
 if(cached){
  const project=normalizeDB(JSON.parse(cached));
  DB=project;refreshRestoredProject();acceptProjectChoice();app.dataset.restored='true';
  notice='Projet repris depuis ce navigateur. Vérifier la session avant de modifier le planning.';
 }
 }catch{
  DB=initial;
  projectsWithoutAutosave.add(DB);
  app.dataset.restored='failed';
  notice='Reprise impossible. Sauvegarde automatique suspendue pour protéger la copie du navigateur. Ouvrir un fichier .data valide.';
 }
 open();
});
})();
