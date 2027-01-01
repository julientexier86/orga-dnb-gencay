// === Oral DNB V2 — 09-convocations-pochettes ===
// (découpage de l’ancien js/oral_dnb.js, ordre de chargement significatif)
// ==========================================
// HELPERS (Utilitaires de croisement de données)
// ==========================================

/**
 * @why Convertit une date AAAA-MM-JJ en format français JJ/MM/AAAA
 */
function formatDateFR(dateStr) {
    if (!dateStr || dateStr.trim() === "" || dateStr === "Date non définie") return "Date non définie";
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr; // Si déjà formaté ou format inconnu
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

/**
 * @why Trouve les informations de passage d'un élève précis dans la distribution globale.
 */
function getStudentOralSchedule(studentId) {
    const dist = DB.oralConfig.distribution || {};
    for (let juryId in dist) {
        for (let slot of dist[juryId]) {
            if (slot.students.some(s => s.id === studentId)) {
                return { juryId, startTime: slot.startTime, endTime: slot.endTime };
            }
        }
    }
    return null; // Non planifié
}

/**
 * @why Trouve le nom de la salle affectée à un jury.
 */
// getJuryRoomName : voir js/oral/10-imports-utilitaires.js (seule version active).


/**
 * @why Construit l'en-tête officiel standardisé pour tous les documents.
 * Correction : Intègre le formatage de la date en français.
 */
function drawOfficialHeader(doc, title, startY = 15, date) {
    // Bloc-marque et établissement (charte de l'État) dans la marge haute ;
    // le titre garde sa position pour ne pas décaler le contenu des documents.
    PDF_CHARTE.enTete(doc, { compact: true, y: 6 });
    const titleY = Math.max(startY + 10, 31);

    const rawDate = DB.oralConfig.general?.date || "";
    const oralDate = date || formatDateFR(rawDate);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.setTextColor(44, 62, 80);
    doc.text(title, 105, titleY, { align: 'center' });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.text(`Épreuve orale · Date de l'épreuve : ${oralDate}`, 105, titleY + 6, { align: 'center' });
}

// Logique d'affichage conditionnel du champ minutes (guard null : modal chargée après le script)
    const _chkAccueil = document.getElementById('convoc-check-accueil');
    if (_chkAccueil) {
        _chkAccueil.addEventListener('change', function(e) {
            document.getElementById('convoc-offset-container').style.display = e.target.checked ? 'block' : 'none';
        });
    }


	/**
 * Ouvre la modale et pré-remplit avec les dernières valeurs sauvegardées
 */
window.openOralConvocModal = function() {
    if (typeof setupOralDatabase === 'function') setupOralDatabase();
    const modal = document.getElementById('modal-oral-convoc-settings');
    if (!modal) return alert("Erreur : modal introuvable. Veuillez rafraîchir la page (F5).");

    const params = (DB.oralConfig && DB.oralConfig.convocParams) || {
        showArrival: true,
        offset: 15,
        text: "Le candidat devra se présenter muni d'une pièce d'identité et de la présente convocation. Il est impératif d'arriver au moins 15 minutes avant l'heure de passage indiquée."
    };

    document.getElementById('convoc-check-accueil').checked = params.showArrival;
    document.getElementById('convoc-offset-mins').value = params.offset;
    document.getElementById('convoc-text-instructions').value = params.text;
    document.getElementById('convoc-offset-container').style.display = params.showArrival ? 'block' : 'none';
    modal.style.display = 'flex';
};

/**
 * Sauvegarde les paramètres et lance l'export
 */
window.confirmOralConvocGeneration = function() {
    const params = {
        showArrival: document.getElementById('convoc-check-accueil').checked,
        offset: parseInt(document.getElementById('convoc-offset-mins').value) || 0,
        text: document.getElementById('convoc-text-instructions').value
    };

    // Persistance dans la base de données locale
    DB.oralConfig.convocParams = params;
    if (typeof saveDB === 'function') saveDB();

    document.getElementById('modal-oral-convoc-settings').style.display = 'none';
    exportOralConvocEleves(params);
};

/**
 * Helper : calcule HH:mm - X minutes
 */
function getArrivalTime(startTime, offsetMins) {
    if (!startTime || startTime === "N/C") return "N/C";
    try {
        const [h, m] = startTime.split(':').map(Number);
        const date = new Date();
        date.setHours(h, m - offsetMins, 0);
        return date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    } catch (e) { return startTime; }
}

// Modèle partagé par le module classique et l’atelier multi-jours.
function oralConvocationData(s, slot, config, options) {
    const civilite = s.sexe === 'F' ? 'Madame' : s.sexe === 'M' ? 'Monsieur' : 'Candidat(e)';
    const jury = String(slot.jury).replace(/^jury[- ]*/i, '');
    const city = config.city ? ' à ' + config.city : '';
    return {
        title: options.title || 'CONVOCATION - ÉPREUVE ORALE DNB',
        date: formatDateFR(slot.date), identity: [civilite, (s.nom || '').toUpperCase(), s.prenom].filter(Boolean).join(' '),
        classe: s.classe || 'N/C', parcours: s.parcours || 'Général', sujet: s.sujet || 'Non renseigné',
        jury: 'JURY ' + jury + ' - ' + PDF_CHARTE.salle(slot.room), start: slot.start,
        arrival: options.showArrival ? getArrivalTime(slot.start, options.offset) : '',
        text: options.text, place: 'Fait' + city + ', le ' + new Date().toLocaleDateString('fr-FR'),
        director: config.director?.civ || "Le Chef d'Établissement",
        sign: options.sign || config.director?.name || '', signature: config.signature || ''
    };
}

function drawOralConvocation(doc, p) {
        drawOfficialHeader(doc, p.title, 20, p.date);
        // --- CADRE 1 : IDENTITÉ ---
        doc.setDrawColor(44, 62, 80).setLineWidth(0.5);
        const sujetTexte = p.sujet;
        const sujetLines = doc.splitTextToSize(sujetTexte, 155);
        const cadre1Height = 48 + ((sujetLines.length - 1) * 5);
        doc.rect(14, 50, 182, cadre1Height);

        doc.setFontSize(12).setFont("helvetica", "bold");
        doc.text(p.identity, 20, 60);
        doc.setFont("helvetica", "normal").setFontSize(11);
        doc.text(`Classe : ${p.classe}`, 20, 72);
        doc.setFont("helvetica", "bold").text(`Parcours : ${p.parcours}`, 20, 80);
        doc.text("Sujet : ", 20, 86);
        doc.setFont("helvetica", "normal").text(sujetLines, 35, 86);

        // --- CADRE 2 : INFOS PASSAGE ---
        const cadre2Y = 50 + cadre1Height + 5;
        doc.rect(14, cadre2Y, 182, p.arrival ? 40 : 30);
        doc.setFont("helvetica", "bold").setFontSize(11);
        doc.text(p.jury, 20, cadre2Y + 10);

        if (p.arrival) {
            const heureAccueil = p.arrival;
            doc.setFont("helvetica", "bold").setTextColor(231, 76, 60); // Rouge pour attirer l'oeil
            doc.text(`HEURE DE CONVOCATION : ${heureAccueil}`, 20, cadre2Y + 20);
            doc.setTextColor(0);
            doc.setFontSize(14).text(`Heure de passage : ${p.start}`, 20, cadre2Y + 32);
        } else {
            doc.setFontSize(14).text(`Heure de passage : ${p.start}`, 20, cadre2Y + 22);
        }

        // --- BLOC CONSIGNES ---
        let finalY = cadre2Y + (p.arrival ? 45 : 35) + 10;
        if (p.text) {
            doc.setFontSize(10).setFont("helvetica", "bold");
            doc.text("CONSIGNES IMPORTANTES :", 14, finalY);
            doc.setFont("helvetica", "normal");
            const instructionLines = doc.splitTextToSize(p.text, 180);
            if (finalY + 6 + instructionLines.length * 4.1 > 233 && doc.__oralMeta)
                throw Error("Consignes ou sujet trop longs pour une page. Réduire le texte dans Personnaliser.");
            doc.text(instructionLines, 14, finalY + 6);
        }

        // --- BLOC SIGNATURE ---
        if (finalY > 229 && doc.__oralMeta) throw Error("Sujet trop long pour une page.");
        const signatureY = 235;
        const centerX = 150;
        doc.setFontSize(11).setFont("helvetica", "normal");
        doc.text(p.place, centerX, signatureY, { align: 'center' });
        doc.setFont("helvetica", "bold").text(p.director, centerX, signatureY + 7, { align: 'center' });
        if (p.sign) doc.text(p.sign, centerX, signatureY + 14, { align: 'center' });
        if (p.signature) {
            try {
                const img = doc.getImageProperties(p.signature);
                const w = Math.min(45, 26 * img.width / img.height);
                doc.addImage(p.signature, img.fileType, centerX - w/2, signatureY + 18, w, 0);
            } catch (e) { console.error(e); }
        }
}

window.exportOralConvocEleves = function(params) {
    if (!window.jspdf) return alert("Librairie jsPDF manquante.");
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF('p', 'mm', 'a4');

    // Utiliser les params passés ou ceux de la DB par défaut
    const p = params || DB.oralConfig.convocParams || { showArrival: false, offset: 0, text: "" };

    const scheduleMap = {};
    const dist = DB.oralConfig.distribution || {};
    Object.entries(dist).forEach(([juryId, slots]) => {
        slots.forEach(slot => {
            const heurePassage = slot.time || slot.startTime || "N/C";
            if (slot.students) {
                slot.students.forEach(st => {
                    scheduleMap[st.id] = { juryId, startTime: heurePassage };
                });
            }
        });
    });

    const students = [...(DB.oralConfig.students || [])].sort((a, b) => {
        const c = (a.classe || "").localeCompare(b.classe || "");
        return c !== 0 ? c : a.nom.localeCompare(b.nom);
    });

    let count = 0;

    students.forEach(s => {
        const schedule = scheduleMap[s.id];
        if (!schedule) return;

        if (count > 0) doc.addPage();
        count++;

        drawOralConvocation(doc, oralConvocationData(s, {
            jury: schedule.juryId, start: schedule.startTime, date: DB.oralConfig.general?.date,
            room: typeof getJuryRoomName === 'function' ? getJuryRoomName(schedule.juryId) : 'N/C'
        }, DB.config, p));
    });

    if (count === 0) return alert("Aucun élève trouvé.");
    doc.save(`Convocations_Oral_DNB.pdf`);
};

// =========================================================
// === 2. POCHETTES CONVOCATIONS ORAL (A3 PLIÉ - OPTIMISÉ) ===
// =========================================================
window.exportOralPochettesEleves = function() {
    // 1. Sécurité
    if (!DB.oralConfig || !DB.oralConfig.students || DB.oralConfig.students.length === 0) {
        return alert("Veuillez d'abord charger la liste des élèves pour l'épreuve orale.");
    }
    if (typeof window.jspdf === 'undefined') return alert("Librairie jsPDF manquante.");

    const { jsPDF } = window.jspdf;

    // Format A3 Paysage : Largeur 420mm x Hauteur 297mm
    // Plié en deux, cela fait une chemise A4 standard.
    const doc = new jsPDF('l', 'mm', 'a3');

    // On extrait la liste unique des classes concernées par l'oral
    const classes = [...new Set(DB.oralConfig.students.map(s => s.classe || "N/C"))].sort();

    const year = DB.config.year || new Date().getFullYear();
    const schoolName = DB.config.schoolName || "Établissement";

    const PG_H = 297;
    const HALF_W = 210; // Milieu de la page (pliure)
    const M = 15; // Marge globale

    let isFirstPage = true;

    classes.forEach((className) => {
        // Récupération des élèves de la classe planifiés à l'oral
        const classStudents = DB.oralConfig.students
            .filter(s => (s.classe || "N/C") === className && getStudentOralSchedule(s.id))
            .sort((a, b) => a.nom.localeCompare(b.nom));

        if (classStudents.length === 0) return; // Si aucun élève planifié dans cette classe, on passe.

        if (!isFirstPage) doc.addPage("a3", "l");
        isFirstPage = false;

        // ===================================================
        // === PARTIE DROITE (RECTO) : COUVERTURE ===
        // ===================================================
        const covX = HALF_W + M;
        const covW = HALF_W - (2*M);
        const covCenterX = covX + (covW/2);

        // Logo (si disponible dans la config globale)
        addSmartLogo(doc, covX, 12, 28);

        // En-tête Établissement
        doc.setFontSize(18); doc.setFont("helvetica", "bold"); doc.setTextColor(0);
        doc.text(schoolName, covX + 65, 25);

        // Titres spécifiques à l'oral
        doc.setFontSize(28); doc.setTextColor(44, 62, 80);
        doc.text("CONVOCATIONS ÉLÈVES", covCenterX, 95, {align:'center'});

        doc.setFontSize(20);
        doc.text(`${DB.oralConfig.editionStage ? 'ORAL DE STAGE' : 'ÉPREUVE ORALE DNB'} - SESSION ${year}`, covCenterX, 110, {align:'center'});

        // Cadre et Classe
        doc.setDrawColor(44, 62, 80); doc.setLineWidth(1.5);
        doc.rect(covX + 35, 135, covW - 70, 55);

        doc.setFontSize(75);
        doc.text(className, covCenterX, 178, {align:'center'});

        // ===================================================
        // === PARTIE GAUCHE (VERSO) : LISTE D'ÉMARGEMENT ===
        // ===================================================
        const listX = M;
        const listW = HALF_W - (2*M);
        // On divise la largeur disponible en deux colonnes de tableaux
        const colW = (listW / 2) - 5;

        // Découpage de la liste en deux (Haut -> Bas, puis changement de colonne)
        const mid = Math.ceil(classStudents.length / 2);

        // Fonction de mapping (Intègre les données de passage oral sous le nom)
        const mapStudentRow = (s) => {
            const sch = getStudentOralSchedule(s.id);
            // On affiche le Nom en majuscule, et en dessous le Jury + Heure
            const info = `${s.nom.toUpperCase()} ${s.prenom}\n(Jury ${sch.juryId} - ${sch.startTime})`;
            return [info, ""];
        };

        const col1 = classStudents.slice(0, mid).map(mapStudentRow);
        const col2 = classStudents.slice(mid).map(mapStudentRow);

        const tableConfig = {
            theme: 'grid',
            headStyles: { fillColor: [44, 62, 80], fontSize: 9, cellPadding: 2, halign: 'center' },
            styles: { fontSize: 9, cellPadding: 4, valign: 'middle', lineColor: [200] },
            columnStyles: {
                0: { cellWidth: 55, fontStyle: 'bold' }, // Nom Prénom + Infos Oral : 5.5cm
                1: { cellWidth: 'auto' } // Signature : Reste de l'espace
            },
            startY: 20
        };

        // Titre de la liste d'émargement
        doc.setFontSize(12); doc.setTextColor(0);
        doc.text("ÉMARGEMENT DES ÉLÈVES LORS DE LA REMISE DES CONVOCATIONS", listX + (listW/2), 12, {align: 'center'});

        // Tableau Colonne 1 (Gauche de la page de gauche)
        doc.autoTable({
            ...tableConfig,
            head: [['Candidat / Heure de passage', 'Signature']],
            body: col1,
            margin: { left: listX },
            tableWidth: colW
        });

        // Tableau Colonne 2 (Droite de la page de gauche)
        doc.autoTable({
            ...tableConfig,
            head: [['Candidat / Heure de passage', 'Signature']],
            body: col2,
            margin: { left: listX + colW + 10 },
            tableWidth: colW
        });

        // ===================================================
        // === FINITIONS ===
        // ===================================================
        // Ligne de pliure centrale (pointillés discrets)
        doc.setDrawColor(220); doc.setLineDash([5, 5], 0);
        doc.line(HALF_W, 0, HALF_W, PG_H);
        doc.setLineDash([]);
    });

    // Nettoyage de chaîne pour le nom de fichier
    const safeName = schoolName.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]/g, '_');
    doc.save(`Pochettes_Convocations_Oral_${safeName}_${year}.pdf`);
};

