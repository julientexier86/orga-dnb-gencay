// === Oral DNB V2 — 02-eleves ===
// (découpage de l’ancien js/oral_dnb.js, ordre de chargement significatif)
// --- GESTION DES ÉLÈVES ---

function openIntegrationModal() {
    if (!DB.students || DB.students.length === 0) {
        return alert("Aucun élève trouvé dans la base principale (Menu Données).");
    }
    showChoice("Intégrer les élèves de la base à l'oral ?\nCompléter : ajoute les élèves absents de la liste de l'oral.\nTout remplacer : vide la liste de l'oral puis repart de la base.",
        [{ label: 'Compléter', value: 'append' }, { label: 'Tout remplacer', value: 'overwrite', style: 'danger' }],
        mode => integrateStudents(mode));
}

function integrateStudents(mode) {
    if (mode === "overwrite") window.oralConfig.students = [];

    // --- PATCH DE RÉTROCOMPATIBILITÉ (Doublons d'ID Élèves) ---
    // Les anciennes versions de l'import généraient le même ID (Date.now())
    // pour tous les élèves importés simultanément.
    const seenIds = new Set();
    let hasDuplicateIds = false;

    DB.students.forEach(s => {
        if (seenIds.has(s.id)) hasDuplicateIds = true;
        seenIds.add(s.id);
    });

    if (hasDuplicateIds) {
        console.log("🛠️ Réparation des IDs élèves (Rétrocompatibilité)...");
        DB.students.forEach((s, index) => {
            const oldId = s.id;
            const newId = "STU-" + Date.now() + "-" + index + "-" + Math.random().toString(36).substr(2, 5);

            // Si l'élève était déjà dans l'oral, on synchronise son nouvel ID
            if (window.oralConfig && window.oralConfig.students) {
                const oralMatch = window.oralConfig.students.find(os => os.id === oldId && os.nom === s.nom && os.prenom === s.prenom);
                if (oralMatch) {
                    oralMatch.id = newId;
                }
            }

            s.id = newId;
        });
        if (typeof autoSave === 'function') autoSave();
    }
    // --- FIN DU PATCH ---

    DB.students.forEach(s => {
        const exists = window.oralConfig.students.find(os => os.id === s.id);
        if (!exists) {
            window.oralConfig.students.push({
                id: s.id,
                nom: s.nom,
                prenom: s.prenom,
                classe: s.classe,
                sexe: s.sexe || "?", // 👈 NOUVEAUTÉ : On récupère le sexe de la base de données
                langue: "",
                parcours: "",
                sujet: "",
                groupId: null
            });
        }
    });
    renderOralStudentsTable();
}

/**
 * @why Génère une matrice Excel de saisie robuste et interopérable (Excel/LibreOffice).
 * Utilise un système de double onglet (Saisie + Référentiel) pour pallier l'absence de
 * listes déroulantes natives dans la version gratuite de SheetJS, tout en garantissant
 * l'intégrité des données saisies par les enseignants.
 */
