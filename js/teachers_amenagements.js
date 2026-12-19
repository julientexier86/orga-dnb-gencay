// === MODULE: teachers_amenagements ===
// --- MODULE ETIQUETTES (CODE RETOUR V5) ---

// --- MODULE ETIQUETTES (VERSION V5 RÉPARÉE) ---
// --- FONCTIONS UTILITAIRES MANQUANTES ---

function generateUniqueId() {
    return '_' + Math.random().toString(36).substr(2, 9);
}

function saveDB() {
    if (typeof autoSave === 'function') {
        autoSave();
    } else {
        safeSetItem('DNB_Manager_Current', JSON.stringify(DB));
    }
}

function jsArg(value) {
    return escapeHTML(JSON.stringify(String(value ?? "")));
}

// ----------------------------------------
function addLabel() {
    // Récupération des champs (inputs en haut de la liste)
    const codeInput = document.getElementById('newAmenCode');
    const nameInput = document.getElementById('newAmenName'); // Champ description ajouté
    const colorInput = document.getElementById('newAmenColor');

    const code = codeInput.value.trim().toUpperCase();
    const name = nameInput ? nameInput.value.trim() : ""; // Sécurité si le champ n'est pas là
    const color = colorInput.value;

    if (!code) return showToast("Le CODE est obligatoire !", 'error');

    // Initialisation DB si besoin
    if (!DB.config) DB.config = {};
    if (!DB.config.labels) DB.config.labels = [];

    // Vérif doublon
    if (DB.config.labels.find(l => l.code === code)) {
        return showToast("Ce CODE existe déjà !", 'error');
    }

    // Ajout
    DB.config.labels.push({
        id: generateUniqueId(),
        code: code,
        name: name,
        color: color
    });

    // Reset des champs
    codeInput.value = '';
    if (nameInput) nameInput.value = '';

    saveDB();
    renderLabels();
}

