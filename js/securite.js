// === MODULE: securite (chargé en dernier) ===
// 1. Neutralise les données avant chaque affichage (défense contre l'injection HTML)
// 2. Bouton « Effacer toutes les données de ce navigateur » (RGPD)
// 3. Accessibilité : libellés automatiques des champs, alert() non bloquant
// 4. Menu latéral repliable sur petit écran

(function () {
    'use strict';

    // ------------------------------------------------------------------
    // 1. Nettoyage systématique avant affichage
    // ------------------------------------------------------------------
    // Les imports (élèves, profs, salles, EDT, Cyclades…) écrivent directement
    // dans DB puis appellent une fonction d'affichage. On intercale le
    // nettoyage juste avant ces fonctions : quel que soit le chemin d'entrée,
    // aucune valeur contenant < > " ` n'atteint innerHTML.
    function cleanDB() {
        try { if (typeof DB !== 'undefined' && DB) { sanitizeDB(DB); relinkDistribution(DB); } } catch (e) { console.warn('sanitizeDB', e); }
    }
    window.cleanDB = cleanDB;

    const RENDERERS = [
        'nav', 'renderStudents', 'renderRooms', 'renderTeachers', 'renderVisualDistribution',
        'renderAmenagements', 'renderGrades', 'renderSimulation', 'renderPlanning',
        'renderDatavisStats', 'renderDashboard', 'renderOralStudentsTable', 'renderOralTeachersTable',
        'renderOralDistribution', 'renderExamTable'
    ];
    RENDERERS.forEach(name => {
        const fn = window[name];
        if (typeof fn !== 'function' || fn.__clean) return;
        const wrapped = function () { cleanDB(); return fn.apply(this, arguments); };
        wrapped.__clean = true;
        window[name] = wrapped;
    });

    // ------------------------------------------------------------------
    // 2. Effacer toutes les données de ce navigateur
    // ------------------------------------------------------------------
    function appStorageKeys() {
        const keys = [];
        for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && k.startsWith('DNB_') && k !== 'DNB_DarkMode') keys.push(k);
        }
        return keys;
    }

    window.wipeAllData = function () {
        const keys = appStorageKeys();
        const overlay = document.createElement('div');
        overlay.className = 'wipe-overlay';
        overlay.innerHTML = `
            <div class="wipe-box" role="dialog" aria-modal="true" aria-labelledby="wipe-title">
                <h2 id="wipe-title">Effacer toutes les données de ce navigateur</h2>
                <p>Cette action supprime <strong>définitivement</strong> de ce navigateur :</p>
                <ul>
                    <li>le projet en cours (élèves, notes, aménagements, salles, professeurs, plannings, oraux) ;</li>
                    <li>les 3 sauvegardes automatiques ;</li>
                    <li>les sauvegardes nommées, les scénarios, les années et les éditions conservées localement.</li>
                </ul>
                <p>Les fichiers <code>.data</code> déjà enregistrés sur l'ordinateur ne sont pas touchés.
                   Faites <strong>Sauvegarder Projet</strong> avant si vous voulez garder une copie.</p>
                <p class="wipe-count">${keys.length} élément(s) de stockage, plus les copies dans la base locale.</p>
                <label for="wipe-confirm">Pour confirmer, tapez <strong>EFFACER</strong> :</label>
                <input id="wipe-confirm" type="text" autocomplete="off" spellcheck="false">
                <div class="wipe-actions">
                    <button type="button" class="btn btn-secondary" data-wipe="cancel">Annuler</button>
                    <button type="button" class="btn btn-danger" data-wipe="ok" disabled>Tout effacer</button>
                </div>
            </div>`;
        document.body.appendChild(overlay);
        const input = overlay.querySelector('#wipe-confirm');
        const ok = overlay.querySelector('[data-wipe=ok]');
        const close = () => overlay.remove();
        input.addEventListener('input', () => { ok.disabled = input.value.trim().toUpperCase() !== 'EFFACER'; });
        overlay.querySelector('[data-wipe=cancel]').addEventListener('click', close);
        overlay.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
        overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
        ok.addEventListener('click', async () => {
            try{await window.Memoire35?.clear();}catch(e){showAlertModal('Effacement incomplet. Vérifier le stockage du navigateur.','warning');return;}
            window.__dnbWiping = true; // bloque la sauvegarde automatique
            appStorageKeys().forEach(k => localStorage.removeItem(k));
            try { sessionStorage.clear(); } catch (e) { /* ignoré */ }
            location.reload();
        });
        input.focus();
    };

    // ------------------------------------------------------------------
    // 3a. alert() → message non bloquant (toast ou fenêtre selon la longueur)
    // ------------------------------------------------------------------
    const nativeAlert = window.alert.bind(window);
    window.alert = function (message) {
        const text = String(message ?? '');
        const type = /❌|erreur|impossible|échec/i.test(text) ? 'error'
            : /⚠️|attention/i.test(text) ? 'warning'
            : /✅|succès|terminé/i.test(text) ? 'success' : 'info';
        if (text.length > 140 || text.includes('\n')) {
            if (typeof showAlertModal === 'function') return showAlertModal(text, type);
        } else if (document.getElementById('toast-container') && typeof showToast === 'function') {
            return showToast(text, type);
        }
        return nativeAlert(text);
    };

    // ------------------------------------------------------------------
    // 3b. Libellés accessibles pour les champs qui n'en ont pas
    // ------------------------------------------------------------------
    let autoId = 0;
    const textOf = el => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
    function hasName(el) {
        return (el.labels && el.labels.length) || el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.title;
    }
    function columnHeader(cell) {
        const table = cell.closest('table');
        if (!table) return '';
        const idx = Array.prototype.indexOf.call(cell.parentElement.children, cell);
        const th = table.querySelector('thead tr') ? table.querySelector('thead tr').children[idx] : null;
        return textOf(th);
    }
    function labelControl(el) {
        if (el.__a11y) return;      // déjà traité (passe suivante : on ne refait rien)
        el.__a11y = true;
        if (hasName(el)) return;
        const prev = el.previousElementSibling;
        if (prev && prev.tagName === 'LABEL' && !prev.htmlFor && !prev.querySelector('input,select,textarea')) {
            if (!el.id) el.id = 'champ-auto-' + (++autoId);
            prev.htmlFor = el.id;
            return;
        }
        let name = el.placeholder || '';
        if (!name && el.type === 'file') name = textOf(el.closest('label, .btn, span, div')).slice(0, 60) || 'Choisir un fichier';
        if (!name && el.closest('td')) name = columnHeader(el.closest('td'));
        if (!name && prev) name = textOf(prev).slice(0, 60);
        if (!name) {
            const box = el.closest('div, td, th');
            const head = box && box.querySelector('label, h3, h4, strong, b');
            name = textOf(head).slice(0, 60);
        }
        name = (name || '').replace(/^[^\p{L}\p{N}]+/u, '').trim();
        if (!name) name = el.type === 'file' ? 'Choisir un fichier' : el.type === 'checkbox' ? 'Case à cocher' : 'Champ de saisie';
        el.setAttribute('aria-label', name);
    }
    function labelAll(root) {
        (root || document).querySelectorAll('input:not([type=hidden]), select, textarea').forEach(labelControl);
        (root || document).querySelectorAll('button:not([aria-label])').forEach(b => {
            if (!textOf(b) && !b.title) {
                const icon = b.querySelector('i[class*=fa-]');
                const map = { 'fa-trash': 'Supprimer', 'fa-edit': 'Modifier', 'fa-pen': 'Modifier', 'fa-times': 'Fermer', 'fa-plus': 'Ajouter', 'fa-lock': 'Verrouiller', 'fa-unlock': 'Déverrouiller', 'fa-print': 'Imprimer', 'fa-download': 'Télécharger', 'fa-moon': 'Mode sombre', 'fa-sun': 'Mode clair' };
                const key = icon && Object.keys(map).find(k => icon.classList.contains(k));
                b.setAttribute('aria-label', key ? map[key] : 'Action');
            }
        });
        (root || document).querySelectorAll('img:not([alt])').forEach(img => img.setAttribute('alt', ''));
        // Zones qui défilent (tableaux larges, listes) : atteignables au clavier
        (root || document).querySelectorAll('[style*="overflow"], .amen-list, .check-list, .dd-room-body, .card > div, table').forEach(el => {
            if (el.hasAttribute('tabindex') || el.scrollHeight <= el.clientHeight + 2 && el.scrollWidth <= el.clientWidth + 2) return;
            const ov = getComputedStyle(el);
            if (!/(auto|scroll)/.test(ov.overflowX + ov.overflowY)) return;
            if (el.querySelector('a[href], button, input, select, textarea, [tabindex]')) return;
            el.setAttribute('tabindex', '0');
            if (!el.getAttribute('role')) el.setAttribute('role', 'region');
            if (!el.getAttribute('aria-label')) {
                const titre = el.closest('.card') && el.closest('.card').querySelector('h2, h3, h4');
                el.setAttribute('aria-label', (titre ? textOf(titre) : 'Zone') + ' (défilement)');
            }
        });
    }
    // Surveille tout le document : contenu, fenêtres et assistants créés à la volée
    let pending = null;
    const observer = new MutationObserver(() => {
        if (pending) return;
        pending = setTimeout(() => { pending = null; labelAll(document.body); }, 75);
    });

    // ------------------------------------------------------------------
    // 4. Menu latéral repliable (petits écrans)
    // ------------------------------------------------------------------
    function setupMobileMenu() {
        const sidebar = document.querySelector('.sidebar');
        if (!sidebar || document.getElementById('menuToggle')) return;
        if (!sidebar.id) sidebar.id = 'sidebar';
        const btn = document.createElement('button');
        btn.id = 'menuToggle';
        btn.type = 'button';
        btn.className = 'menu-toggle';
        btn.setAttribute('aria-controls', sidebar.id);
        btn.setAttribute('aria-expanded', 'false');
        btn.innerHTML = '<span aria-hidden="true">☰</span> Menu';
        document.body.appendChild(btn);
        const scrim = document.createElement('div');
        scrim.className = 'menu-scrim';
        document.body.appendChild(scrim);
        const set = open => {
            document.body.classList.toggle('menu-open', open);
            btn.setAttribute('aria-expanded', String(open));
            btn.innerHTML = open ? '<span aria-hidden="true">✕</span> Fermer' : '<span aria-hidden="true">☰</span> Menu';
        };
        btn.addEventListener('click', () => set(!document.body.classList.contains('menu-open')));
        scrim.addEventListener('click', () => set(false));
        document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('menu-open')) { set(false); btn.focus(); } });
        // Choisir une section ferme le menu
        sidebar.addEventListener('click', e => {
            const item = e.target.closest('.submenu-item, .menu-item');
            if (item && !item.hasAttribute('aria-expanded') && !/toggleSubmenu/.test(item.getAttribute('onclick') || '')) set(false);
        });
    }

    // Bouton « Ouvrir un projet » lisible à la place du champ fichier natif
    function setupOpenProject() {
        const input = document.getElementById('loadInput');
        if (!input || input.dataset.styled) return;
        input.dataset.styled = '1';
        input.classList.add('visually-hidden');
        const label = document.createElement('label');
        label.htmlFor = 'loadInput';
        label.className = 'btn-open-project';
        label.innerHTML = '<i class="fas fa-folder-open" aria-hidden="true"></i> Ouvrir un projet (.data)';
        input.insertAdjacentElement('beforebegin', label);
        input.setAttribute('aria-label', 'Ouvrir un projet enregistré (.data)');

        const wipe = document.createElement('button');
        wipe.type = 'button';
        wipe.className = 'btn-wipe';
        wipe.innerHTML = '<i class="fas fa-trash-alt" aria-hidden="true"></i> Effacer les données de ce navigateur';
        wipe.addEventListener('click', window.wipeAllData);
        input.parentElement.insertAdjacentElement('afterend', wipe);
    }

    function init() {
        setupMobileMenu();
        setupOpenProject();
        labelAll(document);
        observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class'] });
        cleanDB();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
