// === Oral DNB V2 — 10-imports-utilitaires ===
// (découpage de l’ancien js/oral_dnb.js, ordre de chargement significatif)
// ============================================================================
// 🛠️ 1. UTILITAIRE CORE : GÉNÉRATEUR D'ID UNIVERSEL (À ajouter au début du script)
// ============================================================================

/**
 * @description Génère un UUID v4 de manière universelle (Standard + Polyfill hors ligne).
 * @why En EPLE, le fichier HTML est souvent ouvert en local (protocole file://).
 * L'API native crypto.randomUUID() crashe hors HTTPS. Ce polyfill garantit
 * un fonctionnement ininterrompu, sans serveur web.
 * @returns {string} Identifiant unique sécurisé.
 */
function generateSecureID() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
        return crypto.randomUUID();
    }
    // Polyfill Vanilla JS (génération mathématique formatée UUID v4)
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
        var r = Math.random() * 16 | 0,
            v = c == 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
}

// ============================================================================
// 🛠️ 2. FONCTION DE RÉPARATION DE BACKUP (À remplacer, vers la ligne 140)
// ============================================================================

function sanitizeBackupIDs() {
    if (!DB.students || DB.students.length === 0) return;

    const seenIds = new Set();
    const idChanges = {};

    DB.students.forEach(student => {
        if (!student.id || seenIds.has(student.id)) {
            const oldId = student.id;
            const newId = generateSecureID(); // Appel sécurisé hors ligne
            student.id = newId;
            idChanges[`${oldId}_${student.nom}_${student.prenom}`] = newId;
        }
        seenIds.add(student.id);
    });

    if (DB.corrections && DB.corrections.lots) {
        Object.keys(DB.corrections.lots).forEach(subject => {
            DB.corrections.lots[subject].forEach(lot => {
                if (lot.copies) {
                    lot.copies.forEach(copy => {
                        const changeKey = `${copy.id}_${copy.nom}_${copy.prenom}`;
                        if (idChanges[changeKey]) copy.id = idChanges[changeKey];
                    });
                }
            });
        });
    }
}

// ============================================================================
// 🛠️ 3. MODULE ÉLÈVES - Création et Import (À remplacer, vers la ligne 475 et 1500)
// ============================================================================

/**
 * @description Création manuelle d'un élève.
 * @why Standardisation de l'ID à la création pour assurer l'intégrité du module Corrections.
 */
function saveNewStudent() {
    const n = document.getElementById('modStNom').value;
    const p = document.getElementById('modStPrenom').value;

    if(n && p){
        DB.students.push({
            id: generateSecureID(), // Appel de l'utilitaire universel
            nom: String(n).toUpperCase().trim(),
            prenom: String(p).trim(),
            classe: document.getElementById('modStClasse').value,
            sexe: document.getElementById('modStSexe').value,
            tt: document.getElementById('modStTT').checked
        });
        renderStudents();
        closeStudentModal();
    } else {
        alert("⚠️ Les champs Nom et Prénom sont obligatoires.");
    }
}

/**
 * @description Moteur d'importation des élèves via Excel.
 */
function executeStudentImport(data, mapping, isStrictReplace, dejaConfirme) {
    // Mode Remplacement : confirmation dans une fenêtre ; Annuler n'importe rien
    if (isStrictReplace && !dejaConfirme) {
        return showConfirm("Remplacer tous les élèves ?\nLe mode Remplacement efface tous les élèves existants avant l'import.",
            () => executeStudentImport(data, mapping, isStrictReplace, true));
    }
    let count = 0;
    if (isStrictReplace) DB.students = [];

    data.forEach(row => {
        const nom = mapping.nom ? row[mapping.nom] : null;
        if (nom) {
            const newS = {
                id: generateSecureID(), // Appel de l'utilitaire universel
                nom: String(nom).toUpperCase().trim(),
                prenom: mapping.prenom && row[mapping.prenom] ? String(row[mapping.prenom]).trim() : "",
                classe: mapping.classe && row[mapping.classe] ? String(row[mapping.classe]).trim() : "Non Classé",
                sexe: "M",
                mef: mapping.mef && row[mapping.mef] ? String(row[mapping.mef]).trim() : "",
                anonymat: mapping.anonymat && row[mapping.anonymat] ? String(row[mapping.anonymat]).trim() : "",
                tt: false,
                grades: {}
            };

            if (mapping.sexe && row[mapping.sexe]) {
                const val = String(row[mapping.sexe]).toLowerCase();
                if (val.includes('f') || val === '2' || val === 'mlle' || val === 'mme') newS.sexe = "F";
            }

            const existingIdx = DB.students.findIndex(s => s.nom === newS.nom && s.prenom === newS.prenom);
            if (existingIdx >= 0) {
                DB.students[existingIdx].classe = newS.classe;
                DB.students[existingIdx].mef = newS.mef;
                if(newS.anonymat) DB.students[existingIdx].anonymat = newS.anonymat;
            } else {
                DB.students.push(newS);
                count++;
            }
        }
    });

    renderStudents();
    alert(`Terminé ! ${count} nouveaux élèves ajoutés (et les existants mis à jour).`);
}

