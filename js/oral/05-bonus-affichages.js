// === Oral DNB V2 — 05-bonus-affichages ===
// (découpage de l’ancien js/oral_dnb.js, ordre de chargement significatif)
// --- GESTION DU BONUS ---
window.toggleBonusLangue = function(isEnabled) {
    DB.oralConfig.grille.bonus.enabled = isEnabled;
    renderOralGrilleConfig();
};

window.updateBonusConfig = function() {
    const maxPts = parseInt(document.getElementById("bonus-max-pts").value) || 2;
    const nbNiv = parseInt(document.getElementById("bonus-nb-niveaux").value) || 3;

    DB.oralConfig.grille.bonus.maxPoints = maxPts;

    let niveaux = DB.oralConfig.grille.bonus.niveaux;
    if (nbNiv > niveaux.length) {
        while(niveaux.length < nbNiv) niveaux.push(0);
    } else if (nbNiv < niveaux.length) {
        niveaux = niveaux.slice(0, nbNiv);
    }
    DB.oralConfig.grille.bonus.niveaux = niveaux;
    renderOralGrilleConfig();
};

window.updateBonusLvl = function(lvlIndex, value) {
    DB.oralConfig.grille.bonus.niveaux[lvlIndex] = parseFloat(value) || 0;
};

/**
 * @why Génère un fichier PDF A4 propre de la grille d'évaluation configurée.
 * Version épurée : Titre fusionné avec la session, sous-titres supprimés,
 * logo adaptatif maintenu, intégration du Parcours et note finale figée sur 20.
 * CORRECTIF : Gestion des textes longs avec retour à la ligne automatique (overflow).
 */