/**
 * Ouvre la modale des profs avec les données sauvegardées
 */
window.openOralProfConvocModal = function() {
    if (typeof setupOralDatabase === 'function') setupOralDatabase(); // sécurité init
    const defaultText = "Présence requise 30 minutes avant le début du premier passage.\nRemise obligatoire des livrets d'évaluation au secrétariat avant le départ.";

    const params = (DB.oralConfig && DB.oralConfig.profConvocParams) || { text: defaultText };

    const textarea = document.getElementById('prof-text-instructions');
    const modal    = document.getElementById('modal-oral-prof-settings');
    if (!textarea || !modal) return alert("Erreur : modal introuvable. Veuillez rafraîchir la page (F5).");
    textarea.value = params.text;
    modal.style.display = 'flex';
};

/**
 * Enregistre les modifications et lance l'export
 */
window.confirmOralProfConvocGeneration = function() {
    const text = document.getElementById('prof-text-instructions').value;

    // Sauvegarde en DB
    DB.oralConfig.profConvocParams = { text: text };
    if (typeof saveDB === 'function') saveDB();

    document.getElementById('modal-oral-prof-settings').style.display = 'none';

    // Lancement de l'export avec les nouvelles données
    exportOralConvocProfs({ text: text });
};

/**
 * Lance la génération des convocations avec une fusion sécurisée des paramètres
 */