// ============================================================================
// 🛠️ 4. MODULE PROFS - Création et Import (À remplacer, vers la ligne 491 et 1545)
// ============================================================================

/**
 * @description Création manuelle d'un enseignant.
 * @why Code réécrit sur plusieurs lignes (Clean Code) pour y insérer la génération d'ID manquante.
 */
function saveNewTeacher() {
    const n = document.getElementById('modTeaNom').value;
    if(n) {
        DB.teachers.push({
            id: generateSecureID(), // Harmonisation totale de la BDD
            civ: document.getElementById('modTeaCiv').value,
            nom: String(n).toUpperCase().trim(),
            prenom: document.getElementById('modTeaPrenom').value.trim(),
            matiere: document.getElementById('modTeaMatiere').value.trim(),
            noHSE: false // Assure l'intégrité de la propriété
        });
        renderTeachers();
        closeTeacherModal();
    } else {
        alert("⚠️ Le nom du professeur est obligatoire.");
    }
}

/**
 * @description Moteur d'importation des professeurs via Excel.
 */
function executeTeacherImport(data, mapping, isStrictReplace) {
    let count = 0;
    if (isStrictReplace) DB.teachers = [];

    // 1. On rajoute 'index' ici pour récupérer le numéro de la ligne en cours
    data.forEach((row, index) => {
        const nom = mapping.nom ? row[mapping.nom] : null;
        if(nom) {
            const newT = {
                // 2. On greffe l'index à la fin de ton ID sécurisé pour forcer l'unicité
                id: generateSecureID() + "-" + index,
                nom: String(nom).toUpperCase().trim(),
                prenom: mapping.prenom && row[mapping.prenom] ? String(row[mapping.prenom]).trim() : "",
                civ: "M.",
                matiere: mapping.matiere && row[mapping.matiere] ? String(row[mapping.matiere]).trim() : "Divers",
                noHSE: false
            };

            if(mapping.civ && row[mapping.civ]) {
                const c = String(row[mapping.civ]).toLowerCase();
                if(c.includes('mme') || c.includes('f')) newT.civ = "Mme";
            }

            const existing = DB.teachers.find(t => t.nom === newT.nom);
            if(!existing) {
                DB.teachers.push(newT);
                count++;
            }
        }
    });

    renderTeachers();
    alert(`Terminé ! ${count} professeurs ajoutés.`);
}

/**
 * @why Permet de retrouver instantanément un élève dans la répartition visuelle de l'Oral
 * Affiche un bandeau informatif (Jury + Heures) et met en surbrillance la carte de l'élève.
 */
