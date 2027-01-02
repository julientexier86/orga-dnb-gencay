// === MODULE: grades_extended ===

// La saisie conserve les domaines non affichés, y compris les notes d'option.
function editGradeRecord(student) {
    if (DB.uiState?.locked?.grades) return showToast('Déverrouiller les notes avant modification.', 'warning');
    const modal = document.getElementById('manualGradeModal');
    const fields = document.getElementById('manualGradeStudentId').nextElementSibling;
    document.getElementById('manualGradeStudentId').value = student.id;
    document.getElementById('manualGradeTitle').textContent = [student.nom,student.prenom,student.classe].filter(Boolean).join(' ');
    const labels = CalculsDNB.gradeNames;
    const subjects = ['fr','math','hg'];
    if (DB.config.splitHGEMC) subjects.push('emc');
    if (student.grades?.sci != null) subjects.push('sci');
    else subjects.push(...(DB.config.scienceSubjects || ['SVT','PC','TECH']).map(k=>k.toLowerCase()));
    if (student.individuel) subjects.push('lve');
    else subjects.push('oral','genAvg');
    const box = fields.parentElement;
    box.style.maxHeight = '90vh';
    box.style.overflowY = 'auto';
    box.style.maxWidth = 'min(96vw, 600px)';
    fields.style.gridTemplateColumns = 'repeat(auto-fit,minmax(min(100%,180px),1fr))';
    fields.replaceChildren();
    for (const key of subjects) {
        const name = key === 'hg' && !DB.config.splitHGEMC ? 'HG / EMC' : labels[key];
        const max = ['svt','pc','tech'].includes(key) && DB.config.sciencesBareme === 'sur10' ? 10 : 20;
        const wrap = document.createElement('div');
        const label = document.createElement('label');
        const select = document.createElement('select');
        const input = document.createElement('input');
        const value = CalculsDNB.gradeValue(student.grades?.[key]);
        label.textContent = name + ' / ' + max;
        label.htmlFor = 'status-' + key;
        select.id = label.htmlFor;
        select.dataset.subject = key;
        for (const [k,v] of [['','Non renseigné'],['number','Note'],['ABS','Absence'],['DISP','Dispense']])
            select.add(new Option(v,k));
        select.value = typeof value === 'number' ? 'number' : value || '';
        input.id = 'mGrade' + key[0].toUpperCase() + key.slice(1);
        input.type = 'number';
        input.min = 0;
        input.max = max;
        input.step = 'any';
        input.required = true;
        input.value = typeof value === 'number' ? value : '';
        input.setAttribute('aria-label', 'Note de ' + name + ' sur ' + max);
        select.style.width = input.style.width = '100%';
        select.onchange = () => { input.disabled = select.value !== 'number'; };
        select.onchange();
        wrap.append(label,select,input);
        fields.append(wrap);
    }
    modal.style.display = 'flex';
    fields.querySelector('select')?.focus();
}

function saveManualGrades() {
    const modal = document.getElementById('manualGradeModal');
    const id = document.getElementById('manualGradeStudentId').value;
    const s = DB.students.find(st => String(st.id) === id);
    if (!s || DB.uiState?.locked?.grades) return;
    const next = {...s.grades};
    for (const select of modal.querySelectorAll('select[data-subject]')) {
        const key = select.dataset.subject;
        const input = select.nextElementSibling;
        if (select.value === 'number' && !input.reportValidity()) return;
        const value = select.value === 'number' ? input.valueAsNumber : select.value || null;
        if (CalculsDNB.gradeValue(next[key]) !== value && DB.uiState?.locked?.simul && ['oral','genAvg'].includes(key))
            return showToast('Déverrouiller la simulation pour modifier l’oral ou le contrôle continu.', 'warning');
        next[key] = value;
    }
    s.grades = next;
    saveDB();
    renderGrades();
    renderSimulation();
    modal.style.display = 'none';
    showToast('Modifications enregistrées');
}

function getDetailHGEMC(student) {
    if (!student || !student.grades) return { average: null, detail: "" };
    const g = student.grades;
    const d = CalculsDNB.detailHGEMC(g, !!DB.config.splitHGEMC);
    if (DB.config.splitHGEMC) {
        if (d.note === null) return { average: null, detail: "" };
        const manque = d.incomplet ? ` (${d.manque} manquante : non comptée)` : '';
        return { average: d.note, detail: `HG: ${g.hg ?? '-'} | EMC: ${g.emc ?? '-'}${manque}`, incomplet: d.incomplet };
    }
    return { average: d.note, detail: "" };
}

// --- EXPORT PDF STATISTIQUES SALLES ---
function exportRoomStatsPDF() {
    if (!DB.distribution || Object.keys(DB.distribution).length === 0) return showToast("Aucune répartition disponible.", 'warning');
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    const yTitre = drawExamPdfHeader(doc, { title: "Récapitulatif des effectifs par salle", y: 8, compact: true });
    const tableBody = [];
    let totalGlobal = 0;
    const roomNames = Object.keys(DB.distribution).sort();
    roomNames.forEach(roomName => {
        const students = DB.distribution[roomName];
        if (students.length === 0) return;
        const countTT = students.filter(s => s.tt).length;
        tableBody.push([roomName, students.length - countTT, countTT, students.length]);
        totalGlobal += students.length;
    });
    doc.autoTable({
        startY: yTitre,
        head: [['Nom de la Salle', 'Élèves Standards', 'Tiers-Temps', 'Total Salle']],
        body: tableBody, theme: 'grid',
        headStyles: { fillColor: [44, 62, 80], halign: 'center' },
        columnStyles: { 1: { halign: 'center' }, 2: { halign: 'center' }, 3: { halign: 'center', fontStyle: 'bold' } },
        foot: [['TOTAL GÉNÉRAL', '', '', totalGlobal]],
        footStyles: { fillColor: [231, 76, 60], halign: 'center' }
    });
    doc.save("Recapitulatif_Salles_DNB.pdf");
}

