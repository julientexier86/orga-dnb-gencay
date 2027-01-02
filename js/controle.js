// Pilotage local. Aucune donnée ni empreinte n'est transmise à un serveur.
window.Controle=(()=>{
    'use strict';
    const panel=document.getElementById('controle34');
    const esc=x=>escapeHTML(String(x??''));
    const now=()=>new Date().toISOString();
    const date=v=>new Date(v).toLocaleString('fr-FR');
    const active=()=>OralReview.active();
    const meta=()=>DB.pilotage34??={};
    const locked=()=>Boolean(DB.pilotage34?.validation);
    const copies=new WeakMap();
    function documents(){
        if(!copies.has(DB))copies.set(DB,new Map());
        return copies.get(DB);
    }
    let rendering=null;
    const draft=()=>rendering ? rendering.draft : Boolean(DB.pilotage34?.draft)&&!locked();
    // L’atelier rend ses modèles sur une base provisoire. Ne jamais la sauvegarder.
    function beginEdition(){rendering={draft:draft(),names:[]};}
    function endEdition(){
        const batch=rendering;rendering=null;
        if(batch)for(const [name,blob] of batch.names)file(name,blob);
    }
    let page='alerts',confirmation='',notice='',frozen='',owner,previous,bindings,problems,alerts;
    // Clés de changement pour comparer les états, pas de données nominatives en double.
    function fingerprint(value){
        const s=JSON.stringify(value)??'';
        let n=0;
        for(let i=0;i<s.length;i++)n=Math.imul(n,31)+s.charCodeAt(i)|0;
        return s.length+'-'+n;
    }
    function state(){
        const {config,exams,rooms,distribution,teachers,planning,planningReserve,students,oralConfig:o,oralStudio}=DB;
        const settings={...config};delete settings.datavisSource;delete settings.resultsWorkspace;
        const stamp={
            'Pointages et incidents':[DB.examAttendance,DB.examDayLog,DB.direction35?.presence,oralStudio?.sessions?.[oralStudio.active]?.attendance],
            'Taux RH':DB.direction35?.rate,
            'Session':settings,'Épreuves et horaires':exams,'Salles':rooms,
            'Répartition':Object.entries(distribution||{}).map(([k,list])=>[k,list.map(t=>t.id)]),
            'Candidats':students.map(({grades,...p})=>p),'Notes':students.map(p=>p.grades),
            'Examinateurs':teachers,'Surveillances':[planning,planningReserve],'Emploi du temps':DB.edt,
            'Jurys classiques':[o?.teachers,o?.juryClasse,o?.modeJury,o?.rooms],
            'Passages classiques':[o?.general,o?.distribution,o?.pauses],
            'Dossiers oraux':o?.students,'Grilles et textes':o,'Consignes et aménagements':[DB.instructions,DB.labels,DB.aesh],'Résultats officiels':DB.officialResults
        };
        const v=oralStudio?.sessions?.[oralStudio.active];
        if(v){
            const {slots,juries,students,teachers,courses,...options}=v;delete options.scenarios;delete options.events;delete options.attendance;
            Object.assign(stamp,{'Journées et paramètres':options,'Jurys et salles':juries,
                'Horaires et membres':slots.map(({members,fixed,lock,...p})=>p),'Membres des passages':slots.map(p=>p.members),'Aménagements et candidats':students,'Équipe orale':[teachers,courses]});
        }
        return Object.fromEntries(Object.entries(stamp).map(([k,v])=>[k,fingerprint(v)]));
    }
    const delta=(old,current)=>[...new Set([...Object.keys(old||{}),...Object.keys(current)])].filter(k=>old?.[k]!==current[k]);
    function log(text){
        const m=meta();
        m.events=[{at:now(),text},...(m.events||[])].slice(0,200);
    }
    function details(){
        const v=active();
        const pairs=(rows,key)=>Object.fromEntries((rows||[]).map(r=>[String(r.id),key(r)]));
        return {
            'Salle':pairs(DB.rooms,r=>r.nom+' · '+r.capacite+' places'),
            'Épreuve':(DB.exams||[]).map(e=>[e.name,e.date,e.time,e.timeTT,e.durStd,e.durTT].join(' ')),
            'Poste':{...DB.planning,...DB.planningReserve},
            'Jury':pairs(v?.juries,j=>j.room+' · '+j.members.join(', ')),
            'Passage':Object.fromEntries((v?.slots||[]).map(p=>[p.ids.join(','),[p.date,p.start,p.end,p.jury,p.members.join(',')].join(' ')]))
        };
    }
    function track(){
        if(locked()||OralReview.isExercise())return;
        Identites.sync();
        const m=meta(), next=state(), view=details();
        if(owner!==DB){owner=DB;previous=null;}
        if(m.last){
            const changed=delta(m.last,next);
            if(changed.length){
                const changes=[];
                if(previous)for(const [kind,rows] of Object.entries(view)){
                    for(const k of delta(previous[kind],rows)){
                        if(changes.length===10)break;
                        changes.push(kind+' '+k+' · '+(previous[kind][k]??'—')+' → '+(rows[k]??'—'));
                    }
                }
                log(changed.join(', ')+(changes.length?'\n'+changes.join('\n'):''));
            }
        }
        previous=view;m.last=next;
    }
    function ledger(){
        const current=state();
        return (DB.pilotage34?.files||[]).map(f=>({...f,changes:window.Services35?.impact(f,delta(f.stamp,current))??delta(f.stamp,current)}));
    }
    function file(name,blob,recipe){
        const provisional=draft();
        const title=(provisional?'BROUILLON - ':'')+name;
        if(rendering){rendering.names.push([name,blob]);return title;}
        if(!OralReview.isExercise()&&!locked()){
            track();
            const m=meta();
            documents().delete(title);
            if(!provisional && blob)documents().set(title,blob);
            const at=now(),key=crypto.randomUUID?.()||generateUniqueId();
            if(recipe?.id)recipe.signature=window.Services35.signature(recipe.id);
            if(recipe?.model)recipe.session=DB.oralStudio?.active;
            if(!provisional&&blob)window.Memoire35?.retain(key,blob,title);
            m.files=[{title,at,key,recipe,stamp:m.last,provisional},...(m.files||[]).filter(f=>f.title!==title)].slice(0,100);
            for(const k of documents().keys())if(!m.files.some(f=>f.title===k))documents().delete(k);
            if(typeof autoSave==='function')autoSave();
        }
        return title;
    }
    function watermark(doc){
        if(!draft())return;
        for(let i=1;i<=doc.getNumberOfPages();i++){
            doc.setPage(i);doc.saveGraphicsState();
            doc.setGState(new doc.GState({opacity:0.23}));
            doc.setFontSize(42);doc.setTextColor(134,35,23);
            doc.text('BROUILLON',doc.internal.pageSize.getWidth()/2,doc.internal.pageSize.getHeight()/2,{align:'center',angle:32});
            doc.restoreGraphicsState();
        }
    }
    function extend(list){
        const add=(title,detail,target,severity='error')=>list.push({title,detail,target,action:'Vérifier',severity});
        if(!DB.exams.length && DB.students.length)add('Épreuves manquantes','Définir les épreuves avant de valider la session écrite.','config');
        for(const e of DB.exams){
            if(Number(e.durStd)<0 || Number(e.durTT)<0)
                add('Horaire incomplet · '+e.name,'Vérifier la date, le début et les durées.','config');
        }
        const unresolved=Identites.sync();
        if(unresolved.length)add('Surveillances à identifier',unresolved.length+' affectation(s) conservée(s) en attente.','ctl-edt');
        const unknown=Identites.entries().filter(v=>v.matches.length!==1);
        if(unknown.length)add('Correspondances EDT',unknown.length+' nom(s) à rapprocher de l’annuaire.','ctl-edt','warning');
        const years=new Set(DB.exams.map(e=>Number(e.date?.slice(0,4))));
        if(years.size&&Identites.courses().some(c=>!years.has(new Date(c.start).getFullYear())))
            add('Année EDT différente','Vérifier les dates avant tout changement d’année.','ctl-edt','warning');
        const marked=DB.students.filter(p=>Object.values(p.grades||{}).some(g=>g!==null&&g!==''));
        const incomplete=marked.filter(p=>!CalculsDNB.bilan(p,DB.config).complet);
        if(incomplete.length)add('Notes à vérifier',incomplete.length+' dossier(s) sans décision simulée.','res-import','warning');
        const oral=DB.oralConfig;
        if(oral?.distribution&&Object.keys(oral.distribution).length){
            if(DB.students.some(t=>getStudentOralAssignment(t)?.ambiguous))add('Passage oral ambigu','Vérifier les homonymes et passages multiples.','ctl-oral2');
            if(unresolvedTeacherDuties(true))add('Services à rapprocher','Vérifier les identités avant édition.','ctl-edt');
        }
        const v=active();
        if(!v||OralReview.isExercise())return;
        const pending=OralReview.pending(v);
        if(pending)add('Aménagements à confirmer',pending+' candidat(s) à vérifier dans '+v.name+'.','ctl-oral2');
        const stats=OralPlan.stats(v);
        for(const issue of new Set(stats.issues))add('Oral · '+v.name,String(issue),'ctl-oral5');
        if(stats.placed<v.students.length)add('Passages manquants',(v.students.length-stats.placed)+' candidat(s) sans horaire.','ctl-oral5');
        if(v.juries.some(j=>!j.room||j.room.startsWith('Salle proposée ')))add('Salles des jurys','Confirmer les salles provisoires.','ctl-oral4');
        if(v.unmatched)add('Emploi du temps oral',v.unmatched+' cours sans correspondance.','ctl-oral3','warning');
        if(v.classicCopy){
            const diff=OralReview.differences(v);
            if(diff.length)add('Écarts avec le classique',diff.join(', ')+'. Les convocations générales utilisent le classique.','ctl-oral7','warning');
        }
    }
    const button=(id,label,primary=false)=>'<button type="button" class="btn '+(primary?'btn-primary':'btn-secondary')+'" data-control="'+id+'">'+esc(label)+'</button>';
    function summary(status){
        window.Direction35?.summary(status);
        const block=document.getElementById('controlSummary');
        if(!block)return;
        const count=ledger().filter(f=>f.changes.length).length;
        block.innerHTML='<div class="ctrlRow"><div><strong>Centre de contrôle · '+(locked()?'Session figée':draft()?'Brouillon':'Préparation')+'</strong><p>'+status.readyErrors+' blocage(s) · '+status.readyWarnings+' vigilance(s) · '+count+' document(s) à revérifier</p></div>'+button('alerts','Ouvrir les contrôles',true)+button('history','Historique')+button('files','Documents')+'</div>';
    }
    function pages(){
        const m=meta();
        if(page==='history')return '<h3>Historique local</h3><p>Les 200 derniers changements enregistrés. Pour les modifications en série, le détail présente les dix premiers écarts.</p>'+
            ((m.events||[]).map(e=>'<article><time>'+esc(date(e.at))+'</time><p>'+esc(e.text)+'</p></article>').join('')||'<p>Aucune modification enregistrée.</p>');
        if(page==='files')return '<h3>Éditions suivies</h3><p>Dernière génération par nom de fichier, dans la limite de 100 éditions. Toute modification du projet appelle une vérification. Les fichiers déjà remis ne sont jamais modifiés.</p>'+
            (ledger().map((f,i)=>'<article><strong>'+esc(f.title)+'</strong><p>'+esc(date(f.at))+'</p><p class="'+(f.changes.length?'danger':'')+'">'+esc(f.changes.length?'À revérifier · '+f.changes.join(', '):f.provisional?'Brouillon':'Aucun changement détecté')+'</p>'+(!locked()&&f.changes.length?button('retire-'+i,'Retirer du suivi'):'')+'</article>').join('')||'<p>Aucune édition suivie pour le moment.</p>');
        if(page==='edt')return edtEditor();
        return '<h3>Écrit et oral · session active</h3><p>Les blocages empêchent la validation. Examiner aussi les points de vigilance avant diffusion.</p>'+
            (alerts.map((a,i)=>'<article class="ctrlRow"><div><strong class="'+(a.severity==='error'?'danger':'')+'">'+(a.severity==='error'?'Blocage':'Vigilance')+' · '+esc(a.title)+'</strong><p>'+esc(a.detail)+'</p></div>'+button('go-'+i,'Vérifier')+'</article>').join('')||'<p>Aucune anomalie détectée par les contrôles automatiques.</p>');
    }

    function edtEditor(){
        problems=Identites.sync();bindings=Identites.entries();
        const select=(key,label,current,canRemove)=>'<label>'+esc(label)+'<select data-person="'+key+'"><option value="">Conserver</option>'+
            (canRemove?'<option value="remove">Libérer le poste</option>':'')+DB.teachers.map((t,i)=>'<option value="'+i+'">'+esc(getTeacherPlanningName(t)+' · '+t.id)+'</option>').join('')+'</select><small>'+esc(current)+'</small></label>';
        const years=[...new Set(Identites.courses().map(c=>new Date(c.start).getFullYear()))].sort();
        return '<h3>Anciennes affectations</h3><p>Une identité disparue ou ambiguë est conservée jusqu’à votre choix.</p>'+
            (problems.map((r,i)=>select('s'+i,r.original+' · '+r.k,r.duty?'À résoudre':'Poste supprimé · choisir Libérer',true)).join('')||'<p>Aucun poste en attente.</p>')+
            '<h3>Correspondances EDT</h3><p>Le choix s’applique aux cours portant le même libellé et le même identifiant source. En cas d’homonymie dans le fichier, corriger la source avant import.</p>'+
            (bindings.map((v,i)=>select('e'+i,v.name+' · '+v.rows.length+' cours',v.matches.length===1?'Associé à '+getTeacherPlanningName(v.matches[0]):'À vérifier',false)).join('')||'<p>Aucun cours importé.</p>')+
            button('apply','Enregistrer les correspondances',true)+
            (years.length?'<hr><h3>Reporter les cours sur une autre année</h3><p>Jour du mois et heure conservés. Le jour de la semaine peut changer. Enregistrer les correspondances avant cette opération.</p><div class="ctrlRow"><label>Année source<select id="fromYear">'+years.map(y=>'<option>'+y+'</option>').join('')+'</select></label><label>Année cible<input id="toYear" type="number" min="1900" max="2200" value="'+esc(DB.exams[0]?.date?.slice(0,4)||'')+'"></label>'+button('shift','Vérifier le report')+'</div>':'');
    }
    function render(){
        const m=meta(),status=getDashboardStatus();
        alerts=status.issues;
        const stop=locked();
        const top='<header class="ctrlRow"><h2>Centre de contrôle</h2>'+(stop?'':button('close','Fermer'))+'</header>';
        const menu='<nav class="ctrlRow" aria-label="Suivi de la session">'+[['alerts','Contrôles'],['edt','Identités et EDT'],['history','Historique'],['files','Documents']].filter(([id])=>!stop||id!=='edt').map(([id,label])=>button(id,label,page===id)).join('')+'</nav>';
        const actions=stop?'<strong>Session figée le '+esc(date(m.validation))+'</strong><p>Les données et les éditions validées restent en lecture seule. Déverrouiller pour reprendre le travail.</p>'+button('backup','Télécharger la session .data')+button('unlock','Déverrouiller')+
            (available().length?'<p>Archive interne confidentielle · projet complet et éditions à jour disponibles sur ce poste.</p>'+button('bundle','Archiver avec '+available().length+' fichier(s)'):'<p>Aucune édition courante en mémoire. Les fichiers téléchargés restent sur le poste.</p>'):
            '<div class="ctrlRow">'+button('draft',draft()?'Désactiver le brouillon':'Activer le brouillon')+button('lock','Valider et figer la session',true)+'</div><p>'+(draft()?'Brouillon actif · filigrane sur les PDF et les modèles Word.':'Les éditions normales ne portent pas de filigrane.')+'</p>';
        panel.innerHTML=top+menu+'<section>'+actions+'</section><div role="status">'+esc(notice)+'</div>'+
            (confirmation?'<section><p>'+esc(confirmation.text)+'</p>'+button('yes','Confirmer',true)+button('no','Annuler')+'</section>':'<section>'+pages()+'</section>');
        if(!panel.open)panel.showModal();
        if(stop)panel.querySelectorAll('[data-control^="go-"]').forEach(b=>b.disabled=true);
        panel.scrollTop=0;
        panel.querySelector(confirmation?'[data-control="no"]':'[data-control="'+page+'"]')?.focus();
    }
    function open(tab='alerts'){
        if(!DB.oralStudio && document.getElementById('atelier').open && !OralReview.isExercise())OralReview.saveProject();
        if(OralReview.isExercise())return;
        page=tab;notice='';confirmation=null;track();render();
    }
    function close(){
        if(locked())return;
        panel.close();
        renderDashboard();
        if(document.getElementById('atelier').open)OralReview.refresh();
    }
    function go(target){
        if(locked())return;
        if(target==='ctl-edt'){open('edt');return;}
        if(panel.open)close();
        if(target.startsWith('ctl-oral')){OralReview.go(+target.slice(8));return;}
        document.getElementById('atelier')?.close();
        goDashboardTarget(target);
        if(target==='res-import')renderGrades();
        document.getElementById(target)?.scrollIntoView();
    }
    function ask(text,fn){confirmation={text,fn};render();}
    function commit(message){
        log(message);track();autoSave();notice=message;render();
    }
    function lock(){
        track();
        const st=getDashboardStatus();
        if(!st.metrics.expectedPlanningSlots || st.metrics.placed!==st.metrics.students){
            notice='Préparer les salles et les postes de surveillance avant de valider la session générale.';page='alerts';render();return;
        }
        if(st.readyErrors||draft()||awaitingChoice){
            notice=awaitingChoice?'Choisir d’abord le projet à restaurer ou à conserver.':draft()?'Désactiver le brouillon avant validation.':'Résoudre les blocages avant validation.';
            page='alerts';render();return;
        }
        const old=ledger().filter(f=>!f.provisional&&f.changes.length);
        if(old.length){notice='Régénérer les documents signalés ou les retirer des éditions à diffuser avant validation.';page='files';render();return;}
        ask('Figer cette session et télécharger sa copie validée ? '+st.readyWarnings+' point(s) de vigilance. Vérifier les documents avant diffusion.',()=>{
            if(getDashboardStatus().readyErrors)throw Error('La session a changé. Vérifier les contrôles.');
            const m=meta();
            m.validation=now();log('Session validée et figée');
            frozen=JSON.stringify(DB);
            if(!replaceCurrentProject(frozen)){delete m.validation;m.events.shift();frozen='';throw Error('Échec de sauvegarde. Validation annulée.');}
            page='files';render();backup();
        });
    }
    function available(){
        return ledger().filter(f=>!f.changes.length&&!f.provisional&&documents().has(f.title));
    }
    async function bundle(){
        await window.Memoire35?.hydrate();
        const selected=available().map(f=>[f.title,documents().get(f.title)]);
        if(!selected.length)throw Error('Aucun fichier courant en mémoire.');
        const zip=XLSX.CFB.utils.cfb_new(), snapshot=frozen;
        const add=(name,bytes)=>XLSX.CFB.utils.cfb_add(zip,name,bytes);
        add('Session.data',new TextEncoder().encode(snapshot));
        for(const [i,[name,blob]] of selected.entries()){
            const clean=name.normalize('NFD').replace(/[^a-zA-Z0-9._ -]/g,'').replace(/\.\./g,'-');
            add(String(i+1).padStart(3,'0')+'-'+clean,new Uint8Array(await blob.arrayBuffer()));
        }
        const a=document.createElement('a');
        a.href=URL.createObjectURL(new Blob([XLSX.CFB.write(zip,{type:'array',fileType:'zip'})],{type:'application/zip'}));
        a.download='Orga-Exam-archive-interne.zip';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    }
    function backup(){
        const a=document.createElement('a');
        a.href=URL.createObjectURL(new Blob([frozen],{type:'application/json'}));
        a.download='Orga-Exam-validation-'+meta().validation.slice(0,10)+'.data';
        a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    }
    function resume(){
        if(!locked()||panel.open)return;
        frozen=JSON.stringify(DB);page='files';confirmation=null;notice='';render();
    }
    function action(id){
        notice='';
        if(id==='yes'){const confirm=confirmation;confirmation=null;confirm.fn();return;}
        confirmation=null;
        if(id==='no'){render();return;}
        if(id==='unlock'&&locked()){
            ask('Déverrouiller la session ? La copie validée téléchargée restera intacte.',()=>{
                const copy=normalizeDB(JSON.parse(frozen));
                delete copy.pilotage34.validation;
                if(!replaceCurrentProject(JSON.stringify(copy)))throw Error('Déverrouillage impossible. Exporter la copie avant de recharger.');
                document.getElementById('atelier').close();
                DB=copy;frozen='';log('Session déverrouillée');panel.close();refreshRestoredProject();autoSave();renderDashboard();
            });return;
        }
        if(id==='bundle'&&locked()){bundle().catch(err=>{panel.querySelector('[role=status]').textContent=err.message;});return;}
        if(id==='backup'&&locked()){backup();return;}
        if(['alerts','history','files'].includes(id)){page=id;render();return;}
        if(locked())return;
        if(id==='close'){close();return;}
        if(id==='edt'){open(id);return;}
        if(id.startsWith('go-')){go(alerts[+id.slice(3)].target);return;}
        if(id.startsWith('retire-')){
            const f=meta().files[Number(id.slice(7))];
            ask('Retirer '+f.title+' des éditions suivies ? Les fichiers téléchargés resteront sur le poste.',()=>{
                meta().files=meta().files.filter(v=>v!==f);documents().delete(f.title);commit('Édition retirée · '+f.title);
            });return;
        }
        if(id==='lock'){lock();return;}
        if(id==='draft'){
            meta().draft=!draft();
            document.body.classList.toggle('draft34',draft());
            commit(draft()?'Mode brouillon activé':'Mode brouillon désactivé');return;
        }
        if(id==='apply'){
            const values=[...panel.querySelectorAll('[data-person]')].filter(el=>el.value);
            if(!values.length)throw Error('Sélectionner au moins une correspondance.');
            for(const el of values){
                const k=el.dataset.person;
                if(k[0]==='s'&&!problems[+k.slice(1)].duty&&el.value!=='remove')throw Error('Un poste supprimé peut seulement être libéré.');
            }
            createActionBackup('Avant rapprochement des identités');
            for(const el of values){
                const k=el.dataset.person,i=+k.slice(1),t=DB.teachers[+el.value];
                if(k[0]==='s'){
                    const p=problems[i];delete DB.serviceIds[p.group][p.k];
                    if(el.value==='remove')delete DB[p.group][p.k];
                    else DB[p.group][p.k]=getTeacherPlanningName(t);
                }else for(const c of bindings[i].rows)c.profId=String(t.id);
            }
            Identites.sync();renderPlanning();commit(values.length+' correspondance(s) traitée(s).');return;
        }
        if(id==='shift'){
            const from=+panel.querySelector('#fromYear').value,to=+panel.querySelector('#toYear').value;
            const n=Identites.shift(from,to);
            ask('Reporter '+n+' cours de '+from+' à '+to+' ? Vérifier ensuite les jours de la semaine.',()=>{
                createActionBackup('Avant report EDT');
                Identites.shift(from,to,true);renderPlanning();commit(n+' cours reportés de '+from+' à '+to+'.');
            });
        }
    }
    panel.addEventListener('cancel',e=>{e.preventDefault();if(!locked())close();});
    panel.addEventListener('click',e=>{
        const el=e.target.closest('[data-control]');
        if(!el)return;
        try{action(el.dataset.control);}catch(error){panel.querySelector('[role=status]').textContent=error.message;panel.scrollTop=0;}
    });
    document.getElementById('controlSummary').addEventListener('click',e=>{
        const el=e.target.closest('[data-control]');if(el)open(el.dataset.control);
    });
    if(window.XLSX?.writeFile){
        const write=window.XLSX.writeFile;
        window.XLSX.writeFile=function(wb,name,...args){
            if(typeof name!=='string'||!name.endsWith('.xlsx')||args.length)return write.call(this,wb,file(name),...args);
            const blob=new Blob([window.XLSX.write(wb,{type:'array',bookType:'xlsx'})],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
            const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=file(name,blob);a.click();
            setTimeout(()=>URL.revokeObjectURL(a.href),30000);
        };
    }
    window.addEventListener('load',()=>{if(!awaitingChoice)track();summary(getDashboardStatus());});
    return {refresh35:()=>{if(panel.open&&locked())render();},documents,beginEdition,endEdition,temporary:()=>!!rendering,open,track,extend,go,summary,file,ledger,draft,locked,watermark,resume};
})();
