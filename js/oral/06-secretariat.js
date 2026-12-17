// === Oral DNB V2 — 06-secretariat ===
// (découpage de l’ancien js/oral_dnb.js, ordre de chargement significatif)
// État local pour la modale
let signExportOptions = { withParcours: false, withSujet: false };

window.openOralSignModal = function() {
    const modal = document.getElementById('modal-oral-sign-settings');
    if (!modal) return alert("Erreur : modal introuvable. Veuillez rafraîchir la page (F5).");
    modal.style.display = 'flex';
    // Reset visuel par défaut
    toggleSignTile('parcours', false);
    toggleSignTile('sujet', false);
};

window.toggleSignTile = function(type, value) {
    if (type === 'parcours') {
        signExportOptions.withParcours = value;
        document.getElementById('tile-parcours-yes').className = value ? 'btn btn-primary active-tile' : 'btn btn-outline';
        document.getElementById('tile-parcours-no').className = !value ? 'btn btn-primary active-tile' : 'btn btn-outline';
    } else {
        signExportOptions.withSujet = value;
        document.getElementById('tile-sujet-yes').className = value ? 'btn btn-primary active-tile' : 'btn btn-outline';
        document.getElementById('tile-sujet-no').className = !value ? 'btn btn-primary active-tile' : 'btn btn-outline';
    }
};

window.confirmOralSignExport = function() {
    document.getElementById('modal-oral-sign-settings').style.display = 'none';
    exportOralSignLists(signExportOptions.withParcours, signExportOptions.withSujet);
};

