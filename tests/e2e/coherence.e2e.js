const test = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const url = pathToFileURL('index.html').href;
let browser;
test.before(async () => { browser = await chromium.launch(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {}); });
test.after(async () => browser?.close());

test('Accueil, copie de secours et concurrence de deux onglets', async () => {
    const context = await browser.newContext();
    const p = await context.newPage();
    await p.goto(url);
    await p.evaluate(() => {DB.students=[{id:'a',nom:'Test'}];autoSave();});
    await p.reload();
    await p.waitForSelector('#restore-current-project');
    await p.click('#btnConfig');
    await p.waitForTimeout(750);
    const saved = () => p.evaluate(() => JSON.parse(localStorage.DNB_Manager_Current).students.length);
    assert.equal(await saved(),1);
    await p.click('#restore-current-project');
    await p.click('#sc-ok');
    const q = await context.newPage();
    await q.goto(url+'#oral');
    await q.waitForSelector('#atelier[data-restored="true"]');
    await p.evaluate(() => {DB.students.push({id:'b',nom:'B'});autoSave();});
    assert.equal(await saved(),2);
    assert.equal(await p.evaluate(() => JSON.parse(localStorage.DNB_Manager_Backup_1).students.length),1);
    await q.evaluate(() => {DB.students=[];autoSave();});
    assert.equal(await saved(),2);
    await context.close();
});

test('Postes, horaires, relève, dictée, conflits et EDT',async () => {
    const p=await browser.newPage();
    await p.goto(url);
    const actual=await p.evaluate(() => {
        const t={id:'p',nom:'MARTIN',prenom:'Lou'};
        DB.teachers=[t];DB.students=[{id:'a',nom:'TEST'}];
        DB.rooms=[{nom:'A_1',nbSurv:1,capacite:30}];DB.distribution={A_1:DB.students};
        const e={name:'Mathématiques',date:'2027-06-11',time:'08:00',durStd:120,durTT:160,
            slots:{std:[{start:'08:00',end:'09:00'},{start:'09:00',end:'10:00'}],tt:[]}};
        DB.exams=[e];DB.planning={'0_A_1_std_0_0':'MARTIN Lou'};
        const status=()=>{const m=getDashboardStatus().metrics;return [m.planningAssignments,m.expectedPlanningSlots,m.planningBlocked];};
        const first=status();
        DB.planning['0_A_1_std_1_0']='MARTIN Lou';
        const second=status();
        const end=getDashboardExamSlot(e,false).end;
        e.name='Français - Grammaire';
        DB.planning['0_A_1_dict_0_0']='MARTIN Lou';
        const dict=getTeacherDashboardDuties(t).find(d=>d.kind==='Dictée').time;
        const third=status();
        DB.edt={maintained:[{profName:'MARTIN Lou',start:new Date(2026,5,11,8),end:new Date(2026,5,11,9)}]};
        const check=(nom,y)=>getProfStatusForSlot({nom,prenom:'Lou'},new Date(y,5,11,8),new Date(y,5,11,9)).code;
        return [first,second,end,dict,third,check('MARTIN',2026),check('MARTIN',2027),check('AUTRE',2026)];
    });
    assert.deepEqual(actual,[[1,2,true],[2,2,false],'10:00','09:40 - 10:00',[3,3,true],'BUSY_CLASS','FREE','FREE']);
    await p.close();
});

test('Homonymes et contrôle des aménagements dans la copie Oral',async () => {
    const p=await browser.newPage();
    await p.goto(url);
    assert.deepEqual(await p.evaluate(()=>{
        setupOralDatabase();
        const o=DB.oralConfig;
        DB.students=o.students=['1','2'].map(id=>({id,nom:'TEST',prenom:'Alex',tt:true}));
        DB.teachers=o.teachers=['1','2'].map(id=>({id,nom:'DUPONT',prenom:'Camille',jury:id,salle:'S'+id}));
        o.distribution=Object.fromEntries(DB.students.map((t,i)=>[t.id,[{students:[t],startTime:i?'11:00':'08:00',endTime:i?'11:15':'08:15'}]]));
        return [getStudentOralAssignment(DB.students[1]).room,getTeacherOralDuties(DB.teachers[1]).map(d=>d.room),
            getStudentOralAssignment({...DB.students[1],id:'?'})?.ambiguous];
    }),['S2',['S2'],true]);
    await p.click('#atelier-open');
    await p.click('#atelier nav [data-i="2"]');
    await p.click('#atelier [data-a="person"][data-i="0"]');
    await p.check('#atelier input[name="verified"]');
    await p.fill('#atelier input[name="extra"]','5');
    await p.click('#atelier dialog[open] footer .primary');
    assert.deepEqual(await p.evaluate(()=>DB.oralStudio.sessions[0].students.map(t=>[t.ttReview,t.extra])),[[false,5],[true,0]]);
    await p.close();
});

test('Affectation EDT : priorité au cours annulé, sans écrasement par la passe HSE', async()=>{
    const p=await browser.newPage();
    await p.goto(url);
    await p.evaluate(()=>{
        DB.students=[{id:'a',nom:'TEST'}];
        DB.rooms=[{nom:'101',nbSurv:1,capacite:30}];DB.distribution={'101':DB.students};
        DB.teachers=['DURAND','MARTIN','LEGRAND'].map(nom=>({id:nom,nom,prenom:'Lou'}));
        DB.exams=[{...DB.exams[0],name:'Mathématiques',date:'2027-06-11',time:'08:00',durStd:120,durTT:160,slots:{std:[],tt:[]}}];
        const course=(profName,y)=>({profName,start:new Date(y,5,11,8),end:new Date(y,5,11,10)});
        DB.edt={cancelled:[course('MARTIN Lou',2027)],maintained:[course('DURAND Lou',2027),course('MARTIN Lou',2026)]};
        autoFillPlanning();
    });
    await p.click('#sc-ok');
    assert.equal(await p.evaluate(()=>DB.planning['0_101_std_0_0']),'MARTIN Lou');
    await p.close();
});

test('Bilan HSE : homonymes, initiale ambiguë, année et date de session',async()=>{
    const p=await browser.newPage();
    await p.goto(url);
    assert.deepEqual(await p.evaluate(()=>{
        DB.teachers=['Camille','Claire'].map(prenom=>({nom:'DUPONT',prenom,id:prenom}));
        DB.exams=[{date:'2027-06-11'}];
        const c=(profName,y=2027,d=11)=>({profName,start:new Date(y,5,d,9),end:new Date(y,5,d,10)});
        DB.edt={cancelled:[c('DUPONT Camille'),c('DUPONT C.'),c('DUPONT Claire',2026),c('DUPONT Claire',2027,12)]};
        return getTeacherHoursData().map(t=>[t.name,t.minutesDue]);
    }),[['DUPONT Camille',60],['DUPONT Claire',0]]);
    await p.close();
});