window.exportOralConvocProfsDirect = function() {
    // Valeurs de secours (au cas où la DB soit vide ou incomplète)
    const defaults = {
        text: "Présence requise 30 minutes avant le début du premier passage.\nRemise obligatoire des livrets d'évaluation au secrétariat avant le départ.",
        reserveStart: "08:00",
        reserveEnd: "12:30"
    };

    // On fusionne : les données de la DB écrasent les défauts SEULEMENT si elles existent
    const savedParams = DB.oralConfig.profConvocParams || {};
    const finalParams = {
        text: savedParams.text || defaults.text,
        reserveStart: savedParams.reserveStart || defaults.reserveStart,
        reserveEnd: savedParams.reserveEnd || defaults.reserveEnd
    };

    exportOralConvocProfs(finalParams);
};

/**
 * @why Génère les convocations professeurs (Jurys classiques & Réserves).
 * Gère l'affichage dynamique : tableau pour les jurys, bloc horaire pour les réserves.
 * Sécurisé contre les valeurs manquantes (undefined).
 */
window.exportOralConvocProfs = function(params) {
    if (!window.jspdf) return alert("Librairie jsPDF manquante.");
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF('p', 'mm', 'a4');

    // --- CORRECTION ICI : Récupération dynamique des heures de la base de données ---
    const globalStart = (DB.oralConfig.general && DB.oralConfig.general.start) ? DB.oralConfig.general.start : "08:00";
    const globalEnd = (DB.oralConfig.general && DB.oralConfig.general.end) ? DB.oralConfig.general.end : "17:00";

    // 1. Sécurisation des paramètres (Fusion entre paramètres passés, DB et Défauts)
    const defaults = {
        text: "Présence requise 30 minutes avant le début du premier passage.\nRemise obligatoire des livrets d'évaluation au secrétariat avant le départ.",
        reserveStart: globalStart, // Utilise l'heure de début globale
        reserveEnd: globalEnd      // Utilise l'heure de fin globale
    };

    const savedParams = DB.oralConfig.profConvocParams || {};
    const p = {
        text: params?.text || savedParams.text || defaults.text,
        reserveStart: params?.reserveStart || savedParams.reserveStart || defaults.reserveStart,
        reserveEnd: params?.reserveEnd || savedParams.reserveEnd || defaults.reserveEnd
    };

    // 2. Filtrage des enseignants (Jury affecté OU coché en Réserve)
    const allTeachers = DB.oralConfig.teachers || [];
    const teachersToConvoque = allTeachers.filter(t => (t.jury && t.jury !== "") || t.isReserve);

    if (teachersToConvoque.length === 0) {
        return alert("Aucun enseignant à convoquer (pas de jury assigné et aucun prof en réserve).");
    }

    // 3. Indexation des données de Jury (pour les membres classiques)
    const juryDataMap = {};
    allTeachers.forEach(t => {
        if (!t.jury) return;
        if (!juryDataMap[t.jury]) {
            juryDataMap[t.jury] = { room: "Non définie", members: [] };
        }
        juryDataMap[t.jury].members.push(`${t.nom.toUpperCase()} ${t.prenom || ""}`);
        if (t.salle && t.salle.trim() !== "") {
            juryDataMap[t.jury].room = t.salle;
        }
    });

    let isFirstPage = true;

    teachersToConvoque.forEach(t => {
        if (!isFirstPage) doc.addPage();
        isFirstPage = false;

        let currentY = 20;

        // --- BRANCHEMENT : RÉSERVE OU JURY CLASSIQUE ---
        if (t.isReserve) {
            // --- CAS A : ENSEIGNANT DE RÉSERVE ---
            drawOfficialHeader(doc, "CONVOCATION - ENSEIGNANT DE RÉSERVE", currentY);

            doc.setFontSize(12).setFont("helvetica", "bold").setTextColor(0);
            doc.text(`Enseignant(e) : ${t.nom.toUpperCase()} ${t.prenom || ""}`, 14, 50);

            // Cadre d'information visuel pour la Réserve
            doc.setDrawColor(230, 126, 34); // Orange institutionnel
            doc.setFillColor(253, 242, 233);
            doc.rect(14, 60, 182, 35, 'FD');

            doc.setFontSize(11).setFont("helvetica", "bold").setTextColor(211, 84, 0);
            doc.text("AFFECTATION : MEMBRE DU JURY DE RÉSERVE", 18, 68);

            doc.setFontSize(10).setFont("helvetica", "normal").setTextColor(0);
            doc.text(`Votre présence est requise dans l'établissement de ${p.reserveStart} à ${p.reserveEnd}.`, 18, 78);
            doc.text("Vous pourrez être sollicité(e) à tout moment pour pallier l'absence d'un juré.", 18, 85);

            currentY = 110;
        }
        else {
            // --- CAS B : JURY CLASSIQUE ---
            drawOfficialHeader(doc, "CONVOCATION JURY - ÉPREUVE ORALE", currentY);

            const juryInfo = juryDataMap[t.jury] || { room: "N/A", members: [] };

            doc.setFontSize(12).setFont("helvetica", "bold").setTextColor(0);
            doc.text(`Enseignant(e) : ${t.nom.toUpperCase()} ${t.prenom || ""}`, 14, 50);
            doc.text(`Affectation : JURY ${t.jury} - ${PDF_CHARTE.salle(juryInfo.room)}`, 14, 60);

            const colleagues = t.colleguesEdition ? t.colleguesEdition.join(', ') : juryInfo.members
                .filter(m => m !== `${t.nom.toUpperCase()} ${t.prenom || ""}`)
                .join(', ');

            doc.setFontSize(10).setFont("helvetica", "normal");
            doc.text(`Co-évaluateur(s) : ${colleagues || "Aucun"}`, 14, 68);

            // Planning des passages
            const passages = t.passagesEdition || (DB.oralConfig.distribution && DB.oralConfig.distribution[t.jury]) || [];
            doc.text(`Votre planning d'interrogation :`, 14, 85);

            const tableBody = passages.map(slot => {
                const names = slot.students.map(s => `${s.nom.toUpperCase()} ${s.prenom}`).join(' & ');
                const parcours = slot.students[0]?.parcours || "-";
                return [slot.startTime, names, parcours];
            });

            doc.autoTable({
                startY: 90,
                head: [['Heure', 'Candidat(s)', 'Parcours']],
                body: tableBody,
                theme: 'striped',
                headStyles: { fillColor: [44, 62, 80] },
                styles: { fontSize: 9 }
            });

            currentY = doc.lastAutoTable.finalY + 15;
        }

        // --- BLOC COMMUN : CONSIGNES ET SIGNATURE ---
        if (currentY > 220) { doc.addPage(); currentY = 20; }

        // Consignes importantes
        doc.setFontSize(10).setFont("helvetica", "bold").setTextColor(0);
        doc.text("Important :", 14, currentY);
        doc.setFontSize(9).setFont("helvetica", "italic");
        const instructionLines = doc.splitTextToSize(p.text, 180);
        doc.text(instructionLines, 14, currentY + 6);

        // Bloc Signature
        const signatureY = 235;
        const centerX = 150;
        const city = DB.config.city || "votre ville";

        doc.setFontSize(11).setFont("helvetica", "normal");
        doc.text(`Fait à ${city}, le ${new Date().toLocaleDateString('fr-FR')}`, centerX, signatureY, { align: 'center' });

        const dirCiv = DB.config.director?.civ || "Le Chef d'Établissement";
        const dirName = DB.config.director?.name || "";
        doc.setFont("helvetica", "bold").text(dirCiv, centerX, signatureY + 7, { align: 'center' });
        if (dirName) doc.text(dirName, centerX, signatureY + 14, { align: 'center' });

        if (DB.config.signature) {
            try {
                // Signature non déformée (largeur 45mm)
                doc.addImage(DB.config.signature, 'PNG', centerX - 22.5, signatureY + 18, 45, 0);
            } catch (e) { console.error("Erreur signature:", e); }
        }
    });

    // 4. Finalisation du nom de fichier
    const sessionYear = DB.config.year || new Date().getFullYear();
    const schoolName = (DB.config.schoolName || "Export").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]/g, '_');

    doc.save(`Convocations_Profs_Oral_${schoolName}_${sessionYear}.pdf`);
};

