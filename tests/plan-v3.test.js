const test=require('node:test');
const assert=require('node:assert/strict');
const {plan,check,stats,preferences,timing,diagnose}=require('../js/oral/16-plan.js');
const date='2027-03-26';
const base=(n=1,m=1)=>({
    students:Array.from({length:n},(_,i)=>({id:'s'+i,classe:'3A'})),
    teachers:Array.from({length:m},(_,i)=>({id:'t'+i})),
    juries:Array.from({length:m},(_,i)=>({id:'J'+i,room:'s'+i,members:['t'+i]})),
    days:[{date,start:'08:00',end:'16:00',pauses:[{start:'12:00',end:'13:00'}]}],
    slots:[],size:1,indiv:15,group:25,gap:5,rate:40,strategy:'equity'
});
test('classes déclarées, groupes EDT et règles de différents niveaux',()=>{
    const s=base(1,2);
    s.teachers[1].classes=['3ème A'];
    s.courses=[{id:'t0',date,start:'10:00',end:'10:30',classe:'3A.GR1'}];
    s.rules={own:'hard'};
    assert.equal(plan(s).length,0);
    assert.match(diagnose(s,'J1').join(),/0 candidats compatibles/);
    s.rules.own='soft';
    s.slots=plan(s);
    assert.deepEqual(check(s,s.slots[0]),[]);
    assert.match(preferences(s,s.slots[0]).join(),/enseigne/);
    s.rules.own='off';
    assert.deepEqual(preferences(s,s.slots[0]),[]);
    s.rules.own='hard';
    assert.match(check(s,s.slots[0]).join(),/enseigne/);
});
test('plafond en candidats, y compris membres de groupe, et paires symétriques',()=>{
    const s=base(3,2);
    s.juries.pop();
    s.juries[0].members.push('t1');
    s.teachers[1].pairs=['t0'];
    s.teachers[0].max=2;
    s.students[0].groupId=s.students[1].groupId='binome';
    assert.deepEqual(plan(s),[]);
    s.rules={pair:'soft'};
    s.slots=plan(s);
    assert.equal(s.slots.flatMap(x=>x.ids).length,2);
    assert.match(preferences(s,s.slots[0]).join(),/Paire/);
    s.rules.cap='off';s.slots=plan(s);
    assert.equal(stats(s).placed,3);
    s.rules.cap='hard';
    assert.match(check(s,s.slots[0]).join(),/Plafond/);
});
test('préparation, absorption limitée et présence sur temps supplémentaire',()=>{
    const s=base(2);
    s.prep=10;s.absorb=true;s.students[0].extra=8;
    s.slots=plan(s);
    assert.equal(s.slots[0].start,'08:10');
    assert.equal(s.slots[0].end,'08:33');
    assert.deepEqual(timing(s,s.slots[0]),{arrival:'08:00',finish:'08:33'});
    assert.equal(s.slots[1].start,'08:43');
    assert.equal(stats(s).loads[0].minutes,63);
    s.teachers[0].off=[{date,start:'08:01',end:'08:09'}];
    assert.match(check(s,s.slots[0]).join(),/Indisponibilité/);
    s.slots[0].lock=true;
    assert.deepEqual(plan(s).find(x=>x.lock),s.slots[0]);
});
test('l’oral majoré termine la matinée et ne traverse pas la pause',()=>{
    const s=base(2);s.late=true;s.students[0].extra=5;
    s.slots=plan(s);
    assert.equal(s.slots[1].start,'11:35');
    assert.equal(timing(s,s.slots[1]).finish,'12:00');
    assert.deepEqual(stats(s).issues,[]);
});
test('choix des stratégies de coût et de continuité pédagogique',()=>{
    const s=base(1,2);
    s.courses=[{date,id:'t0',start:'08:00',end:'11:00',classe:'4A'}];
    s.strategy='cost';s.slots=plan(s);
    assert.equal(stats(s).hours,0);
    s.strategy='school';s.slots=plan(s);
    assert.equal(stats(s).cancelled,0);
    s.strategy='comfort';assert.equal(plan(s).length,1);
});
test('chaîne sur trois jurys pour sauver une affectation bloquée',()=>{
    const s=base(3,3);
    s.days[0].end='08:20';
    // S0 A ou B, S1 B ou C, S2 A seul. L’ordre ne dépend pas des exclusions par classe.
    s.students.forEach((p,i)=>p.classe='3'+i);
    s.teachers[0].avoid=['31'];s.teachers[1].avoid=['32'];s.teachers[2].avoid=['30','32'];
    s.slots=plan(s);
    assert.equal(stats(s).placed,3);
    assert.deepEqual(stats(s).issues,[]);
    assert.equal(s.slots.find(x=>x.jury==='J0').ids[0],'s2');
});
test('rééquilibrage indirect A vers B et B vers C',()=>{
    const s=base(6,3);
    // Ordre initial A=4, B=2, C=0, seuls les deux premiers sont transférables.
    s.students.forEach((p,i)=>p.classe='3'+i);
    s.teachers[0].avoid=['31'];s.teachers[1].avoid=['32','33','34','35'];
    s.teachers[2].avoid=['30','32','33','34','35'];
    s.slots=plan(s);
    assert.equal(stats(s).placed,6);
    assert.equal(s.slots.filter(q=>q.jury==='J2').length,1);
    assert.deepEqual(stats(s).issues,[]);
});
test('repli sur une journée déjà occupée et maintien du passage figé',()=>{
    const s=base(2);
    s.slots=[{start:'13:00',end:'13:15',jury:'J0',members:['t0'],date,ids:['s0'],fixed:true}];
    const initial=structuredClone(s.slots[0]);
    s.slots=plan(s);
    assert.equal(s.slots[1].start,'13:20');
    assert.deepEqual(s.slots[0],initial);
});
test('190 candidats, trois jours et trente jurys sans doublon',()=>{
    const s=base(190,30);s.strategy='balanced';
    s.days.push({...s.days[0],date:'2027-03-27'},{...s.days[0],date:'2027-03-28'});
    s.slots=plan(s);
    assert.equal(stats(s).placed,190);
    assert.deepEqual(stats(s).issues,[]);
});
test('la pause de midi peut commencer après 12 h',()=>{
    const s=base(1);
    s.days[0].pauses=[{start:'12:45',end:'13:45'}];
    s.late=true;s.students[0].extra=5;
    s.slots=plan(s);
    assert.equal(timing(s,s.slots[0]).finish,'12:45');
});