window.exportOralSignLists = function(withParcours = false, withSujet = false) {
    if (!DB.oralConfig.distribution || Object.keys(DB.oralConfig.distribution).length === 0) {
        return alert("⚠️ Aucune répartition disponible.");
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF('p', 'mm', 'a4');
    const primaryColor = [44, 62, 80];
    let pageCount = 0;

    Object.keys(DB.oralConfig.distribution).sort((a,b) => a.localeCompare(b, undefined, {numeric: true})).forEach(jury => {
        const slots = DB.oralConfig.distribution[jury];
        if (slots.length === 0) return;

        if (pageCount > 0) doc.addPage();
        pageCount++;

        const profs = DB.oralConfig.teachers.filter(t => t.jury === jury);
        const salle = (profs.length > 0 && profs[0].salle) ? profs[0].salle : "Non définie";

        // En-tête
        doc.setFontSize(16).setTextColor(...primaryColor).setFont("helvetica", "bold");
        doc.text(`Feuille d'Émargement - Jury N°${jury}`, 14, 20);

        doc.setFontSize(10).setTextColor(100).setFont("helvetica", "normal");
        const dateStr = DB.oralConfig.general.date ? new Date(DB.oralConfig.general.date).toLocaleDateString('fr-FR') : '---';
        doc.text(`${DB.config.schoolName || "Établissement"} | Salle : ${salle} | Date : ${dateStr}`, 14, 28);

        // Construction du corps du tableau
        const body = [];
        slots.forEach(slot => {
            slot.students.forEach((student, index) => {
                const timeDisplay = index === 0 ? `${slot.startTime}` : `(Groupe)`;

                // --- CONSTRUCTION DU NOM AVEC OPTIONS ---
                let candidateDisplay = `${student.nom.toUpperCase()} ${student.prenom}`;

                if (withParcours && student.parcours) {
                    candidateDisplay += `\nParcours : ${student.parcours}`;
                }
                if (withSujet && student.sujet) {
                    candidateDisplay += `\nSujet : ${student.sujet}`;
                }

                body.push([
                    timeDisplay,
                    candidateDisplay,
                    student.classe,
                    "" // Signature
                ]);
            });
        });

        doc.autoTable({
            startY: 35,
            head: [['Heure', 'Candidat(e)', 'Classe', 'Signature du candidat']],
            body: body,
            theme: 'grid',
            headStyles: { fillColor: primaryColor, halign: 'center' },
            styles: {
                fontSize: 9,
                minCellHeight: 14, // Légèrement augmenté pour le confort
                valign: 'middle',
                overflow: 'linebreak' // Force le retour à la ligne
            },
            columnStyles: {
                0: { halign: 'center', fontStyle: 'bold', cellWidth: 20 },
                1: { cellWidth: 70 }, // Élargi pour accueillir les infos parcours/sujet
                2: { halign: 'center', cellWidth: 20 },
                3: { cellWidth: 'auto' }
            }
        });
    });

    doc.save(`Emargement_Jurys_Oral_${DB.config.year}.pdf`);
};


/**
 * @why Génère le bordereau de notation en format PORTRAIT.
 * Optimisation : Plus de lignes par page et colonnes ajustées pour la largeur A4 Portrait.
 */
window.exportOralNotationSheets = function() {
    if (!DB.oralConfig.distribution || Object.keys(DB.oralConfig.distribution).length === 0) {
        return alert("⚠️ Aucune répartition disponible.");
    }

    const { jsPDF } = window.jspdf;
    // 'p' pour Portrait, 'mm' pour millimètres, 'a4' pour le format papier
    const doc = new jsPDF('p', 'mm', 'a4');
    const primaryColor = [44, 62, 80];
    let pageCount = 0;

    // Le centre de la page A4 en portrait est à 105mm (210 / 2)
    const centerX = 105;

    Object.keys(DB.oralConfig.distribution).forEach(juryKey => {
        const slots = DB.oralConfig.distribution[juryKey];
        if (slots.length === 0) return;

        if (pageCount > 0) doc.addPage();
        pageCount++;

        // Affichage du logo si la fonction existe
        if (typeof renderOralDocLogo === 'function') {
            renderOralDocLogo(doc);
        }

        // Nettoyage de l'ID du jury (pour enlever "jury-" si présent)
        const juryNum = juryKey.replace('jury-', '');

        // En-tête centré
        doc.setFontSize(16);
        doc.setTextColor(...primaryColor);
        doc.setFont("helvetica", "bold");
        doc.text(`Bordereau de Synthèse des Notes - Jury N°${juryNum}`, centerX, 20, { align: 'center' });

        doc.setFontSize(10);
        doc.setTextColor(100);
        doc.setFont("helvetica", "normal");

        // Récupération des membres du jury
        const juryMembers = DB.oralConfig.teachers
            .filter(t => String(t.juryNumber || t.jury) === String(juryNum))
            .map(t => t.nom.toUpperCase())
            .join(', ');

        doc.text(`Session ${DB.config.year || new Date().getFullYear()} | Membres : ${juryMembers || "Non définis"}`, centerX, 27, { align: 'center' });

        // Construction des données du tableau
        const body = [];
        slots.forEach(slot => {
            slot.students.forEach(student => {
                body.push([
                    `${student.nom.toUpperCase()} ${student.prenom}`,
                    student.classe || "-",
                    student.sujet || slot.theme || "Non précisé",
                    "" // Case note vide
                ]);
            });
        });

        // Génération du tableau (Largeurs ajustées pour Portrait : total env. 182mm)
        doc.autoTable({
            startY: 35,
            head: [['Candidat(e)', 'Cl.', 'Parcours / Sujet', 'Note / 20']],
            body: body,
            theme: 'grid',
            headStyles: { fillColor: primaryColor, halign: 'center', fontSize: 10 },
            styles: { fontSize: 9, cellPadding: 3, valign: 'middle' },
            columnStyles: {
                0: { cellWidth: 55, fontStyle: 'bold' }, // Nom
                1: { halign: 'center', cellWidth: 15 }, // Classe réduite
                2: { cellWidth: 82 },                   // Sujet
                3: { halign: 'center', cellWidth: 30, fillColor: [248, 249, 250] } // Note
            },
            // Permet au tableau de continuer sur la page suivante si trop de lignes
            margin: { left: 14, right: 14, bottom: 30 }
        });

        // Zone de signatures (en bas de la dernière page du jury ou après le tableau)
        let finalY = doc.lastAutoTable.finalY + 15;

        // Sécurité si le tableau finit trop bas sur la page
        if (finalY > 260) {
            doc.addPage();
            finalY = 25;
        }

        doc.setFontSize(11);
        doc.setTextColor(0);
        doc.text("Signatures des membres du jury :", 14, finalY);

        doc.setDrawColor(150);
        doc.line(14, finalY + 15, 80, finalY + 15);  // Signature 1
        doc.line(120, finalY + 15, 186, finalY + 15); // Signature 2
    });

    const year = DB.config.year || new Date().getFullYear();
    doc.save(`Bordereaux_Notation_${year}.pdf`);
};

/**
 * @why Met à jour visuellement l'année de session sur le badge du secrétariat.
 * Fonction isolée pour éviter les conflits de routage.
 */
window.updateSecretariatYearDisplay = function() {
    const badge = document.getElementById('badge-session-secretariat');
    // On vérifie que le badge existe et que la base de données est bien chargée
    if (badge && typeof DB !== 'undefined' && DB.config) {
        const year = DB.config.year || new Date().getFullYear();
        badge.innerText = `Session ${year}`;
    }
};

/**
 * @why Retire un élève spécifique d'un créneau de passage dans la répartition en mémoire.
 * Permet de gérer les aléas (départ d'un élève) sans détruire le travail algorithmique déjà validé.
 *
 * @param {string} juryName - Le nom de la clé du jury (ex: "Jury 1")
 * @param {number} slotIndex - L'index du créneau de passage dans le tableau du jury
 * @param {number} studentIndex - L'index de l'élève dans le tableau des étudiants de ce créneau
 */
window.removeStudentFromSlot = function(juryName, slotIndex, studentIndex) {
    // 1. Contrôle d'intégrité
    if (!DB.oralConfig.distribution[juryName] || !DB.oralConfig.distribution[juryName][slotIndex]) return;

    const slot = DB.oralConfig.distribution[juryName][slotIndex];
    const student = slot.students[studentIndex];

    // 2. Sécurité : Demande de confirmation
    const msg = `⚠️ Voulez-vous vraiment retirer ${student.nom.toUpperCase()} ${student.prenom} de ce créneau de passage ?\n\nCette action libérera sa place. Pensez à sauvegarder votre projet ensuite.`;

    showConfirm(msg, () => {
        // 3. Mutation : Retrait de l'élève du tableau
        slot.students.splice(studentIndex, 1);

        // 4. Nettoyage : Si le créneau n'a plus aucun élève, on supprime le créneau complet
        if (slot.students.length === 0) {
            DB.oralConfig.distribution[juryName].splice(slotIndex, 1);
        }

        // 5. Réactivité : On force le rafraîchissement visuel du DOM
        if (typeof renderOralVisualDistribution === 'function') {
            renderOralVisualDistribution();
        }

        console.log(`🧹 Élève retiré avec succès du ${juryName}.`);
    });
};

/**
 * @why Utilitaire métier qui dessine la trame d'une fiche d'évaluation individuelle.
 * Respecte les standards du BO (8 pts prestation / 12 pts contenu).
 * @param {object} doc - Instance de jsPDF
 * @param {object} data - Objet contenant les infos (nom, prenom, classe, parcours, sujet, jury, date)
 */
function drawEvaluationSheet(doc, data) {
    const primaryColor = [44, 62, 80];

    // Insertion du logo (utilise votre fonction existante)
    if (typeof renderOralDocLogo === 'function') {
        renderOralDocLogo(doc);
    }

    // En-tête
    doc.setFontSize(16);
    doc.setTextColor(...primaryColor);
    doc.setFont("helvetica", "bold");
    doc.text(`Fiche d'Évaluation Individuelle - Épreuve Orale`, 105, 20, { align: 'center' });

    doc.setFontSize(11);
    doc.setTextColor(100);
    doc.setFont("helvetica", "normal");
    doc.text(`Session ${DB.config.year || new Date().getFullYear()} - ${DB.config.schoolName || "Établissement"}`, 105, 28, { align: 'center' });

    // Cadre Identité Candidat
    doc.setDrawColor(...primaryColor);
    doc.setLineWidth(0.5);
    doc.setFillColor(248, 249, 250);
    doc.roundedRect(14, 35, 182, 35, 3, 3, 'FD');

    doc.setFontSize(12);
    doc.setTextColor(0);
    doc.setFont("helvetica", "bold");
    doc.text(`Candidat(e) : ${data.nom} ${data.prenom}`, 20, 43);
    doc.text(`Classe : ${data.classe}`, 140, 43);

    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`Jury : ${data.jury}`, 20, 51);
    doc.text(`Date / Heure : ${data.date}`, 140, 51);

    doc.setFont("helvetica", "italic");
    doc.text(`Parcours / EPI : ${data.parcours}`, 20, 59);
    doc.text(`Sujet : ${data.sujet}`, 20, 65);

    // Grille d'évaluation
    const gridBody = [
        [
            "Maîtrise de l'expression orale\n(Clarté, vocabulaire, fluidité, posture)",
            "Prestation Orale\n( / 8 pts)",
            "" // Case pour la note et remarques
        ],
        [
            "Maîtrise du sujet et des connaissances\n(Argumentation, pertinence, réponses aux questions)",
            "Contenu\n( / 12 pts)",
            ""
        ],
        [
            "Points supplémentaires (Optionnel)\n(Utilisation d'une langue étrangère, etc.)",
            "Bonus\n( / 20 pts -> Non exclusif)",
            ""
        ]
    ];

    doc.autoTable({
        startY: 75,
        body: gridBody,
        theme: 'grid',
        styles: { fontSize: 10, cellPadding: 8, valign: 'middle' },
        columnStyles: {
            0: { cellWidth: 80, fontStyle: 'normal' },
            1: { cellWidth: 35, halign: 'center', fontStyle: 'bold', fillColor: [240, 240, 240] },
            2: { cellWidth: 'auto' } // Zone de saisie manuelle large
        }
    });

    const finalY = doc.lastAutoTable.finalY + 15;

    // Bloc Note Finale
    doc.setDrawColor(0);
    doc.setLineWidth(0.3);
    doc.rect(140, finalY, 56, 15);
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("NOTE FINALE :        / 20", 143, finalY + 10);

    // Appréciation Globale et Signatures
    doc.setFont("helvetica", "bold");
    doc.text("Appréciation Globale et Signatures du Jury :", 14, finalY + 5);
    doc.setDrawColor(150);
    doc.setLineDash([1, 1], 0);
    doc.line(14, finalY + 25, 130, finalY + 25);
    doc.line(14, finalY + 35, 130, finalY + 35);
    doc.line(14, finalY + 45, 130, finalY + 45);
    doc.setLineDash([]);
}