window.exportOralDataEntryTemplate = function() {
    if (typeof XLSX === 'undefined') return alert("⚠️ La librairie XLSX n'est pas chargée.");

    // On s'assure qu'il y a des élèves dans la base générale du collège
    if (!DB.students || DB.students.length === 0) {
        return alert("⚠️ Aucun élève dans la base générale. Importez d'abord vos élèves dans le menu principal.");
    }

    const wb = XLSX.utils.book_new();

    // ==========================================
    // ONGLET 1 : La Matrice de Saisie
    // ==========================================
    const wsData = [
        ["Nom", "Prénom", "Classe", "Sexe", "Langue", "Groupe", "Parcours", "Sujet"]
    ];

    // Tri par classe puis par ordre alphabétique pour faciliter la lecture par les PP
    const sortedStudents = [...DB.students].sort((a,b) =>
        (a.classe || "").localeCompare(b.classe || "") ||
        (a.nom || "").localeCompare(b.nom || "")
    );

    sortedStudents.forEach(s => {
        // Si l'élève a déjà des données orales, on les pré-remplit, sinon on met le tiret par défaut
        wsData.push([
            s.nom,
            s.prenom,
            s.classe || "N/C",
            s.sexe || "M",
            s.langue || "-",
            s.groupId ? "En groupe" : "Individuel",
            s.parcours || "-",
            s.sujet || "-"
        ]);
    });

    const ws1 = XLSX.utils.aoa_to_sheet(wsData);

    // Ergonomie : Élargissement des colonnes pour la lisibilité
    ws1['!cols'] = [
        {wch: 25}, // Nom
        {wch: 20}, // Prénom
        {wch: 10}, // Classe
        {wch: 8},  // Sexe
        {wch: 15}, // Langue
        {wch: 15}, // Groupe
        {wch: 30}, // Parcours
        {wch: 45}  // Sujet
    ];
    XLSX.utils.book_append_sheet(wb, ws1, "1_Saisie_Candidats");

    // ==========================================
    // ONGLET 2 : Le Référentiel (Documentation)
    // ==========================================
    const refData = [
        ["⚠️ INFORMATIONS DE SAISIE"],
        ["Veuillez copier-coller les valeurs ci-dessous dans l'onglet '1_Saisie_Candidats' pour éviter les erreurs d'importation dans le logiciel."],
        [],
        ["🌍 LANGUES DISPONIBLES :"],
        ["-"], // Valeur par défaut
    ];

    // Injection dynamique des langues configurées
    if (DB.oralConfig && DB.oralConfig.languages) {
        DB.oralConfig.languages.forEach(l => refData.push([l]));
    } else {
        refData.push(["(Aucune langue configurée dans le logiciel)"]);
    }

    refData.push(
        [],
        ["👥 OPTIONS DE GROUPE :"],
        ["Individuel"],
        ["En groupe"],
        [],
        ["🎯 PARCOURS ET SUJETS ASSOCIÉS :"],
        ["-"] // Valeur par défaut
    );

    // Injection dynamique de l'arborescence Parcours -> Sujets
    if (DB.oralConfig && DB.oralConfig.themes) {
        Object.keys(DB.oralConfig.themes).forEach(theme => {
            refData.push([`▶ PARCOURS : ${theme}`]);
            const subjects = DB.oralConfig.themes[theme];
            if (subjects && subjects.length > 0) {
                subjects.forEach(sub => refData.push([`    ↳ SUJET : ${sub}`]));
            } else {
                refData.push([`    ↳ (Aucun sujet configuré)`]);
            }
        });
    } else {
        refData.push(["(Aucun parcours configuré dans le logiciel)"]);
    }

    const ws2 = XLSX.utils.aoa_to_sheet(refData);
    ws2['!cols'] = [{wch: 90}]; // Colonne très large pour lire les longs sujets
    XLSX.utils.book_append_sheet(wb, ws2, "2_Données_Référence");

    // ==========================================
    // EXPORTATION
    // ==========================================
    const year = DB.config.year || new Date().getFullYear();
    XLSX.writeFile(wb, `Matrice_Saisie_Oral_${year}.xlsx`);
};

/**
 * @why Ingère la matrice Excel et met à jour les données des candidats à l'oral en mémoire.
 * Version expurgée de l'auto-sauvegarde pour laisser le contrôle du fichier à l'utilisateur.
 * Cible le sous-objet DB.oralConfig.students et gère l'auto-intégration.
 *
 * @param {Event} event - L'événement onchange de l'input type="file"
 */
