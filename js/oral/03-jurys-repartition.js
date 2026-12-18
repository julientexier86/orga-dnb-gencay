// === Oral DNB V2 — 03-jurys-repartition ===
// (découpage de l’ancien js/oral_dnb.js, ordre de chargement significatif)
// ==========================================
// --- GESTION DES PROFESSEURS / JURYS ---
// ==========================================

/**
 * @why Ouvre la modal et génère la liste des profs depuis la DB principale
 * INCLUT UN PATCH DE RÉTROCOMPATIBILITÉ pour réparer les anciens IDs en double.
 */
function openTeacherImportModal() {
    if (!DB.teachers || DB.teachers.length === 0) {
        return alert("Aucun professeur trouvé dans la base principale.");
    }

    // --- DÉBUT DU PATCH DE RÉTROCOMPATIBILITÉ ---
    // 1. On vérifie s'il y a des doublons d'ID dans la base générale
    const seenIds = new Set();
    let hasDuplicateIds = false;

    DB.teachers.forEach(t => {
        if (seenIds.has(t.id)) {
            hasDuplicateIds = true;
        }
        seenIds.add(t.id);
    });

    // 2. Si on a détecté des clones, on répare toute la base silencieusement
    if (hasDuplicateIds) {
        console.log("🛠️ Réparation des IDs professeurs (Rétrocompatibilité)...");
        DB.teachers.forEach((t, index) => {
            // On recrée un ID unique pour chacun
            t.id = "FIX-" + Date.now() + "-" + index;
        });

        // On déclenche une sauvegarde automatique pour acter la réparation
        if (typeof autoSave === 'function') autoSave();
    }
    // --- FIN DU PATCH ---

    const listDiv = document.getElementById('import-teachers-list');
    listDiv.innerHTML = '';
    document.getElementById('chk-all-teachers').checked = false;

    const sortedProfs = [...DB.teachers].sort((a, b) => a.nom.localeCompare(b.nom));

    sortedProfs.forEach(p => {
        const isAlreadyIn = window.oralConfig.teachers.some(ot => ot.id === p.id);

        // Création de la ligne en mode Grille pour un alignement parfait
        const row = document.createElement('div');
        row.style.cssText = `
            display: grid;
            grid-template-columns: 50px 250px 1fr;
            align-items: center;
            padding: 12px 15px;
            border-bottom: 1px solid #d5d9f3;
            cursor: pointer;
            transition: background 0.1s;
        `;

        // Effet de survol
        row.onmouseenter = () => row.style.background = "#f8fbff";
        row.onmouseleave = () => row.style.background = "transparent";

        // Cliquer sur la ligne coche la case
        row.onclick = (e) => {
            if(e.target.type !== 'checkbox') {
                const chk = row.querySelector('input');
                chk.checked = !chk.checked;
            }
        };

        // Note : J'ai ajouté "p.matiere || p.matieres" pour gérer les deux orthographes selon l'import
        row.innerHTML = `
            <div><input type="checkbox" class="chk-import-prof" value="${p.id}" ${isAlreadyIn ? 'checked' : ''} style="width:18px; height:18px; cursor:pointer;"></div>
            <div style="font-weight: 600; color: #161541;">${escapeHTML(p.nom.toUpperCase())} <span style="font-weight: 400;">${escapeHTML(p.prenom)}</span></div>
            <div style="color: #656d70; font-size: 0.9em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${escapeHTML(p.matiere || p.matieres || '')}">
                ${(p.matiere || p.matieres) ? escapeHTML(p.matiere || p.matieres) : '<i style="color:#c3c8ec">Non renseigné</i>'}
            </div>
        `;
        listDiv.appendChild(row);
    });

    document.getElementById('modal-import-teachers').style.display = 'flex';
}

function toggleAllTeachers(isChecked) {
    const checkboxes = document.querySelectorAll('.chk-import-prof');
    checkboxes.forEach(chk => chk.checked = isChecked);
}

/**
 * @why Récupère les cases cochées et met à jour la base de l'oral selon le choix de l'utilisateur.
 * Injecte automatiquement les horaires par défaut de la configuration générale.
 */
function importTeachersToOral(mode) {
    const checkboxes = document.querySelectorAll('.chk-import-prof');

    // On liste les IDs de tous les profs cochés
    const selectedIds = Array.from(checkboxes).filter(chk => chk.checked).map(chk => chk.value);

    if (selectedIds.length === 0 && mode === 'append') {
        alert("Veuillez sélectionner au moins un professeur pour compléter la liste.");
        return;
    }

    // Si on choisit "Remplacer", on met une sécurité supplémentaire
    const poursuivre = () => {
        if (mode === 'overwrite') window.oralConfig.teachers = [];

        // --- RÉCUPÉRATION DES HORAIRES PAR DÉFAUT ---
        const defaultStart = (window.oralConfig.general && window.oralConfig.general.start) || "08:00";
        const defaultEnd = (window.oralConfig.general && window.oralConfig.general.end) || "17:00";

        // On parcourt les IDs sélectionnés pour les ajouter
        selectedIds.forEach(id => {
            const profDb = DB.teachers.find(p => String(p.id) === String(id));

            if (profDb) {
                const exists = window.oralConfig.teachers.find(ot => String(ot.id) === String(id));

                if (!exists) {
                    window.oralConfig.teachers.push({
                        id: profDb.id,
                        civ: profDb.civ || "M.",
                        nom: profDb.nom || "",
                        prenom: profDb.prenom || "",
                        matiere: profDb.matieres || profDb.matiere || "N/C", // Harmonisé
                        startTime: defaultStart, // Heure de début par défaut
                        endTime: defaultEnd,     // Heure de fin par défaut
                        langue: "",
                        jury: "",
                        salle: ""
                    });
                }
            } else {
                console.warn("Professeur introuvable dans DB.teachers avec l'ID :", id);
            }
        });

        // Fermeture de la modal
        document.getElementById('modal-import-teachers').style.display = 'none';

        // Mise à jour visuelle et sauvegarde
        if (typeof renderOralTeachersTable === 'function') {
            renderOralTeachersTable();
        }

        if (typeof autoSave === 'function') {
            autoSave();
        }

        alert(`${selectedIds.length} professeur(s) traité(s) avec les horaires : ${defaultStart} - ${defaultEnd}`);
    };
    // Si on choisit "Remplacer", on met une sécurité supplémentaire
    if (mode === 'overwrite') {
        showConfirm("Remplacer tous les professeurs des jurys ?\nLa liste actuelle du tableau des jurys sera effacée.", poursuivre);
    } else {
        poursuivre();
    }
}

/**
 * @why Rendu du tableau des professeurs avec alignement parfait,
 * menu déroulant pour les langues, champs éditables pour Jury/Salle,
 * et une NOUVELLE colonne pour la gestion des professeurs de réserve.
 */
