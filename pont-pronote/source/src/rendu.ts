/** Génère une page HTML autonome (aucune ressource externe) pour consultation hors ligne. */

export type CoursPPMS = {
  classe: string; debut: string; fin: string; matiere: string;
  profs: string[]; salles: string[]; groupes: string[]; personnels: string[];
  annule: boolean; statut: string;
};

export type Instantane = {
  etablissement: string; demo: boolean; recupereLe: string;
  periode: { debut: string; fin: string }; classes: string[]; cours: CoursPPMS[];
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

export function genererPage(d: Instantane): string {
  const donnees = JSON.stringify(d).replace(/</g, "\\u003c");
  const titre = `PPMS — où sont les classes ? ${d.demo ? "(DÉMO)" : ""}`;
  return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(titre)}</title>
<style>
:root{--encre:#1d2433;--doux:#5b6475;--fond:#f6f5f1;--carte:#fff;--trait:#d9d6cc;--alerte:#b42318;--alerte-fond:#fdecea;--ok:#1f6f43;--info:#1c4f9c;--jaune:#fff4cc}
*{box-sizing:border-box}body{margin:0;font:15px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--encre);background:var(--fond)}
header{padding:16px 20px;background:var(--encre);color:#fff;display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between}
header h1{font-size:20px;margin:0}header .meta{font-size:13px;opacity:.85}
.demo{background:#ffb020;color:#000;font-weight:700;padding:2px 8px;border-radius:4px;margin-left:8px}
.bandeau{padding:10px 20px;font-size:14px;border-bottom:1px solid var(--trait)}
.bandeau.vieux{background:var(--alerte-fond);color:var(--alerte);font-weight:600}
.outils{display:flex;flex-wrap:wrap;gap:10px;align-items:center;padding:12px 20px;background:var(--carte);border-bottom:1px solid var(--trait)}
.outils label{font-size:13px;color:var(--doux)}select,input,button{font:inherit;padding:6px 10px;border:1px solid var(--trait);border-radius:6px;background:#fff}
button{cursor:pointer}button.actif{background:var(--encre);color:#fff;border-color:var(--encre)}
input[type=search]{min-width:200px}
main{padding:16px 20px}
.grille{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px}
.carte{background:var(--carte);border:1px solid var(--trait);border-left:6px solid var(--info);border-radius:8px;padding:10px 12px}
.carte.vide{border-left-color:#9aa1ad;background:#fbfbf9}.carte.annule{border-left-color:var(--alerte);background:var(--alerte-fond)}
.carte.statut{border-left-color:#d49b00;background:var(--jaune)}
.carte h3{margin:0 0 4px;font-size:18px}.carte .salle{font-size:20px;font-weight:700}
.carte .det{font-size:13px;color:var(--doux)}.carte .tag{display:inline-block;font-size:12px;font-weight:700;padding:1px 6px;border-radius:4px;background:#fff;border:1px solid currentColor;margin-top:4px}
table{border-collapse:collapse;width:100%;background:var(--carte);font-size:13px}th,td{border:1px solid var(--trait);padding:4px 6px;vertical-align:top;text-align:left}
th{background:#ecebe5;position:sticky;top:0}td.annule{background:var(--alerte-fond);text-decoration:line-through}td.maint{outline:3px solid var(--info);outline-offset:-3px}
.resume{margin:0 0 12px;color:var(--doux)}
footer{padding:16px 20px;font-size:12px;color:var(--doux)}
@media print{.outils,footer button{display:none}header{background:#fff;color:#000;border-bottom:2px solid #000}body{background:#fff}.carte{break-inside:avoid}}
</style></head><body>
<header><div><h1>Où sont les classes ?${d.demo ? '<span class="demo">DÉMO</span>' : ""}</h1>
<div class="meta">${esc(d.etablissement)} · données PRONOTE récupérées le <span id="recup"></span></div></div>
<div class="meta">Page autonome : fonctionne sans réseau</div></header>
<div id="bandeau" class="bandeau"></div>
<div class="outils">
 <label>Jour <select id="jour"></select></label>
 <label>Heure <input id="heure" type="time" step="300"></label>
 <button id="maintenant">Maintenant</button>
 <span style="flex:1"></span>
 <button data-vue="classes" class="actif">Par classe</button><button data-vue="salles">Par salle</button><button data-vue="grille">Journée</button>
 <input id="filtre" type="search" placeholder="Filtrer (classe, salle, prof)…">
 <button onclick="window.print()">Imprimer</button>
</div>
<main><p id="resume" class="resume"></p><div id="vue"></div></main>
<footer>Instantané en lecture seule issu de l'Espace Direction PRONOTE. Les changements faits dans PRONOTE après la récupération n'y figurent pas : en cas de doute, la feuille d'appel et la vie scolaire font foi. Document interne — ne pas diffuser.</footer>
<script id="donnees" type="application/json">${donnees}</script>
<script>
(function(){
const D=JSON.parse(document.getElementById('donnees').textContent);
const $=s=>document.querySelector(s);const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const C=D.cours.map(c=>Object.assign({},c,{d:new Date(c.debut),f:new Date(c.fin)}));
const fmtH=d=>d.toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});
const cleJour=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const rec=new Date(D.recupereLe);$('#recup').textContent=rec.toLocaleString('fr-FR',{dateStyle:'full',timeStyle:'short'});
const jours=[...new Set(C.map(c=>cleJour(c.d)))].sort();
const selJour=$('#jour');
jours.forEach(j=>{const o=document.createElement('option');o.value=j;o.textContent=new Date(j+'T12:00').toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'});selJour.appendChild(o);});
if(!jours.length){selJour.innerHTML='<option>aucun cours</option>';}
let vue='classes';
function regler(now){const k=cleJour(now);if(jours.includes(k)){selJour.value=k;$('#heure').value=fmtH(now);}else if(jours.length){selJour.value=jours[0];$('#heure').value='10:00';}}
function instant(){const [h,m]=($('#heure').value||'10:00').split(':');const d=new Date(selJour.value+'T00:00');d.setHours(+h,+m,0,0);return d;}
function bandeau(){const age=(Date.now()-rec.getTime())/36e5;const b=$('#bandeau');
 if(age>12){b.className='bandeau vieux';b.textContent='⚠ Données anciennes ('+Math.round(age)+' h) : relancer PPMS-direct pour un instantané à jour.';}
 else{b.className='bandeau';b.textContent='Instantané récent ('+(age<1?'moins d\\'une heure':Math.round(age)+' h')+'). '+D.classes.length+' classes, '+C.length+' cours.';}}
function filtreOk(txt){const f=$('#filtre').value.trim().toLowerCase();return !f||txt.toLowerCase().includes(f);}
function enCours(t){return C.filter(c=>c.d<=t&&t<c.f);}
function carte(classe,c){
 if(!c)return '<div class="carte vide"><h3>'+esc(classe)+'</h3><div class="det">Pas de cours prévu à cette heure (permanence, récréation, demi-pension ou sortie).</div></div>';
 const cls=c.annule?'annule':(c.statut?'statut':'');
 return '<div class="carte '+cls+'"><h3>'+esc(classe)+(c.groupes.length?' <small class="det">'+esc(c.groupes.join(', '))+'</small>':'')+'</h3>'
 +'<div class="salle">'+esc(c.salles.join(', ')||'Salle non renseignée')+'</div>'
 +'<div>'+esc(c.matiere||'—')+'</div><div class="det">'+esc([...c.profs,...c.personnels].join(', ')||'Adulte non renseigné')+' · '+fmtH(c.d)+'–'+fmtH(c.f)+'</div>'
 +(c.annule?'<span class="tag" style="color:var(--alerte)">COURS ANNULÉ — élèves a priori hors de la salle</span>':'')
 +(c.statut&&!c.annule?'<span class="tag" style="color:#8a6100">'+esc(c.statut)+'</span>':'')+'</div>';}
function rendre(){bandeau();const t=instant();const now=enCours(t);const el=$('#vue');
 $('#resume').textContent=t.toLocaleString('fr-FR',{weekday:'long',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})+' — '+new Set(now.filter(c=>!c.annule).map(c=>c.classe)).size+' classe(s) en cours sur '+D.classes.length+'.';
 if(vue==='classes'){let h='';D.classes.forEach(cl=>{const cs=now.filter(c=>c.classe===cl);const list=cs.length?cs:[null];
  list.forEach(c=>{const txt=[cl,c?c.salles.join(' '):'',c?c.profs.join(' '):'',c?c.matiere:''].join(' ');if(filtreOk(txt))h+=carte(cl,c);});});
  el.innerHTML='<div class="grille">'+h+'</div>';}
 else if(vue==='salles'){const m=new Map();now.forEach(c=>(c.salles.length?c.salles:['(sans salle)']).forEach(s=>{if(!m.has(s))m.set(s,[]);m.get(s).push(c);}));
  const sal=[...m.keys()].sort((a,b)=>a.localeCompare(b,'fr',{numeric:true}));let h='';
  sal.forEach(s=>{const cs=m.get(s);const txt=s+' '+cs.map(c=>c.classe+' '+c.profs.join(' ')).join(' ');if(!filtreOk(txt))return;
   h+='<div class="carte'+(cs.every(c=>c.annule)?' annule':'')+'"><h3>'+esc(s)+'</h3>'+cs.map(c=>'<div><b>'+esc(c.classe)+'</b> '+esc(c.matiere)+' <span class="det">'+esc(c.profs.join(', '))+(c.annule?' — ANNULÉ':'')+'</span></div>').join('')+'</div>';});
  el.innerHTML=h?'<div class="grille">'+h+'</div>':'<p>Aucune salle occupée à cette heure.</p>';}
 else{const j=selJour.value;const cj=C.filter(c=>cleJour(c.d)===j);const creneaux=[...new Set(cj.map(c=>fmtH(c.d)+'–'+fmtH(c.f)))].sort();
  let h='<table><thead><tr><th>Classe</th>'+creneaux.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>';
  D.classes.forEach(cl=>{if(!filtreOk(cl+' '+cj.filter(c=>c.classe===cl).map(c=>c.salles.join(' ')+' '+c.profs.join(' ')).join(' ')))return;h+='<tr><th>'+esc(cl)+'</th>';
   creneaux.forEach(x=>{const cs=cj.filter(c=>c.classe===cl&&fmtH(c.d)+'–'+fmtH(c.f)===x);const m=cs.some(c=>c.d<=t&&t<c.f);
    h+='<td class="'+(cs.length&&cs.every(c=>c.annule)?'annule ':'')+(m?'maint':'')+'">'+cs.map(c=>'<b>'+esc(c.salles.join(', ')||'?')+'</b><br>'+esc(c.matiere)+'<br><span class="det">'+esc(c.profs.join(', '))+'</span>').join('<hr>')+'</td>';});h+='</tr>';});
  el.innerHTML=h+'</tbody></table>';}}
document.querySelectorAll('[data-vue]').forEach(b=>b.onclick=()=>{vue=b.dataset.vue;document.querySelectorAll('[data-vue]').forEach(x=>x.classList.toggle('actif',x===b));rendre();});
selJour.onchange=rendre;$('#heure').oninput=rendre;$('#filtre').oninput=rendre;$('#maintenant').onclick=()=>{regler(new Date());rendre();};
regler(new Date());rendre();setInterval(bandeau,60000);
})();
</script></body></html>`;
}