window.findStudentInOralDistrib = function(searchTerm) {
    const resultBox = document.getElementById('oral-search-result');
    const search = searchTerm.toLowerCase().trim();

    // Si la recherche est vide, on cache le bandeau et on retire les surlignages
    if (!search) {
        resultBox.style.display = 'none';
        document.querySelectorAll('#oral-visual-distrib .dd-student').forEach(el => {
            el.style.boxShadow = 'none';
            el.style.transform = 'none';
            el.style.border = '1px solid #d5d9f3';
        });
        return;
    }

    let foundHtml = "";

    // 1. On fouille dans la base de données pour générer le message du bandeau
    if (DB.oralConfig && DB.oralConfig.distribution) {
        for (const [juryName, passages] of Object.entries(DB.oralConfig.distribution)) {
            passages.forEach(passage => {
                passage.students.forEach(s => {
                    const fullName = `${s.nom} ${s.prenom}`.toLowerCase();
                    if (fullName.includes(search)) {
                        foundHtml += `
                        <div style="margin-bottom: 8px; padding-bottom: 8px; border-bottom: 1px dashed #d5d9f3;">
                            🎓 <strong>${escapeHTML(s.nom.toUpperCase())} ${escapeHTML(s.prenom)}</strong>
                            est assigné(e) au jury N° <strong style="color: #161541;">${escapeHTML(juryName)}</strong>
                            <span style="color:#7d6224; font-weight:bold; margin-left: 10px;">
                                ⏱️ Passage : ${passage.startTime} - ${passage.endTime}
                            </span>
                        </div>`;
                    }
                });
            });
        }
    }

    // Affichage du bandeau selon le résultat
    if (foundHtml === "") {
        resultBox.style.display = 'block';
        resultBox.style.background = '#fbf3ef';
        resultBox.style.borderColor = '#9a4a2e';
        resultBox.innerHTML = `❌ Aucun élève trouvé avec "<b>${searchTerm}</b>" dans la répartition actuelle.`;
    } else {
        resultBox.style.display = 'block';
        resultBox.style.background = '#e8f4fd';
        resultBox.style.borderColor = '#161541';
        resultBox.innerHTML = `✅ <strong>Résultat(s) de la recherche :</strong><br><br>${foundHtml}`;
    }

    // 2. Surlignage visuel directement dans les colonnes Drag & Drop
    document.querySelectorAll('#oral-visual-distrib .dd-student').forEach(el => {
        // On vérifie le texte de l'élément visuel
        if (el.innerText.toLowerCase().includes(search)) {
            el.style.boxShadow = '0 0 0 3px #7d6224'; // Épaisse bordure jaune
            el.style.border = 'none';
            el.style.transform = 'scale(1.03)'; // Léger zoom
            el.style.transition = 'all 0.2s ease';

            // Fait défiler la page pour que l'élève soit visible (optionnel mais pratique)
            el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        } else {
            // On remet normal ceux qui ne correspondent pas
            el.style.boxShadow = 'none';
            el.style.border = '1px solid #d5d9f3';
            el.style.transform = 'none';
        }
    });
};
/**
 * @why Synchronise la répartition avec les nouvelles données des élèves
 * (Changement de parcours, langue, etc. APRES avoir fait la répartition)
 */
window.syncOralDistributionData = function() {
    if (!DB.oralConfig || !DB.oralConfig.distribution) return;

    Object.values(DB.oralConfig.distribution).forEach(passages => {
        passages.forEach(passage => {
            if (passage.students && passage.students.length > 0) {
                // On prend l'ID du premier élève du passage (valable même pour les groupes)
                const refId = passage.students[0].id;
                const liveStudent = DB.oralConfig.students.find(s => s.id === refId);

                if (liveStudent) {
                    // 1. On met à jour les informations du créneau (affichées sur la carte)
                    passage.theme = liveStudent.parcours || "-";
                    passage.langue = liveStudent.langue ? liveStudent.langue.trim().toUpperCase() : null;

                    // 2. On rafraîchit la référence complète de l'élève à l'intérieur
                    passage.students = passage.students.map(ds => {
                        return DB.oralConfig.students.find(s => s.id === ds.id) || ds;
                    });
                }
            }
        });
    });

    // 3. Rafraîchit visuellement les colonnes du drag & drop si l'onglet est ouvert
    if (typeof renderOralVisualDistribution === 'function') {
        renderOralVisualDistribution();
    }
};
/**
 * @why Récupère la salle associée à un jury en regardant la salle attribuée aux professeurs de ce jury.
 * (Si deux professeurs d'un même jury ont des salles différentes par erreur, on prend la première trouvée).
 */
window.getJuryRoomName = function(juryId) {
    // Sécurité : on vérifie que la base des professeurs existe
    if (!DB.oralConfig || !DB.oralConfig.teachers) {
        return "Non assignée";
    }

    // 1. On cherche tous les professeurs affectés à ce jury précis
    // (On utilise == au lieu de === au cas où l'un soit un texte "1" et l'autre un chiffre 1)
    const juryTeachers = DB.oralConfig.teachers.filter(t => t.jury == juryId);

    // 2. On cherche parmi eux le premier qui a une salle renseignée
    const teacherWithRoom = juryTeachers.find(t => t.salle && t.salle.trim() !== "");

    // 3. Si on en trouve un, on renvoie sa salle, sinon on renvoie "Non assignée"
    if (teacherWithRoom) {
        return teacherWithRoom.salle.trim();
    } else {
        return "Non assignée";
    }
};