function renderOralTeachersTable() {
    const body = document.getElementById('oral-teachers-body');
    const searchInput = document.getElementById('search-oral-teacher');
    const search = searchInput ? searchInput.value.toLowerCase() : "";
    if (!body) return;

    body.innerHTML = '';

    // Tri par numéro de jury
    const sortedTeachers = [...window.oralConfig.teachers].sort((a, b) => {
        return (a.jury || "").localeCompare(b.jury || "", undefined, {numeric: true});
    });

    // Récupération des langues pour le menu déroulant
    const availableLangs = window.oralConfig.languages || [];

    sortedTeachers.forEach(t => {
        if (t.nom.toLowerCase().includes(search) || (t.matiere && t.matiere.toLowerCase().includes(search))) {

            const tr = document.createElement('tr');
            tr.style.borderBottom = "1px solid #d5d9f3";
            // Ligne légèrement colorée si le prof est de réserve
            tr.style.backgroundColor = t.isReserve ? "#fff3e0" : "white";

            const startTime = t.startTime || (window.oralConfig.general && window.oralConfig.general.start) || "08:00";
            const endTime = t.endTime || (window.oralConfig.general && window.oralConfig.general.end) || "17:00";

            // Construction des options du menu langue
            let langOptions = `<option value="">Aucune</option>`;
            availableLangs.forEach(l => {
                langOptions += `<option value="${l}" ${t.langue === l ? 'selected' : ''}>${l}</option>`;
            });

            // Redistribution des largeurs pour atteindre 100% avec la nouvelle colonne
            tr.innerHTML = `
                <td style="padding: 12px; width: 18%;"><b>${escapeHTML(t.nom.toUpperCase())}</b> ${escapeHTML(t.prenom || "")}</td>

                <td style="padding: 12px; width: 14%; color: #656d70; font-size: 0.85em;">${escapeHTML(t.matiere || t.fonction || '-')}</td>

                <td style="padding: 12px; width: 20%;">
                    <div style="display: flex; align-items: center; gap: 4px; background: #f7f8ff; padding: 4px; border-radius: 4px; border: 1px solid #e3dfd3; width: fit-content;">
                        <input type="time" value="${startTime}"
                               onchange="updateJuryTime('${t.id}', 'startTime', this.value)"
                               style="border:none; background:transparent; font-size: 0.85em; width:70px;">
                        <span>-</span>
                        <input type="time" value="${endTime}"
                               onchange="updateJuryTime('${t.id}', 'endTime', this.value)"
                               style="border:none; background:transparent; font-size: 0.85em; width:70px;">
                    </div>
                </td>

                <td style="padding: 12px; width: 8%; text-align: center;">
                    <input type="checkbox"
                           ${t.isReserve ? 'checked' : ''}
                           onchange="updateTeacherReserve('${t.id}', this.checked)"
                           style="width: 18px; height: 18px; cursor: pointer; accent-color: #7d6224;"
                           title="Définir comme professeur de réserve">
                </td>

                <td style="padding: 12px; width: 12%;">
                    <select onchange="updateTeacherField('${t.id}', 'langue', this.value)"
                            ${t.isReserve ? 'disabled' : ''}
                            style="width: 100%; padding: 5px; border: 1px solid #d5d9f3; border-radius: 4px; font-size: 0.9em; ${t.isReserve ? 'background:#d5d9f3;' : ''}">
                        ${langOptions}
                    </select>
                </td>

                <td style="padding: 12px; width: 8%;">
                    <input type="text" value="${escapeHTML(t.jury || '')}"
                           onchange="updateTeacherField('${t.id}', 'jury', this.value)"
                           ${t.isReserve ? 'disabled' : ''}
                           style="width: 50px; padding: 5px; border: 1px solid #161541; border-radius: 4px; font-weight: bold; text-align: center; color: #161541; ${t.isReserve ? 'background:#d5d9f3; border-color:#c3c8ec;' : ''}">
                </td>

                <td style="padding: 12px; width: 8%;">
                    <input type="text" value="${escapeHTML(t.salle || '')}"
                           placeholder="Salle"
                           onchange="updateTeacherField('${t.id}', 'salle', this.value)"
                           ${t.isReserve ? 'disabled' : ''}
                           style="width: 70px; padding: 5px; border: 1px solid #d5d9f3; border-radius: 4px; ${t.isReserve ? 'background:#d5d9f3;' : ''}">
                </td>

                <td style="padding: 12px; width: 12%; text-align: center;">
                    <button onclick="deleteOralTeacher('${t.id}')"
                            style="background: #fadbd8; color: #9a4a2e; border: none; padding: 5px 10px; border-radius: 4px; cursor:pointer; font-size: 0.8em;">
                        Supprimer
                    </button>
                </td>
            `;
            body.appendChild(tr);
        }
    });
}

/**
 * @why Gère le basculement d'un professeur en mode "Réserve".
 * Logique métier : Un professeur de réserve ne doit pas avoir de jury, ni de salle assignée.
 * Cette fonction nettoie ces données automatiquement si la case est cochée.
 */
window.updateTeacherReserve = function(teacherId, isChecked) {
    const teacher = window.oralConfig.teachers.find(t => t.id == teacherId);
    if (teacher) {
        teacher.isReserve = isChecked;

        if (isChecked) {
            // Nettoyage pour éviter les conflits dans le publipostage
            teacher.jury = "";
            teacher.salle = "";
            teacher.langue = "";
        }

        if (typeof autoSave === 'function') {
            autoSave();
        }

        // On relance le rendu pour griser/verrouiller les champs (Jury/Salle) et colorer la ligne
        renderOralTeachersTable();
    }
};

/**
 * SUPPRESSION D'UN PROFESSEUR DU MODULE ORAL
 * @why Cette fonction retire un enseignant de la liste des jurys oraux.
 * Elle ne supprime PAS le professeur de la base de données générale du collège.
 * @param {string|number} teacherId - L'identifiant unique du professeur.
 */
window.deleteOralTeacher = function(teacherId) {
    // 1. Récupération du professeur pour personnaliser le message de confirmation
    const teacher = DB.oralConfig.teachers.find(t => String(t.id) === String(teacherId));

    if (!teacher) {
        console.error("Professeur introuvable avec l'ID :", teacherId);
        return;
    }

    // 2. Sécurité : Demande de confirmation à l'utilisateur
    showConfirm(`Voulez-vous vraiment retirer ${teacher.nom.toUpperCase()} ${teacher.prenom} de la liste des jurys ?\n\n(Cette action ne supprimera pas le professeur de la base générale du collège)`, () => {

        // 3. Filtrage de la liste pour exclure l'ID supprimé
        DB.oralConfig.teachers = DB.oralConfig.teachers.filter(t => String(t.id) !== String(teacherId));

        // 4. Mise à jour de l'interface graphique
        if (typeof renderOralTeachersTable === 'function') {
            renderOralTeachersTable();
        }

        // 5. Sauvegarde automatique si la fonction existe
        if (typeof autoSave === 'function') {
            autoSave();
        }

        // Optionnel : Notification console pour le débug
        console.log(`✅ Professeur ${teacherId} supprimé avec succès du module Oral.`);
    });
};

