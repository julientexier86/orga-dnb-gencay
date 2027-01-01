const test = require('node:test');
const assert = require('node:assert/strict');
const {read} = require('../js/oral/18-edt.js');
const P = require('../js/pont_pronote_core.js');
const teachers = [{id:1,nom:'Leroy',prenom:'Anne'}, {id:2,nom:'Leroy',prenom:'Alex'}, {id:3,nom:'Péret',prenom:'Jean'}];
const date = '2027-03-26';
const row = {Jour:'vendredi 26/03/2027','Heure début':'08h30',Durée:'0h55',Professeur:'Mme PERET J.',Classe:'3 A',Matière:'Anglais'};
const lesson = {date,start:'08:30',end:'09:25',classe:'3 A',matiere:'Anglais',annule:false};

test('EDT oral · jour et année, date absente, horaires aberrants et lignes annulées',()=>{
    const r = read([row,{...row,Jour:'26/03/26'},{...row,Jour:'2026-03-26'},{...row,Jour:'31/02/27'},
        {...row,Jour:'',Statut:'Annulé'},{...row,'Heure début':'08:74'},{...row,Durée:''}],date,teachers);
    assert.deepEqual(r,{invalid:3,other:2,undated:1,groups:[{prof:'Mme PERET J.',match:'3',ambiguous:false,
        lessons:[lesson,{...lesson,annule:true}]}]});
});
test('EDT oral · ne pas départager un homonyme et conserver les coenseignants',()=>{
    const r = read([{...row,Professeur:'Mme LEROY A. ; M. DURAND ; Mme Leroy Anne'}],date,teachers);
    assert.deepEqual(r.groups.map(g=>[g.match,g.ambiguous]),[['',true],['',false],['1',false]]);
});
test('EDT oral · heures Excel et date ISO combinée, sans mutation',()=>{
    const serial=Date.parse(date+'T00:00:00Z')/86400000+25569;
    const input=Object.freeze([{...row,Jour:serial,'Heure début':510/1440,Durée:55/1440},
        {...row,Jour:'','Heure début':'2027-03-26T08:30:00',Durée:'00:55'},
        {...row,Jour:serial+510/1440,'Heure début':'','Heure fin':'09:25'}].map(Object.freeze));
    assert.deepEqual(read(input,date,teachers).groups[0].lessons,[lesson,lesson,lesson]);
});
test('EDT oral · formats PRONOTE vers la journée choisie',()=>{
    const rows=P.construireLignes([{debut:date+'T08:30:00',fin:date+'T09:25:00',classe:'3 A',profs:['Mme PERET J.'],matiere:'Anglais'}],{oral:date}).oral;
    assert.deepEqual(read(rows,date,teachers).groups[0].lessons,[lesson]);
});
test('EDT oral · entrées invalides et date cible invalide',()=>{
    assert.throws(()=>read([row],'2027-02-31',teachers));
    assert.deepEqual(read([{nom:'X'}],date,teachers),{groups:[],invalid:1,other:0,undated:0});
    assert.deepEqual(read([],date,teachers),{groups:[],invalid:0,other:0,undated:0});
});
test('EDT oral · initiale M finale, civilité en tête et prénom manquant',()=>{
 const rows=[{...row,Professeur:'Mme LEROY M.'}];
 const anne={id:'a',nom:'Leroy',prenom:'Anne'}, marie={id:'m',nom:'Leroy',prenom:'Marie'};
 for(const t of [anne,{...anne,prenom:''}])assert.equal(read(rows,date,[t]).groups[0].match,'');
 assert.equal(read(rows,date,[anne,marie]).groups[0].match,'m');
 assert.equal(read([{...row,Professeur:'M. Leroy'}],date,[anne]).groups[0].match,'a');
});
