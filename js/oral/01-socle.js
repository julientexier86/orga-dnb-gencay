// === Oral DNB V2 — 01-socle ===
// (découpage de l’ancien js/oral_dnb.js, ordre de chargement significatif)
// ============================================================
// MODULE ORAL DNB V2.7 (DB.oralConfig)
// (L’ancien module DB.stage a été retiré de l’interface ; voir js/oraux_liens.js)
// Ne pas modifier sans comprendre l'architecture globale
// ============================================================

function setupOralDatabase() {
    // 1. Assurer l'existence de l'objet global DB
    if (typeof DB === 'undefined') window.DB = {};

    // 2. Création de la structure si elle n'existe pas du tout
    if (!DB.oralConfig) {
        DB.oralConfig = {
            general: { name: "", date: "", start: "", end: "" },
            pauses: [],
            languages: [],
            themes: { "Parcours Avenir": [], "Parcours Citoyen": [], "Parcours PEAC": [], "Parcours Santé": [], "Histoire des Arts": [], "EPI": [] },
            students: [],
            teachers: [],
            distribution: {}, // Le tiroir pour stocker les jurys et créneaux

            // --- Création initiale de la grille d'évaluation ---
            grille: {
                prestation: { maxPoints: 8, criteres: [] },
                contenu: { maxPoints: 12, criteres: [] },
                bonus: { enabled: true, maxPoints: 2, niveaux: [0, 1, 2] }
            }
            // -----------------------------------------------------------
        };
    }

    // 3. --- SÉCURITÉ POUR LES ANCIENNES SAUVEGARDES (Migration) ---
    // Si on charge un ancien fichier qui n'avait pas encore ces tiroirs, on les crée.
    if (!DB.oralConfig.teachers) DB.oralConfig.teachers = [];
    if (!DB.oralConfig.students) DB.oralConfig.students = [];
    if (!DB.oralConfig.pauses) DB.oralConfig.pauses = [];
    if (!DB.oralConfig.languages) DB.oralConfig.languages = [];
    if (!DB.oralConfig.general) DB.oralConfig.general = {};
    if (!DB.oralConfig.themes) DB.oralConfig.themes = { "Parcours Avenir": [], "Parcours Citoyen": [], "Parcours PEAC": [], "Parcours Santé": [], "Histoire des Arts": [], "EPI": [] };
    if (!DB.oralConfig.distribution) DB.oralConfig.distribution = {};

    // --- Sécurisation du tiroir de la grille pour les anciens fichiers ---
    if (!DB.oralConfig.grille) {
        DB.oralConfig.grille = {
            prestation: { maxPoints: 8, criteres: [] },
            contenu: { maxPoints: 12, criteres: [] },
            bonus: { enabled: true, maxPoints: 2, niveaux: [0, 1, 2] }
        };
    }
    // -----------------------------------------------------------------------------

    // 4. Le Pont : on lie le travail en cours à la base de données
    window.oralConfig = DB.oralConfig;
}

/**
 * @why Étape 2 : Lancer l'initialisation modifiée
 */
function launchApp() {
    setupOralDatabase();

    if (typeof initOralConfiguration === 'function') {
        initOralConfiguration();
    }
    if (typeof renderOralStudentsTable === 'function') {
        renderOralStudentsTable();
    }
}

// Sécurité : lancement automatique au chargement
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', launchApp);
} else {
    launchApp();
}

