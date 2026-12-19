// === MODULE: grades_extended ===

// --- NOTES MANUELLES : SAUVEGARDER ---
function saveManualGrades() {
    const id = document.getElementById('manualGradeStudentId').value;
    const s = DB.students.find(st => st.id == id);
    if(!s) return;
    const getVal = (id) => {
        const v = document.getElementById(id).value;
        return (v === "") ? null : parseFloat(v);
    };
    const oldGrades = s.grades || {};
    s.grades = {
        ...oldGrades,
        fr: getVal('mGradeFr'), math: getVal('mGradeMath'), hg: getVal('mGradeHg'),
        emc: DB.config.splitHGEMC ? getVal('mGradeEmc') : oldGrades.emc,
        svt: getVal('mGradeSvt'), pc: getVal('mGradePc'), tech: getVal('mGradeTech')
    };
    saveDB();
    renderGrades();
    document.getElementById('manualGradeModal').style.display = 'none';
    if(typeof showToast === 'function') showToast("Modifications enregistrées");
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

