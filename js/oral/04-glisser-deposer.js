// === Oral DNB V2 — 04-glisser-deposer ===
// (découpage de l’ancien js/oral_dnb.js, ordre de chargement significatif)
// --- LOGIQUE DRAG & DROP ORAL ---
function handleOralDragOver(e) {
    e.preventDefault();
    e.currentTarget.style.backgroundColor = "#dcebe4"; // Feedback visuel vert
}

function handleOralDragLeave(e) {
    e.currentTarget.style.backgroundColor = ""; // Reset
}

/**
 * @why Génère le planning PDF de l'épreuve orale au format paysage.
 * Une page par jury avec les créneaux listés verticalement, incluant des zones pour l'émargement et les notes.
 */
window.exportOralPlannings = function() {
    // 1. Sécurité : Vérifier que la répartition existe
    if (!DB.oralConfig || !DB.oralConfig.distribution || Object.keys(DB.oralConfig.distribution).length === 0) {
        alert("⚠️ Aucune répartition à imprimer. Veuillez d'abord lancer l'assistant de répartition.");
        return;
    }

    // 2. Initialisation du document PDF en format Paysage ('l' = landscape)
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF('l', 'mm', 'a4');
    let pageCount = 0;

    // Récupération des infos générales de l'examen
    const dateExamen = DB.oralConfig.general.date ? new Date(DB.oralConfig.general.date).toLocaleDateString('fr-FR') : "Date non définie";
    const nomExamen = DB.oralConfig.general.name || "Épreuve Orale";

    // 3. Boucle de génération : Une page par Jury
    Object.keys(DB.oralConfig.distribution).forEach(juryName => {
        const slots = DB.oralConfig.distribution[juryName];
        if (!slots || slots.length === 0) return;

        // Saut de page si ce n'est pas le premier jury
        if (pageCount > 0) doc.addPage();
        pageCount++;

        // --- A. EN-TÊTE COMMUN ---
        // Jury de classe : président PP + second membre qui change ; jury complémentaire : membres fixes.
        const modeClasse = typeof oralModeClasse === 'function' && oralModeClasse() && !jppEstComplementaire(juryName);
        const juryTeachers = DB.oralConfig.teachers.filter(t => t.jury === juryName).map(t => t.nom).join(', ');
        const libelleJury = /^jury\b/i.test(String(juryName)) ? juryName : 'Jury ' + juryName;
        const yTitre = PDF_CHARTE.enTete(doc, {
            titre: `${nomExamen} - Planning du ${libelleJury}`, compact: true, y: 8,
            sousTitre: modeClasse
                ? `Date prévue : ${dateExamen} · Président : ${juryTeachers || "à désigner"} (professeur principal) · second membre selon l'heure`
                : `Date prévue : ${dateExamen} · Membres du jury : ${juryTeachers || "non définis"}`
        });

        // --- B. PRÉPARATION DES DONNÉES DU TABLEAU ---
        const tableBody = [];

        slots.forEach(slot => {
            const timeStr = `${slot.startTime} - ${slot.endTime}`;

            // Formatage des élèves (Retour à la ligne si groupe)
            const studentsStr = slot.students.map(s => `${s.nom.toUpperCase()} ${s.prenom}`).join('\n');

            // Dédoublonnage des classes (ex: si 2 élèves de 3A, on affiche juste "3A")
            const classesStr = [...new Set(slot.students.map(s => s.classe))].join(', ');

            // Un jury par classe : la colonne « Type » montre le second membre présent à cette heure.
            const typeStr = modeClasse ? (getSecondMembreOral(juryName, slot.startTime) || 'À pourvoir') : (slot.type === 'group' ? 'Groupe' : 'Indiv.');

            // Formatage du thème et de la langue (ex: "EPI \n Anglais")
            let detailsStr = slot.theme;
            if (slot.langue) detailsStr += `\n(Langue: ${slot.langue})`;

            tableBody.push([
                timeStr,
                studentsStr,
                classesStr,
                typeStr,
                detailsStr,
                "", // Espace pour l'émargement manuel
                ""  // Espace pour la notation manuelle
            ]);
        });

        // --- C. GÉNÉRATION DU TABLEAU ---
        doc.autoTable({
            startY: yTitre,
            head: [['Horaire', 'Candidat(s)', 'Classe', modeClasse ? '2e membre du jury' : 'Type', 'Parcours / Thème', 'Émargement', 'Note / Appréciation']],
            body: tableBody,
            theme: 'grid',
            headStyles: { fillColor: [52, 73, 94], halign: 'center', valign: 'middle' }, // Bleu foncé élégant
            styles: { fontSize: 10, cellPadding: 4, valign: 'middle' },
            columnStyles: modeClasse ? {
                0: { halign: 'center', fontStyle: 'bold', cellWidth: 32 },
                1: { cellWidth: 48 },
                2: { halign: 'center', cellWidth: 20 },
                3: { cellWidth: 36, fontSize: 9 }, // Second membre
                4: { cellWidth: 34 },
                5: { cellWidth: 45 },
                6: { cellWidth: 54 }
            } : {
                0: { halign: 'center', fontStyle: 'bold', cellWidth: 32 }, // Horaire
                1: { cellWidth: 55 }, // Candidat(s)
                2: { halign: 'center', cellWidth: 20 }, // Classe
                3: { halign: 'center', cellWidth: 20 }, // Type
                4: { cellWidth: 40 }, // Parcours
                5: { cellWidth: 45 }, // Émargement (largeur vide)
                6: { cellWidth: 55 }  // Note/Appréciation (largeur vide)
            },
            margin: { bottom: 14 } // pied de page commun ajouté à l'enregistrement
        });
    });

    // 4. Téléchargement du fichier
    if (pageCount === 0) {
        alert("⚠️ Un problème est survenu : les jurys semblent vides.");
        return;
    }

    // Nom du fichier nettoyé des espaces
    const fileName = `Planning_Oral_${nomExamen.replace(/\s+/g, '_')}.pdf`;
    doc.save(fileName);
};

