// Jeu entièrement fictif (aucune donnée réelle) pour vérifier la page.
import { writeFileSync } from "node:fs";
import { genererPage, type CoursPPMS } from "../src/rendu";
const classes = ["6A","6B","5A","5B","4A","4B","3A","3B"];
const profs = ["M. ALPHA","Mme BRAVO","M. CHARLIE","Mme DELTA","M. ECHO","Mme FOXTROT","M. GOLF","Mme HOTEL"];
const mat = ["FRANÇAIS","MATHÉMATIQUES","HIST.-GÉO.","ANGLAIS LV1","SVT","EPS","TECHNOLOGIE","ARTS PLASTIQUES"];
const salles = ["101","102","103","104","201","202","Gymnase","Labo SVT"];
const j = new Date(); j.setHours(0,0,0,0); if (j.getDay()===0) j.setDate(j.getDate()+1);
const cr = [[8,9],[9,10],[10.25,11.25],[11.25,12.25],[13.5,14.5],[14.5,15.5],[15.75,16.75]];
const cours: CoursPPMS[] = [];
classes.forEach((c,i)=>cr.forEach(([a,b],k)=>{ if((i+k)%5===4) return;
  const d=new Date(j); d.setMinutes(a*60); const f=new Date(j); f.setMinutes(b*60); const n=(i+k)%8;
  cours.push({classe:c,debut:d.toISOString(),fin:f.toISOString(),matiere:mat[n]!,profs:[profs[n]!],salles:[salles[(i+k*3)%8]!],groupes:[],personnels:[],annule:(i===0&&k===2),statut:(i===5&&k===2)?"Prof. remplacé":""});}));
writeFileSync("/tmp/ppms-fictif.html", genererPage({etablissement:"Collège fictif",demo:true,recupereLe:new Date().toISOString(),periode:{debut:j.toISOString(),fin:j.toISOString()},classes,cours}));
console.log("ok", cours.length);