/**
 * @why Mise à jour générique d'un champ et sauvegarde
 */
function updateTeacherField(id, field, value) {
    const teacher = window.oralConfig.teachers.find(t => t.id == id);
    if (teacher) {
        teacher[field] = value;
        if (typeof autoSave === 'function') autoSave();
        // Si on change le jury ou la salle, on rafraîchit pour la cohérence visuelle
        if (field === 'jury' || field === 'salle') renderOralTeachersTable();
    }
}



// Fonction utilitaire pour la sauvegarde automatique des champs en ligne
window.updateOralTeacher = function(id, field, value) {
    const teacher = window.oralConfig.teachers.find(t => t.id == id);
    if (teacher) {
        teacher[field] = value;
    }
};

window.removeOralTeacher = function(id) {
    showConfirm("Retirer ce professeur de l'épreuve orale ?", () => {
        window.oralConfig.teachers = window.oralConfig.teachers.filter(t => t.id != id);
        renderOralTeachersTable();
    });
};

/**
 * @why Ajoute manuellement un professeur directement dans le tableau des jurys de l'oral.
 * Initialise les horaires avec les valeurs par défaut de la configuration générale.
 */
function addManualTeacher(e) {
    e.preventDefault(); // Empêche la page de se recharger

    const nom = document.getElementById('manual-teacher-nom').value.trim();
    const prenom = document.getElementById('manual-teacher-prenom').value.trim();
    const matiere = document.getElementById('manual-teacher-matiere').value.trim();

    if (!nom) return;

    // Création d'un identifiant unique (EXT = Externe)
    const newId = "EXT-" + Date.now();

    // --- RÉCUPÉRATION DES HORAIRES PAR DÉFAUT ---
    // On va chercher dans la config générale, sinon on met des valeurs de secours
    const defaultStart = (window.oralConfig.general && window.oralConfig.general.start) || "08:00";
    const defaultEnd = (window.oralConfig.general && window.oralConfig.general.end) || "17:00";

    // On l'ajoute à la configuration de l'oral
    window.oralConfig.teachers.push({
        id: newId,
        civ: "M.",
        nom: nom,
        prenom: prenom,
        matiere: matiere || "Externe", // Harmonisé en 'matiere' (sans s) pour correspondre au render
        startTime: defaultStart,       // Applique l'heure de début par défaut
        endTime: defaultEnd,           // Applique l'heure de fin par défaut
        isReserve: false,
		langue: "",
        jury: "",
        salle: ""
    });

    // On vide le formulaire
    document.getElementById('manual-teacher-nom').value = '';
    document.getElementById('manual-teacher-prenom').value = '';
    document.getElementById('manual-teacher-matiere').value = '';

    // On ferme la fenêtre
    document.getElementById('modal-manual-teacher').style.display = 'none';

    // On déclenche l'affichage et la sauvegarde automatique
    if (typeof renderOralTeachersTable === 'function') renderOralTeachersTable();
    if (typeof autoSave === 'function') autoSave();
}

/**
 * @why Centralise la mise à jour de l'interface de configuration de l'oral
 * pour garantir que la vue correspond toujours aux données importées.
 */
function renderOralConfig() {
    // 1. Restauration des champs de saisie simples (Modalités et Temps)
    // On vérifie l'existence des éléments du DOM avant de leur assigner une valeur pour éviter les erreurs
    const nameInput = document.getElementById('oral-name');
    const dateInput = document.getElementById('oral-date');
    const startInput = document.getElementById('oral-start');
    const endInput = document.getElementById('oral-end');

    // Note : Adapte "DB.oral" selon la structure exacte de ton objet de sauvegarde
    if (DB.oral) {
        if (nameInput) nameInput.value = DB.oral.name || "";
        if (dateInput) dateInput.value = DB.oral.date || "";
        if (startInput) startInput.value = DB.oral.startTime || "";
        if (endInput) endInput.value = DB.oral.endTime || "";
    }

    // 2. Restauration des listes dynamiques (Pauses, Langues, Thématiques)
    // On appelle les fonctions de rendu spécifiques à l'oral si elles existent
    if (typeof renderPauses === 'function') {
        renderPauses();
    }

    if (typeof renderLanguages === 'function') {
        renderLanguages();
    }

    if (typeof renderThemes === 'function') {
        renderThemes();
    }
}

/**
 * @why Regénère l'interface des thématiques et sujets pour garantir
 * la synchronisation exacte entre la mémoire (DB) et la vue (DOM) après un import.
 */
window.renderThemes = function() {
    const container = document.getElementById('themes-grid-container');

    // Sécurité : on s'assure que le conteneur existe dans le DOM avant d'agir
    if (!container) return;

    // Nettoyage : on vide le conteneur pour éviter de dupliquer les éléments à chaque appel
    container.innerHTML = '';

    // Vérification de la présence des données
    if (!DB.oral || !Array.isArray(DB.oral.themes) || DB.oral.themes.length === 0) {
        // Notification RGAA polie pour indiquer qu'il n'y a pas de données
        container.innerHTML = `<p aria-live="polite" style="color: #656d70; font-style: italic; padding: 10px;">Aucun parcours configuré pour le moment.</p>`;
        return;
    }

    // Reconstruction du DOM
    DB.oral.themes.forEach((theme, themeIndex) => {
        // Création de la ligne conteneur pour ce parcours
        const row = document.createElement('div');
        row.style.cssText = "display: grid; grid-template-columns: 250px 1fr; gap: 20px; padding: 15px 10px; border-bottom: 1px solid #d5d9f3; align-items: start;";

        // Colonne 1 : Le nom du parcours
        const colParcours = document.createElement('div');
        colParcours.style.cssText = "font-weight: bold; color: #161541;";
        colParcours.textContent = theme.name || "Parcours sans nom";

        // Colonne 2 : La liste des sujets associés
        const colSujets = document.createElement('div');
        colSujets.style.cssText = "display: flex; flex-wrap: wrap; gap: 8px;";

        // S'il y a des sujets, on crée des badges (visuellement clairs)
        if (Array.isArray(theme.subjects) && theme.subjects.length > 0) {
            theme.subjects.forEach((subject, subIndex) => {
                const badge = document.createElement('span');
                badge.style.cssText = "background: #eef0ff; color: #161541; padding: 5px 10px; border-radius: 15px; border: 1px solid #d5d9f3; font-size: 0.9em;";
                badge.textContent = subject;
                // RGAA : On indique vocalement qu'il s'agit d'un sujet appartenant à un parcours
                badge.setAttribute('aria-label', `Sujet : ${subject}`);
                colSujets.appendChild(badge);
            });
        } else {
            colSujets.innerHTML = `<span style="color: #9aa0a2; font-size: 0.9em;">Aucun sujet associé</span>`;
        }

        // Assemblage
        row.appendChild(colParcours);
        row.appendChild(colSujets);
        container.appendChild(row);
    });
};

/**
 * @why Ouvre la modale de l'assistant de répartition de l'oral.
 */
