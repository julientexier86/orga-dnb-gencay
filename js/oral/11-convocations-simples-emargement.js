// === Oral DNB V2 — 11-convocations-simples-emargement ===
// (découpage de l’ancien js/oral_dnb.js, ordre de chargement significatif)
// ============================================================
// CONVOCATIONS SIMPLES (Lettre officielle sans planning)
// ============================================================

const DEFAULT_SIMPLE_CONVOC_BODY = `Vous êtes convoqué(e) en qualité de membre du jury pour l'épreuve orale du diplôme national du brevet.

Vous voudrez bien vous présenter à l'accueil de l'établissement 15 minutes avant le début des épreuves, afin de prendre connaissance de l'organisation retenue, des documents nécessaires et de la répartition des candidats.

Votre participation au jury, qui est une obligation de service, est indispensable au bon déroulement de cet examen. En cas d'empêchement majeur, je vous remercie de bien vouloir prévenir sans délai le secrétariat de direction.

Je vous remercie par avance pour votre engagement au service de la réussite des élèves.`;

const DEFAULT_SIMPLE_CONVOC_POLITESSE = "Veuillez agréer, Madame, Monsieur, l'expression de mes salutations distinguées.";

/**
 * Ouvre la modale "Convocations Simples" pré-remplie.
 */
window.openOralSimpleConvocModal = function() {
    if (typeof setupOralDatabase === 'function') setupOralDatabase();
    const modal = document.getElementById('modal-oral-simple-convoc');
    if (!modal) return alert("Erreur : modal introuvable. Veuillez rafraîchir la page (F5).");

    const saved = (DB.oralConfig && DB.oralConfig.simpleConvocParams) || {};
    document.getElementById('simple-convoc-body').value      = saved.body      || DEFAULT_SIMPLE_CONVOC_BODY;
    document.getElementById('simple-convoc-politesse').value = saved.politesse || DEFAULT_SIMPLE_CONVOC_POLITESSE;
    modal.style.display = 'flex';
};

/**
 * Sauvegarde les paramètres et lance la génération.
 */
window.confirmOralSimpleConvocGeneration = function() {
    const body      = document.getElementById('simple-convoc-body').value.trim();
    const politesse = document.getElementById('simple-convoc-politesse').value.trim();

    // Persistance
    if (DB.oralConfig) {
        DB.oralConfig.simpleConvocParams = { body, politesse };
        if (typeof saveDB === 'function') saveDB();
    }

    document.getElementById('modal-oral-simple-convoc').style.display = 'none';
    exportOralSimpleConvocs({ body, politesse });
};

/**
 * Génère les convocations simples (1 page = 1 enseignant).
 * Fonctionne même sans distribution configurée (lettre générique si aucun enseignant).
 */
