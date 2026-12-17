// === Oral DNB V2 — 08-resultats-harmonisation ===
// (découpage de l’ancien js/oral_dnb.js, ordre de chargement significatif)
/**
 * @why Génère le procès-verbal officiel des résultats de l'épreuve orale au format PDF.
 * CORRECTIF : Gestion dynamique de l'axe Y pour éviter le chevauchement avec le logo.
 */
window.exportOralResultsPDF = function() {
    // 1. Sécurité : Vérification des librairies et des données
    if (typeof window.jspdf === 'undefined') return alert("⚠️ La librairie jsPDF n'est pas chargée.");
    if (!DB.oralConfig || !DB.oralConfig.students || DB.oralConfig.students.length === 0) {
        return alert("⚠️ Aucun résultat à exporter.");
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF('p', 'mm', 'a4');
    const primaryColor = [44, 62, 80]; // Bleu foncé institutionnel

    // Position Y par défaut pour le titre (si pas de logo)
    let startYOffset = 22;

    // 2. En-tête du document et Logo
    if (DB.config.logo) {
        try {
            const imgProps = doc.getImageProperties(DB.config.logo);
            const ratio = Math.min(30 / imgProps.width, 25 / imgProps.height);
            doc.addImage(DB.config.logo, 'PNG', 14, 10, imgProps.width * ratio, imgProps.height * ratio, undefined, 'FAST');

            // On repousse le titre sous le logo (le logo a une hauteur max de 25, positionné à Y=10)
            startYOffset = 45;
        } catch (e) {
            console.error("Erreur logo:", e);
        }
    }

    // 3. Titres (Dynamiques selon la présence du logo)
    doc.setFontSize(18);
    doc.setTextColor(...primaryColor);
    doc.setFont("helvetica", "bold");
    doc.text("Procès-Verbal des Résultats - Épreuve Orale", 105, startYOffset, { align: 'center' });

    doc.setFontSize(11);
    doc.setTextColor(100);
    doc.setFont("helvetica", "normal");
    const sessionYear = DB.config.year || new Date().getFullYear();
    const schoolName = DB.config.schoolName || "Établissement";
    doc.text(`Session ${sessionYear} - ${schoolName}`, 105, startYOffset + 8, { align: 'center' });

    // 4. Préparation des données du tableau
    const students = [...DB.oralConfig.students].sort((a, b) => a.nom.localeCompare(b.nom));

    const tableBody = students.map(s => {
        let juryId = "-";
        if (DB.oralConfig.distribution) {
            Object.keys(DB.oralConfig.distribution).forEach(jId => {
                const found = DB.oralConfig.distribution[jId].some(slot => slot.students.some(st => st.id === s.id));
                if (found) juryId = jId;
            });
        }

        const noteAffichage = (s.noteOral !== undefined && s.noteOral !== null && s.noteOral !== "")
            ? `${s.noteOral} / 20`
            : "ABS / Non saisie";

        return [
            `${s.nom.toUpperCase()} ${s.prenom}`,
            s.classe || "N/C",
            s.parcours || "Général",
            `Jury ${juryId}`,
            noteAffichage
        ];
    });

    // 5. Génération de la grille PDF
    doc.autoTable({
        startY: startYOffset + 18, // Repousse le tableau en fonction du titre
        head: [['Nom Prénom', 'Classe', 'Parcours', 'Jury', 'Note']],
        body: tableBody,
        theme: 'striped',
        headStyles: { fillColor: primaryColor, halign: 'center' },
        styles: { fontSize: 10, cellPadding: 4, valign: 'middle' },
        columnStyles: {
            0: { cellWidth: 60, fontStyle: 'bold' },
            1: { cellWidth: 25, halign: 'center' },
            2: { cellWidth: 50 },
            3: { cellWidth: 25, halign: 'center' },
            4: { cellWidth: 'auto', halign: 'center', fontStyle: 'bold', textColor: [39, 174, 96] }
        },
        // Coloration en rouge des absents / notes non saisies
        didParseCell: function(data) {
            if (data.section === 'body' && data.column.index === 4) {
                if (data.cell.raw === "ABS / Non saisie") {
                    data.cell.styles.textColor = [231, 76, 60];
                    data.cell.styles.fontStyle = 'italic';
                }
            }
        }
    });

    // 6. Sauvegarde et Formatage du nom de fichier
    const safeName = schoolName
        .normalize("NFD")                      // Décompose les accents (ex: é -> e + ´)
        .replace(/[\u0300-\u036f]/g, "")       // Supprime les marques d'accentuation
        .replace(/[^a-zA-Z0-9]/g, '_')         // Remplace ponctuation et espaces par des underscores
        .replace(/_+/g, '_')                   // Fusionne les underscores multiples (ex: de_l__Estey -> de_l_Estey)
        .replace(/^_|_$/g, '');                // Nettoie les underscores en début ou fin de chaîne

    doc.save(`Resultats_Oral_${safeName}_${sessionYear}.pdf`);
};

/**
 * @why Utilitaire mathématique central. Évite la répétition de code.
 * @logic Filtre les élèves n'ayant pas de note valide, puis calcule min, max et moyenne.
 * @param {Array} studentsList - Liste d'objets élèves
 * @returns {Object} Objet contenant {min, max, avg, count}
 */
function calculateGradeStats(studentsList) {
    const graded = studentsList.filter(s => typeof s.noteOral === 'number' && !isNaN(s.noteOral));

    if (graded.length === 0) return { min: "-", max: "-", avg: "-", count: 0 };

    const grades = graded.map(s => s.noteOral);
    const min = Math.min(...grades);
    const max = Math.max(...grades);
    const avg = (grades.reduce((sum, val) => sum + val, 0) / grades.length).toFixed(2);

    return { min, max, avg, count: graded.length };
}

/**
 * @why Génère un tableau de bord d'harmonisation "haute densité" (Vision Macro).
 * Optimise l'espace pour afficher jusqu'à 7 colonnes de jurys simultanément.
 */
window.renderOralHarmonisation = function() {
    const cohortBanner = document.getElementById('harmonisation-cohort-banner');
    const cardsGrid = document.getElementById('harmonisation-cards-grid');

    if (!cohortBanner || !cardsGrid || !DB.oralConfig.students) return;

    // 1. Forçage CSS pour la haute densité (Grid CSS optimisée)
    cardsGrid.style.gridTemplateColumns = "repeat(auto-fill, minmax(160px, 1fr))";
    cardsGrid.style.gap = "15px";

    // 2. Statistiques globales (La Référence) - Version compacte
    const cohortStats = calculateGradeStats(DB.oralConfig.students);

    cohortBanner.style.marginBottom = "15px"; // Moins de marge sous la bannière
    cohortBanner.innerHTML = `
        <article aria-label="Statistiques de la cohorte" style="background: linear-gradient(135deg, #161541, #23282a); color: white; padding: 12px 20px; border-radius: 8px; display: flex; justify-content: space-between; align-items: center; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
            <div>
                <h4 style="margin: 0 0 2px 0; font-size: 1rem; color: #eceefe;">COHORTE GLOBALE (${cohortStats.count} candidats)</h4>
                <div style="font-size: 0.8rem; color: #c9c4b6;">Min : <b>${cohortStats.min}</b> | Max : <b>${cohortStats.max}</b></div>
            </div>
            <div style="text-align: right; font-size: 1.8rem; font-weight: bold; line-height: 1;">
                ${cohortStats.avg} <span style="font-size: 0.9rem; color: #c9c4b6; font-weight: normal;">/ 20</span>
            </div>
        </article>
    `;

    // 3. Statistiques par Jury (Génération des mini-cartes)
    const dist = DB.oralConfig.distribution || {};
    let cardsHtml = "";

    Object.keys(dist).sort((a,b) => a.localeCompare(b, undefined, {numeric: true})).forEach(juryId => {
        let studentIdsInJury = [];
        dist[juryId].forEach(slot => {
            slot.students.forEach(s => studentIdsInJury.push(s.id));
        });

        const juryStudents = DB.oralConfig.students.filter(s => studentIdsInJury.includes(s.id));
        const stats = calculateGradeStats(juryStudents);

        let alertBadge = "";
        let cardBorder = "border: 1px solid #e3dfd3;";
        let avgColor = "var(--primary)";

        // Analyse de l'écart (Miniaturisation des badges)
        if (cohortStats.avg !== "-" && stats.avg !== "-") {
            const diff = parseFloat(stats.avg) - parseFloat(cohortStats.avg);
            if (diff >= 1.5) {
                alertBadge = `<span title="Sur-notation potentielle" aria-label="Sur-noté de ${diff.toFixed(2)}" style="background: #eef3f0; color: #2f6f5e; padding: 2px 6px; border-radius: 8px; font-size: 0.7rem; font-weight: bold;">+${diff.toFixed(2)}</span>`;
                cardBorder = "border: 2px solid #2f6f5e;";
                avgColor = "#2f6f5e";
            } else if (diff <= -1.5) {
                alertBadge = `<span title="Sous-notation potentielle" aria-label="Sous-noté de ${diff.toFixed(2)}" style="background: #fbf3ef; color: #9a4a2e; padding: 2px 6px; border-radius: 8px; font-size: 0.7rem; font-weight: bold;">${diff.toFixed(2)}</span>`;
                cardBorder = "border: 2px solid #9a4a2e;";
                avgColor = "#9a4a2e";
            } else {
                alertBadge = `<span title="Notation dans la norme" aria-label="Dans la norme" style="background: #f7f8ff; color: #656d70; padding: 2px 6px; border-radius: 8px; font-size: 0.7rem;">≈</span>`;
            }
        }

        cardsHtml += `
            <article aria-label="Jury ${juryId}" style="background: white; border-radius: 8px; padding: 12px; box-shadow: 0 2px 4px rgba(0,0,0,0.04); ${cardBorder} display: flex; flex-direction: column;">

                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                    <h4 style="margin: 0; font-size: 0.95rem; color: var(--secondary);">Jury ${juryId} <span style="font-size: 0.8rem; color: #656d70; font-weight: normal;">(${stats.count})</span></h4>
                    <div>${alertBadge}</div>
                </div>

                <div style="flex: 1; display: flex; align-items: center; justify-content: center; padding: 8px 0;">
                    <div style="text-align: center;">
                        <span style="font-size: 2rem; font-weight: bold; color: ${avgColor}; line-height: 1;">${stats.avg}</span>
                    </div>
                </div>

                <div style="border-top: 1px solid #d5d9f3; padding-top: 8px; display: flex; justify-content: space-between; font-size: 0.75rem; color: #23282a;">
                    <div>Min: <b>${stats.min}</b></div>
                    <div>Max: <b>${stats.max}</b></div>
                </div>
            </article>
        `;
    });

    cardsGrid.innerHTML = cardsHtml || "<p style='grid-column: 1 / -1; text-align: center; color: #656d70;'>Aucune donnée de jury disponible.</p>";
};

/**
 * @why Génère un tableau de bord visuel (bar charts en CSS pur) pour analyser les performances.
 * Respecte les normes RGAA via des attributs ARIA sur les barres de progression.
 */
window.renderOralDataViz = function() {
    const kpiBanner = document.getElementById('dataviz-kpi-banner');
    const demoCharts = document.getElementById('dataviz-demo-charts');
    const parcoursCharts = document.getElementById('dataviz-parcours-charts');

    if (!kpiBanner || !demoCharts || !parcoursCharts || !DB.oralConfig.students) return;

    const students = DB.oralConfig.students;
    const cohortStats = calculateGradeStats(students);

    if (cohortStats.count === 0) {
        kpiBanner.innerHTML = "<p style='color: #656d70;'>Aucune donnée saisie pour le moment.</p>";
        demoCharts.innerHTML = ""; parcoursCharts.innerHTML = "";
        return;
    }

    // --- 1. BANDEAU KPI (Indicateurs clés) ---
    kpiBanner.innerHTML = `
        <div style="flex: 1; background: #fff; padding: 20px; border-radius: 10px; box-shadow: 0 2px 8px rgba(0,0,0,0.04); border-left: 5px solid var(--primary);">
            <div style="font-size: 0.9rem; color: #656d70; text-transform: uppercase;">Moyenne Globale</div>
            <div style="font-size: 2.5rem; font-weight: bold; color: var(--primary);">${cohortStats.avg} <span style="font-size: 1.2rem; color: #c9c4b6;">/ 20</span></div>
        </div>
        <div style="flex: 1; background: #fff; padding: 20px; border-radius: 10px; box-shadow: 0 2px 8px rgba(0,0,0,0.04); border-left: 5px solid #2f6f5e;">
            <div style="font-size: 0.9rem; color: #656d70; text-transform: uppercase;">Note Maximale</div>
            <div style="font-size: 2.5rem; font-weight: bold; color: #2f6f5e;">${cohortStats.max}</div>
        </div>
        <div style="flex: 1; background: #fff; padding: 20px; border-radius: 10px; box-shadow: 0 2px 8px rgba(0,0,0,0.04); border-left: 5px solid #9a4a2e;">
            <div style="font-size: 0.9rem; color: #656d70; text-transform: uppercase;">Note Minimale</div>
            <div style="font-size: 2.5rem; font-weight: bold; color: #9a4a2e;">${cohortStats.min}</div>
        </div>
    `;

    // --- 2. FONCTION HELPER : BARRE DE PROGRESSION CSS ---
    const createVisualBar = (label, stats) => {
        if (stats.count === 0 || stats.avg === "-") return '';

        const avgNum = parseFloat(stats.avg);
        const percentage = (avgNum / 20) * 100;

        // Colorimétrie sémantique douce
        let barColor = "var(--primary)";
        if (avgNum >= 15) barColor = "#2f6f5e"; // Vert (Très bien)
        else if (avgNum < 10) barColor = "#9a4a2e"; // Rouge (Fragile)

        return `
            <div style="margin-bottom: 20px;">
                <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
                    <span style="font-weight: bold; color: #161541;">${label} <span style="font-size: 0.8rem; color: #656d70; font-weight: normal;">(${stats.count})</span></span>
                    <span style="font-weight: bold; color: ${barColor};">${stats.avg}</span>
                </div>
                <!-- Jauge accessible RGAA -->
                <div style="display: flex; align-items: center; gap: 15px;">
                    <div style="flex: 1; background: #eceefe; border-radius: 6px; height: 14px; overflow: hidden;"
                         role="progressbar" aria-valuenow="${avgNum}" aria-valuemin="0" aria-valuemax="20" aria-label="Moyenne ${label}">
                        <div style="width: ${percentage}%; background: ${barColor}; height: 100%; border-radius: 6px; transition: width 0.8s ease-out;"></div>
                    </div>
                    <div style="font-size: 0.75rem; color: #9aa0a2; width: 85px; text-align: right; font-family: monospace;">
                        ${stats.min} <span style="color:#c3c8ec;">↔</span> ${stats.max}
                    </div>
                </div>
            </div>
        `;
    };

    // --- 3. RENDU DÉMOGRAPHIE ET CLASSES ---
    const girls = students.filter(s => s.sexe === 'F');
    const boys = students.filter(s => s.sexe === 'M');

    let htmlDemo = "";
    htmlDemo += createVisualBar("👧 Filles", calculateGradeStats(girls));
    htmlDemo += createVisualBar("👦 Garçons", calculateGradeStats(boys));

    htmlDemo += `<div style="height: 1px; background: #d5d9f3; margin: 25px 0;"></div>`; // Séparateur

    const classes = [...new Set(students.map(s => s.classe || "N/C"))].sort();
    classes.forEach(c => {
        const classStudents = students.filter(s => (s.classe || "N/C") === c);
        htmlDemo += createVisualBar(`Classe ${c}`, calculateGradeStats(classStudents));
    });
    demoCharts.innerHTML = htmlDemo;

    // --- 4. RENDU PARCOURS & EPI ---
    let htmlParcours = "";
    const parcoursList = [...new Set(students.map(s => s.parcours || "Général"))].sort();
    parcoursList.forEach(p => {
        const parcoursStudents = students.filter(s => (s.parcours || "Général") === p);
        htmlParcours += createVisualBar(`📍 ${p}`, calculateGradeStats(parcoursStudents));
    });
    parcoursCharts.innerHTML = htmlParcours || "<p style='color: #656d70;'>Aucun parcours défini.</p>";
};

/**
 * @why Génère le rapport analytique d'harmonisation au format PDF.
 * Construit un tableau colorimétrique pour repérer les écarts de notation sur papier.
 */
window.exportOralHarmonisationPDF = function() {
    if (typeof window.jspdf === 'undefined') return alert("⚠️ La librairie jsPDF n'est pas chargée.");
    if (!DB.oralConfig || !DB.oralConfig.students) return alert("⚠️ Aucune donnée à exporter.");

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF('p', 'mm', 'a4');
    const primaryColor = [44, 62, 80];

    // --- 1. En-tête et Titre ---
    if (DB.config.logo) {
        try {
            const imgProps = doc.getImageProperties(DB.config.logo);
            const ratio = Math.min(30 / imgProps.width, 25 / imgProps.height);
            doc.addImage(DB.config.logo, 'PNG', 14, 10, imgProps.width * ratio, imgProps.height * ratio, undefined, 'FAST');
        } catch (e) { console.error(e); }
    }

    const startY = DB.config.logo ? 45 : 22;
    doc.setFontSize(18);
    doc.setTextColor(...primaryColor);
    doc.setFont("helvetica", "bold");
    doc.text("Rapport d'Harmonisation - Épreuve Orale", 105, startY, { align: 'center' });

    const sessionYear = DB.config.year || new Date().getFullYear();
    const schoolName = DB.config.schoolName || "Établissement";
    doc.setFontSize(11);
    doc.setTextColor(100);
    doc.setFont("helvetica", "normal");
    doc.text(`Session ${sessionYear} - ${schoolName}`, 105, startY + 8, { align: 'center' });

    // --- 2. Calcul des données ---
    const cohortStats = calculateGradeStats(DB.oralConfig.students);
    const dist = DB.oralConfig.distribution || {};

    // Construction des lignes du tableau PDF
    const tableBody = [];

    // Première ligne : La Cohorte (Référence)
    tableBody.push([
        "COHORTE GLOBALE",
        cohortStats.count.toString(),
        cohortStats.min.toString(),
        cohortStats.max.toString(),
        cohortStats.avg.toString(),
        "RÉFÉRENCE"
    ]);

    Object.keys(dist).sort((a,b) => a.localeCompare(b, undefined, {numeric: true})).forEach(juryId => {
        let studentIdsInJury = [];
        dist[juryId].forEach(slot => slot.students.forEach(s => studentIdsInJury.push(s.id)));

        const juryStudents = DB.oralConfig.students.filter(s => studentIdsInJury.includes(s.id));
        const stats = calculateGradeStats(juryStudents);

        let ecartAffichage = "Dans la norme";
        if (cohortStats.avg !== "-" && stats.avg !== "-") {
            const diff = parseFloat(stats.avg) - parseFloat(cohortStats.avg);
            if (diff >= 1.5) ecartAffichage = `+${diff.toFixed(2)}`;
            else if (diff <= -1.5) ecartAffichage = diff.toFixed(2);
        }

        tableBody.push([
            `Jury ${juryId}`,
            stats.count.toString(),
            stats.min.toString(),
            stats.max.toString(),
            stats.avg.toString(),
            ecartAffichage
        ]);
    });

    // --- 3. Génération de la grille autoTable ---
    doc.autoTable({
        startY: startY + 18,
        head: [['Périmètre', 'Candidats', 'Min', 'Max', 'Moyenne / 20', 'Écart vs Cohorte']],
        body: tableBody,
        theme: 'grid',
        headStyles: { fillColor: primaryColor, halign: 'center' },
        styles: { fontSize: 10, cellPadding: 4, valign: 'middle' },
        columnStyles: {
            0: { fontStyle: 'bold' },
            1: { halign: 'center' },
            2: { halign: 'center' },
            3: { halign: 'center' },
            4: { halign: 'center', fontStyle: 'bold' },
            5: { halign: 'center', fontStyle: 'bold' }
        },
        // Logique de coloration des cellules (Vert = Sur-notation, Rouge = Sous-notation)
        didParseCell: function(data) {
            // Mise en évidence de la ligne Cohorte
            if (data.row.index === 0) {
                data.cell.styles.fillColor = [236, 240, 241]; // Gris très clair
                data.cell.styles.textColor = [44, 62, 80];
            }

            // Coloration de l'écart
            if (data.section === 'body' && data.column.index === 5 && data.row.index > 0) {
                const ecart = data.cell.raw;
                if (ecart.startsWith('+')) {
                    data.cell.styles.textColor = [39, 174, 96]; // Vert
                } else if (ecart !== "Dans la norme") {
                    data.cell.styles.textColor = [231, 76, 60]; // Rouge
                } else {
                    data.cell.styles.textColor = [127, 140, 141]; // Gris
                    data.cell.styles.fontStyle = 'normal';
                }
            }
        }
    });

    // --- 4. Export (Avec nettoyage de chaîne sécurisé) ---
    const safeName = schoolName.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
    doc.save(`Harmonisation_Oral_${safeName}_${sessionYear}.pdf`);
};
/**
 * @why Génère un rapport PDF natif, vectoriel et institutionnel des statistiques de performances.
 * Reproduit la sémantique colorimétrique (Vert/Rouge) de la vue écran pour faciliter l'analyse sur papier.
 */
window.exportOralDataVizPDF = function() {
    if (typeof window.jspdf === 'undefined') return alert("⚠️ La librairie jsPDF n'est pas chargée.");
    if (!DB.oralConfig || !DB.oralConfig.students || DB.oralConfig.students.length === 0) {
        return alert("⚠️ Aucune donnée à exporter.");
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF('p', 'mm', 'a4');
    const primaryColor = [44, 62, 80]; // Bleu foncé

    let startYOffset = 22;

    // --- 1. En-tête Institutionnel et Logo ---
    if (DB.config.logo) {
        try {
            const imgProps = doc.getImageProperties(DB.config.logo);
            const ratio = Math.min(30 / imgProps.width, 25 / imgProps.height);
            doc.addImage(DB.config.logo, 'PNG', 14, 10, imgProps.width * ratio, imgProps.height * ratio, undefined, 'FAST');
            startYOffset = 45;
        } catch (e) { console.error("Erreur logo:", e); }
    }

    doc.setFontSize(18);
    doc.setTextColor(...primaryColor);
    doc.setFont("helvetica", "bold");
    doc.text("Rapport Pédagogique - Épreuve Orale", 105, startYOffset, { align: 'center' });

    const sessionYear = DB.config.year || new Date().getFullYear();
    const schoolName = DB.config.schoolName || "Établissement";
    doc.setFontSize(11);
    doc.setTextColor(100);
    doc.setFont("helvetica", "normal");
    doc.text(`Session ${sessionYear} - ${schoolName}`, 105, startYOffset + 8, { align: 'center' });

    // --- 2. Recalcul des Données et KPIs ---
    const students = DB.oralConfig.students;
    const cohortStats = calculateGradeStats(students);

    // Bloc textuel pour les KPI Globaux
    doc.setFontSize(12);
    doc.setTextColor(0, 0, 0);
    doc.setFont("helvetica", "bold");
    doc.text("1. Indicateurs Globaux de la Cohorte", 14, startYOffset + 22);

    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`Effectif évalué : ${cohortStats.count} candidats`, 14, startYOffset + 28);
    doc.text(`Moyenne de l'établissement : ${cohortStats.avg} / 20`, 14, startYOffset + 33);
    doc.text(`Amplitude : Note minimale (${cohortStats.min}) | Note maximale (${cohortStats.max})`, 14, startYOffset + 38);

    // --- Fonction Helper pour coloriser les cellules (Feedback Visuel) ---
    const colorizeGradeCell = (data) => {
        if (data.section === 'body' && data.column.index === 2 && data.cell.raw !== "-") {
            const val = parseFloat(data.cell.raw);
            if (val >= 15) {
                data.cell.styles.textColor = [39, 174, 96]; // Vert (Excellence)
            } else if (val < 10) {
                data.cell.styles.textColor = [231, 76, 60]; // Rouge (Fragilité)
            } else {
                data.cell.styles.textColor = [41, 128, 185]; // Bleu (Standard)
            }
        }
    };

    // Configuration standard pour autoTable
    const tableConfig = {
        theme: 'striped',
        headStyles: { fillColor: primaryColor, halign: 'center' },
        styles: { fontSize: 10, cellPadding: 4, valign: 'middle' },
        columnStyles: {
            0: { fontStyle: 'bold' },
            1: { halign: 'center' },
            2: { halign: 'center', fontStyle: 'bold' },
            3: { halign: 'center' },
            4: { halign: 'center' }
        },
        didParseCell: colorizeGradeCell
    };

    // --- 3. Tableau Démographie & Classes ---
    doc.setFontSize(12);
    doc.setTextColor(0, 0, 0);
    doc.setFont("helvetica", "bold");
    doc.text("2. Analyse Démographique et par Classes", 14, startYOffset + 50);

    const demoBody = [];
    demoBody.push(["Filles", ...Object.values(calculateGradeStats(students.filter(s => s.sexe === 'F')))]);
    demoBody.push(["Garçons", ...Object.values(calculateGradeStats(students.filter(s => s.sexe === 'M')))]);

    const classes = [...new Set(students.map(s => s.classe || "N/C"))].sort();
    classes.forEach(c => {
        demoBody.push([`Classe ${c}`, ...Object.values(calculateGradeStats(students.filter(s => (s.classe || "N/C") === c)))]);
    });

    doc.autoTable({
        startY: startYOffset + 54,
        head: [['Périmètre', 'Min', 'Max', 'Moyenne / 20', 'Effectif']],
        body: demoBody.map(row => [row[0], row[1], row[2], row[3], row[4]]), // Réorganisation des colonnes de calculateGradeStats
        ...tableConfig
    });

    // --- 4. Tableau Parcours ---
    const finalY = doc.lastAutoTable.finalY || (startYOffset + 54);

    // Ajout d'une nouvelle page si on manque de place
    if (finalY > 250) doc.addPage();

    const parcoursStartY = (finalY > 250) ? 20 : finalY + 15;

    doc.setFontSize(12);
    doc.setTextColor(0, 0, 0);
    doc.setFont("helvetica", "bold");
    doc.text("3. Analyse par Parcours Éducatifs", 14, parcoursStartY);

    const parcoursBody = [];
    const parcoursList = [...new Set(students.map(s => s.parcours || "Général"))].sort();
    parcoursList.forEach(p => {
        parcoursBody.push([p, ...Object.values(calculateGradeStats(students.filter(s => (s.parcours || "Général") === p)))]);
    });

    doc.autoTable({
        startY: parcoursStartY + 4,
        head: [['Parcours', 'Min', 'Max', 'Moyenne / 20', 'Effectif']],
        body: parcoursBody.map(row => [row[0], row[1], row[2], row[3], row[4]]),
        ...tableConfig
    });

    // --- 5. Formatage du Nom de Fichier et Sauvegarde ---
    const safeName = schoolName.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
    doc.save(`Statistiques_Oral_${safeName}_${sessionYear}.pdf`);
};

/**
 * @why Génère un document officiel listant la composition des jurys et leurs salles.
 * Version corrigée : Récupère la salle directement depuis les données des professeurs (t.salle).
 */
window.exportOralJurysPDF = function() {
    // 1. Vérifications de sécurité
    if (typeof window.jspdf === 'undefined') return alert("⚠️ La librairie jsPDF n'est pas chargée.");
    if (!DB.oralConfig || !DB.oralConfig.teachers || DB.oralConfig.teachers.length === 0) {
        return alert("⚠️ Aucun enseignant n'est configuré pour l'oral.");
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF('p', 'mm', 'a4');
    const primaryColor = [44, 62, 80];

    let startYOffset = 22;

    // 2. En-tête Institutionnel
    if (DB.config.logo) {
        try {
            const imgProps = doc.getImageProperties(DB.config.logo);
            const ratio = Math.min(30 / imgProps.width, 25 / imgProps.height);
            doc.addImage(DB.config.logo, 'PNG', 14, 10, imgProps.width * ratio, imgProps.height * ratio, undefined, 'FAST');
            startYOffset = 45;
        } catch (e) { console.error("Erreur logo:", e); }
    }

    doc.setFontSize(18);
    doc.setTextColor(...primaryColor);
    doc.setFont("helvetica", "bold");
    doc.text("Composition des Jurys - Épreuve Orale", 105, startYOffset, { align: 'center' });

    const sessionYear = DB.config.year || new Date().getFullYear();
    const schoolName = DB.config.schoolName || "Établissement";
    doc.setFontSize(11);
    doc.setTextColor(100);
    doc.setFont("helvetica", "normal");
    doc.text(`Session ${sessionYear} - ${schoolName}`, 105, startYOffset + 8, { align: 'center' });

    // 3. Agrégation des données
    const juriesSet = new Set(
        DB.oralConfig.teachers
            .filter(t => t.jury && t.jury !== "")
            .map(t => t.jury)
    );

    const juriesList = [...juriesSet].sort((a,b) => a.localeCompare(b, undefined, {numeric: true}));

    if (juriesList.length === 0) {
        return alert("⚠️ Aucun jury n'a encore été constitué.");
    }

    const tableBody = juriesList.map(juryId => {
        // Récupération des membres du jury
        const members = DB.oralConfig.teachers.filter(t => t.jury == juryId);
        const membersFormatted = members.map(t => `• ${t.nom.toUpperCase()} ${t.prenom || ""}`).join('\n');

        // CORRECTIF : Recherche de la salle sur les membres du jury (prioritaire)
        let roomDisplay = "Non assignée";

        // On cherche le premier prof du jury qui a une salle saisie
        const teacherWithRoom = members.find(t => t.salle && String(t.salle).trim() !== "");

        if (teacherWithRoom) {
            roomDisplay = teacherWithRoom.salle;
        } else if (DB.oralConfig.rooms && Array.isArray(DB.oralConfig.rooms)) {
            // Fallback : recherche dans le tableau rooms si non trouvé sur le prof
            const room = DB.oralConfig.rooms.find(r => r.jury == juryId);
            if (room) {
                roomDisplay = room.nom || room.name || room.libelle || `Salle ${room.id}`;
            }
        }

        return [
            `Jury ${juryId}`,
            roomDisplay,
            membersFormatted
        ];
    });

    // 4. Génération de la grille PDF
    doc.autoTable({
        startY: startYOffset + 18,
        head: [['Jury', 'Salle', 'Membres du Jury']],
        body: tableBody,
        theme: 'grid',
        headStyles: { fillColor: primaryColor, halign: 'center', fontSize: 11 },
        styles: { fontSize: 10, cellPadding: 5, valign: 'middle' },
        columnStyles: {
            0: { cellWidth: 30, halign: 'center', fontStyle: 'bold', textColor: primaryColor },
            1: { cellWidth: 50, halign: 'center', fontStyle: 'bold' },
            2: { cellWidth: 'auto' }
        }
    });

    // 5. Sauvegarde
    const safeName = schoolName.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
    doc.save(`Composition_Jurys_Oral_${safeName}_${sessionYear}.pdf`);
};