/**
 * @why Fonction maîtresse pour le publipostage des fiches d'évaluation.
 * Ajoute la récupération du "sujet" pour chaque élève.
 */
window.exportPrefilledEvalSheets = function() {
    if (!DB.oralConfig.distribution || Object.keys(DB.oralConfig.distribution).length === 0) {
        return alert("⚠️ Aucune répartition disponible. Veuillez d'abord répartir les élèves.");
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF('p', 'mm', 'a4');
    let pageCount = 0;

    const dateExam = DB.oralConfig.general?.date
        ? new Date(DB.oralConfig.general.date).toLocaleDateString('fr-FR')
        : 'Non définie';

    Object.keys(DB.oralConfig.distribution).sort((a,b) => a.localeCompare(b, undefined, {numeric: true})).forEach(juryName => {
        const slots = DB.oralConfig.distribution[juryName];

        slots.forEach(slot => {
            slot.students.forEach(student => {
                if (pageCount > 0) doc.addPage();

                const langueCandidat = (student.langue && student.langue.trim() !== "") ? student.langue.trim() : null;

                const evalData = {
                    nom: student.nom.toUpperCase(),
                    prenom: student.prenom,
                    classe: student.classe || "N/C",
                    parcours: student.parcours || "Non précisé",
                    sujet: student.sujet || "Non précisé", // RÉCUPÉRATION DU SUJET
                    jury: juryName,
                    horaire: `${dateExam} à ${slot.startTime}`,
                    langue: langueCandidat,
                    isGroup: slot.students.length > 1
                };

                internalRenderEvalDesign(doc, evalData);
                pageCount++;
            });
        });
    });

    const session = DB.config.year || new Date().getFullYear();
    const schoolName = DB.config.schoolName ? DB.config.schoolName.replace(/[^a-z0-9]/gi, '_') : "Etablissement";

    doc.save(`Fiches_Evaluation_Oral_${schoolName}_${session}.pdf`);
};