function exportOralSimpleConvocs(params) {
    if (!window.jspdf) return alert("Librairie jsPDF manquante.");
    const { jsPDF } = window.jspdf;

    // --- Récupération des destinataires ---
    let teachers = (DB.oralConfig && DB.oralConfig.teachers) || [];
    // Filtre : seulement ceux avec un jury OU en réserve (comme la convoc détaillée)
    let recipients = teachers.filter(t => (t.jury && t.jury !== "") || t.isReserve);

    // Fallback : si aucun enseignant configuré, on génère une lettre générique
    const isGeneric = (recipients.length === 0);
    if (isGeneric) {
        recipients = [{ nom: "Madame / Monsieur", prenom: "", jury: "" }];
    }

    const doc = new jsPDF('p', 'mm', 'a4');
    const schoolName = DB.config.schoolName || "Établissement";
    const city       = DB.config.city || "";
    const sessionYear = DB.config.year || new Date().getFullYear();
    const dirCiv     = DB.config.director?.civ || "Le Chef d'Établissement";
    const dirName    = DB.config.director?.name || "";
    const rawDate    = DB.oralConfig?.general?.date || "";
    const oralDate   = formatDateFR(rawDate);

    const PAGE_W = 210;
    const ML = 20; // marge gauche
    const MR = 20; // marge droite
    const TW  = PAGE_W - ML - MR; // largeur de texte

    let isFirstPage = true;

    recipients.forEach(t => {
        if (!isFirstPage) doc.addPage();
        isFirstPage = false;

        let Y = 18;

        // --- EN-TÊTE : bloc-marque (+ logo) à gauche, établissement à droite ---
        addSmartLogo(doc, ML, 10, 20);

        const etab = PDF_CHARTE.etablissement();
        doc.setFont("helvetica", "bold").setFontSize(10).setTextColor(58, 58, 58);
        doc.text(schoolName, PAGE_W - MR, Y - 4, { align: 'right' });
        doc.setFont("helvetica", "normal").setFontSize(8.5).setTextColor(102, 102, 102);
        doc.text(etab.academie, PAGE_W - MR, Y + 0.5, { align: 'right' });
        doc.text(`${DB.oralConfig.editionStage ? 'Oral de stage' : 'DNB'} — Session ${sessionYear}`, PAGE_W - MR, Y + 4.5, { align: 'right' });
        if (oralDate) doc.text(`Épreuve orale du ${oralDate}`, PAGE_W - MR, Y + 8.5, { align: 'right' });

        // Ligne séparatrice (sous le bloc-marque)
        Y += 18;
        doc.setDrawColor(44, 62, 80).setLineWidth(0.5);
        doc.line(ML, Y, PAGE_W - MR, Y);
        Y += 10;

        // --- OBJET ---
        doc.setFont("helvetica", "bold").setFontSize(10).setTextColor(0);
        doc.text(DB.oralConfig.editionStage ? "Objet : Convocation — Oral de stage" : "Objet : Convocation — Épreuve orale du DNB", ML, Y);
        Y += 10;

        // --- DESTINATAIRE ---
        const civDest      = (t.civ || "M.").trim();
        const nomAffiche   = (t.nom || "").toUpperCase();
        const prenomAffiche = (t.prenom || "").trim();
        const nomComplet = isGeneric
            ? t.nom
            : [civDest, nomAffiche, prenomAffiche].filter(Boolean).join(" ");
        doc.setFont("helvetica", "normal").setFontSize(10).setTextColor(0);
        doc.text(nomComplet, ML, Y);
        if (!isGeneric && t.jury) {
            Y += 6;
            doc.setFontSize(9).setTextColor(100);
            doc.text(`Affectation : Jury ${t.jury}`, ML, Y);
            doc.setTextColor(0);
        }
        Y += 12;

        // --- CORPS DU TEXTE ---
        doc.setFont("helvetica", "normal").setFontSize(10).setTextColor(30, 30, 30);
        const bodyText  = params.body || DEFAULT_SIMPLE_CONVOC_BODY;
        const paragraphs = bodyText.split('\n');
        paragraphs.forEach(para => {
            if (para.trim() === '') {
                Y += 4; // saut de paragraphe
                return;
            }
            const lines = doc.splitTextToSize(para, TW);
            doc.text(lines, ML, Y);
            Y += lines.length * 6;
        });

        Y += 10;

        // --- FORMULE DE POLITESSE ---
        const politesse = params.politesse || DEFAULT_SIMPLE_CONVOC_POLITESSE;
        const politesseLines = doc.splitTextToSize(politesse, TW);
        doc.setFont("helvetica", "italic").setFontSize(10);
        doc.text(politesseLines, ML, Y);
        Y += politesseLines.length * 6 + 4;

        // --- BLOC SIGNATURE ---
        const sigX = PAGE_W - MR;
        const sigY = Math.max(Y + 10, 215); // au minimum en bas de page
        const dateTxt = city ? `Fait à ${city}, le ${new Date().toLocaleDateString('fr-FR')}` : `Le ${new Date().toLocaleDateString('fr-FR')}`;
        doc.setFont("helvetica", "normal").setFontSize(10).setTextColor(0);
        doc.text(dateTxt, sigX, sigY, { align: 'right' });
        doc.setFont("helvetica", "bold");
        doc.text(dirCiv, sigX, sigY + 7, { align: 'right' });
        if (dirName) doc.text(dirName, sigX, sigY + 14, { align: 'right' });

        if (DB.config.signature) {
            try {
                doc.addImage(DB.config.signature, 'PNG', sigX - 45, sigY + 18, 45, 0);
            } catch(e) {}
        }
    });

    // --- Sauvegarde ---
    const safeName = schoolName.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9]/g, '_');
    doc.save(`Convocations_Simples_Oral_${safeName}_${sessionYear}.pdf`);
    if (isGeneric) {
        showToast("⚠️ Aucun enseignant configuré : lettre générique générée.", "warning");
    }
}