function openOralDistribWizard() {
    // Vérifier s'il y a des élèves et des jurys créés
    // if (!DB.oralStudents || DB.oralStudents.length === 0) return alert("Aucun élève configuré pour l'oral.");
    // if (!DB.oralJurys || DB.oralJurys.length === 0) return alert("Aucun jury configuré.");

    document.getElementById('modal-oral-wizard').style.display = 'flex';
}

/**
 * @why Vide la répartition existante.
 */
function clearOralDistribution() {
    showConfirm("⚠️ Voulez-vous vraiment effacer la répartition actuelle ?", () => {
        DB.oralDistribution = {};
        renderOralVisualDistribution();
    });
}

/**
 * @why Audit de faisabilité linguistique. Vérifie que les compétences linguistiques
 * requises par les élèves sont bien présentes dans les jurys constitués.
 * @returns {boolean} true si l'audit est OK, false si un blocage est détecté.
 */
window.auditLanguageCapacity = function() {
    const students = DB.oralConfig.students || [];
    const teachers = DB.oralConfig.teachers || [];

    // 1. Recensement des langues demandées par les élèves
    let languesDemandees = new Set();
    students.forEach(s => {
        if (s.langue && s.langue.trim() !== "") {
            languesDemandees.add(s.langue.trim().toUpperCase());
        }
    });

    // S'il n'y a aucune demande en langue, l'audit est validé d'office
    if (languesDemandees.size === 0) return true;

    // 2. Recensement des langues proposées : tout prof avec langue renseignée
    // (on ne requiert plus de jury assigné — la langue seule suffit pour valider)
    let languesProposees = new Set();
    teachers.forEach(t => {
        if (t.langue && t.langue.trim() !== "") {
            languesProposees.add(t.langue.trim().toUpperCase());
        }
    });

    // 3. Comparaison : Chaque langue demandée doit exister dans les jurys
    let erreurs = [];
    languesDemandees.forEach(lang => {
        if (!languesProposees.has(lang)) {
            // On compte combien d'élèves sont impactés pour un message clair
            const nbEleves = students.filter(s => s.langue && s.langue.trim().toUpperCase() === lang).length;
            erreurs.push(`- ${nbEleves} élève(s) demande(nt) l'évaluation en ${lang}, mais AUCUN professeur compétent dans cette langue n'est assigné à un jury.`);
        }
    });

    // 4. Blocage si erreur
    if (erreurs.length > 0) {
        alert("🚨 AUDIT LINGUISTIQUE ÉCHOUÉ :\n\n" + erreurs.join("\n") + "\n\n👉 Action requise : Veuillez ajouter un professeur compétent dans cette langue à l'un de vos jurys (onglet Professeurs) avant de lancer la répartition.");
        return false;
    }

    return true;
};

/**
 * @why Cœur algorithmique de l'Oral (Version 3.0).
 * Gère :
 * 1. Priorités (⭐) : Placés en début de journée.
 * 2. Disponibilités Jurys : Heure de début et de fin spécifique par jury.
 * 3. Pauses (☕) : Saut automatique des créneaux de repos.
 * 4. Équilibrage : Langues et thématiques (EPI/Parcours).
 */