window.processOralExcelImport = function(event) {
    if (typeof XLSX === 'undefined') return alert("⚠️ La librairie XLSX n'est pas chargée.");

    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();

    reader.onload = function(e) {
        try {
            const data = new Uint8Array(e.target.result);
            const workbook = XLSX.read(data, { type: 'array' });

            // 1. Ciblage de l'onglet (résilient si renommé par erreur)
            const sheetName = workbook.SheetNames.includes("1_Saisie_Candidats")
                ? "1_Saisie_Candidats"
                : workbook.SheetNames[0];

            const worksheet = workbook.Sheets[sheetName];
            const jsonData = XLSX.utils.sheet_to_json(worksheet, { defval: "" });

            let successCount = 0;
            let errorCount = 0;

            // SÉCURITÉ : S'assurer que le vivier oral existe
            if (!DB.oralConfig) DB.oralConfig = {};
            if (!DB.oralConfig.students) DB.oralConfig.students = [];

            // 2. Traitement ligne par ligne
            jsonData.forEach(row => {
                const getVal = (keywords) => {
                    const key = Object.keys(row).find(k => keywords.some(kw => k.toLowerCase().includes(kw)));
                    return key ? String(row[key]).trim() : "";
                };

                const nom = getVal(['nom']);
                const prenom = getVal(['prénom', 'prenom']);
                const langue = getVal(['langue']);
                const groupe = getVal(['groupe']);
                const parcours = getVal(['parcours']);
                const sujet = getVal(['sujet']);

                if (!nom) return; // Ignore les lignes vides

                // 3. Recherche dans le vivier de l'oral (Tolérance majuscules/minuscules)
                let studentOral = DB.oralConfig.students.find(s =>
                    s.nom === nom.toUpperCase() &&
                    (s.prenom || "").toLowerCase() === prenom.toLowerCase()
                );

                // 4. AUTO-INTÉGRATION : S'il n'y est pas, on le récupère du collège global
                if (!studentOral) {
                    const studentGlobal = DB.students.find(s =>
                        s.nom === nom.toUpperCase() &&
                        (s.prenom || "").toLowerCase() === prenom.toLowerCase()
                    );

                    if (studentGlobal) {
                        studentOral = JSON.parse(JSON.stringify(studentGlobal)); // Clone propre
                        DB.oralConfig.students.push(studentOral);
                    }
                }

                // 5. Hydratation des données en mémoire
                if (studentOral) {
                    studentOral.langue = (langue && langue !== "-") ? langue : null;
                    studentOral.parcours = (parcours && parcours !== "-") ? parcours : "Général";
                    studentOral.sujet = (sujet && sujet !== "-") ? sujet : null;

                    // Logique de création de Groupe
                    if (groupe.toLowerCase() === "en groupe" && studentOral.sujet) {
                        const subjectSlug = studentOral.sujet.toLowerCase().replace(/[^a-z0-9]/g, '').substring(0, 20);
                        studentOral.groupId = `grp_oral_${subjectSlug}`;
                    } else {
                        studentOral.groupId = null;
                    }

                    // Répercussion dans la base globale pour cohérence
                    const studentGlobal = DB.students.find(s => s.nom === nom.toUpperCase() && (s.prenom || "").toLowerCase() === prenom.toLowerCase());
                    if (studentGlobal) {
                        studentGlobal.langue = studentOral.langue;
                        studentGlobal.parcours = studentOral.parcours;
                        studentGlobal.sujet = studentOral.sujet;
                        studentGlobal.groupId = studentOral.groupId;
                    }

                    successCount++;
                } else {
                    errorCount++;
                    console.warn(`⚠️ Élève non reconnu dans le fichier : ${nom} ${prenom}`);
                }
            });

            // 6. Nettoyage et rafraîchissement DOM
            event.target.value = "";

            // Rafraîchissement du tableau visuel
            if (typeof renderOralStudentsTable === 'function') renderOralStudentsTable();

            // Affichage du bilan
            let msg = `✅ Importation réussie ! ${successCount} dossiers ont été mis à jour en mémoire.`;
            if (errorCount > 0) msg += `\n⚠️ ${errorCount} lignes ignorées (Élèves introuvables).`;
            msg += `\n\nN'oubliez pas de sauvegarder votre projet manuellement.`;

            alert(msg);

        } catch (err) {
            console.error(err);
            alert("❌ Erreur de lecture. Le fichier est peut-être corrompu ou ouvert dans Excel.");
        }
    };

    reader.onerror = () => alert("❌ Échec de la lecture du fichier par le navigateur.");
    reader.readAsArrayBuffer(file);
};