// ============================================================
// LISTE D'ÉMARGEMENT — RETRAIT DES CONVOCATIONS
// ============================================================

window.exportOralConvocSignSheet = function() {
    if (!window.jspdf) return alert("Librairie jsPDF manquante.");
    const { jsPDF } = window.jspdf;

    // --- Destinataires ---
    let teachers = (DB.oralConfig && DB.oralConfig.teachers) || [];
    let recipients = teachers.filter(t => (t.jury && t.jury !== "") || t.isReserve);

    if (recipients.length === 0) {
        return alert("Aucun enseignant avec un jury assigné. Veuillez d'abord configurer les jurys dans l'onglet Jurys.");
    }

    // Tri alphabétique NOM
    recipients = [...recipients].sort((a, b) => (a.nom || "").localeCompare(b.nom || ""));

    const doc = new jsPDF('p', 'mm', 'a4');
    const schoolName  = DB.config.schoolName || "Établissement";
    const sessionYear = DB.config.year || new Date().getFullYear();

    // --- EN-TÊTE ---
    // En-tête commun (bloc-marque, établissement, session)
    let Y = PDF_CHARTE.enTete(doc, { compact: true, y: 8 }) + 2;

    // --- TITRE ---
    doc.setFont("helvetica", "bold").setFontSize(14).setTextColor(44, 62, 80);
    doc.text("LISTE D'ÉMARGEMENT — RETRAIT DES CONVOCATIONS", 105, Y, { align: 'center' });
    Y += 6;
    doc.setFont("helvetica", "italic").setFontSize(9).setTextColor(100);
    doc.text("Chaque enseignant émarge à la réception de sa convocation.", 105, Y, { align: 'center' });
    Y += 8;

    // --- TABLEAU ---
    const tableBody = recipients.map((t, i) => {
        const civ    = t.civ || "M.";
        const nom    = (t.nom || "").toUpperCase();
        const prenom = (t.prenom || "").trim();
        const nomComplet = [civ, nom, prenom].filter(Boolean).join(" ");
        const affectation = t.isReserve ? "Réserve" : (t.jury ? `Jury ${t.jury}` : "-");
        return [String(i + 1), nomComplet, affectation, ""];   // "" = colonne signature vide
    });

    doc.autoTable({
        startY: Y,
        head: [["N°", "Nom — Prénom", "Affectation", "Signature"]],
        body: tableBody,
        theme: 'grid',
        headStyles: {
            fillColor: [44, 62, 80],
            textColor: 255,
            fontStyle: 'bold',
            fontSize: 10,
            halign: 'center'
        },
        columnStyles: {
            0: { cellWidth: 12,  halign: 'center', fontSize: 9 },
            1: { cellWidth: 80,  fontSize: 10 },
            2: { cellWidth: 40,  halign: 'center', fontSize: 9 },
            3: { cellWidth: 54,  halign: 'center' }   // espace pour la signature manuscrite
        },
        bodyStyles: { minCellHeight: 12 },
        alternateRowStyles: { fillColor: [245, 247, 250] },
        styles: { cellPadding: 4 },
        didDrawCell: (data) => {
            // Petite ligne de signature au centre de la colonne Signature
            if (data.section === 'body' && data.column.index === 3) {
                const x1 = data.cell.x + 8;
                const x2 = data.cell.x + data.cell.width - 8;
                const lineY = data.cell.y + data.cell.height - 4;
                doc.setDrawColor(180).setLineWidth(0.3);
                doc.line(x1, lineY, x2, lineY);
            }
        }
    });

    // Total sous le tableau (la date de génération figure dans le pied de page commun).
    const finalY = doc.lastAutoTable.finalY + 10;
    doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(100);
    doc.text(`${recipients.length} enseignant(s)`, 105, finalY, { align: 'center' });

    const safeName = schoolName.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9]/g, '_');
    doc.save(`Emargement_Retrait_Convocations_${safeName}_${sessionYear}.pdf`);
};
