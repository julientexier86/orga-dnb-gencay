// === Oral DNB V2 — 07-grilles-notes ===
// (découpage de l’ancien js/oral_dnb.js, ordre de chargement significatif)
/**
 * @why Logique de dessin de la fiche d'évaluation (Version Complète).
 * Inversion : Parcours en GRAS, Sujet en NORMAL.
 * CORRECTIF : Retour à la ligne automatique pour les critères longs.
 * AJOUT : Intégration du bloc des signatures du jury en bas de page.
 */
function internalRenderEvalDesign(doc, data) {
    const grille = DB.oralConfig.grille;
    const primaryColor = [44, 62, 80];

    // 1. Logo
    if (DB.config.logo) {
        try {
            const imgProps = doc.getImageProperties(DB.config.logo);
            const ratio = Math.min(30 / imgProps.width, 25 / imgProps.height);
            doc.addImage(DB.config.logo, 'PNG', 14, 10, imgProps.width * ratio, imgProps.height * ratio, undefined, 'FAST');
        } catch (e) { console.error("Erreur logo:", e); }
    }

    // 2. Titre du document
    doc.setFontSize(18);
    doc.setTextColor(...primaryColor);
    doc.setFont("helvetica", "bold");
    doc.text(`Fiche d'Évaluation - Session ${DB.config.year || new Date().getFullYear()}`, 105, 22, { align: 'center' });

    // 3. Bloc d'en-tête (Cadre de 32mm de hauteur)
    doc.setDrawColor(200);
    doc.setFillColor(248, 249, 250);
    doc.rect(14, 31, 182, 32, 'FD');

    doc.setFontSize(11);
    doc.setTextColor(0);

    doc.setFont("helvetica", "bold");
    doc.text(`Candidat(e) : ${data.nom} ${data.prenom} (${data.classe})`, 18, 38);

    doc.setFont("helvetica", "bold");
    doc.text(`Parcours : ${data.parcours}`, 18, 44);

    doc.setFont("helvetica", "normal");
    doc.text(`Sujet : ${data.sujet}`, 18, 50);

    doc.text(`Jury : ${data.jury} | Horaire : ${data.horaire}`, 18, 56);

    if (data.langue) {
        doc.setTextColor(39, 174, 96);
        doc.setFont("helvetica", "bold");
        doc.text(`Option Langue : ${data.langue}`, 18, 61);
        doc.setTextColor(0);
    }

    let startY = 72;

    // 4. Fonction interne de génération des tableaux de la grille
    const drawTable = (title, sectionData, maxPts) => {
        if (!sectionData || !sectionData.criteres || sectionData.criteres.length === 0) return;

        let maxLvl = 0;
        sectionData.criteres.forEach(c => {
            if (c.niveaux && c.niveaux.length > maxLvl) maxLvl = c.niveaux.length;
        });

        const head = [['Critères', ...Array.from({length: maxLvl}, (_, i) => `Niv ${i+1}`), 'Note']];
        const body = sectionData.criteres.map(c => [
            c.label,
            ...Array.from({length: maxLvl}, (_, i) => c.niveaux[i] !== undefined ? `${c.niveaux[i]} pts` : '-'),
            ""
        ]);

        doc.setFontSize(12);
        doc.setTextColor(...primaryColor);
        doc.setFont("helvetica", "bold");
        doc.text(`${title} (Max : ${maxPts} pts)`, 14, startY - 2);

        doc.autoTable({
            startY: startY,
            head: head,
            body: body,
            theme: 'grid',
            headStyles: { fillColor: primaryColor, halign: 'center' },
            styles: { fontSize: 9, cellPadding: 3, valign: 'middle', overflow: 'linebreak' },
            columnStyles: {
                0: { cellWidth: 70 },
                [head[0].length - 1]: { cellWidth: 15, fillColor: [240, 240, 240] }
            }
        });
        startY = doc.lastAutoTable.finalY + 12;
    };

    // --- AFFICHAGE DES DEUX TABLEAUX DE LA GRILLE ---
    drawTable("Prestation Orale", grille.prestation, 8);

    if (startY > 230) { doc.addPage(); startY = 20; }
    drawTable("Contenu de l'exposé", grille.contenu, 12);

    // 5. Section Bonus LVE
    if (grille.bonus?.enabled && data.langue) {
        doc.setFontSize(11);
        doc.setTextColor(...primaryColor);
        doc.setFont("helvetica", "bold");
        doc.text(`Bonus LVE : ${data.langue} (Max : +${grille.bonus.maxPoints} pts)`, 14, startY);

        const bonusHead = [['Critère', ...grille.bonus.niveaux.map((_, i) => `Niv ${i+1}`), 'Bonus']];
        const bonusBody = [[`Expression en ${data.langue}`, ...grille.bonus.niveaux.map(pts => `${pts} pts`), ""]];

        doc.autoTable({
            startY: startY + 2,
            head: bonusHead,
            body: bonusBody,
            theme: 'grid',
            headStyles: { fillColor: primaryColor },
            styles: { fontSize: 9, cellPadding: 3, valign: 'middle', overflow: 'linebreak' },
            columnStyles: {
                0: { cellWidth: 70 },
                [bonusHead[0].length - 1]: { fillColor: [250, 240, 230], halign: 'center', cellWidth: 15 }
            }
        });
        startY = doc.lastAutoTable.finalY + 10;
    }

    // 6. Bloc Appréciations, Note Finale et SIGNATURES
    // Sécurité : On anticipe le besoin d'espace supplémentaire pour les signatures
    if (startY > 220) { doc.addPage(); startY = 20; }

    doc.setDrawColor(0);
    doc.setLineWidth(0.3);
    doc.rect(14, startY, 182, 35);
    doc.setFontSize(10);
    doc.setTextColor(0);
    doc.setFont("helvetica", "normal");
    doc.text("Appréciations du jury :", 18, startY + 6);

    // Cadre de la Note Finale (à droite)
    doc.setFillColor(236, 240, 241);
    doc.rect(130, startY + 38, 66, 15, 'FD');
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text(`TOTAL :        / 20`, 135, startY + 48);

    // NOUVEAU : Bloc Signatures (à gauche)
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text("Signatures des membres du jury :", 18, startY + 44);

    // Ligne de signature esthétique
    doc.setDrawColor(150);
    doc.setLineWidth(0.2);
    doc.line(18, startY + 51, 100, startY + 51);
}
/**
 * @why Initialise et affiche la liste des jurys dans la barre latérale du menu Notes.
 */