/**
 * @why Exporte l'intégralité des données des candidats à l'oral vers un fichier Excel.
 * Permet au secrétariat ou à la direction d'avoir une vue d'ensemble, d'archiver les choix,
 * et de vérifier la composition exacte des groupes avant de lancer la répartition algorithmique.
 */
window.exportOralStudentsData = function() {
    if (typeof XLSX === 'undefined') return alert("⚠️ La librairie XLSX n'est pas chargée.");

    // Sécurité : Vérification de l'existence des données de l'oral
    if (!DB.oralConfig || !DB.oralConfig.students || DB.oralConfig.students.length === 0) {
        return alert("⚠️ Aucun élève n'est actuellement inscrit dans le vivier de l'épreuve orale.");
    }

    const wb = XLSX.utils.book_new();

    // 1. Initialisation des en-têtes de colonnes
    const wsData = [
        ["Nom", "Prénom", "Classe", "Sexe", "Langue", "Type de passage", "Parcours", "Sujet", "Composition du groupe"]
    ];

    // 2. Tri pour une lecture plus aisée (par classe puis par ordre alphabétique)
    const sortedStudents = [...DB.oralConfig.students].sort((a,b) =>
        (a.classe || "").localeCompare(b.classe || "") ||
        (a.nom || "").localeCompare(b.nom || "")
    );

    // 3. Moteur d'extraction et de formatage des lignes
    sortedStudents.forEach(student => {
        let composition = "-";

        // Détection et formatage des membres du groupe
        if (student.groupId) {
            const groupMembers = DB.oralConfig.students.filter(s => s.groupId === student.groupId);
            // On formate la liste des noms (ex: "DUPONT Jean, MARTIN Alice")
            composition = groupMembers.map(m => `${m.nom.toUpperCase()} ${m.prenom}`).join(", ");
        }

        wsData.push([
            student.nom,
            student.prenom,
            student.classe || "N/C",
            student.sexe || "M",
            student.langue || "-",
            student.groupId ? "En groupe" : "Individuel",
            student.parcours || "Général",
            student.sujet || "-",
            composition // La colonne calculée dynamiquement
        ]);
    });

    // 4. Création de la feuille et ajustement ergonomique des colonnes
    const ws = XLSX.utils.aoa_to_sheet(wsData);

    ws['!cols'] = [
        {wch: 25}, // Nom
        {wch: 20}, // Prénom
        {wch: 10}, // Classe
        {wch: 8},  // Sexe
        {wch: 15}, // Langue
        {wch: 15}, // Type de passage
        {wch: 30}, // Parcours
        {wch: 45}, // Sujet
        {wch: 50}  // Composition groupe (Large pour contenir plusieurs noms)
    ];

    XLSX.utils.book_append_sheet(wb, ws, "Donnees_Oral");

    // 5. Sauvegarde du fichier
    const year = DB.config.year || new Date().getFullYear();
    XLSX.writeFile(wb, `Export_Complet_Oral_${year}.xlsx`);
};