/**
 * @why Vide la répartition actuelle de l'épreuve orale en mémoire.
 * Demande une confirmation explicite pour prévenir les pertes accidentelles de travail.
 * L'action se fait uniquement en mémoire (pas d'écriture disque forcée).
 */
window.clearOralDistribution = function() {
    // 1. Contrôle : Y a-t-il réellement des données à effacer ?
    if (!DB.oralConfig || !DB.oralConfig.distribution || Object.keys(DB.oralConfig.distribution).length === 0) {
        alert("ℹ️ Il n'y a aucune répartition à effacer pour le moment.");
        return;
    }

    // 2. Fenêtre de confirmation (Sécurité anti-misclick)
    const messageConfirmation = "⚠️ Attention : Voulez-vous vraiment effacer toute la répartition de l'oral ?\n\nTous les créneaux générés seront supprimés. Cette action est irréversible en mémoire.";

    showConfirm(messageConfirmation, () => {

        // 3. Purge des données (On réinitialise le tiroir de l'oral à un objet vide)
        DB.oralConfig.distribution = {};

        // 4. Rafraîchissement de l'interface graphique (DOM)
        if (typeof renderOralVisualDistribution === 'function') {
            renderOralVisualDistribution();
        }

        // Feedback utilisateur
        console.log("🧹 La répartition de l'oral a été réinitialisée avec succès.");
    });
};

/**
 * @why Moteur de rendu principal de la page. Construit le DOM basé sur l'état de DB.oralConfig.grille.
 * Vérifie l'intégrité des totaux à chaque rendu.
 */