function initOralNotesMenu() {
    const listCont = document.getElementById('oral-notes-jurys-list');
    const dist = DB.oralConfig.distribution;

    if (!dist || Object.keys(dist).length === 0) {
        listCont.innerHTML = '<p style="font-size: 0.8rem; color: #9a4a2e; text-align: center;">Aucune répartition générée.</p>';
        return;
    }

    let html = "";
    Object.keys(dist).forEach(juryId => {
        // Récupération des noms des profs du jury
        const profs = DB.oralConfig.teachers
            .filter(t => t.jury == juryId)
            .map(t => `${t.nom}`)
            .join(' / ');

        html += `
            <div class="jury-item" onclick="selectJuryForNotes('${juryId}')"
                 style="padding: 12px; margin-bottom: 8px; background: white; border: 1px solid #d5d9f3; border-radius: 6px; cursor: pointer; transition: 0.2s;">
                <div style="font-weight: bold; color: var(--secondary);">Jury ${juryId}</div>
                <div style="font-size: 0.75rem; color: #656d70; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${profs || 'Membres non définis'}</div>
            </div>
        `;
    });
    listCont.innerHTML = html;
}

/**
 * @why Affiche les élèves du jury sélectionné avec une ligne par élève (saisie individuelle).
 * Gère le tri alphabétique des membres à l'intérieur des groupes pour plus de clarté.
 * @param {string} juryId - L'identifiant du jury à afficher.
 */
