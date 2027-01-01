const test = require('node:test');
const assert = require('node:assert/strict');
const {plan,check,stats} = require('../js/oral/16-plan.js');
const date = '2027-03-26';
const day = {date,start:'08:30',end:'11:30',pauses:[{start:'09:45',end:'10:00'}]};
const base = (n=4) => ({
    students:Array.from({length:n},(_,i) => ({id:'s'+i,classe:i%2?'3B':'3A'})),
    teachers:['a','b','c','d','e'].map(id => ({id})),
    juries:[{id:'A',classe:'3A',room:'01',members:['a','b']},{id:'B',classe:'3B',room:'02',members:['c','d']}],
    slots:[],size:2,indiv:15,group:25,gap:5,rate:42,days:[structuredClone(day)]
});
test('équilibre, durée réservée et absence de mutation', () => {
    const s = base(12), before = structuredClone(s);
    const slots = plan(s);
    assert.deepEqual(s,before);
    assert.equal(slots.filter(x => x.jury==='A').length,6);
    assert.equal(slots[6].start,'10:00');
    assert.equal(stats({...s,slots}).placed,12);
    assert.deepEqual(stats({...s,slots}).issues,[]);
});
test('groupe, durée majorée une seule fois, langue et indisponibilité', () => {
    const s = base(2);
    s.students.forEach(p => Object.assign(p,{groupId:'g',extra:10,langue:'Espagnol'}));
    s.teachers[2].langue = 'Anglais / espagnol';
    s.students[1].off = [{date,start:'08:59',end:'09:10'}];
    s.slots = plan(s);
    assert.equal(s.slots.length,1);
    assert.deepEqual(s.slots[0].ids,['s0','s1']);
    assert.equal(s.slots[0].jury,'B');
    assert.equal(s.slots[0].start,'10:00');
    assert.equal(s.slots[0].end,'10:35');
    assert.deepEqual(stats(s).issues,[]);
});
test('choix de la classe et du jury complémentaire, incompatibilités', () => {
    const s = base(2);
    s.classMode = true;
    s.teachers[0].avoid = ['3A'];
    s.juries.push({id:'C',room:'03',members:['a','e'],complement:true});
    assert.equal(plan(s).length,1);
    s.juries[2].members = ['b','e'];
    assert.equal(plan(s).find(x => x.ids.includes('s0')).jury,'C');
    s.students[0].avoid = ['e'];
    assert.equal(stats({...s,slots:plan(s)}).placed,1);
});
test('rotation selon le début, créneau sans second fermé, chevauchement interdit', () => {
    const s = base(3);
    s.juries = [{id:'A',room:'01',members:['a'],rotation:[
        {date,start:'08:45',end:'09:00',id:'b'},{date,start:'09:20',end:'09:30',id:'d'}]}];
    s.slots = plan(s);
    assert.deepEqual(s.slots.map(x => x.start),['08:45','09:20']);
    assert.deepEqual(s.slots.map(x => x.members),[['a','b'],['a','d']]);
    assert.equal(stats(s).issues.length,1);
    s.juries[0].rotation = [];
    assert.deepEqual(plan(s),[]);
});
test('deux journées, intervalle libre et verrouillages indépendants', () => {
    const s = base(4);
    s.days[0].end='08:50';
    s.days.push({...day,date:'2027-03-27'});
    s.slots = plan(s);
    s.slots[0].lock=true;
    s.slots[2].fixed=true;
    s.students.reverse();
    const next = plan(s);
    assert.deepEqual(next[0],s.slots[0]);
    assert.deepEqual(next[2],s.slots[2]);
    assert.equal(stats({...s,slots:next}).placed,4);
    next[0].members.push('e');
    assert.equal(s.slots[0].members.length,2);
});
test('un même local ou examinateur ne peut pas servir simultanément', () => {
    const s = base(2);
    s.slots = plan(s);
    assert.deepEqual(check(s,s.slots[0]),[]);
    s.slots[1].members = ['b','d'];
    assert.match(check(s,s.slots[0]).join(),/autre jury/);
    s.juries[1].room = '01';
    assert.match(check(s,s.slots[1]).join(),/Salle occupée/);
    s.slots = plan(s);
    assert.equal(s.slots[1].start,'08:50');
});
test('absence à 10 h, un passage de 9 h 50 est concerné, y compris si verrouillé', () => {
    const s = base(1);
    s.days[0].pauses=[];
    s.days[0].start='09:50';
    s.slots=plan(s);
    s.slots[0].lock=true;
    s.teachers[0].off=[{date,start:'10:00',end:'11:00'}];
    assert.match(check(s,s.slots[0]).join(),/Indisponibilité/);
    assert.deepEqual(plan(s),s.slots);
    s.slots[0].members=['e','b'];
    assert.deepEqual(check(s,s.slots[0]),[]);
});
test('HSE, chevauchements de cours et exclusion de la direction', () => {
    const s = base(1);
    s.teachers[0].noHSE=true;
    s.courses=[{id:'b',date,start:'08:35',end:'08:45',classe:'6A'},
        {id:'b',date,start:'08:35',end:'08:45',classe:'6B'}];
    s.slots=plan(s);
    const r=stats(s);
    assert.equal(r.people,2);
    assert.equal(r.rooms,1);
    assert.equal(r.hours,0.17);
    assert.equal(r.cost,7);
    assert.equal(r.cancelled,1);
    assert.equal(r.end,'08:50');
});
test('les temps morts excluent les pauses, cours et intervalles hors session', () => {
    const s=base(2);
    s.juries.pop();
    s.courses=[{id:'b',date,start:'08:50',end:'09:30'}];
    s.slots=plan(s);
    Object.assign(s.slots[1],{start:'10:00',end:'10:15'});
    assert.deepEqual(stats(s).loads.map(l => l.idle),[55,15]);
});
test('respect des horaires des examinateurs et des deux demi-journées', () => {
    const s=base(2);
    s.juries.pop();
    s.days.push({date,start:'13:00',end:'14:30'});
    s.teachers[0].startTime='11:10';
    s.teachers[1].endTime='13:20';
    assert.deepEqual(plan(s).map(x=>x.start),['11:10','13:00']);
});
