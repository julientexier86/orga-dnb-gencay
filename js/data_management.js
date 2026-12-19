// --- STUDENT LOGIC ---
// renderStudents : voir js/students_rooms.js (seule version active).


function toggleTT(id, checked) {
    const s = DB.students.find(x => x.id === id);
    if (s) {
        s.tt = checked;
        
        // Auto-ajout/retrait du label "TTEMPS"
        if (!s.amenagements) s.amenagements = [];
        
        if (checked) {
            if (!s.amenagements.includes("TTEMPS")) {
                s.amenagements.push("TTEMPS");
            }
        } else {
            s.amenagements = s.amenagements.filter(code => code !== "TTEMPS");
        }
        
        // Rafraîchir les UI concernées
        if(typeof renderStudents === 'function') renderStudents();
        if(typeof renderAmenagements === 'function') renderAmenagements();
    }
}


// [Nettoyage 07/2026] `renderRooms` supprimée ici : doublon mort, la version active est dans js/students_rooms.js.

// renderTeachers : voir js/students_rooms.js (seule version active).


function sortData(type, key) {
    if (sortState.type === type && sortState.key === key) {
        sortState.order = sortState.order === 'asc' ? 'desc' : 'asc';
    } else {
        sortState.type = type;
        sortState.key = key;
        sortState.order = 'asc';
    }
    document.querySelectorAll(`span[id^="sort-${type}"]`).forEach(el => el.innerHTML = '');
    const span = document.getElementById(`sort-${type}-${key}`);
    if (span) span.innerHTML = sortState.order === 'asc' ? '▲' : '▼';

    if (type === 'students' && typeof renderStudents === 'function') renderStudents();
    if (type === 'rooms' && typeof renderRooms === 'function') renderRooms();
}

// [Nettoyage 07/2026] `openStudentModal` supprimée ici : doublon mort, la version active est dans js/students_rooms.js.

// [Nettoyage 07/2026] `openRoomModal` supprimée ici : doublon mort, la version active est dans js/students_rooms.js.

// [Nettoyage 07/2026] `openTeacherModal` supprimée ici : doublon mort, la version active est dans js/students_rooms.js.

// Fonction de validation
function editStudent(id) {
    const s = DB.students.find(x => String(x.id) === String(id));
    if (!s) return;
    const labels = (DB.config.labels || []).filter(l => l.code !== 'TTEMPS');
    openFormModal({
        titre: `Modifier l'élève ${s.nom} ${s.prenom || ''}`.trim(),
        champs: [
            { id: 'nom', label: 'Nom', value: s.nom, required: true },
            { id: 'prenom', label: 'Prénom', value: s.prenom || '' },
            { id: 'classe', label: 'Classe', value: s.classe || '' },
            { id: 'sexe', label: 'Sexe', type: 'select', value: s.sexe || '', options: [{ value: 'F', label: 'Fille' }, { value: 'M', label: 'Garçon' }, { value: '', label: 'Non renseigné' }] },
            { id: 'tt', label: 'Tiers-temps', type: 'checkbox', value: !!s.tt },
            { id: 'labels', label: 'Aménagements', type: 'checkboxes', value: s.labels || [], options: labels.map(l => ({ value: l.code, label: `${l.code} — ${l.name || ''}` })) },
            { id: 'individuel', label: 'Candidat individuel (épreuves seules, sans contrôle continu ni oral)', type: 'checkbox', value: !!s.individuel }
        ],
        valider: v => {
            s.nom = v.nom.toUpperCase();
            s.prenom = v.prenom;
            s.classe = v.classe;
            s.sexe = v.sexe;
            const ttAvant = !!s.tt;
            s.labels = v.labels;
            s.individuel = v.individuel;
            if (v.tt !== ttAvant && typeof toggleTT === 'function') toggleTT(s.id, v.tt); else s.tt = v.tt;
            if (typeof renderStudents === 'function') renderStudents();
            if (typeof renderVisualDistribution === 'function') renderVisualDistribution();
            if (typeof autoSave === 'function') autoSave();
            showToast('Élève modifié.', 'success');
        }
    });
}
