// Page indépendante du projet, aucune écriture de session.
window.DB={config:{},students:[]};
document.getElementById('start').onclick=()=>{
    const day=document.getElementById('jour'), result=document.getElementById('result');
    if(!day.reportValidity())return;
    const date=day.value;
    result.textContent='';
    ouvrirPontPronote('oral',{parent:document.getElementById('essai'),date,classes:[],preview(rows,source){
        try{
            const r=OralEDT.read(rows,date,[]);
            result.textContent=source+' · Connexion réussie · '+rows.length+' ligne(s) reçue(s), '+r.groups.reduce((n,g)=>n+g.lessons.length,0)+' cours lu(s), '+r.invalid+' ligne(s) invalide(s).';
            result.textContent+=simulation35(r.groups,date);
        }catch{result.textContent='Connexion réussie. Lecture des lignes à vérifier.';}
    }});
};

// Exercice éphémère. Le moteur ne reçoit aucun nom ni libellé de classe issu du relais.
function simulation35(groups,date){
 const size=Math.min(8,Math.floor(groups.length/2));
 if(!size)return ' Simulation indisponible avec moins de deux enseignants distincts.';
 const teachers=groups.map((g,i)=>({id:'p'+i,off:g.lessons.filter(c=>!c.annule).map(({start,end})=>({date,start,end}))}));
 const juries=Array.from({length:size},(_,i)=>({id:'j'+i,room:'Salle '+i,members:['p'+(2*i),'p'+(2*i+1)]}));
 const students=Array.from({length:size*6},(_,i)=>({id:'c'+i,classe:'Fictive'}));
 const s={students,teachers,juries,slots:[],courses:[],size:2,indiv:15,group:25,gap:5,days:[{date,start:'08:30',end:'16:30',pauses:[{start:'12:00',end:'13:30'}]}]};
 s.slots=OralPlan.plan(s);
 const stats=OralPlan.stats(s);
 return ' Simulation · '+size+' jury(s), '+stats.placed+' sur '+students.length+' candidats fictifs placés, '+stats.issues.length+' alerte(s).';
}
