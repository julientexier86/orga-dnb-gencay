const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { JSDOM } = require('jsdom');
const C = require('../js/calculs_dnb.js');
const config = {scienceSubjects:['SVT','PC'],sciencesBareme:'sur10'};
const complete = {fr:14,math:12,hg:11,svt:8,pc:9,oral:14,genAvg:13};

test('Statuts distincts et sans décision inventée, y compris pour un individuel',()=>{
    for (const [value,code] of [['ABS','ABS'],['absente','ABS'],['Dispensé','DISP'],['Disp.','DISP'],['',null]]) {
        const c = C.bilan({grades:{...complete,pc:value}},config);
        assert.equal(c.note,null);
        assert.equal(c.pending[0].code,code);
        assert.equal(c.decision,'Incomplet');
    }
    assert.equal(C.bilan({grades:{...complete,genAvg:'ABS'}},config).note,null);
    assert.ok(C.bilan({grades:{...complete,pc:0}},config).complet);
    const individual = {individuel:true,grades:{...complete,oral:'ABS',lve:'DISP',finalAvg:15}};
    assert.deepEqual(C.bilan(individual,config).pending.map(p=>p.subject),['lve']);
    assert.equal(C.bilan(individual,config,true).note,15);
    assert.equal(C.bilan({...individual,grades:{...individual.grades,lve:0}},config).complet,true);
});

function mock() {
    const {window:w} = new JSDOM(`<body>
        <div id="manualGradeModal"><div><div id="manualGradeTitle"></div><input id="manualGradeStudentId"><div></div></div></div>
        <table id="tableGradesPreview"><tbody></tbody></table><span id="gradeCountLabel"></span>
        <table id="tableSimulation"><tbody></tbody></table></body>`,{runScripts:'outside-only',url:'https://test.invalid/'});
    Object.assign(w,{DB:{students:[{id:'a',nom:'TEST',prenom:'Camille',grades:{...complete}}],config},
        gradeSortState:{key:'nom'},simulSortState:{key:'nom'},simulSearchTerm:'',saveDB(){},showToast(){},
        escapeHTML:String, normalizeStudentId:String});
    for (const f of ['calculs_dnb','grades_extended','grades_simulation','data_import','import_extended','datavis']) {
        w.eval(fs.readFileSync('js/'+f+'.js','utf8'));
    }
    w.showImportReport = ()=>{};
    return w;
}

test('Import, correction manuelle, statistiques et classeur de simulation concordent',()=>{
    const w=mock();
    try {
        w.executeImport([{Nom:'TEST',Maths:'ABS',Oral:'Dispensé',SVT:0}],{math:'Maths',oral:'Oral',svt:'SVT'},false);
        const t=w.DB.students[0];
        assert.deepEqual([t.grades.math,t.grades.oral,t.grades.svt],['ABS','DISP',0]);
        assert.equal(w.calculateMentions([t]).total,0);
        assert.equal(w.calculateStats([t]).math.moy,'-');
        assert.match(w.gradeCoverage([t]),/absence · 1.*dispense · 1/);
        let rows;
        w.XLSX={utils:{aoa_to_sheet(data){rows=data;},book_new(){},book_append_sheet(){}},writeFile(){}};
        w.exportSimulationXLSX();
        assert.equal(rows[1][7],'');
        assert.match(rows[1].at(-1),/Absence.*Dispense/);
        w.document.querySelector('#tableGradesPreview button').click();
        const math=w.document.querySelector('#status-math');
        math.value='number';math.onchange();
        math.nextElementSibling.value='0';
        w.saveManualGrades();
        assert.equal(t.grades.math,0);
        assert.equal(t.grades.oral,'DISP');
        assert.equal(w.calculateStats([t]).math.moy,'0');
        assert.match(w.document.querySelector('#tableSimulation').textContent,/Dispense/);
    } finally {w.close();}
});

test('Résultat officiel importé préservé même si une épreuve est dispensée',()=>{
    const w=mock();
    try {
        const csv='Série;Nom candidat;Prénom candidat;Moyenne sur 20;Résultat;Soutenance orale\nG;TEST;Camille;14,00;Admis Bien;DISP';
        const s=w.parseOfficialResultsCsv(csv).rows[0];
        assert.equal(s.grades.oral,'DISP');
        assert.equal(w.calculateStats([s]).moy20.moy,'14');
        assert.equal(w.calculateMentions([s]).mentions.Bien,1);
        assert.equal(w.calculateMentions([{...s,officialResult:'Absent'}]).total,0);
        assert.equal(w.calculateMentions([{...s,officialResult:'Non admis'}]).mentions['Refusé'],1);
    } finally {w.close();}
});