function renderOralGrilleConfig() {
    // L'initialisation est garantie par setupOralDatabase(), on peut lire en sécurité
    const grille = DB.oralConfig.grille;

    // Fonction Helper pour dessiner les critères d'un bloc
    const renderBloc = (typeId, typeData) => {
        const container = document.getElementById(`container-criteres-${typeId}`);
        if (!container) return; // Sécurité si le DOM n'est pas encore prêt

        container.innerHTML = "";
        let currentTotal = 0;

        typeData.criteres.forEach((critere, index) => {
            currentTotal += parseFloat(critere.maxPts || 0);

            // Construction dynamique des inputs pour les niveaux de compétence
            let niveauxHtml = "";
            critere.niveaux.forEach((pts, lvlIndex) => {
                niveauxHtml += `
                    <div style="display:flex; flex-direction:column; align-items:center; flex:1;">
                        <label style="font-size:0.75rem; color:#555c5f;">Niv. ${lvlIndex + 1} (pts)</label>
                        <input type="number" step="0.5" min="0" value="${pts}" class="form-control" style="width:100%; text-align:center;"
                               onchange="updateOralCriterionLvl('${typeId}', ${index}, ${lvlIndex}, this.value)">
                    </div>
                `;
            });

            // Carte du critère
            const critDiv = document.createElement("div");
            critDiv.style.cssText = "background:white; border:1px solid #d5d9f3; padding:15px; border-radius:6px; box-shadow:0 2px 4px rgba(0,0,0,0.02);";
            critDiv.innerHTML = `
                <div style="display:flex; justify-content:space-between; gap:15px; margin-bottom:10px;">
                    <div style="flex:2;">
                        <label style="font-size:0.85rem; font-weight:bold;">Nom du critère</label>
                        <input type="text" class="form-control" value="${escapeHTML(critere.label)}" placeholder="Ex: Clarté de la voix..."
                               onchange="updateOralCriterion('${typeId}', ${index}, 'label', this.value)">
                    </div>
                    <div style="flex:1;">
                        <label style="font-size:0.85rem; font-weight:bold;">Échelle (Niveaux)</label>
                        <select class="form-control" onchange="changeOralCriterionScale('${typeId}', ${index}, this.value)">
                            ${[2,3,4,5,6].map(n => `<option value="${n}" ${critere.niveaux.length === n ? 'selected' : ''}>${n} niveaux</option>`).join('')}
                        </select>
                    </div>
                    <div style="display:flex; align-items:flex-end;">
                        <button class="btn btn-danger btn-sm" onclick="removeOralCriterion('${typeId}', ${index})" title="Supprimer ce critère" aria-label="Supprimer le critère ${escapeHTML(critere.label || '')}">🗑️</button>
                    </div>
                </div>
                <div style="display:flex; gap:10px; background:#f7f8ff; padding:10px; border-radius:4px; border:1px dashed #c3c8ec;">
                    ${niveauxHtml}
                </div>
            `;
            container.appendChild(critDiv);
        });

        // Validation visuelle du total (RGAA : aria-live est géré côté HTML)
        const totalSpan = document.getElementById(`total-${typeId}`);
        if (totalSpan) {
            totalSpan.innerText = `${currentTotal} / ${typeData.maxPoints} pts`;

            if (currentTotal === typeData.maxPoints) {
                totalSpan.style.backgroundColor = "#dcebe4";
                totalSpan.style.color = "#1f4a3a";
                totalSpan.style.border = "1px solid #c3e6cb";
            } else {
                totalSpan.style.backgroundColor = "#f3ddd3";
                totalSpan.style.color = "#5c2e1c";
                totalSpan.style.border = "1px solid #f5c6cb";
            }
        }
    };

    renderBloc("prestation", grille.prestation);
    renderBloc("contenu", grille.contenu);

    // Configuration Bonus
    const bonusCheckbox = document.getElementById("bonus-enabled");
    if (bonusCheckbox) {
        bonusCheckbox.checked = grille.bonus.enabled;
    }

    const bonusContainer = document.getElementById("container-bonus-config");
    if (bonusContainer) {
        bonusContainer.style.display = grille.bonus.enabled ? "block" : "none";

        if (grille.bonus.enabled) {
            document.getElementById("bonus-max-pts").value = grille.bonus.maxPoints;
            document.getElementById("bonus-nb-niveaux").value = grille.bonus.niveaux.length;

            const bonusLvlContainer = document.getElementById("bonus-niveaux-inputs");
            if (bonusLvlContainer) {
                bonusLvlContainer.innerHTML = grille.bonus.niveaux.map((pts, idx) => `
                    <div style="flex:1; text-align:center;">
                        <label style="font-size:0.8rem;">Niveau ${idx+1} (pts)</label>
                        <input type="number" step="0.5" value="${pts}" class="form-control" style="text-align:center;" onchange="updateBonusLvl(${idx}, this.value)">
                    </div>
                `).join('');
            }
        }
    }
}

/**
 * @why Ajoute un nouveau critère vierge dans un bloc (prestation ou contenu).
 */
window.addOralCriterion = function(typeId) {
    DB.oralConfig.grille[typeId].criteres.push({
        label: "",
        maxPts: 0,
        niveaux: [0, 0, 0, 0] // Par défaut : 4 niveaux vierges
    });
    renderOralGrilleConfig();
};

window.removeOralCriterion = function(typeId, index) {
    showConfirm("Supprimer ce critère ?", () => {
        DB.oralConfig.grille[typeId].criteres.splice(index, 1);
        renderOralGrilleConfig();
    });
};

window.updateOralCriterion = function(typeId, index, field, value) {
    DB.oralConfig.grille[typeId].criteres[index][field] = value;
};

/**
 * @why Met à jour le nombre de niveaux d'un critère (ajoute des 0 ou tronque le tableau).
 */
window.changeOralCriterionScale = function(typeId, index, newScale) {
    const nb = parseInt(newScale);
    let niveaux = DB.oralConfig.grille[typeId].criteres[index].niveaux;

    if (nb > niveaux.length) {
        while(niveaux.length < nb) niveaux.push(0);
    } else if (nb < niveaux.length) {
        niveaux = niveaux.slice(0, nb);
    }

    DB.oralConfig.grille[typeId].criteres[index].niveaux = niveaux;
    // On recalcule le point max basé sur le dernier niveau
    DB.oralConfig.grille[typeId].criteres[index].maxPts = Math.max(...niveaux);
    renderOralGrilleConfig();
};

/**
 * @why Met à jour la valeur en point d'un niveau spécifique et recalcule le max du critère.
 */
window.updateOralCriterionLvl = function(typeId, critIndex, lvlIndex, value) {
    const valNum = parseFloat(value) || 0;
    const critere = DB.oralConfig.grille[typeId].criteres[critIndex];
    critere.niveaux[lvlIndex] = valNum;

    // Le max du critère est la valeur la plus haute de son échelle
    critere.maxPts = Math.max(...critere.niveaux);
    renderOralGrilleConfig();
};