function runOralAlgorithm(options = {}) {
    // --- 0. SÉCURITÉ ET PARAMÈTRES ---

    const durIndiv = parseInt(document.getElementById('oral-dur-indiv')?.value) || 15;
    const durGroup = parseInt(document.getElementById('oral-dur-group')?.value) || 25;
    const durHarm = parseInt(document.getElementById('oral-dur-harm')?.value) || 5;
    const stratGroup = document.getElementById('oral-strat-group')?.value || 'start';
    const stratTheme = document.getElementById('oral-strat-theme')?.value || 'homogenous';
    const breaks = DB.oralConfig.pauses || [];

    // --- AUTO-FALLBACK ÉLÈVES ---
    // Si le module oral V2 n'a pas encore d'élèves configurés, on utilise DB.students
    let sourceStudents = DB.oralConfig.students || [];
    if (sourceStudents.length === 0 && DB.students && DB.students.length > 0) {
        sourceStudents = DB.students.map(s => ({
            id: s.id,
            nom: s.nom || "",
            prenom: s.prenom || "",
            classe: s.classe || "",
            groupId: null,
            langue: null,
            parcours: "Général",
            sujet: null,
            isPriority: !!s.tt
        }));
    }
    if (sourceStudents.length === 0) return alert("Erreur : Aucun élève trouvé. Importez vos élèves dans la section Données > Élèves ou dans l'onglet Candidats.");

    // --- MODE « UN JURY PAR CLASSE » (13-jury-pp.js) ---
    // Le professeur principal préside le jury de sa classe ; chaque candidat passe devant le jury de sa classe.
    const modeClasse = typeof oralModeClasse === 'function' && oralModeClasse();
    if (modeClasse) {
        const sansPP = jppClasses().filter(cl => !jppConfig().pp[cl]);
        if (sansPP.length) return alert(`Un jury par classe : choisissez d'abord le professeur principal de ${sansPP.join(', ')} (onglet Jurys).`);
        jppSynchroniserJurys();
    }

    // --- AUTO-FALLBACK JURYS ---
    // Priorité : jurys configurés dans le module oral V2
    // Fallback 1 : jurys de DB.stage (ancien module)
    // Fallback 2 : création automatique depuis la config du nombre de jurys
    let syntheticTeachers = DB.oralConfig.teachers ? [...DB.oralConfig.teachers] : [];
    if (modeClasse) syntheticTeachers = syntheticTeachers.filter(t => jppJurys().includes(t.jury));
    const oralStart = DB.oralConfig.general?.start || DB.stage?.config?.start || "08:30";
    const oralEnd   = DB.oralConfig.general?.end   || DB.stage?.config?.end   || "17:00";

    const hasConfiguredJurys = syntheticTeachers.some(t => t.jury);
    if (!hasConfiguredJurys) {
        // Fallback sur DB.stage.juries
        const stageJuries = DB.stage?.juries || [];
        if (stageJuries.length > 0) {
            stageJuries.forEach(j => {
                syntheticTeachers.push({
                    id: 'auto_' + j.id,
                    nom: j.name || ("Jury " + j.id),
                    jury: j.name || ("Jury " + j.id),
                    langue: null,
                    startTime: j.startTime || oralStart,
                    endTime: j.endTime || oralEnd
                });
            });
        } else {
            // Dernier recours : créer des jurys depuis le nombre configuré
            const nbJurys = DB.stage?.config?.juryCount || 5;
            for (let i = 1; i <= nbJurys; i++) {
                syntheticTeachers.push({
                    id: 'auto_' + i,
                    nom: "Jury " + i,
                    jury: "Jury " + i,
                    langue: null,
                    startTime: oralStart,
                    endTime: oralEnd
                });
            }
        }
    }

    const uniqueJurys = [...new Set(syntheticTeachers.map(t => t.jury).filter(Boolean))];
    if (uniqueJurys.length === 0) return alert("Erreur : Aucun jury n'a pu être déterminé. Configurez vos jurys dans l'onglet Jurys ou vérifiez votre ancien module Oraux.");

    // Audit linguistique — basé sur syntheticTeachers (la liste réellement utilisée)
    // On ne bloque que si AUCUN prof parmi les jurys effectifs ne parle la langue demandée
    const languesDemandees = new Set(
        sourceStudents.filter(s => s.langue && s.langue.trim() !== "")
                      .map(s => s.langue.trim().toUpperCase())
    );
    if (languesDemandees.size > 0 && !modeClasse) {
        // Langues disponibles : tout prof avec une langue renseignée (jury requis OU non)
        const languesProposees = new Set(
            syntheticTeachers
                .filter(t => t.langue && t.langue.trim() !== "")
                .map(t => t.langue.trim().toUpperCase())
        );
        const manquantes = [...languesDemandees].filter(l => !languesProposees.has(l));
        if (manquantes.length > 0) {
            const msgs = manquantes.map(lang => {
                const nb = sourceStudents.filter(s => s.langue && s.langue.trim().toUpperCase() === lang).length;
                return `- ${nb} élève(s) en ${lang}`;
            });
            alert(`🚨 AUDIT LINGUISTIQUE ÉCHOUÉ :\n\nAucun jury ne parle : ${manquantes.join(', ')}\n${msgs.join('\n')}\n\n👉 Renseignez la "Langue évaluée" pour au moins un membre de jury dans l'onglet Jurys.`);
            return;
        }
    }

    // Un jury par classe : une heure sans second membre est fermée aux passages,
    // comme une pause propre à ce jury (la rotation est calculée avant toute répartition).
    const heuresFermees = {};
    if (modeClasse) {
        const rot = oralRotation({ sansRepartition: true });
        Object.entries(rot.jurys).forEach(([cl, tranches]) => {
            heuresFermees[cl] = tranches.filter(t => !t.pause && !t.membre)
                .map(t => ({ start: OralJuryPP.minutesEnHeure(t.debut), end: OralJuryPP.minutesEnHeure(t.fin), label: 'Sans second membre' }));
        });
    }
    const debutPossible = (juryName, depuis, duree) =>
        prochainDebutPassage(depuis, duree, durHarm, breaks, modeClasse ? (heuresFermees[juryName] || []) : []);

    // Réinitialisation de la distribution
    DB.oralConfig.distribution = {};
    const jurysInfos = {};

    // --- 1. INITIALISATION DES JURYS (PLAGES HORAIRES SPÉCIFIQUES) ---
    uniqueJurys.forEach(juryName => {
        DB.oralConfig.distribution[juryName] = [];

        // On récupère les horaires saisis dans le tableau des jurys (syntheticTeachers = V2 ou fallback)
        const members = syntheticTeachers.filter(t => t.jury === juryName);
        const specificStart = members.find(m => m.startTime)?.startTime || oralStart;
        const specificEnd   = members.find(m => m.endTime)?.endTime   || oralEnd;

        jurysInfos[juryName] = {
            currentTime: specificStart,
            maxTime: specificEnd,
            themes: new Set(),
            languages: new Set(members.map(t => t.langue?.trim().toUpperCase()).filter(Boolean)),
            langCounts: {}
        };
    });

    // --- 2. PRÉPARATION ET TRI DES PASSAGES (PRIORITÉS ⭐) ---
    let passages = [];
    let processedStudentIds = new Set();

    sourceStudents.forEach(student => {
        if (processedStudentIds.has(student.id)) return;

        let currentPassage = {
            students: [student],
            theme: student.parcours || "Général",
            langue: student.langue ? student.langue.trim().toUpperCase() : null,
            isGroup: false,
            duration: durIndiv
        };

        if (student.groupId) {
            const groupMembers = sourceStudents.filter(s => s.groupId === student.groupId);
            currentPassage.students = groupMembers;
            currentPassage.isGroup = true;
            currentPassage.duration = durGroup;
            groupMembers.forEach(m => processedStudentIds.add(m.id));
        } else {
            processedStudentIds.add(student.id);
        }
        passages.push(currentPassage);
    });

    // Tri de la pile de travail
    passages.sort((a, b) => {
        // A. Priorité ⭐ (Un passage est prioritaire si au moins un élève l'est)
        const aPrio = a.students.some(s => s.isPriority);
        const bPrio = b.students.some(s => s.isPriority);
        if (aPrio && !bPrio) return -1;
        if (!aPrio && bPrio) return 1;

        // B. Stratégie de groupe
        if (stratGroup === 'start') {
            const groupSort = (a.isGroup === b.isGroup) ? 0 : a.isGroup ? -1 : 1;
            if (groupSort !== 0) return groupSort;
        } else if (stratGroup === 'end') {
            const groupSort = (a.isGroup === b.isGroup) ? 0 : a.isGroup ? 1 : -1;
            if (groupSort !== 0) return groupSort;
        }

        // C. Stabilité alphabétique
        return a.students[0].nom.localeCompare(b.students[0].nom);
    });

    // --- 3. DISTRIBUTION DYNAMIQUE ---
    passages.forEach(passage => {
        let bestJury = null;
        let bestScore = -Infinity;

        uniqueJurys.forEach(juryName => {
            const info = jurysInfos[juryName];

            // Calcul de l'heure de début possible en tenant compte des pauses
            const potentialStart = debutPossible(juryName, info.currentTime, passage.duration);
            const potentialEnd = addMinutesToTime(potentialStart, passage.duration);

            // BARRIÈRE : Le jury a-t-il fini son service ?
            if (timeToMins(potentialEnd) > timeToMins(info.maxTime)) return;

            // Un jury par classe : le candidat passe devant le jury de sa classe ;
            // un jury complémentaire ne prend que les élèves qui n'y trouvent plus de place.
            const juryDeSaClasse = juryName === String(passage.students[0].classe || '').trim();
            if (modeClasse && !juryDeSaClasse && !jppEstComplementaire(juryName)) return;

            let score = modeClasse && juryDeSaClasse ? 100000 : 0;

            // Filtre et Équilibrage des Langues (sans objet quand le jury est celui de la classe)
            if (passage.langue && !modeClasse) {
                if (!info.languages.has(passage.langue)) return;
                const currentLangCount = info.langCounts[passage.langue] || 0;
                score -= (currentLangCount * 200);
            }

            // Priorité au jury qui est disponible le plus tôt
            score -= timeToMins(potentialStart);

            // Stratégie thématique (EPI/Parcours)
            const hasTheme = info.themes.has(passage.theme);
            if (stratTheme === 'homogenous' && hasTheme) score += 50;
            else if (stratTheme === 'heterogenous' && !hasTheme) score += 50;

            if (score > bestScore) {
                bestScore = score;
                bestJury = juryName;
            }
        });

        // Attribution du passage au meilleur jury trouvé
        if (bestJury) {
            const info = jurysInfos[bestJury];
            const finalStart = debutPossible(bestJury, info.currentTime, passage.duration);
            const finalEnd = addMinutesToTime(finalStart, passage.duration);

            DB.oralConfig.distribution[bestJury].push({
                type: passage.isGroup ? "group" : "indiv",
                theme: passage.theme,
                langue: passage.langue,
                students: passage.students,
                startTime: finalStart,
                endTime: finalEnd
            });

            // Mise à jour des compteurs du jury
            if (passage.langue) {
                info.langCounts[passage.langue] = (info.langCounts[passage.langue] || 0) + 1;
            }
            info.currentTime = addMinutesToTime(finalEnd, durHarm);
            info.themes.add(passage.theme);
        } else {
            console.error(`Impossible de placer l'élève ${passage.students[0].nom} : aucun jury disponible dans sa plage horaire.`);
        }
    });

    // --- 4. FINALISATION ---
    const modalWizard = document.getElementById('modal-oral-wizard');
    if (modalWizard) modalWizard.style.display = 'none';

    if (typeof renderOralVisualDistribution === 'function') renderOralVisualDistribution();

    // Sauvegarde automatique immédiate après la répartition
    if (typeof autoSave === 'function') autoSave();

    // Vérification si des élèves n'ont pas été placés
    const totalPlaced = Object.values(DB.oralConfig.distribution).reduce((sum, list) => sum + list.length, 0);
    const nbFermees = Object.values(heuresFermees).reduce((n, l) => n + l.length, 0);
    const complement = modeClasse && nbFermees ? ` ${nbFermees} heure(s) sans second membre sont restées fermées : désignez quelqu'un dans l'onglet Jurys, la répartition se recalcule aussitôt.` : '';
    const message = totalPlaced < passages.length
        ? `⚠️ Attention : Seuls ${totalPlaced} passages sur ${passages.length} ont pu être placés. Vérifiez les disponibilités horaires de vos jurys.${complement}`
        : `✅ Répartition terminée ! ${totalPlaced} passages répartis sur ${uniqueJurys.length} jury(s).${complement}`;
    if (options.silencieux && typeof showToast === 'function') {
        showToast(totalPlaced < passages.length ? `Répartition recalculée : ${totalPlaced} passages placés sur ${passages.length}.` : `Répartition recalculée : ${totalPlaced} passages placés.`, totalPlaced < passages.length ? 'warning' : 'success');
    } else {
        alert(message);
    }
}
/**
 * @why Utilitaire (Helper) pour l'addition de minutes à une heure au format "HH:MM".
 * Refactorisé en "Clean Code" : réutilise les convertisseurs mathématiques pour éviter les bugs liés à l'objet Date.
 * @param {string} timeStr - Heure de base ("08:00")
 * @param {number} minsToAdd - Minutes à ajouter
 * @returns {string} Nouvelle heure au format "HH:MM"
 */