function initOralConfiguration() {

    // --- 1. GESTION DES CHAMPS GÉNÉRAUX (NOM, DATE, HORAIRES) ---
    const generalFields = {
        'oral-name': 'name',
        'oral-date': 'date',
        'oral-start': 'start',
        'oral-end': 'end'
    };

    function renderOralGeneral() {
        const gen = window.oralConfig.general || {};
        Object.entries(generalFields).forEach(([id, key]) => {
            const el = document.getElementById(id);
            if (el) el.value = gen[key] || "";
        });
    }

    // Sauvegarde auto des champs textes généraux
Object.entries(generalFields).forEach(([id, key]) => {
    const el = document.getElementById(id);
    if (el && !el.classList.contains('has-listener')) {
        el.addEventListener('input', () => {
            window.oralConfig.general[key] = el.value;
            // ON AJOUTE CECI : déclenche l'autosave globale si elle existe
            if(typeof autoSave === 'function') autoSave();
        });
        el.classList.add('has-listener');
    }
});
    // --- 2. GESTION DES PAUSES ---
    const pauseStart = document.getElementById('pause-start');
    const pauseEnd = document.getElementById('pause-end');
    const pauseLabel = document.getElementById('pause-label');
    const btnAddPause = document.getElementById('btn-add-pause');
    const pauseList = document.getElementById('pause-list');

    function renderPauses() {
        if (!pauseList) return;
        pauseList.innerHTML = '';
        if (!window.oralConfig.pauses) window.oralConfig.pauses = [];
        window.oralConfig.pauses.sort((a, b) => a.start.localeCompare(b.start));

        window.oralConfig.pauses.forEach((pause, index) => {
            const text = `☕ ${pause.start} - ${pause.end} : ${pause.label || 'Pause'}`;
            const item = createBadge(text, () => {
                window.oralConfig.pauses.splice(index, 1);
                renderPauses();
            }, true);
            pauseList.appendChild(item);
        });
    }

    if (btnAddPause && !btnAddPause.classList.contains('has-listener')) {
        btnAddPause.addEventListener('click', () => {
            const start = pauseStart.value;
            const end = pauseEnd.value;
            const label = pauseLabel.value.trim();

            if (start && end && start < end) {
                window.oralConfig.pauses.push({ start, end, label });
                pauseStart.value = ''; pauseEnd.value = ''; pauseLabel.value = '';
                renderPauses();
            } else {
                alert("Veuillez saisir une heure de début et de fin valides pour la pause.");
            }
        });
        btnAddPause.classList.add('has-listener');
    }

    // --- 3. GESTION DES LANGUES ---
    const langInput = document.getElementById('new-language-input');
    const langBtn = document.getElementById('btn-add-language');
    const langList = document.getElementById('language-list');

    function renderLanguages() {
        if (!langList) return;
        langList.innerHTML = '';
        if (!window.oralConfig.languages) window.oralConfig.languages = [];
        window.oralConfig.languages.forEach((lang, index) => {
            const badge = createBadge(lang, () => {
                window.oralConfig.languages.splice(index, 1);
                renderLanguages();
            });
            langList.appendChild(badge);
        });
    }

    if (langBtn && !langBtn.classList.contains('has-listener')) {
        langBtn.addEventListener('click', () => {
            const val = langInput.value.trim();
            if (val && !window.oralConfig.languages.includes(val)) {
                window.oralConfig.languages.push(val);
                langInput.value = '';
                renderLanguages();
            }
        });
        langBtn.classList.add('has-listener');
    }

    // --- 4. GESTION DES THÈMES & PARCOURS (GRILLE) ---
    const gridContainer = document.getElementById('themes-grid-container');
    const btnAddMainTheme = document.getElementById('btn-add-main-theme');
    const newMainThemeInput = document.getElementById('new-main-theme-input');

    if (btnAddMainTheme && !btnAddMainTheme.classList.contains('has-listener')) {
        btnAddMainTheme.addEventListener('click', () => {
            const name = newMainThemeInput.value.trim();
            if (name && !window.oralConfig.themes[name]) {
                window.oralConfig.themes[name] = [];
                newMainThemeInput.value = '';
                renderThemesGrid();
            }
        });
        btnAddMainTheme.classList.add('has-listener');
    }

    function renderThemesGrid() {
        if (!gridContainer) return;
        gridContainer.innerHTML = '';

        Object.keys(window.oralConfig.themes).forEach(themeName => {
            const row = document.createElement('div');
            row.style.cssText = 'display: grid; grid-template-columns: 250px 1fr; gap: 20px; padding: 15px 10px; border-bottom: 1px solid #d5d9f3; align-items: start; transition: background 0.2s;';
            row.onmouseenter = () => row.style.backgroundColor = '#f7f8ff';
            row.onmouseleave = () => row.style.backgroundColor = 'transparent';

            const colLeft = document.createElement('div');
            colLeft.style.cssText = 'font-weight: 600; color: #161541; font-size: 0.95em; display: flex; justify-content: space-between; align-items: center;';
            colLeft.innerHTML = `<span>${themeName}</span>`;

            const officialThemes = ["Parcours Avenir", "Parcours Citoyen", "Parcours PEAC", "Parcours Santé", "Histoire des Arts", "EPI"];
            if (!officialThemes.includes(themeName)) {
                const delThemeBtn = document.createElement('button');
                delThemeBtn.innerHTML = '🗑️';
                delThemeBtn.setAttribute('aria-label', `Supprimer le parcours ${themeName}`);
                delThemeBtn.style.cssText = 'background:none; border:none; cursor:pointer; font-size: 1em; opacity: 0.6;';
                delThemeBtn.onclick = () => {
                    showConfirm(`Êtes-vous sûr de vouloir supprimer l'intitulé "${themeName}" et tous ses sujets ?`, () => {
                        delete window.oralConfig.themes[themeName];
                        renderThemesGrid();
                    });
                };
                colLeft.appendChild(delThemeBtn);
            }

            const colRight = document.createElement('div');
            colRight.innerHTML = `
                <div style="display: flex; gap: 8px; margin-bottom: 10px;">
                    <input type="text" placeholder="Ajouter un sujet/problématique..." style="flex:1; padding: 8px; border: 1px solid #d5d9f3; border-radius: 4px; font-size: 0.9em; box-sizing: border-box;">
                    <button class="btn-sub" style="background:#2f6f5e; color:white; border:none; padding: 8px 15px; border-radius:4px; cursor:pointer; font-size: 0.9em; font-weight: bold;">+ Ajouter</button>
                </div>
                <div class="list-sub" style="display: flex; flex-direction: column; gap: 5px;"></div>
            `;

            const subInput = colRight.querySelector('input');
            const subBtn = colRight.querySelector('.btn-sub');
            const subList = colRight.querySelector('.list-sub');

            function renderSubs() {
                subList.innerHTML = '';
                window.oralConfig.themes[themeName].forEach((sub, idx) => {
                    const item = createBadge(sub, () => {
                        window.oralConfig.themes[themeName].splice(idx, 1);
                        renderSubs();
                    }, true);
                    subList.appendChild(item);
                });
            }

            subBtn.onclick = () => {
                const val = subInput.value.trim();
                if(val) {
                    window.oralConfig.themes[themeName].push(val);
                    subInput.value = '';
                    renderSubs();
                }
            };

            renderSubs();
            row.appendChild(colLeft);
            row.appendChild(colRight);
            gridContainer.appendChild(row);
        });
    }

    // --- 5. FACTORY : CRÉATION DES BADGES VISUELS ---
    function createBadge(text, onDelete, isList = false) {
        const el = document.createElement('div');
        el.style.cssText = isList
            ? 'display: flex; justify-content: space-between; align-items: center; background: #fff; padding: 6px 10px; border: 1px solid #d5d9f3; border-radius: 4px; font-size: 0.9em;'
            : 'display: inline-flex; align-items: center; background: #e0eaf1; color: #161541; padding: 6px 12px; border-radius: 15px; font-size: 0.85em; font-weight: 500;';

        const textSpan = document.createElement('span');
        textSpan.textContent = text;

        const delBtn = document.createElement('button');
        delBtn.innerHTML = '×';
        delBtn.setAttribute('aria-label', `Supprimer`);
        delBtn.style.cssText = isList
            ? 'background: none; border: none; color: #9a4a2e; cursor: pointer; font-weight: bold; font-size: 1.5em; padding: 0 5px; line-height: 1;'
            : 'background: none; border: none; margin-left: 8px; cursor: pointer; font-weight: bold; color: #656d70; font-size: 1.2em; padding: 0; line-height: 1;';

        delBtn.addEventListener('click', onDelete);
        el.appendChild(textSpan); el.appendChild(delBtn);
        return el;
    }

    // --- 6. INITIALISATION DE TOUS LES AFFICHAGES ---
    // Rendus exposés pour refreshOralConfigUI() (réaffichage après ouverture d'un projet)
    window.renderPauseList = renderPauses;
    window.renderLanguageList = renderLanguages;
    window.renderThemesGrid = renderThemesGrid;
    window.renderOralGeneral = renderOralGeneral;
    renderOralGeneral();
    renderPauses();
    renderLanguages();
    renderThemesGrid();
}