/**
 * Intercepte le choix depuis la modale et lance la génération.
 * @param {boolean} withSubjects - Détermine si le script doit boucler sur les sujets.
 */
window.triggerOralParcoursExport = function(withSubjects) {
    // 1. Fermeture de la modale proprement
    document.getElementById('modal-oral-subjects-option').style.display = 'none';

    // 2. Appel à ta fonction principale de génération avec le paramètre de configuration
    exportOralParcoursJury(withSubjects);
};

// ==========================================
// 4. LISTE SYNTHÉTIQUE (PARCOURS, SUJETS & LANGUES PAR JURY)
// ==========================================
/**
 * Exporte la liste des parcours par jury en PDF.
 * @param {boolean} withSubjects - Si true, inclut le détail des sujets par parcours. Défaut: true.
 */
window.exportOralParcoursJury = function(withSubjects = true) {
    if (!window.jspdf) return alert("Librairie jsPDF manquante.");
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF('p', 'mm', 'a4');

    drawOfficialHeader(doc, "RÉCAPITULATIF DES SPÉCIFICITÉS PAR JURY", 15);
    let currentY = 48;

    const dist = DB.oralConfig.distribution || {};
    const juriesList = Object.keys(dist).sort((a,b) => a.localeCompare(b, undefined, {numeric: true}));

    if (juriesList.length === 0) return alert("Répartition vide. Veuillez générer les jurys.");

    juriesList.forEach(juryId => {
        // --- 1. En-tête du Jury ---
        const roomName = getJuryRoomName(juryId);
        const members = (DB.oralConfig.teachers || []).filter(t => t.jury == juryId).map(t => t.nom).join(', ');

        doc.setFontSize(12);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(44, 62, 80);
        doc.text(`JURY ${juryId} - ${roomName}`, 14, currentY);

        doc.setFontSize(10);
        doc.setFont("helvetica", "normal");
        doc.text(`Membres : ${members || "Non définis"}`, 14, currentY + 5);

        // --- 2. Agrégation Hiérarchique (Parcours > Sujets) ---
        const dataTree = {}; // Structure : { "Parcours": { total: X, sujets: { "Sujet A": Y } } }
        const langueCount = {};

        if (dist[juryId]) {
            dist[juryId].forEach(slot => {
                slot.students.forEach(s => {
                    // Logique Parcours & Sujets
                    const p = s.parcours || "Non défini";
                    const suj = s.sujet || "Sujet non précisé";

                    if (!dataTree[p]) dataTree[p] = { total: 0, sujets: {} };
                    dataTree[p].total++;
                    dataTree[p].sujets[suj] = (dataTree[p].sujets[suj] || 0) + 1;

                    // Comptage Langues
                    if (s.langue && s.langue.trim() !== "") {
                        const l = s.langue.trim();
                        langueCount[l] = (langueCount[l] || 0) + 1;
                    }
                });
            });
        }

        // --- 3. Construction du corps du tableau Parcours/Sujets ---
        const parcoursBody = [];
        Object.keys(dataTree).sort().forEach(pName => {
            // Ligne Parent (Le Parcours)
            parcoursBody.push([
                { content: pName, styles: { fontStyle: 'bold', fillColor: [245, 245, 245] } },
                { content: dataTree[pName].total.toString(), styles: { fontStyle: 'bold', fillColor: [245, 245, 245] } }
            ]);

            // Lignes Enfants (Les Sujets sous ce parcours) conditionnées par le paramètre withSubjects
            if (withSubjects) {
                Object.keys(dataTree[pName].sujets).sort().forEach(sujName => {
                    parcoursBody.push([
                        `   • ${sujName}`,
                        dataTree[pName].sujets[sujName].toString()
                    ]);
                });
            }
        });

        if (parcoursBody.length === 0) parcoursBody.push(["Aucun candidat affecté", "-"]);

        // Rendu du Tableau des Parcours & Sujets
        doc.autoTable({
            startY: currentY + 9,
            // Le titre de la colonne s'adapte au choix de l'utilisateur
            head: [[withSubjects ? 'Parcours / Sujets précis' : 'Parcours', 'Total']],
            body: parcoursBody,
            theme: 'grid',
            styles: { fontSize: 9, padding: 3 },
            headStyles: { fillColor: [44, 62, 80], textColor: [255, 255, 255], fontStyle: 'bold' },
            columnStyles: {
                0: { cellWidth: 'auto' },
                1: { cellWidth: 30, halign: 'center' }
            }
        });

        currentY = doc.lastAutoTable.finalY + 8;

        // --- 4. Rendu du Tableau des Langues (Si nécessaire) ---
        const langueBody = Object.keys(langueCount).sort().map(lName => [lName, langueCount[lName].toString()]);

        if (langueBody.length > 0) {
            doc.autoTable({
                startY: currentY,
                head: [['Langue Vivante', 'Candidats']],
                body: langueBody,
                theme: 'grid',
                styles: { fontSize: 9, padding: 3 },
                headStyles: { fillColor: [127, 140, 141], textColor: [255, 255, 255] },
                columnStyles: {
                    0: { cellWidth: 'auto' },
                    1: { cellWidth: 30, halign: 'center' }
                }
            });
            currentY = doc.lastAutoTable.finalY + 15;
        } else {
            currentY += 10;
        }

        // --- 5. Saut de page ---
        if (currentY > 250) {
            doc.addPage();
            currentY = 20;
        }
    });

    const sessionYear = DB.config.year || new Date().getFullYear();
    const schoolName = DB.config.schoolName || "Etablissement";
    const safeName = schoolName.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]/g, '_');

    // Le nom du fichier indique si c'est une version détaillée ou simplifiée (optionnel, mais bon pour l'UX)
    const fileNameSuffix = withSubjects ? "Détaillé" : "Simplifié";
    doc.save(`Récapitulatif_Jurys_Parcours_${fileNameSuffix}_${safeName}_${sessionYear}.pdf`);
};