function addMinutesToTime(timeStr, minsToAdd) {
    if (!timeStr) return "00:00";
    // On convertit en minutes absolues, on additionne, et on reconvertit en texte. Imparable.
    return minsToTime(timeToMins(timeStr) + minsToAdd);
}

/**
 * @why Convertit "HH:MM" en minutes (depuis minuit) pour des comparaisons mathématiques fiables.
 */
function timeToMins(timeStr) {
    if (!timeStr) return 0;
    const [h, m] = timeStr.split(':').map(Number);
    return h * 60 + m;
}

/**
 * @why Convertit des minutes totales en chaîne de caractères "HH:MM".
 */
function minsToTime(mins) {
    const h = Math.floor(mins / 60).toString().padStart(2, '0');
    const m = (mins % 60).toString().padStart(2, '0');
    return `${h}:${m}`;
}

/**
 * @why Vérifie si un créneau [début + durée] chevauche une pause.
 * Si oui, repousse l'heure au premier créneau disponible après la pause.
 * @param {string} startTimeStr - Heure de début prévue (ex: "10:00")
 * @param {number} durationMins - Durée totale (passage + harmonisation éventuellement)
 * @param {Array} pauses - Tableau des pauses [{start: "10:20", end: "10:35"}]
 * @returns {string} L'heure de début valide (ex: "10:35")
 */
function getNextValidStartTime(startTimeStr, durationMins, pauses = []) {
    let startMins = timeToMins(startTimeStr);
    let endMins = startMins + durationMins;

    // 1. On s'assure que les pauses sont triées chronologiquement
    const sortedPauses = [...pauses].sort((a, b) => timeToMins(a.start) - timeToMins(b.start));

    let hasConflict = true;
    // On boucle tant qu'un conflit est trouvé (au cas où deux pauses se suivent)
    while (hasConflict) {
        hasConflict = false;
        for (let p of sortedPauses) {
            let pStart = timeToMins(p.start);
            let pEnd = timeToMins(p.end);

            // LOGIQUE DE CONFLIT :
            // Le créneau commence AVANT la fin de la pause ET finit APRÈS le début de la pause
            if (startMins < pEnd && endMins > pStart) {
                // On repousse le début exactement à la fin de la pause
                startMins = pEnd;
                endMins = startMins + durationMins;
                hasConflict = true;
                break; // On recommence la vérification avec le nouvel horaire
            }
        }
    }
    return minsToTime(startMins);
}

/**
 * Premier horaire de passage possible à partir de « depuis » :
 *  - le passage lui-même doit être fini avant une pause (l'harmonisation peut déborder sur la pause) ;
 *  - passage + harmonisation doivent tenir hors des heures fermées (jury par classe : pas de second membre).
 */
function prochainDebutPassage(depuis, duree, harmo, pauses = [], fermees = []) {
    let debut = depuis;
    for (let i = 0; i < 100; i++) {
        const a = getNextValidStartTime(debut, duree, pauses);
        const b = fermees.length ? getNextValidStartTime(a, duree + harmo, fermees) : a;
        if (b === a) return a;
        debut = b;
    }
    return debut;
}
window.prochainDebutPassage = prochainDebutPassage;

// Heures fermées d'un jury de classe (aucun second membre), au format des pauses.
function heuresFermeesDuJury(juryName) {
    if (!(typeof oralModeClasse === 'function' && oralModeClasse()) || !jppClasses().includes(juryName)) return [];
    const tr = (oralRotation({ sansRepartition: true }).jurys[juryName]) || [];
    return tr.filter(t => !t.pause && !t.membre).map(t => ({ start: OralJuryPP.minutesEnHeure(t.debut), end: OralJuryPP.minutesEnHeure(t.fin) }));
}

/**
 * @why Recalcule les horaires de passage pour un jury spécifique.
 * Utilisé après un Drag & Drop ou une modification manuelle pour
 * s'assurer que les horaires se suivent sans chevaucher les pauses.
 */