function renderOralStudentsTable() {
    const body = document.getElementById('oral-students-body');
    const searchInput = document.getElementById('search-oral-student');
    const search = searchInput ? searchInput.value.toLowerCase() : "";
    if (!body) return;

    body.innerHTML = '';

    window.oralConfig.students.forEach(s => {
        if (s.nom.toLowerCase().includes(search) || s.classe.toLowerCase().includes(search)) {
            const tr = document.createElement('tr');
            tr.style.borderBottom = "1px solid #d5d9f3";
            tr.style.cursor = "pointer";

            tr.onmouseenter = () => tr.style.backgroundColor = "#f7f8ff";
            tr.onmouseleave = () => tr.style.backgroundColor = "transparent";

            tr.onclick = (e) => {
                if(e.target.tagName !== 'BUTTON') openEditModal(s.id);
            };

            // J'ai ajouté la ligne <td> pour le sexe juste après la classe
            tr.innerHTML = `
                <td style="padding: 12px;"><b>${escapeHTML(s.nom.toUpperCase())}</b> ${escapeHTML(s.prenom)}</td>
                <td style="padding: 12px;"><span style="background:#d5d9f3; padding:2px 6px; border-radius:4px; font-size:0.85em;">${escapeHTML(s.classe)}</span></td>
                <td style="padding: 12px; font-weight: bold; color: #656d70;">${s.sexe || '?'}</td>
				<td style="padding: 12px; text-align:center; font-size: 1.2rem;"><span onclick="event.stopPropagation(); togglePriority('${s.id}')" style="cursor:pointer; filter: ${s.isPriority ? 'none' : 'grayscale(1) opacity(0.2)'};" title="${s.isPriority ? 'Prioritaire' : 'Cliquer pour rendre prioritaire'}">⭐</span></td>
                <td style="padding: 12px;">${escapeHTML(s.langue || '-')}</td>
                <td style="padding: 12px;">${s.groupId ? '👥 <small>En groupe</small>' : '👤 <small>Individuel</small>'}</td>
                <td style="padding: 12px;">${escapeHTML(s.parcours || '-')}</td>
                <td style="padding: 12px; font-size: 0.9em; color: #4b5254;">${escapeHTML(s.sujet || '-')}</td>
                <td style="padding: 12px;">
                    <button onclick="openEditModal('${s.id}')" style="background: white; border: 1px solid #161541; color: #161541; padding: 5px 10px; border-radius: 4px; cursor:pointer;">Modifier</button>
                </td>
            `;
            body.appendChild(tr);
        }
    });
}

window.togglePriority = function(id) {
    const s = window.oralConfig.students.find(st => st.id == id);
    if (s) {
        s.isPriority = !s.isPriority;
        renderOralStudentsTable();
        if (typeof autoSave === 'function') autoSave();
    }
};

/**
 * @why Ouvre la modal de modification d'un élève et pré-remplit les champs,
 * y compris la nouvelle option de priorité ⭐.
 */
function openEditModal(studentId) {
    // 1. Recherche de l'élève (gestion flexible du type d'ID)
    const student = window.oralConfig.students.find(s => s.id == studentId);
    if (!student) return;

    // 2. Remplissage des champs de base
    document.getElementById('edit-student-id').value = studentId;
    document.getElementById('edit-modal-title').textContent = `Modification : ${student.nom} ${student.prenom}`;

    // 3. Gestion de la case à cocher Priorité ⭐
    const prioCheckbox = document.getElementById('edit-oral-priority');
    if (prioCheckbox) {
        prioCheckbox.checked = student.isPriority || false;
    }

    // 4. Remplissage dynamique des menus déroulants (Langues)
    const langSelect = document.getElementById('edit-oral-lang');
    langSelect.innerHTML = '<option value="">Aucune</option>' +
        window.oralConfig.languages.map(l =>
            `<option value="${l}" ${student.langue === l ? 'selected' : ''}>${l}</option>`
        ).join('');

    // 5. Remplissage dynamique des parcours
    const parcoursSelect = document.getElementById('edit-oral-parcours');
    parcoursSelect.innerHTML = '<option value="">Choisir un parcours...</option>' +
        Object.keys(window.oralConfig.themes).map(t =>
            `<option value="${t}" ${student.parcours === t ? 'selected' : ''}>${t}</option>`
        ).join('');

    // 6. Mise à jour des dépendances (Sujets et Groupes)
    updateSubThemeDropdown(student.sujet);
    refreshGroupDisplay(student);

    // 7. Affichage de la modal
    document.getElementById('modal-edit-student').style.display = 'flex';
}

function updateSubThemeDropdown(selectedSujet = "") {
    const p = document.getElementById('edit-oral-parcours').value;
    const sSelect = document.getElementById('edit-oral-sujet');
    if (!p || !window.oralConfig.themes[p]) {
        sSelect.innerHTML = '<option value="">Sélectionnez d\'abord un parcours</option>';
        return;
    }
    sSelect.innerHTML = window.oralConfig.themes[p].map(s => `<option value="${s}" ${selectedSujet === s ? 'selected' : ''}>${s}</option>`).join('');
}