window.exportGrillePDF = function() {
    if (!window.jspdf) return alert("Erreur : La librairie jsPDF n'est pas chargée.");
    if (!DB.oralConfig || !DB.oralConfig.grille) {
        alert("⚠️ Aucune grille configurée. Veuillez d'abord paramétrer la grille d'évaluation.");
        return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF('p', 'mm', 'a4');
    const grille = DB.oralConfig.grille;

    // --- A. EN-TÊTE DU DOCUMENT ET LOGO ---
    const nomExamen = DB.oralConfig.general?.name || "Epreuve_Orale";
    const sessionYear = DB.config.year || new Date().getFullYear();

    if (DB.config.logo) {
        try {
            const imgProps = doc.getImageProperties(DB.config.logo);
            const maxW = 30;
            const maxH = 25;
            const ratio = Math.min(maxW / imgProps.width, maxH / imgProps.height);
            const w = imgProps.width * ratio;
            const h = imgProps.height * ratio;
            doc.addImage(DB.config.logo, 'PNG', 14, 10, w, h, undefined, 'FAST');
        } catch (e) {
            console.error("Erreur lors de l'insertion du logo :", e);
        }
    }

    doc.setFontSize(18);
    doc.setTextColor(44, 62, 80);
    doc.setFont("helvetica", "bold");
    doc.text(`Grille d'évaluation - Session ${sessionYear}`, 105, 22, { align: 'center' });

    doc.setDrawColor(200);
    doc.setFillColor(248, 249, 250);
    doc.rect(14, 31, 182, 26, 'FD');
    doc.setFontSize(12);
    doc.setTextColor(0);

    doc.text("Candidat(e) : .....................................................................", 18, 38);
    doc.text("Parcours / EPI : ................................................................", 18, 45);
    doc.text("Jury : ..................................................................................", 18, 52);

    let startY = 65;

    // --- B. FONCTION HELPER POUR GÉNÉRER UN TABLEAU ---
    const primaryColor = [44, 62, 80];

    const drawSectionTable = (title, data, maxTotal) => {
        if (data.criteres.length === 0) return;

        let maxLvlCount = 0;
        data.criteres.forEach(c => { if (c.niveaux.length > maxLvlCount) maxLvlCount = c.niveaux.length; });

        let headRow = ['Critères d\'évaluation'];
        for (let i = 0; i < maxLvlCount; i++) {
            headRow.push(`Niveau ${i + 1}`);
        }
        headRow.push('Note');

        let bodyRows = [];
        data.criteres.forEach(critere => {
            let row = [critere.label || "Critère non nommé"];
            for (let i = 0; i < maxLvlCount; i++) {
                if (i < critere.niveaux.length) {
                    row.push(`${critere.niveaux[i]} pts`);
                } else {
                    row.push("-");
                }
            }
            row.push("");
            bodyRows.push(row);
        });

        doc.setFontSize(12);
        doc.setTextColor(...primaryColor);
        doc.setFont("helvetica", "bold");
        doc.text(`${title} (Max : ${maxTotal} pts)`, 14, startY - 2);

        doc.autoTable({
            startY: startY,
            head: [headRow],
            body: bodyRows,
            theme: 'grid',
            headStyles: { fillColor: primaryColor, halign: 'center' },
            // MODIFICATION ICI : overflow ajouté
            styles: { fontSize: 10, cellPadding: 3, valign: 'middle', overflow: 'linebreak' },
            columnStyles: {
                // MODIFICATION ICI : largeur fixe au lieu de 'auto' pour forcer le retour à la ligne
                0: { cellWidth: 70 },
                [headRow.length - 1]: { cellWidth: 20, halign: 'center', fillColor: [240, 240, 240] }
            }
        });

        startY = doc.lastAutoTable.finalY + 15;
    };

    // --- C. DESSIN DES SECTIONS ---
    drawSectionTable("Prestation Orale", grille.prestation, 8);

    if (startY > 220) { doc.addPage(); startY = 20; }
    drawSectionTable("Contenu de l'exposé", grille.contenu, 12);

    if (grille.bonus && grille.bonus.enabled) {
        if (startY > 250) { doc.addPage(); startY = 20; }

        doc.setFontSize(11);
        doc.setTextColor(...primaryColor);
        doc.text(`Bonus Évaluation en Langue Vivante (Max : +${grille.bonus.maxPoints} pts)`, 14, startY);

        let bonusRow = ['Qualité de l\'expression en langue étrangère'];
        grille.bonus.niveaux.forEach((pts) => {
            bonusRow.push(`${pts} pts`);
        });
        bonusRow.push("");

        let headBonus = ['Critère (Si option choisie)'];
        grille.bonus.niveaux.forEach((_, i) => headBonus.push(`Niv. ${i+1}`));
        headBonus.push('Bonus');

        doc.autoTable({
            startY: startY + 3,
            head: [headBonus],
            body: [bonusRow],
            theme: 'grid',
            headStyles: { fillColor: primaryColor, halign: 'center' },
            // MODIFICATION ICI
            styles: { fontSize: 10, cellPadding: 3, valign: 'middle', overflow: 'linebreak' },
            columnStyles: {
                0: { cellWidth: 70 }, // MODIFICATION ICI
                [headBonus.length - 1]: { cellWidth: 20, halign: 'center', fillColor: [250, 240, 230] }
            }
        });
        startY = doc.lastAutoTable.finalY + 15;
    }

    // --- D. BLOC DE NOTATION FINALE ---
    if (startY > 200) { doc.addPage(); startY = 20; }

    doc.setDrawColor(0);
    doc.setLineWidth(0.5);
    doc.rect(14, startY, 182, 40);

    doc.setFontSize(11);
    doc.setTextColor(0);
    doc.text("Appréciations générales du jury :", 18, startY + 6);

    doc.setDrawColor(200);
    doc.setLineWidth(0.2);
    doc.line(18, startY + 15, 190, startY + 15);
    doc.line(18, startY + 25, 190, startY + 25);
    doc.line(18, startY + 35, 190, startY + 35);

    doc.setDrawColor(0);
    doc.setLineWidth(0.8);
    doc.setFillColor(236, 240, 241);
    doc.rect(130, startY + 45, 66, 20, 'FD');

    doc.setFontSize(14);
    doc.text(`NOTE FINALE :        / 20`, 135, startY + 58);

    const safeName = nomExamen.replace(/[^a-zA-Z0-9]/g, '_');
    doc.save(`Grille_Evaluation_${safeName}.pdf`);
};

/**
 * @why Génère une liste chronologique simplifiée (Portrait) de tous les passages.
 * Optimisée pour la Vie Scolaire : focus sur l'heure, l'élève et le lieu (Jury/Salle).
 */
window.exportOralDisplayGlobal = function() {
    // Vérification de l'existence des données de répartition[cite: 1]
    if (!DB.oralConfig.distribution || Object.keys(DB.oralConfig.distribution).length === 0) {
        return alert("⚠️ Aucune répartition disponible. Veuillez d'abord lancer l'assistant.");
    }

    const { jsPDF } = window.jspdf;
    // Basculement en mode Portrait ('p') pour une lecture verticale standard
    const doc = new jsPDF('p', 'mm', 'a4');
    const primaryColor = [44, 62, 80]; // Bleu institutionnel

    // 1. Mise à plat et enrichissement des données pour le tri
    let allPassages = [];
    Object.keys(DB.oralConfig.distribution).forEach(jury => {
        DB.oralConfig.distribution[jury].forEach(slot => {
            // Récupération de la salle associée au jury via le vivier des professeurs[cite: 1]
            const profs = DB.oralConfig.teachers.filter(t => t.jury === jury);
            const salle = profs.length > 0 ? (profs[0].salle || "---") : "---";

            allPassages.push({
                heure: slot.startTime,
                jury: jury,
                salle: salle,
                // Formatage des élèves : Nom (MAJUSCULE) Prénom[cite: 1]
                eleves: slot.students.map(s => `${s.nom.toUpperCase()} ${s.prenom}`).join('\n'),
                classe: [...new Set(slot.students.map(s => s.classe))].join(', ')
            });
        });
    });

    // 2. Tri chronologique strict utilisant l'utilitaire timeToMins
    allPassages.sort((a, b) => timeToMins(a.heure) - timeToMins(b.heure));

    // 3. Construction du document
    doc.setFontSize(16);
    doc.setTextColor(...primaryColor);
    doc.setFont("helvetica", "bold");
    doc.text(`Vie Scolaire : Liste Chronologique des Oraux`, 14, 15);

    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`${DB.config.schoolName || "Établissement"} - Session ${DB.config.year}`, 14, 20);

    // 4. Génération du tableau AutoTable
    doc.autoTable({
        startY: 25,
        head: [['Heure', 'Candidat(s)', 'Classe', 'Jury', 'Salle']],
        body: allPassages.map(p => [p.heure, p.eleves, p.classe, p.jury, p.salle]),
        theme: 'grid',
        headStyles: { fillColor: primaryColor, halign: 'center' },
        styles: { fontSize: 10, cellPadding: 3, valign: 'middle' },
        columnStyles: {
            0: { fontStyle: 'bold', halign: 'center', cellWidth: 25 }, // Heure
            1: { cellWidth: 65 },                                      // Candidats
            2: { halign: 'center', cellWidth: 25 },                    // Classe
            3: { halign: 'center', cellWidth: 35 },                    // Jury
            4: { halign: 'center', fontStyle: 'bold', cellWidth: 32 }  // Salle
        },
        // Pied de page avec pagination
        didDrawPage: function (data) {
            doc.setFontSize(8);
            doc.setTextColor(150);
            const pageStr = `Page ${doc.internal.getNumberOfPages()}`;
            doc.text(pageStr, doc.internal.pageSize.width - 25, doc.internal.pageSize.height - 10);
        }
    });

    // 5. Sauvegarde du fichier
    const fileName = `Oral_${DB.config.year}_VieScolaire_Chronologique.pdf`;
    doc.save(fileName);
};