function recalculateJuryTimes(juryName) {
    // 1. Récupération des créneaux (slots) de ce jury
    const slots = DB.oralConfig.distribution[juryName];
    if (!slots || slots.length === 0) return;

    // 2. Récupération des paramètres globaux
    const globalStartTime = DB.oralConfig.general.start || "08:00";
    const durHarm = parseInt(document.getElementById('oral-dur-harm')?.value) || 5;
    const durIndiv = parseInt(document.getElementById('oral-dur-indiv')?.value) || 15;
    const durGroup = parseInt(document.getElementById('oral-dur-group')?.value) || 25;

    // 3. RÉCUPÉRATION DES PAUSES (Essentiel pour le calcul)
    const breaks = DB.oralConfig.pauses || [];

    let currentStartTime = globalStartTime;
    const fermees = heuresFermeesDuJury(juryName);

    slots.forEach(slot => {
        // Détermination de la durée selon le type de passage
        const passageDuration = slot.type === "group" ? durGroup : durIndiv;

        // 4. Le passage doit être fini avant la pause (l'harmonisation peut se faire au début de la pause) ;
        //    en jury par classe, il ne commence pas sur une heure sans second membre.
        currentStartTime = prochainDebutPassage(currentStartTime, passageDuration, durHarm, breaks, fermees);

        // 5. Mise à jour du créneau
        slot.startTime = currentStartTime;
        slot.endTime = addMinutesToTime(currentStartTime, passageDuration);

        // 6. Préparation du créneau suivant (Heure de fin + Harmonisation)
        currentStartTime = addMinutesToTime(slot.endTime, durHarm);
    });

    // 7. Mise à jour visuelle si nécessaire
    if (typeof renderOralVisualDistribution === 'function') {
        renderOralVisualDistribution();
    }
}

/**
 * @why Génère l'affichage complet des colonnes de jurys.
 * Design : En-tête sur deux lignes pour éviter les chevauchements.
 * Intègre : Pauses (☕), Priorités (⭐), Séparateurs Drag & Drop, Badges Langues.
 */
function renderOralVisualDistribution() {
    const container = document.getElementById('oral-visual-distrib');
    if (!container) return;
    container.innerHTML = '';

    const dist = DB.oralConfig.distribution || {};
    const pauses = DB.oralConfig.pauses || [];

    // Sécurité : Si aucune répartition n'est générée
    if (Object.keys(dist).length === 0) {
        container.innerHTML = `<p style="color:#656d70; text-align:center; width:100%; padding:20px;">Aucune répartition pour le moment. Utilisez l'assistant de génération.</p>`;
        return;
    }

    // On trie les jurys par nom pour un affichage ordonné
    Object.keys(dist).sort((a,b) => a.localeCompare(b, undefined, {numeric: true})).forEach(juryName => {
        const slots = dist[juryName];

        // --- 1. Récupération des informations du Jury ---
        const juryTeachers = DB.oralConfig.teachers.filter(t => t.jury === juryName);
        // On met les noms en gras et majuscules pour la lisibilité
        const teacherNames = juryTeachers.map(t => t.nom.toUpperCase()).join(' / ');
        const juryLangs = [...new Set(juryTeachers.map(t => t.langue).filter(Boolean))].join(', ');

        let card = document.createElement('div');
        card.className = 'dd-room-card';
        card.style.width = "320px"; // Largeur fixe pour éviter les cartes déformées
        card.style.minWidth = "300px";

        // --- 2. Injection de l'en-tête (Design à 2 lignes) ---
        card.innerHTML = `
            <div class="dd-room-header" style="background:#161541; color:white; padding:12px; border-radius:8px 8px 0 0;">
                <div style="display:flex; justify-content:center; align-items:center; gap:12px; margin-bottom:8px; border-bottom:1px solid rgba(255,255,255,0.1); padding-bottom:8px;">
                    <span style="font-weight:bold; font-size:1.1rem;">🧑‍⚖️ JURY ${escapeHTML(juryName)}</span>
                    <span style="font-size:0.75rem; background:#161541; color:white; padding:2px 10px; border-radius:12px; white-space:nowrap;">
                        ${slots.length} passages
                    </span>
                </div>

                <div style="text-align:center;">
                    <div style="font-size:0.85rem; font-weight:500; color:#eceefe; line-height:1.2; word-break:break-word;">
                        ${(typeof oralModeClasse === 'function' && oralModeClasse() && teacherNames) ? (jppEstComplementaire(juryName) ? 'Jury complémentaire : ' + teacherNames : 'Président : ' + teacherNames) : (teacherNames || 'Aucun prof assigné')}
                    </div>
                    ${juryLangs ? `
                        <div style="margin-top:5px;">
                            <span style="font-size:0.7rem; background:#7d6224; color:white; padding:1px 6px; border-radius:4px; text-transform:uppercase; font-weight:bold;">
                                🗣️ ${juryLangs}
                            </span>
                        </div>
                    ` : ''}
                </div>
            </div>
        `;

        let body = document.createElement('div');
        body.className = 'dd-room-body';
        body.style.padding = "10px";
        body.style.backgroundColor = "#f7f8ff";

        // Helper pour créer les séparateurs bleus (Drag & Drop)
        const createSeparator = (insertIndex) => {
            let sep = document.createElement('div');
            sep.className = 'inter-slot-separator';
            sep.setAttribute('data-jury', juryName);
            sep.setAttribute('data-insert-index', insertIndex);
            sep.style.cssText = "height: 8px; margin: -4px 0; border-radius: 4px; transition: all 0.2s ease; position: relative; z-index:10;";
            sep.addEventListener('dragover', (e) => {
                e.preventDefault();
                e.currentTarget.style.backgroundColor = "#161541";
                e.currentTarget.style.height = "25px";
            });
            sep.addEventListener('dragleave', (e) => {
                e.currentTarget.style.backgroundColor = "transparent";
                e.currentTarget.style.height = "8px";
            });
            sep.addEventListener('drop', handleOralDrop);
            return sep;
        };

        // Zone d'insertion initiale (Index 0)
        body.appendChild(createSeparator(0));

        slots.forEach((slot, index) => {

            // --- 3. GESTION VISUELLE DES PAUSES ---
            const pauseHere = pauses.find(p => p.end === slot.startTime);
            if (pauseHere) {
                let pDiv = document.createElement('div');
                pDiv.style.cssText = "background:#eef0ff; border:2px dashed #c9c4b6; border-radius:5px; padding:8px; margin-bottom:8px; display:flex; align-items:center; color:#656d70; font-size:0.85rem;";
                pDiv.innerHTML = `
                    <span style="font-size:1.2rem; margin-right:10px;">☕</span>
                    <div style="flex-grow:1;">
                        <strong>${escapeHTML(pauseHere.label || 'PAUSE')}</strong><br>
                        <small>${pauseHere.start} - ${pauseHere.end}</small>
                    </div>
                `;
                body.appendChild(pDiv);
            }

            // --- 4. RENDU DU CRÉNEAU ÉLÈVE (SLOT) ---
            let slotDiv = document.createElement('div');
            slotDiv.style.cssText = "border: 1px solid #c3c8ec; border-radius: 5px; margin-bottom: 8px; background: white; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.05);";

            slotDiv.innerHTML = `
                <div style="background:#d5d9f3; padding:5px; font-size:0.85rem; font-weight:bold; border-bottom:1px solid #c3c8ec; display:flex; justify-content:space-between;">
                    <span>⏱️ ${slot.startTime} - ${slot.endTime}</span>
                    <span style="color:#656d70; font-size:0.75rem;">${slot.type === 'group' ? '👥 Groupe' : '👤 Indiv.'}</span>
                </div>
                ${(typeof oralModeClasse === 'function' && oralModeClasse()) ? (() => {
                    const m = getSecondMembreOral(juryName, slot.startTime);
                    return `<div class="jpp-slot-membre ${m ? '' : 'vide'}">2e membre : ${m ? escapeHTML(m) : 'à pourvoir'}</div>`;
                })() : ''}
            `;

            let dropZone = document.createElement('div');
            dropZone.style.minHeight = "35px";
            dropZone.style.padding = "5px";
            dropZone.setAttribute('data-jury', juryName);
            dropZone.setAttribute('data-slot-index', index);

            dropZone.addEventListener('dragover', (e) => { e.preventDefault(); e.currentTarget.style.backgroundColor = "#dcebe4"; });
            dropZone.addEventListener('dragleave', (e) => { e.currentTarget.style.backgroundColor = "transparent"; });
            dropZone.addEventListener('drop', handleOralDrop);

            // Rendu de chaque élève à l'intérieur du créneau
            slot.students.forEach((student, studentIndex) => {
                let stDiv = document.createElement('div');
                stDiv.className = 'dd-student';
                stDiv.draggable = true;

                const langueBadge = student.langue ? `<span style="font-size:0.65rem; background:#9aa0a2; color:white; padding:1px 4px; border-radius:3px; margin-left:4px;">${escapeHTML(student.langue)}</span>` : "";
                const priorityStar = student.isPriority ? `<span style="color: #7d6224; margin-right: 5px; font-size:1.1rem;" title="Élève Prioritaire">⭐</span>` : "";

                stDiv.innerHTML = `
                    <div style="display:flex; justify-content:space-between; align-items:center; width:100%;">
                        <div style="flex-grow:1; display:flex; align-items:center; font-size:0.9rem; overflow:hidden;">
                            ${priorityStar}
                            <span style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                                <strong>${escapeHTML(student.nom.toUpperCase())}</strong>&nbsp;${escapeHTML(student.prenom)}
                            </span>
                            ${langueBadge}
                        </div>
                        <button style="background:transparent; border:none; cursor:pointer; color:#9a4a2e; font-weight:bold; padding:0 5px;"
                                onclick="removeStudentFromSlot('${juryName}', ${index}, ${studentIndex})"
                                title="Retirer l'élève">❌</button>
                    </div>
                `;

                stDiv.addEventListener('dragstart', (e) => {
                    if(e.target.tagName === 'BUTTON') return e.preventDefault();
                    e.dataTransfer.setData('text/plain', JSON.stringify({
                        juryName: juryName,
                        slotIndex: index,
                        studentId: student.id
                    }));
                });

                dropZone.appendChild(stDiv);
            });

            slotDiv.appendChild(dropZone);
            body.appendChild(slotDiv);

            // Zone d'insertion après chaque créneau
            body.appendChild(createSeparator(index + 1));
        });

        card.appendChild(body);
        container.appendChild(card);
    });
}