window.selectJuryForNotes = function(juryId) {
    // UI : Mise en évidence visuelle du jury actif
    document.querySelectorAll('.jury-item').forEach(el => {
        el.style.borderColor = "#d5d9f3";
        el.style.backgroundColor = "white";
    });

    const currentEl = event.currentTarget;
    if (currentEl) {
        currentEl.style.borderColor = "var(--secondary)";
        currentEl.style.backgroundColor = "#eef0ff";
    }

    const container = document.getElementById('oral-notes-table-container');
    const placeholder = document.getElementById('oral-notes-placeholder');
    const tbody = document.getElementById('oral-notes-tbody');
    const title = document.getElementById('current-jury-title');
    const btnSave = document.getElementById('btnSaveOralNotes');

    placeholder.style.display = 'none';
    container.style.display = 'block';
    title.innerText = `Jury ${juryId} : Saisie des notes individuelles`;
    btnSave.innerText = `💾 Sauvegarder les notes du Jury ${juryId}`;
    btnSave.onclick = () => saveJuryNotes(juryId);

    const passages = DB.oralConfig.distribution[juryId] || [];
    tbody.innerHTML = "";

    let rowCounter = 0;

    passages.forEach((p) => {
        // 1. TRI ALPHABÉTIQUE des élèves à l'intérieur du passage
        const sortedStudents = [...p.students].sort((a, b) => a.nom.localeCompare(b.nom));

        sortedStudents.forEach((student, sIdx) => {
            // Recherche de la note existante dans le vivier central de l'oral
            const studentData = DB.oralConfig.students.find(s => s.id === student.id);
            const savedNote = (studentData && studentData.noteOral !== undefined) ? studentData.noteOral : "";

            // On n'affiche l'heure que pour la première ligne du groupe pour plus de lisibilité
            const timeDisplay = (sIdx === 0) ? `<b>${p.startTime}</b>` : `<span style="color:#c3c8ec">${p.startTime}</span>`;

            // Style visuel pour marquer le regroupement (bordure plus épaisse entre les créneaux)
            const rowStyle = (sIdx === 0 && rowCounter > 0) ? "border-top: 2px solid #23282a;" : "";

            tbody.innerHTML += `
                <tr style="${rowStyle}">
                    <td style="font-family: monospace; vertical-align: middle;">${timeDisplay}</td>
                    <td style="vertical-align: middle;">
                        <b>${escapeHTML(student.nom.toUpperCase())}</b> ${escapeHTML(student.prenom)}
                        <br><small style="color:#656d70;">${escapeHTML(student.parcours || student.sujet || 'Individuel')}</small>
                    </td>
                    <td style="text-align: center; vertical-align: middle;">
                        <input type="number" step="0.5" min="0" max="20"
                               class="oral-note-input"
                               data-nav-idx="${rowCounter}"
                               data-student-id="${student.id}"
                               value="${savedNote}"
                               aria-label="Note pour ${student.nom}"
                               style="text-align: center; font-weight: bold; font-size: 1.1rem; border: 1px solid var(--secondary); border-radius: 4px; padding: 5px; width: 80px;"
                               onkeydown="handleNoteNavigation(event, ${rowCounter})">
                    </td>
                </tr>
            `;
            rowCounter++;
        });
    });
};

/**
 * @why Gère le passage à la ligne suivante (Entrée) dans le nouvel ordre généré.
 */
function handleNoteNavigation(event, currentIndex) {
    if (event.key === "Enter") {
        event.preventDefault();
        const nextInput = document.querySelector(`.oral-note-input[data-nav-idx="${currentIndex + 1}"]`);
        if (nextInput) {
            nextInput.focus();
            nextInput.select();
        } else {
            document.getElementById('btnSaveOralNotes').focus();
        }
    }
}

/**
 * @why Enregistre les notes INDIVIDUELLES dans l'objet global DB.
 * Met à jour à la fois le module Oral et le module Simulation (Grades).
 */
function saveJuryNotes(juryId) {
    const inputs = document.querySelectorAll('.oral-note-input');
    let count = 0;

    inputs.forEach(input => {
        const studentId = input.getAttribute('data-student-id');
        const val = input.value === "" ? undefined : parseFloat(input.value);

        // 1. Mise à jour dans le vivier spécifique à l'oral (pour la persistance du menu actuel)
        const sOral = DB.oralConfig.students.find(s => s.id == studentId);
        if (sOral) sOral.noteOral = val;

        // 2. Mise à jour dans la base globale des élèves (pour le menu Simulation/Résultats)[cite: 1]
        const sGlobal = DB.students.find(s => s.id == studentId);
        if (sGlobal) {
            if (!sGlobal.grades) sGlobal.grades = {};
            sGlobal.grades.oral = val;
        }
        count++;
    });

    alert(`✅ ${count} notes individuelles enregistrées pour le Jury ${juryId}.`);
}