function refreshGroupDisplay(student) {
    const list = document.getElementById('group-members-list');
    list.innerHTML = '';

    if (student.groupId) {
        const members = window.oralConfig.students.filter(s => s.groupId === student.groupId);
        members.forEach(m => {
            const span = document.createElement('span');
            span.style.cssText = "background: #161541; color: white; padding: 5px 12px; border-radius: 20px; font-size: 0.85em; display: flex; align-items: center; gap: 8px;";
            span.innerHTML = `<span>${escapeHTML(m.nom)} ${escapeHTML(m.prenom)} (${escapeHTML(m.classe)})</span>`;

            const delBtn = document.createElement('b');
            delBtn.innerHTML = '×';
            delBtn.style.cursor = 'pointer';
            delBtn.onclick = () => { m.groupId = null; refreshGroupDisplay(student); };

            span.appendChild(delBtn);
            list.appendChild(span);
        });
    } else {
        list.innerHTML = '<span style="color:#9aa0a2; font-size:0.9em; padding:5px;">Individuel</span>';
    }

    const addSelect = document.getElementById('add-to-group-select');
    const available = window.oralConfig.students
        .filter(s => s.id !== student.id && (!student.groupId || s.groupId !== student.groupId))
        .sort((a, b) => a.nom.localeCompare(b.nom));

    addSelect.innerHTML = '<option value="">Sélectionner un élève...</option>' +
        available.map(s => `<option value="${s.id}">${escapeHTML(s.nom)} ${escapeHTML(s.prenom)} [${escapeHTML(s.classe)}]</option>`).join('');
}

function handleAddMemberClick() {
    const studentId = document.getElementById('edit-student-id').value;
    const addedId = document.getElementById('add-to-group-select').value;
    if (!addedId) return;

    const mainStudent = window.oralConfig.students.find(s => s.id == studentId);
    const targetStudent = window.oralConfig.students.find(s => s.id == addedId);

    if (!mainStudent.groupId) mainStudent.groupId = "GRP-" + Date.now();
    targetStudent.groupId = mainStudent.groupId;
    refreshGroupDisplay(mainStudent);
}

function closeEditModal() {
    document.getElementById('modal-edit-student').style.display = 'none';
}

// L'UNIQUE gestionnaire d'enregistrement mis à jour
document.getElementById('form-edit-student').addEventListener('submit', function(e) {
    e.preventDefault();

    const id = document.getElementById('edit-student-id').value;
    const student = window.oralConfig.students.find(s => s.id == id);
    if (!student) return;

    // --- 1. RÉCUPÉRATION DES NOUVELLES VALEURS (Y COMPRIS L'ÉTOILE) ---
    const newLang = document.getElementById('edit-oral-lang').value;
    const newParcours = document.getElementById('edit-oral-parcours').value;
    const newSujet = document.getElementById('edit-oral-sujet').value;
    const newPriority = document.getElementById('edit-oral-priority').checked; // <--- BIEN RÉCUPÉRER ICI

    // --- 2. APPLICATION DES MODIFICATIONS ---
    if (student.groupId) {
        // Si l'élève est en groupe, on applique les changements à tout le groupe
        window.oralConfig.students.forEach(s => {
            if (s.groupId === student.groupId) {
                s.langue = newLang;
                s.parcours = newParcours;
                s.sujet = newSujet;
                s.isPriority = newPriority; // <--- APPLIQUÉ AU GROUPE
            }
        });
    } else {
        // Élève individuel
        student.langue = newLang;
        student.parcours = newParcours;
        student.sujet = newSujet;
        student.isPriority = newPriority; // <--- APPLIQUÉ À L'INDIVIDU
    }

    // --- 3. FINALISATION ---
    closeEditModal();
    renderOralStudentsTable(); // Relance le rendu du tableau pour voir l'étoile changer

    // Synchronisation et sauvegarde
    if (typeof syncOralDistributionData === 'function') {
        syncOralDistributionData();
    }

    if (typeof autoSave === 'function') {
        autoSave();
    }
});