/**
 * @why Gère le routage du Dépôt (Drop) avec sécurité ANTI-PAUSE.
 * Empêche la fusion d'un élève sur un créneau de pause.
 */
function handleOralDrop(e) {
    e.preventDefault();
    e.currentTarget.style.backgroundColor = "transparent";

    // Reset style pour les séparateurs
    if (e.currentTarget.className === 'inter-slot-separator') {
        e.currentTarget.style.height = "8px";
    }

    try {
        const data = JSON.parse(e.dataTransfer.getData('text/plain'));
        const targetJury = e.currentTarget.getAttribute('data-jury');
        const isInsertion = e.currentTarget.hasAttribute('data-insert-index');
        const sourceJury = data.juryName;
        const sourceSlotIndex = data.slotIndex;
        const studentId = data.studentId;

        // 1. Extraction de l'élève source
        const sourceSlot = DB.oralConfig.distribution[sourceJury][sourceSlotIndex];
        const studentIndex = sourceSlot.students.findIndex(s => s.id === studentId);
        if (studentIndex === -1) return;

        // --- BARRIÈRE DE SÉCURITÉ : FUSION SUR PAUSE ---
        if (!isInsertion) {
            const targetSlotIndex = parseInt(e.currentTarget.getAttribute('data-slot-index'));
            const targetSlot = DB.oralConfig.distribution[targetJury][targetSlotIndex];

            // Si le créneau cible est une pause, on annule tout
            if (targetSlot && (targetSlot.isPause || targetSlot.type === 'pause')) {
                alert("⚠️ Action impossible : Vous ne pouvez pas ajouter un élève sur un créneau de pause.");
                return;
            }
        }

        // 2. Déplacement effectif (on ne retire l'élève qu'après avoir validé la cible)
        const [studentToMove] = sourceSlot.students.splice(studentIndex, 1);

        // Nettoyage de la source
        let sourceSlotRemoved = false;
        if (sourceSlot.students.length === 0) {
            DB.oralConfig.distribution[sourceJury].splice(sourceSlotIndex, 1);
            sourceSlotRemoved = true;
        } else if (sourceSlot.students.length === 1) {
            sourceSlot.type = "indiv";
        }

        // 3. Routage de l'action
        if (isInsertion) {
            let insertIndex = parseInt(e.currentTarget.getAttribute('data-insert-index'));

            // Ajustement d'index si suppression au-dessus dans le même jury
            if (sourceJury === targetJury && sourceSlotRemoved && sourceSlotIndex < insertIndex) {
                insertIndex--;
            }

            const newSlot = {
                type: "indiv",
                theme: studentToMove.parcours || "Général",
                langue: studentToMove.langue || null,
                students: [studentToMove],
                startTime: "",
                endTime: ""
            };
            DB.oralConfig.distribution[targetJury].splice(insertIndex, 0, newSlot);

        } else {
            let targetSlotIndex = parseInt(e.currentTarget.getAttribute('data-slot-index'));
            if (sourceJury === targetJury && sourceSlotRemoved && sourceSlotIndex < targetSlotIndex) {
                targetSlotIndex--;
            }

            const targetSlot = DB.oralConfig.distribution[targetJury][targetSlotIndex];
            targetSlot.students.push(studentToMove);
            if (targetSlot.students.length > 1) targetSlot.type = "group";
        }

        // 4. Moteur de recalcul (Appelle la version optimisée avec gestion des pauses)
        if (typeof recalculateJuryTimes === 'function') {
            recalculateJuryTimes(sourceJury);
            if (sourceJury !== targetJury) {
                recalculateJuryTimes(targetJury);
            }
        }

        // 5. Rafraichissement Visuel
        renderOralVisualDistribution();

    } catch (error) {
        console.error("Erreur technique lors du déplacement :", error);
    }
}