/**
 * @why Génère un fichier Excel complet de la répartition orale.
 * Croise les données élèves, créneaux, jurys, salles et professeurs.
 */
window.exportOralDistributionExcel = function() {
    if (typeof XLSX === 'undefined') {
        return alert("⚠️ La librairie SheetJS (XLSX) n'est pas chargée.");
    }

    const dist = DB.oralConfig.distribution || {};
    const teachers = DB.oralConfig.teachers || [];
    const excelData = [];

    // 1. Pré-calculer les membres et les salles par jury pour gagner en performance
    const juryMap = {};
    teachers.forEach(t => {
        if (!t.jury) return;
        if (!juryMap[t.jury]) {
            juryMap[t.jury] = { members: [], room: "Non assignée" };
        }
        juryMap[t.jury].members.push(`${t.nom.toUpperCase()} ${t.prenom || ""}`);
        if (t.salle && t.salle.trim() !== "") {
            juryMap[t.jury].room = t.salle;
        }
    });

    // 2. Parcourir la distribution pour construire les lignes du tableau
    Object.entries(dist).forEach(([juryId, slots]) => {
        const infoJury = juryMap[juryId] || { members: [], room: "Non assignée" };
        const nomsProfs = infoJury.members.join(" / ");

        slots.forEach(slot => {
            slot.students.forEach(s => {
                excelData.push({
                    "Nom": s.nom.toUpperCase(),
                    "Prénom": s.prenom || "",
					"Classe": s.classe || "N/C",
                    "Sexe": s.sexe || "",
                    "Parcours": s.parcours || "Général",
                    "Option/Langue": s.langue || "",
                    "Jury": juryId,
                    "Salle": infoJury.room,
                    "Heure Début": slot.startTime,
                    "Heure Fin": slot.endTime || "",
                    "Membres du Jury": nomsProfs
                });
            });
        });
    });

    if (excelData.length === 0) {
        return alert("⚠️ Aucune donnée à exporter. Vérifiez la répartition.");
    }

    // 3. Création du classeur Excel
    const worksheet = XLSX.utils.json_to_sheet(excelData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Répartition Orale");

    // Ajustement automatique de la largeur des colonnes (optionnel mais recommandé)
    const wscols = [
        {wch: 10}, {wch: 20}, {wch: 20}, {wch: 5}, {wch: 25},
        {wch: 15}, {wch: 10}, {wch: 15}, {wch: 12}, {wch: 12}, {wch: 50}
    ];
    worksheet['!cols'] = wscols;

    // 4. Téléchargement du fichier
    const sessionYear = DB.config.year || new Date().getFullYear();
    const schoolName = DB.config.schoolName || "Export";
    const fileName = `Repartition_Oral_${schoolName}_${sessionYear}.xlsx`;

    XLSX.writeFile(workbook, fileName);
};

window.updateJuryTime = function(teacherId, field, value) {
    const teacher = DB.oralConfig.teachers.find(t => t.id == teacherId);
    if (teacher) {
        teacher[field] = value;
        // Optionnel : si c'est un binôme, on peut synchroniser l'autre membre du jury
        const binome = DB.oralConfig.teachers.find(t => t.jury === teacher.jury && t.id !== teacherId);
        if (binome) binome[field] = value;

        saveDB(); // Sauvegarde locale
    }
};
// ----------------------

/**
 * Restaure l'état visuel complet du menu Configuration de l'Oral.
 * Utilisée lors de la navigation vers sec-oral-config ou après un chargement de données.
 */
function refreshOralConfigUI() {
    if (!DB.oralConfig) return;

    // 1. Restauration des champs texte et date
    const fields = {
        'oral-name': DB.oralConfig.general?.name || "",
        'oral-date': DB.oralConfig.general?.date || "",
        'oral-start': DB.oralConfig.general?.start || "",
        'oral-end': DB.oralConfig.general?.end || ""
    };

    Object.entries(fields).forEach(([id, value]) => {
        const el = document.getElementById(id);
        if (el) el.value = value;
    });

    // 2. Déclenchement des fonctions de rendu pour les listes dynamiques
    if (typeof renderPauseList === 'function') renderPauseList();
    if (typeof renderLanguageList === 'function') renderLanguageList();
    if (typeof renderThemesGrid === 'function') renderThemesGrid();

    console.log("Interface de configuration orale synchronisée.");
}