/**
 * @why Construit le tableau des résultats en croisant les données des élèves et de la répartition.
 * @logic Tri alphabétique systématique et filtrage dynamique.
 */
window.renderOralResultsTable = function() {
    const tbody = document.getElementById('oral-results-tbody');
    const searchTerm = document.getElementById('search-oral-results').value.toLowerCase();

    if (!DB.oralConfig.students) return;

    // 1. Préparation et Tri des données
    const students = [...DB.oralConfig.students].sort((a, b) => a.nom.localeCompare(b.nom));

    // 2. Génération du HTML
    let html = "";
    students.forEach(s => {
        // Recherche du jury dans la distribution
        let juryId = "-";
        Object.keys(DB.oralConfig.distribution || {}).forEach(jId => {
            const found = DB.oralConfig.distribution[jId].some(slot =>
                slot.students.some(st => st.id === s.id)
            );
            if (found) juryId = jId;
        });

        const fullName = `${s.nom.toUpperCase()} ${s.prenom}`;

        // Filtre de recherche
        if (searchTerm && !fullName.toLowerCase().includes(searchTerm) && !s.classe?.toLowerCase().includes(searchTerm)) {
            return;
        }

        const note = (s.noteOral !== undefined) ? s.noteOral : "";

        html += `
            <tr onclick="editOralNoteInline('${s.id}')" style="cursor: pointer;" title="Cliquez pour modifier la note">
                <td><b>${escapeHTML(s.nom.toUpperCase())}</b> ${escapeHTML(s.prenom)}</td>
                <td>${escapeHTML(s.classe || "N/C")}</td>
                <td><small>${escapeHTML(s.parcours || "Général")}</small></td>
                <td style="text-align: center;"><span class="badge" style="background:#d5d9f3; color:#23282a;">${juryId}</span></td>
                <td style="text-align: center; font-weight: bold; color: var(--primary);" id="note-cell-${s.id}">
                    ${note !== "" ? note : '<span style="color:#c3c8ec; font-weight:normal;">-</span>'}
                </td>
            </tr>
        `;
    });

    tbody.innerHTML = html || '<tr><td colspan="5" style="text-align:center; padding:30px;">Aucun résultat trouvé.</td></tr>';
};

/**
 * @why Permet la modification rapide d'une note directement depuis le tableau.
 */
window.editOralNoteInline = function(studentId) {
    const student = DB.oralConfig.students.find(s => s.id == studentId);
    if (!student) return;
    openFormModal({
        titre: `Note d'oral de ${student.nom} ${student.prenom || ''}`.trim(),
        champs: [{ id: 'note', label: 'Note sur 20 (vide = pas de note)', type: 'text', value: student.noteOral ?? '' }],
        valider: v => {
            const brut = v.note.replace(',', '.');
            const parsedNote = brut === '' ? undefined : parseFloat(brut);
            if (brut !== '' && (isNaN(parsedNote) || parsedNote < 0 || parsedNote > 20)) return 'Saisissez une note entre 0 et 20.';
            student.noteOral = parsedNote;
            const sGlobal = DB.students.find(s => s.id == studentId);
            if (sGlobal) {
                if (!sGlobal.grades) sGlobal.grades = {};
                sGlobal.grades.oral = parsedNote;
            }
            renderOralResultsTable();
            if (typeof autoSave === 'function') autoSave();
        }
    });
};

/**
 * @why Génère un fichier Excel des résultats.
 */
window.exportOralResultsExcel = function() {
    const data = DB.oralConfig.students.map(s => {
        let juryId = "-";
        Object.keys(DB.oralConfig.distribution || {}).forEach(jId => {
            const found = DB.oralConfig.distribution[jId].some(slot => slot.students.some(st => st.id === s.id));
            if (found) juryId = jId;
        });

        return {
            "Nom": s.nom.toUpperCase(),
            "Prénom": s.prenom,
            "Classe": s.classe || "",
            "Parcours": s.parcours || "Général",
            "Jury": juryId,
            "Note / 20": s.noteOral !== undefined ? s.noteOral : ""
        };
    }).sort((a,b) => a.Nom.localeCompare(b.Nom));

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Résultats Orale");
    XLSX.writeFile(wb, `Resultats_Oral_${DB.config.year}.xlsx`);
};