function editLabel(oldCode) {
    const label = DB.config.labels.find(l => l.code === oldCode);
    if (!label) return;
    openFormModal({
        titre: `Modifier l'aménagement ${label.code}`,
        champs: [
            { id: 'code', label: 'Code (court)', value: label.code, required: true },
            { id: 'name', label: 'Description', value: label.name || '' },
            { id: 'color', label: 'Couleur', type: 'color', value: /^#[0-9a-f]{6}$/i.test(label.color || '') ? label.color : '#5b3df5' },
            { id: 'isole', label: 'Exige une salle individuelle (secrétaire scripteur)', type: 'checkbox', value: labelExigeSalleIndividuelle(label.code),
              aide: "L'assistant de répartition place alors l'élève seul, dans une salle marquée « salle individuelle »." },
            { id: 'reformulation', label: 'Regroupé en salle de reformulation (aides orales)', type: 'checkbox', value: labelSalleReformulation(label.code),
              aide: "L'assistant place ces élèves ensemble dans les salles cochées « Reformulation »." }
        ],
        valider: v => {
            const newCode = v.code.toUpperCase();
            if (newCode !== oldCode && DB.config.labels.some(l => l.code === newCode)) return `Le code ${newCode} existe déjà.`;
            if (newCode !== oldCode) {
                DB.students.forEach(s => {
                    if (s.labels && s.labels.includes(oldCode)) s.labels[s.labels.indexOf(oldCode)] = newCode;
                });
            }
            label.code = newCode;
            label.name = v.name;
            label.color = v.color;
            label.isole = v.isole;
            label.reformulation = v.isole ? false : v.reformulation;
            saveDB();
            renderLabels();
        }
    });
}

function deleteLabel(code) {
    if (code === 'TTEMPS') return showToast("Impossible de supprimer le label système TTEMPS.", 'warning');

    showConfirm("Supprimer ce label ?", () => {
        DB.config.labels = DB.config.labels.filter(l => l.code !== code);

        // Nettoyage élèves
        DB.students.forEach(s => {
            if (s.labels) s.labels = s.labels.filter(l => l !== code);
        });

        saveDB();
        renderLabels();
    });
}

// Filtre de la vue Aménagements : codes sélectionnés (un élève s'affiche s'il a l'un d'eux)
const amenFiltre = new Set();
let amenTri = 'nom'; // 'nom' ou 'type'

function labelsAvecSecours() {
    if (!DB.config) DB.config = {};
    if (!DB.config.labels || DB.config.labels.length === 0) {
        DB.config.labels = DEFAULT_LABELS.map(def => ({ id: generateUniqueId(), ...def }));
        saveDB();
    }
    return DB.config.labels;
}

function nbElevesAvec(code) {
    return (DB.students || []).filter(s => (s.labels || []).includes(code)).length;
}

function basculerFiltreAmen(code) {
    if (amenFiltre.has(code)) amenFiltre.delete(code); else amenFiltre.add(code);
    renderLabels();
    renderAmenagements();
}

function viderFiltreAmen() {
    amenFiltre.clear();
    renderLabels();
    renderAmenagements();
}

function renderLabels() {
    const list = document.getElementById('labelsList');
    const labels = labelsAvecSecours();
    if (!list) return;

    let html = '';
    labels.forEach(l => {
        const n = nbElevesAvec(l.code);
        const actif = amenFiltre.has(l.code);
        html += `
        <div class="amen-code${actif ? ' is-filtre' : ''}" style="border-left: 5px solid ${escapeHTML(l.color)}">
            <button type="button" class="amen-code-filtre" onclick="basculerFiltreAmen(${jsArg(l.code)})" aria-pressed="${actif}" title="${actif ? 'Retirer ce filtre' : 'Afficher seulement les élèves qui ont cet aménagement'}">
                <strong>${escapeHTML(l.code)}</strong>
                <span class="amen-code-nom">${escapeHTML(l.name || '')}</span>
                ${labelExigeSalleIndividuelle(l.code) ? '<span class="badge-solo" title="Exige une salle individuelle">salle individuelle</span>' : ''}
                ${!labelExigeSalleIndividuelle(l.code) && labelSalleReformulation(l.code) ? '<span class="badge-solo" title="Regroupé en salle de reformulation">reformulation</span>' : ''}
                <span class="amen-code-nb" title="Nombre d'élèves">${n}</span>
            </button>
            <div class="amen-code-actions">
                <button class="btn btn-sm btn-warning" onclick="editLabel(${jsArg(l.code)})" aria-label="Modifier ${escapeHTML(l.code)}">✏️</button>
                <button class="btn btn-sm btn-danger" onclick="deleteLabel(${jsArg(l.code)})" aria-label="Supprimer ${escapeHTML(l.code)}">🗑️</button>
            </div>
        </div>`;
    });
    list.innerHTML = html;
}

function toggleStudentLabel(studentId, code, btnElement) {
    const s = DB.students.find(st => normalizeStudentId(st.id) === normalizeStudentId(studentId));
    if (!s) return;
    if (!s.labels) s.labels = [];

    // 1. Mise à jour des DONNÉES (Invisible)
    const labelConfig = DB.config.labels.find(l => l.code === code);
    let isActive = false;

    if (s.labels.includes(code)) {
        // Retrait
        s.labels = s.labels.filter(l => l !== code);
        if (code === 'TTEMPS') s.tt = false;
        isActive = false;
    } else {
        // Ajout
        s.labels.push(code);
        if (code === 'TTEMPS') s.tt = true;
        isActive = true;
    }

    // 2. Mise à jour VISUELLE INSTANTANÉE (Chirurgicale)
    // On modifie directement le style de l'élément cliqué (btnElement)
    if (btnElement) {
        btnElement.style.opacity = isActive ? "1" : "0.2";
        btnElement.style.border = isActive ? `2px solid ${labelConfig.color}` : "1px solid #c3c8ec";
        btnElement.style.fontWeight = isActive ? "bold" : "normal";

        // Petit effet de "scale" pour sentir le clic
        btnElement.style.transform = "scale(0.95)";
        setTimeout(() => btnElement.style.transform = "scale(1)", 100);
    }

    // Les codes MH de l'élève suivent le clic (sinon un nouvel import remettrait ce qui a été retiré)
    if (s.incluscol && typeof incluscolLabelPour === 'function') {
        if (isActive) {
            if (/^MH\d{3}$/.test(code) && !s.incluscol.codes.includes(code)) s.incluscol.codes = [...s.incluscol.codes, code].sort();
        } else {
            s.incluscol.codes = s.incluscol.codes.filter(c => incluscolLabelPour(c) !== code);
        }
    }

    // On NE relance PAS renderAmenagements() ici (latence) : seuls les compteurs sont mis à jour.
    saveDB();
    renderLabels();
    if (amenEditeursOuverts.has(normalizeStudentId(s.id))) renderAmenagements();
}

// --- FONCTION DE GÉNÉRATION DES FILTRES MEF (ALIGNEMENT GAUCHE FORCÉ) ---
function updateMefCheckboxes() {
    const container = document.getElementById('mefCheckContainer');
    if (!container) return;

    // Récupération des MEF uniques
    const allMefs = [...new Set(DB.students.map(s => s.mef).filter(m => m && m.trim() !== ""))].sort();

    if (allMefs.length === 0) {
        container.innerHTML = '<div style="padding:10px; color:#9aa0a2; font-style:italic; text-align:left;">Aucun MEF détecté.</div>';
        return;
    }

    // Sauvegarde de l'état
    const existingChecks = Array.from(container.querySelectorAll('input:checked')).map(i => i.value);
    const isFirstRun = (container.querySelectorAll('input').length === 0);

    let html = '';
    allMefs.forEach(mef => {
        const checked = isFirstRun ? 'checked' : (existingChecks.includes(mef) ? 'checked' : '');

        // C'est ICI que l'alignement se joue : "justify-content: flex-start" = GAUCHE
        html += `
        <label style="display:flex !important; align-items:center !important; justify-content:flex-start !important; width:100% !important; margin-bottom:2px !important; padding:2px !important; cursor:pointer !important; text-align:left !important;">
 <input type="checkbox" class="mef-checkbox" value="${mef}" ${checked} onchange="renderAmenagements()" style="margin:0 10px 0 0 !important; width:auto !important;">
            <span title="${mef}" style="font-size:0.85rem !important; white-space:nowrap !important; overflow:hidden !important; text-overflow:ellipsis !important; text-align:left !important;">${mef}</span>
        </label>`;
    });

    container.innerHTML = html;
}

// --- 2. AFFICHAGE PRINCIPAL ---
function badgesAmenagement(s) {
    return (DB.config.labels || []).map(l => {
        const actif = (s.labels || []).includes(l.code);
        const style = actif
            ? `background:${escapeHTML(l.color)}; color:white; border:1px solid ${escapeHTML(l.color)};`
            : `background:white; color:#8a8fb0; border:1px solid #d5d9f3;`;
        return `<button type="button" class="amen-badge" aria-pressed="${actif}" title="${escapeHTML(l.name || l.code)}"
                   onclick="toggleStudentLabel(${jsArg(normalizeStudentId(s.id))}, ${jsArg(l.code)}, this)" style="${style}">${escapeHTML(l.code)}</button>`;
    }).join('');
}

// Élèves dont le détail (exceptions) est déplié
const amenEditeursOuverts = new Set();

function basculerEditeurAmen(id) {
    const k = normalizeStudentId(id);
    if (amenEditeursOuverts.has(k)) amenEditeursOuverts.delete(k); else amenEditeursOuverts.add(k);
    renderAmenagements();
}

function marqueExceptions(s) {
    const inc = s.incluscol;
    if (!inc || !(inc.origine || []).length) return '';
    const modif = inc.codes.some(c => !inc.origine.includes(c)) || inc.origine.some(c => !inc.codes.includes(c));
    return modif ? ' <span class="amen-exception" title="Aménagements modifiés par rapport à INCLUSCOL">exception</span>' : '';
}

function ligneAmenagement(s) {
    const k = normalizeStudentId(s.id);
    const ouvert = amenEditeursOuverts.has(k);
    let html = `<tr>
        <td style="font-weight:600;">
          <button type="button" class="amen-editer" aria-expanded="${ouvert}" title="Détail et exceptions"
                  aria-label="Détail des aménagements de ${escapeHTML(s.nom)} ${escapeHTML(s.prenom)}" onclick="basculerEditeurAmen(${jsArg(k)})">✏️</button>
          ${escapeHTML(s.nom)} <span style="font-weight:normal; font-size:0.9em">${escapeHTML(s.prenom)}</span>${marqueExceptions(s)}</td>
        <td style="text-align:center; font-size:0.85rem;">${escapeHTML(s.classe || '')}</td>
        <td style="text-align:center; font-size:0.8rem; color:#161541;">${escapeHTML(s.mef || '-')}</td>
        <td>${badgesAmenagement(s)}</td>
    </tr>`;
    if (ouvert && typeof incluscolEditeurHtml === 'function') {
        html += `<tr class="amen-detail"><td colspan="4">${incluscolEditeurHtml(s)}</td></tr>`;
    }
    return html;
}

window.renderAmenagements = function () {
    const mefContainer = document.getElementById('mefCheckContainer');
    if (mefContainer && (!mefContainer.innerHTML.includes('input') && DB.students.length > 0)) updateMefCheckboxes();

    const tbody = document.getElementById('amenBody');
    if (!tbody) return;
    labelsAvecSecours();

    const searchVal = document.getElementById('amenSearchInput') ? document.getElementById('amenSearchInput').value.toLowerCase() : "";
    const checkboxes = document.querySelectorAll('.mef-checkbox');
    const checkedMefs = Array.from(checkboxes).filter(cb => cb.checked).map(cb => cb.value);
    const ignoreMefFilter = (checkboxes.length === 0);
    const triSel = document.getElementById('amenTri');
    if (triSel) amenTri = triSel.value;

    const filtered = DB.students.filter(s => {
        if (searchVal && !String(s.nom || '').toLowerCase().includes(searchVal) && !String(s.prenom || '').toLowerCase().includes(searchVal)) return false;
        if (!ignoreMefFilter) {
            if (s.mef && !checkedMefs.includes(s.mef)) return false;
            if (!s.mef && checkedMefs.length === 0) return false;
        }
        if (amenFiltre.size && !(s.labels || []).some(c => amenFiltre.has(c))) return false;
        return true;
    }).sort((a, b) => String(a.nom || '').localeCompare(String(b.nom || ''), 'fr') || String(a.prenom || '').localeCompare(String(b.prenom || ''), 'fr'));

    // Bandeau de filtre actif
    const bandeau = document.getElementById('amenFiltreInfo');
    if (bandeau) {
        bandeau.hidden = amenFiltre.size === 0;
        bandeau.innerHTML = amenFiltre.size
            ? `Filtre : ${[...amenFiltre].map(c => `<b>${escapeHTML(c)}</b>`).join(' ou ')} — ${filtered.length} élève(s) <button type="button" class="btn btn-sm btn-secondary" onclick="viderFiltreAmen()">Tout afficher</button>`
            : '';
    }

    let html = '';
    if (amenTri === 'type') {
        // Un groupe par aménagement (dans l'ordre des codes) ; un élève apparaît dans chacun de ses groupes
        const codes = (DB.config.labels || []).filter(l => !amenFiltre.size || amenFiltre.has(l.code));
        codes.forEach(l => {
            const groupe = filtered.filter(s => (s.labels || []).includes(l.code));
            if (!groupe.length) return;
            html += `<tr class="amen-groupe"><th colspan="4" scope="colgroup" style="border-left:6px solid ${escapeHTML(l.color)}">${escapeHTML(l.code)} — ${escapeHTML(l.name || '')} <span>${groupe.length} élève(s)${labelExigeSalleIndividuelle(l.code) ? ' · salle individuelle' : (labelSalleReformulation(l.code) ? ' · salle de reformulation' : '')}</span></th></tr>`;
            html += groupe.map(ligneAmenagement).join('');
        });
        const sans = filtered.filter(s => !(s.labels || []).length);
        if (!amenFiltre.size && sans.length) {
            html += `<tr class="amen-groupe"><th colspan="4" scope="colgroup">Sans aménagement <span>${sans.length} élève(s)</span></th></tr>`;
            html += sans.map(ligneAmenagement).join('');
        }
    } else {
        html = filtered.map(ligneAmenagement).join('');
    }
    tbody.innerHTML = html || `<tr><td colspan="4" style="padding:14px; color:#656d70; font-style:italic;">Aucun élève ne correspond.</td></tr>`;
};
// =========================================================
// === MODULE EXPORT AMÉNAGEMENTS (AJOUT MANQUANT) ===
// =========================================================

function openAmenagOptions() {
    const hasDistrib = DB.distribution && Object.keys(DB.distribution).length > 0;

    // --- A. CRÉATION DU FOND (OVERLAY) ---
    const overlay = document.createElement('div');
    Object.assign(overlay.style, {
        position: 'fixed', top: '0', left: '0', width: '100%', height: '100%',
        backgroundColor: 'rgba(0,0,0,0.6)', zIndex: '9999',
        display: 'flex', justifyContent: 'center', alignItems: 'center'
    });

    // --- B. CRÉATION DE LA FENÊTRE (MODAL) ---
    const modal = document.createElement('div');
    Object.assign(modal.style, {
        backgroundColor: 'white', padding: '30px', borderRadius: '12px',
        boxShadow: '0 10px 25px rgba(0,0,0,0.2)', textAlign: 'center',
        maxWidth: '820px', width: '94%', fontFamily: 'Helvetica, sans-serif'
    });

    modal.innerHTML = `<h3 style="color:#161541; margin-top:0;">♿ Liste des Aménagements</h3>`;

    const btnContainer = document.createElement('div');
    Object.assign(btnContainer.style, {
        display: 'flex', flexWrap: 'wrap', gap: '16px', marginTop: '25px', justifyContent: 'center'
    });

    // Fonction Helper pour les Cartes
    function createCard(emoji, title, desc, color, action) {
        const card = document.createElement('div');
        Object.assign(card.style, {
            flex: '1 1 160px', padding: '20px', border: '2px solid #d5d9f3', borderRadius: '10px',
            cursor: 'pointer', transition: 'all 0.2s', backgroundColor: '#f7f8ff'
        });

        card.innerHTML = `
            <div style="font-size:40px; margin-bottom:10px;">${emoji}</div>
            <div style="font-weight:bold; color:${color}; font-size:16px;">${title}</div>
            <div style="font-size:12px; color:#656d70; margin-top:5px;">${desc}</div>
        `;

        card.onmouseenter = () => { card.style.borderColor = color; card.style.backgroundColor = 'white'; card.style.transform = 'translateY(-3px)'; };
        card.onmouseleave = () => { card.style.borderColor = '#d5d9f3'; card.style.backgroundColor = '#f7f8ff'; card.style.transform = 'translateY(0)'; };

        card.onclick = () => {
            document.body.removeChild(overlay);
            action();
        };
        return card;
    }

    // Option 1 : Alphabétique
    const btnAlpha = createCard(
        "🔤",
        "Alphabétique",
        "Liste complète triée de A à Z (Avec salle)",
        "#161541",
        () => exportAmenagPDF('alpha')
    );

    // Option 2 : Par Salle
    const btnRoom = createCard(
        "🏫",
        "Par Salle",
        hasDistrib ? "Groupé par salle d'examen" : "⚠️ Répartition requise !",
        hasDistrib ? "#7d6224" : "#9aa0a2",
        () => {
            if (!hasDistrib) showToast("⚠️ Veuillez d'abord effectuer la répartition dans l'onglet Répartition.", 'warning');
            else exportAmenagPDF('room');
        }
    );

    const btnType = createCard(
        "🏷️",
        "Par aménagement",
        "Un groupe par type d'aménagement (Avec salle)",
        "#5b3df5",
        () => exportAmenagPDF('type')
    );

    const btnFiche = createCard(
        "🧾",
        "Fiche par élève",
        "Chaque aménagement attendu et ce qu'il faut prévoir",
        "#9a4a2e",
        () => exportFichesAmenagementsPDF()
    );

    btnContainer.appendChild(btnAlpha);
    btnContainer.appendChild(btnType);
    btnContainer.appendChild(btnFiche);
    btnContainer.appendChild(btnRoom);
    modal.appendChild(btnContainer);

    // Bouton Annuler
    const btnCancel = document.createElement('div');
    btnCancel.innerText = "Annuler";
    Object.assign(btnCancel.style, { marginTop: "20px", color: "#9aa0a2", cursor: "pointer", fontSize: "14px", textDecoration: "underline" });
    btnCancel.onclick = () => document.body.removeChild(overlay);
    modal.appendChild(btnCancel);

    overlay.appendChild(modal);
    document.body.appendChild(overlay);
}

// --- EXPORT PDF AMÉNAGEMENTS (AVEC MEF) ---
window.exportAmenagPDF = function (sortMode) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    // En-tête commun (bloc-marque, établissement, session)
    const yTitre = drawExamPdfHeader(doc, {
        title: `Liste des aménagements ${typeof getExamDisplayName === 'function' ? getExamDisplayName() : 'DNB Blanc'}`,
        subtitle: sortMode === 'room' ? "Trié par salle" : (sortMode === 'type' ? "Groupé par type d'aménagement" : ""), y: 8, compact: true
    });

    let studentRoomMap = {};
    if (DB.distribution) {
        Object.keys(DB.distribution).forEach(roomName => {
            DB.distribution[roomName].forEach(s => { studentRoomMap[s.id] = roomName; });
        });
    }

    let body = [];
    const getRow = (s, room) => [room, s.classe, s.mef || "", s.nom, s.prenom, (s.labels || []).join(', ')];

    // LOGIQUE DE TRI
    if (sortMode === 'type') {
        (DB.config.labels || []).forEach(l => {
            const groupe = DB.students.filter(s => (s.labels || []).includes(l.code))
                .sort((a, b) => String(a.nom).localeCompare(String(b.nom), 'fr'));
            if (!groupe.length) return;
            body.push([{ content: `${l.code} — ${l.name || ''} (${groupe.length} élève${groupe.length > 1 ? 's' : ''})`, colSpan: 6,
                styles: { fillColor: [229, 233, 255], textColor: [22, 21, 65], fontStyle: 'bold' } }]);
            groupe.forEach(s => body.push(getRow(s, studentRoomMap[s.id] || "-")));
        });
    } else if (sortMode === 'room') {
        const sortedRooms = Object.keys(DB.distribution).sort();
        sortedRooms.forEach(room => {
            const roomStudents = DB.distribution[room].filter(s => s.labels && s.labels.length > 0);
            roomStudents.sort((a, b) => a.nom.localeCompare(b.nom));
            roomStudents.forEach(s => body.push(getRow(s, room)));
        });
    } else {
        const sortedStudents = [...DB.students].sort((a, b) => a.nom.localeCompare(b.nom));
        sortedStudents.forEach(s => {
            if (s.labels && s.labels.length > 0) {
                body.push(getRow(s, studentRoomMap[s.id] || "-"));
            }
        });
    }

    if (body.length === 0) return showToast("Aucun élève avec aménagement trouvé.", 'warning');

    doc.autoTable({
        head: [['Salle', 'Cl.', 'MEF', 'Nom', 'Prénom', 'Aménagements']], // En-tête mis à jour
        body: body,
        startY: yTitre,
        theme: 'grid',
        headStyles: { fillColor: [44, 62, 80] },
        columnStyles: {
            0: { fontStyle: 'bold', textColor: [44, 62, 80], cellWidth: 25 },
            1: { cellWidth: 15 },
            2: { cellWidth: 20, fontSize: 8, textColor: [41, 128, 185] }, // Style colonne MEF
            5: { textColor: [230, 126, 34], fontStyle: 'bold' }
        }
    });

    doc.save(`Liste_Amenagements_${sortMode}.pdf`);
};
// =========================================================================
// === EXTENSION V4 : GESTION DES CRÉNEAUX HORAIRES & PLANNING TEMPOREL ===
// =========================================================================