/**
 * @why Génère les listes d'affichage publiques destinées aux portes des salles d'examen.
 * Version avec Logo adaptatif et titres centrés.
 */
window.exportOralDisplayByRoom = function() {
    if (!DB.oralConfig.distribution || Object.keys(DB.oralConfig.distribution).length === 0) {
        return alert("⚠️ Aucune répartition disponible.");
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF('p', 'mm', 'a4');
    const primaryColor = [44, 62, 80];
    let pageCount = 0;

    Object.keys(DB.oralConfig.distribution).forEach(jury => {
        const slots = DB.oralConfig.distribution[jury];
        if (slots.length === 0) return;

        if (pageCount > 0) doc.addPage();
        pageCount++;

        renderOralDocLogo(doc); // Injection du logo

        const profs = DB.oralConfig.teachers.filter(t => t.jury === jury);
        const salle = (profs.length > 0 && profs[0].salle) ? profs[0].salle : "Non définie";

        // En-tête centré pour laisser respirer le logo
        doc.setFontSize(18);
        doc.setTextColor(...primaryColor);
        doc.setFont("helvetica", "bold");
        doc.text(`Liste d'Affichage - Salle : ${salle}`, 105, 20, { align: 'center' });

        doc.setFontSize(12);
        doc.setFont("helvetica", "normal");
        doc.text(`Épreuve Orale DNB - Session ${DB.config.year || new Date().getFullYear()}`, 105, 28, { align: 'center' });
        doc.text(`Jury N°${jury}`, 105, 34, { align: 'center' });

        const body = slots.map(slot => [
            `${slot.startTime}`,
            slot.students.map(s => `${s.nom.toUpperCase()} ${s.prenom}`).join('\n'),
            [...new Set(slot.students.map(s => s.classe))].join(', ')
        ]);

        doc.autoTable({
            startY: 45,
            head: [['Heure', 'Candidat(s)', 'Classe']],
            body: body,
            theme: 'grid',
            headStyles: { fillColor: primaryColor, halign: 'center' },
            styles: { fontSize: 11, cellPadding: 4, valign: 'middle' },
            columnStyles: {
                0: { halign: 'center', fontStyle: 'bold', cellWidth: 30 },
                1: { cellWidth: 'auto' },
                2: { halign: 'center', cellWidth: 30 }
            }
        });
    });

    doc.save(`Affichages_Salles_Oral_${DB.config.year || "2026"}.pdf`);
};

/**
 * @why Génère les pochettes de jury au format A3 (pliage central).
 * Page de droite : Garde, Planning détaillé (avec Langues) et Consignes.
 * Page de gauche : Procès-Verbal de séance et Signatures nominatives.
 * MODIFICATION : Intégration de la langue entre parenthèses après le parcours.
 */
window.exportOralJuryPochettes = function() {
    if (!DB.oralConfig.distribution || Object.keys(DB.oralConfig.distribution).length === 0) {
        return alert("⚠️ Aucune répartition disponible.");
    }

    const { jsPDF } = window.jspdf;
    // Format A3 Paysage pour pliage A4 central
    const doc = new jsPDF('l', 'mm', 'a3');
    const primaryColor = [44, 62, 80];
    const sessionYear = DB.config.year || "2026";

    Object.keys(DB.oralConfig.distribution).forEach((juryName, idx) => {
        if (idx > 0) doc.addPage();

        const slots = DB.oralConfig.distribution[juryName];
        const juryTeachers = DB.oralConfig.teachers.filter(t => t.jury === juryName);

        // =========================================================
        // PAGE DE DROITE (RECTO / GARDE) : x de 210 à 420
        // =========================================================

        // 1. Logo du collège (Adaptatif)
        if (DB.config.logo) {
            try {
                const imgProps = doc.getImageProperties(DB.config.logo);
                const maxW = 35; const maxH = 25;
                const ratio = Math.min(maxW / imgProps.width, maxH / imgProps.height);
                doc.addImage(DB.config.logo, 'PNG', 225, 10, imgProps.width * ratio, imgProps.height * ratio, undefined, 'FAST');
            } catch (e) { console.error("Logo error:", e); }
        }

        // 2. Titres
        doc.setFontSize(22);
        doc.setTextColor(...primaryColor);
        doc.setFont("helvetica", "bold");
        doc.text(`Oral du DNB - Session ${sessionYear}`, 320, 25, { align: 'center' });

        doc.setFontSize(18);
        doc.text(`DOSSIER JURY N°${juryName}`, 320, 35, { align: 'center' });

        // 3. Composition du jury
        const names = juryTeachers.map(t => `${t.civ || ""} ${t.nom.toUpperCase()} ${t.prenom}`).join(' / ');
        doc.setFontSize(12);
        doc.setFont("helvetica", "normal");
        doc.text(`Jurys : ${names}`, 320, 45, { align: 'center' });

        // 4. Tableau Planning (Page de droite) avec intégration de la langue
        const tableBody = slots.map(slot => {
            // Formatage spécifique pour inclure la langue après le parcours
            const studentDetails = slot.students.map(s => {
                const parcoursInfo = s.parcours || slot.theme || "Général";
                const langueSuffix = (s.langue && s.langue.trim() !== "") ? ` (${s.langue.trim()})` : "";
                return `${parcoursInfo}${langueSuffix}${slot.sujet ? '\nSujet : ' + slot.sujet : ''}`;
            });

            return [
                slot.startTime,
                slot.students.map(s => `${s.nom.toUpperCase()} ${s.prenom}`).join('\n'),
                [...new Set(slot.students.map(s => s.classe))].join(', '),
                [...new Set(studentDetails)].join('\n---\n') // On évite les doublons de parcours dans le même créneau
            ];
        });

        doc.autoTable({
            startY: 55,
            margin: { left: 225 },
            tableWidth: 180,
            head: [['Heure', 'Candidat(s)', 'Cl.', 'Parcours (Langue) & Sujet']],
            body: tableBody,
            theme: 'grid',
            headStyles: { fillColor: primaryColor, fontSize: 10, halign: 'center' },
            styles: { fontSize: 9, cellPadding: 2, valign: 'middle' },
            columnStyles: {
                0: { cellWidth: 20, halign: 'center' },
                1: { cellWidth: 50 },
                2: { cellWidth: 15, halign: 'center' },
                3: { cellWidth: 'auto' }
            }
        });

        // 5. Bloc Consignes (Hauteur adaptative)
        let finalY = doc.lastAutoTable.finalY + 10;
        const consignes = [
            "- Vérifier l'identité des candidats",
            "- Faire émarger les candidats",
            "- Respecter strictement le temps d'harmonisation",
            "- Compléter et signer (par chaque jury) la fiche individuelle d'évaluation.",
            "  La note ainsi qu'une appréciation sont obligatoires.",
            "- Rendre le dossier complet au secrétariat en fin de session"
        ];

        doc.setFontSize(12);
        doc.setFont("helvetica", "bold");
        doc.text("Consignes :", 225, finalY);

        doc.setFontSize(10);
        doc.setFont("helvetica", "normal");
        const textX = 225;
        let textY = finalY + 7;
        consignes.forEach(line => {
            doc.text(line, textX + 5, textY);
            textY += 6;
        });

        // Cadre autour des consignes
        doc.setDrawColor(...primaryColor);
        doc.rect(220, finalY - 5, 190, (textY - finalY) + 5);

        // =========================================================
        // PAGE DE GAUCHE (PV DE SÉANCE) : x de 0 à 210
        // =========================================================

        doc.setFontSize(18);
        doc.setFont("helvetica", "bold");
        doc.text("PROCÈS-VERBAL DE SÉANCE", 105, 20, { align: 'center' });

        doc.setFontSize(11);
        doc.setFont("helvetica", "normal");
        doc.text(`${DB.config.schoolName || "Établissement"} - Jury N°${juryName}`, 20, 30);

        // Statistiques de présence
        const totalCandidats = slots.reduce((acc, s) => acc + s.students.length, 0);
        doc.setFont("helvetica", "bold");
        doc.text(`Nombre de candidats à évaluer : ${totalCandidats}`, 20, 45);
        doc.setFont("helvetica", "normal");
        doc.text(`Nombre de présents : ............`, 20, 55);
        doc.text(`Nombre d'absents : ............`, 110, 55);

        doc.text("Incidents ou observations éventuelles (retards, pannes matérielles, etc.) :", 20, 70);
        doc.setDrawColor(200);
        doc.rect(20, 75, 170, 80);

        // Zone de signatures nominatives
        doc.setFont("helvetica", "bold");
        doc.text("Signatures des membres du jury :", 20, 170);

        let sigY = 180;
        juryTeachers.forEach(t => {
            const label = `${t.civ || ""} ${t.nom.toUpperCase()} ${t.prenom}`;
            doc.setFontSize(10);
            doc.setFont("helvetica", "normal");
            doc.text(label, 25, sigY);
            doc.line(25, sigY + 2, 90, sigY + 2); // Ligne pour signer
            sigY += 20;
        });

        // Ligne de pliure centrale (guide pour le secrétariat)
        doc.setDrawColor(220);
        doc.setLineDash([5, 5], 0);
        doc.line(210, 0, 210, 297);
        doc.setLineDash([]);
    });

    doc.save(`Pochettes_A3_Oral_${sessionYear}.pdf`);
};

/**
 * @why Insère le logo de l'établissement de manière adaptative (ratio préservé)
 * en haut à gauche d'un document jsPDF.
 * @param {object} doc - L'instance du document jsPDF en cours.
 */
const renderOralDocLogo = (doc) => {
    if (DB.config.logo) {
        try {
            const imgProps = doc.getImageProperties(DB.config.logo);
            const maxW = 30; // Largeur maximale (mm)
            const maxH = 20; // Hauteur maximale (mm)
            const ratio = Math.min(maxW / imgProps.width, maxH / imgProps.height);
            doc.addImage(DB.config.logo, 'PNG', 14, 10, imgProps.width * ratio, imgProps.height * ratio, undefined, 'FAST');
        } catch (e) {
            console.error("Erreur d'insertion du logo :", e);
        }
    }
};
