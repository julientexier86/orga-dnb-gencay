// --- VARIABLES GLOBALES ---
let currentImportType = "";
let tempImportData = null;
let pendingImportData = null;
let currentSpecialRoomSelection = "";

function escapeHTML(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function normalizeStudentId(id) {
    return String(id ?? "");
}

// Charge à la demande une bibliothèque livrée dans js/vendor/ (pas de réseau) ; renvoie une promesse de réussite.
const bibliothequesChargees = {};
function chargerBibliotheque(src) {
    if (!bibliothequesChargees[src]) {
        bibliothequesChargees[src] = new Promise(resolve => {
            const script = document.createElement('script');
            script.src = src;
            script.onload = () => resolve(true);
            script.onerror = () => { delete bibliothequesChargees[src]; resolve(false); };
            document.head.appendChild(script);
        });
    }
    return bibliothequesChargees[src];
}

// Couleur de texte lisible (encre ou blanc) sur un fond de couleur choisi par l'utilisateur
function texteSurFond(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || "").trim());
    if (!m) return "#ffffff";
    const lin = i => { const v = parseInt(m[1].substr(i, 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    const L = 0.2126 * lin(0) + 0.7152 * lin(2) + 0.0722 * lin(4);
    // contraste avec le blanc contre contraste avec l'encre #161541 (luminance 0,0106)
    return (1.05 / (L + 0.05)) >= ((L + 0.05) / 0.0606) ? "#ffffff" : "#161541";
}

const DEFAULT_LABELS = [
    { code: "TTEMPS", color: "#6b4a72", name: "Tiers-Temps (Auto)" },
    { code: "DNBPRO", color: "#88f10f", name: "DNB Pro" },
    { code: "SEGPA", color: "#0f31f1", name: "SEGPA" },
    { code: "ULIS", color: "#e6f10f", name: "ULIS" },
    { code: "ORDI", color: "#7d6224", name: "Ordinateur" },
    { code: "LECT", color: "#2f6f5e", name: "Assistant Lecteur", reformulation: true },
    { code: "AESH", color: "#9a4a2e", name: "Présence AESH" },
    { code: "DICT", color: "#7d6224", name: "Dictée Aménagée" },
    { code: "SCRIPT", color: "#2f6f5e", name: "Scripteur", isole: true },
    { code: "SORT", color: "#5c6366", name: "Sortie 1ère Heure" },
    { code: "TPSDECOMP", color: "#161541", name: "Temps Décompté" }
];

// Organisation des salles (règle du collège) :
// - salle individuelle : uniquement le secrétaire scripteur (l'élève dicte sa copie) ;
// - salle de reformulation, commune : tout ce qui relève d'une aide orale (reformulation, séquençage,
//   explicitation, lecture à voix haute) ;
// - les tiers-temps dans leurs salles ; la dictée aménagée n'impose pas de salle particulière.
const LABELS_ISOLES_PAR_DEFAUT = new Set(['SCRIPT', 'MH513', 'MH516']);
const LABELS_REFORMULATION_PAR_DEFAUT = new Set(['LECT', 'MH507', 'MH512', 'MH521', 'MH522', 'MH523', 'MH524', 'MH529', 'MH534']);
function definitionLabel(code) {
    return (typeof DB !== 'undefined' && DB && DB.config && DB.config.labels || []).find(l => l.code === code) || null;
}
function labelExigeSalleIndividuelle(code) {
    const def = definitionLabel(code);
    if (def && typeof def.isole === 'boolean') return def.isole;
    return LABELS_ISOLES_PAR_DEFAUT.has(code);
}
function labelSalleReformulation(code) {
    const def = definitionLabel(code);
    if (def && typeof def.reformulation === 'boolean') return def.reformulation;
    return LABELS_REFORMULATION_PAR_DEFAUT.has(code);
}
// Mise à jour unique des projets existants vers cette règle (les choix faits ensuite sont respectés)
function appliquerRegleSalles(db) {
    if (!db || !db.config || db.config.regleSalles === 2) return db;
    (db.config.labels || []).forEach(l => {
        if (LABELS_ISOLES_PAR_DEFAUT.has(l.code)) { l.isole = true; l.reformulation = false; }
        else if (LABELS_REFORMULATION_PAR_DEFAUT.has(l.code)) { l.isole = false; l.reformulation = true; }
        else if (l.isole === true && (l.code === 'DICT' || l.code === 'LECT')) l.isole = false;
    });
    db.config.regleSalles = 2;
    return db;
}

var DB = {
    config: { schoolName: "", year: "2026", logo: "", nbSurv: 1, examType: "DNB Blanc", customExamName: "", academie: "Académie de Poitiers", director: { civ: "M. le Principal", name: "" }, signature: "", scienceSubjects: ['SVT', 'PC', 'TECH'], datavisSource: "blank", resultsWorkspace: "blank" }, students: [], rooms: [], teachers: [], distribution: {}, planning: {}, officialResults: [],
    stage: { // MODULE STAGE (Ancien)
        config: { date: "2026-06-01", start: "08:00", end: "17:00", duration: 20, break: 0, lunchStart: "12:00", lunchEnd: "13:30" },
        juries: [], // { id, name, room, members: [] }
        planning: [] // { juryId, time, studentId }
    },
    oralConfig: null, // MODULE ORAL V2.7 — initialisé par setupOralDatabase() au chargement de oral_dnb.js
    organisation: { taches: {}, personnalisees: [] }, // Équipe : suivi du rétroplanning (js/organisation.js)
    uiState: { locked: { students: false, rooms: false, teachers: false, distrib: false, grades: false, simul: false } },
    exams: [
        { name: "Français (Grammaire)", date: "2026-04-16", time: "09:00", timeTT: "09:00", durStd: 90, durTT: 120 },
        { name: "Français (Rédaction)", date: "2026-04-16", time: "11:00", timeTT: "11:00", durStd: 90, durTT: 120 },
        { name: "Mathématiques", date: "2026-04-16", time: "14:30", timeTT: "14:30", durStd: 120, durTT: 160 },
        { name: "Hist-Géo / EMC", date: "2026-04-17", time: "09:00", timeTT: "09:00", durStd: 120, durTT: 160 },
        { name: "Sciences", date: "2026-04-17", time: "13:30", timeTT: "13:30", durStd: 60, durTT: 80 }
    ]
};
// Structure de référence : sert à compléter et valider les fichiers chargés
const DB_DEFAULTS = JSON.parse(JSON.stringify(DB));

// --- SÉCURITÉ DES DONNÉES IMPORTÉES -------------------------------------
// Les noms d'élèves, salles, jurys… sont souvent affichés via innerHTML.
// On neutralise à la source les caractères qui permettent d'injecter du HTML
// ou de sortir d'un attribut : < > " et l'accent grave. Les identifiants
// perdent aussi l'apostrophe et l'antislash (ils servent dans des onclick).
// Les textes libres (consignes, convocations) et les images (data:) sont
// laissés intacts : ils doivent être échappés à l'affichage.
const SANITIZE_SKIP_KEYS = new Set(['logo', 'signature', 'convocText', 'teacherConvocInstructions', 'instructions', 'instructionTemplates', 'html', 'svg']);
function sanitizeText(value) { return String(value).replace(/[<>"`]/g, ''); }
function sanitizeId(value) { return String(value).replace(/[<>"`'\\]/g, ''); }
function sanitizeDB(node, key) {
    if (node === null || node === undefined) return node;
    if (typeof node === 'string') {
        if (key && SANITIZE_SKIP_KEYS.has(key)) return node;
        if (node.startsWith('data:')) return node;
        if (key && /(^id$|Id$|_id$)/.test(key)) return sanitizeId(node);
        return /[<>"`]/.test(node) ? sanitizeText(node) : node;
    }
    if (Array.isArray(node)) {
        for (let i = 0; i < node.length; i++) node[i] = sanitizeDB(node[i], key && /ids$/i.test(key) ? 'id' : undefined);
        return node;
    }
    if (typeof node === 'object' && Object.prototype.toString.call(node) === '[object Object]') {
        for (const k of Object.keys(node)) {
            if (SANITIZE_SKIP_KEYS.has(k)) continue;
            const clean = sanitizeDB(node[k], k);
            const safeKey = /[<>"`]/.test(k) ? sanitizeText(k) : k;
            if (safeKey !== k) { delete node[k]; node[safeKey] = clean; } else node[k] = clean;
        }
    }
    return node;
}

// --- RÉPARTITION : TOUJOURS LES MÊMES ÉLÈVES QUE LA LISTE PRINCIPALE ---------
// DB.distribution contient des fiches d'élèves. À l'enregistrement (JSON), ces
// fiches deviennent des copies : une correction faite ensuite dans « Données »
// (nom, tiers-temps, aménagements…) n'apparaissait plus sur les émargements.
// On relie chaque entrée à la fiche de DB.students ayant le même identifiant ;
// un élève supprimé de la base disparaît aussi des salles.
function relinkDistribution(db) {
    if (!db || !db.distribution || typeof db.distribution !== 'object' || !Array.isArray(db.students)) return db;
    const parId = new Map(db.students.map(s => [String(s.id), s]));
    let changes = 0;
    Object.keys(db.distribution).forEach(salle => {
        const liste = db.distribution[salle];
        if (!Array.isArray(liste)) { db.distribution[salle] = []; return; }
        const vus = new Set();
        const relie = [];
        liste.forEach(entree => {
            const id = String(entree && typeof entree === 'object' ? entree.id : entree);
            const fiche = parId.get(id);
            if (!fiche || vus.has(id)) { changes++; return; }
            if (fiche !== entree) changes++;
            vus.add(id);
            relie.push(fiche);
        });
        db.distribution[salle] = relie;
    });
    return db;
}

// --- DÉCODAGE DES FICHIERS TEXTE IMPORTÉS (CSV Cyclades, exports Excel) ----
// UTF-8 strict d'abord ; s'il échoue, Windows-1252 (encodage habituel des CSV
// enregistrés par Excel en français). Évite « Prénom » lu « Pr�nom ».
function decodeTexteImport(buffer) {
    const octets = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
    if (octets.length >= 2 && octets[0] === 0xFF && octets[1] === 0xFE) return { texte: new TextDecoder('utf-16le').decode(octets), encodage: 'UTF-16' };
    try {
        return { texte: new TextDecoder('utf-8', { fatal: true }).decode(octets), encodage: 'UTF-8' };
    } catch (e) {
        return { texte: new TextDecoder('windows-1252').decode(octets), encodage: 'Windows-1252' };
    }
}

// --- VALIDATION D'UN FICHIER PROJET (.data) OU D'UNE SAUVEGARDE ----------
// Complète les rubriques manquantes, refuse ce qui n'est pas un projet,
// corrige les types incohérents (ex. "students" qui ne serait pas une liste).
function normalizeDB(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        throw new Error("ce fichier n'est pas un projet Orga Exam.");
    }
    if (!raw.config && !Array.isArray(raw.students)) {
        throw new Error("ce fichier ne contient ni configuration ni liste d'élèves : ce n'est pas un projet Orga Exam.");
    }
    const def = JSON.parse(JSON.stringify(DB_DEFAULTS));
    const out = Object.assign({}, raw);
    Object.keys(def).forEach(k => {
        const d = def[k], v = out[k];
        if (v === undefined || v === null) { if (d !== null) out[k] = d; return; }
        if (Array.isArray(d) && !Array.isArray(v)) { out[k] = d; return; }
        if (d && typeof d === 'object' && !Array.isArray(d) && (typeof v !== 'object' || Array.isArray(v))) { out[k] = d; }
    });
    out.config = Object.assign({}, def.config, out.config);
    out.config.director = Object.assign({}, def.config.director, out.config.director || {});
    if (!Array.isArray(out.config.scienceSubjects)) out.config.scienceSubjects = def.config.scienceSubjects.slice();
    out.uiState = Object.assign({}, def.uiState, out.uiState);
    out.uiState.locked = Object.assign({}, def.uiState.locked, out.uiState.locked || {});
    ['students', 'rooms', 'teachers'].forEach(k => {
        out[k] = out[k].filter(item => item && typeof item === 'object');
    });
    // JSON sérialise les dates EDT en chaînes, quel que soit le point d'entrée.
    const edt = out.edt && typeof out.edt === 'object' && !Array.isArray(out.edt) ? out.edt : {};
    out.edt = { ...edt };
    for (const key of ['maintained', 'cancelled']) {
        out.edt[key] = (Array.isArray(edt[key]) ? edt[key] : []).map(course => {
            const start = new Date(course?.start);
            const end = new Date(course?.end);
            if (course?.start == null || course?.end == null || !Number.isFinite(+start) || !Number.isFinite(+end)) {
                throw new Error('Horaire EDT invalide dans la sauvegarde.');
            }
            return { ...course, start, end };
        });
    }
    return appliquerRegleSalles(relinkDistribution(sanitizeDB(out)));
}

var charts = {}; // Pour Stocker les instances de Chart.js
var wizData = { selectedTTIds: [] };
var sortState = { type: null, key: null, order: 'asc' };
var gradeSortState = { key: 'nom', order: 'asc' };
var simulSortState = { key: 'nom', order: 'asc' };
var simulSearchTerm = "";
// --- GESTION ALERTE SAUVEGARDE ---
var firstUnsavedTime = null; // Date de la 1ère modif non sauvegardée
const SAVE_ALERT_DELAY = 5 * 60 * 1000; // 10 minutes en millisecondes

// --- GESTION VISUELLE DU TITRE DE DIRECTION ---
function setDirectorCiv(val) {
    // 1. Sauvegarde la valeur
    DB.config.director.civ = val;

    // 2. Définition des styles (Actif / Inactif)
    const sActive = "padding:12px; border:2px solid #161541; background:#eef0ff; border-radius:8px; cursor:pointer; text-align:center; transition:0.2s; font-weight:bold; color:#161541; transform:translateY(-2px); box-shadow:0 3px 5px rgba(0,0,0,0.1);";
    const sInactive = "padding:12px; border:2px solid #d5d9f3; background:#fff; border-radius:8px; cursor:pointer; text-align:center; transition:0.2s; color:#555c5f;";

    // 3. Mise à jour visuelle des blocs
    const choices = {
        'civ-principal': 'M. le Principal',
        'civ-principale': 'Mme la Principale',
        'civ-adj': 'M. le Principal Adjoint',
        'civ-adje': 'Mme la Principale Adjointe',
        'civ-prov-adj': 'M. le Proviseur Adjoint',
        'civ-prov-adje': 'Mme la Proviseure Adjointe'
    };
    Object.entries(choices).forEach(([id, label]) => {
        const el = document.getElementById(id);
        if (el) el.style.cssText = (val === label) ? sActive : sInactive;
    });
}

// --- SAUVEGARDE SÉCURISÉE (gestion du quota localStorage ~5 Mo) ---
var lastQuotaAlertTime = 0;
function safeSetItem(key, value) {
    try {
        localStorage.setItem(key, value);
        return true;
    } catch (e) {
        const isQuota = e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22);
        console.error('safeSetItem : échec de sauvegarde pour', key, e);
        // Alerte au maximum une fois par minute pour ne pas spammer l'utilisateur
        if (Date.now() - lastQuotaAlertTime > 60 * 1000) {
            lastQuotaAlertTime = Date.now();
            const msg = isQuota
                ? "🚨 Stockage du navigateur PLEIN : la sauvegarde automatique a échoué ! Exportez immédiatement votre projet en fichier .data (bouton Sauvegarder), puis allégez les données (logo/signature moins lourds)."
                : "⚠️ Échec de la sauvegarde locale : " + (e && e.message ? e.message : e);
            if (typeof showToast === 'function' && document.getElementById('toast-container')) {
                showToast(msg, 'error');
            } else {
                alert(msg);
            }
        }
        return false;
    }
}

// --- DARK MODE LOGIC ---
function toggleDarkMode() {
    const body = document.body;
    body.classList.toggle('dark-mode');

    const isDark = body.classList.contains('dark-mode');
    safeSetItem('DNB_DarkMode', isDark);

    // Update button icon
    const btn = document.getElementById('btnDarkMode');
    if (btn) {
        btn.innerHTML = isDark ? '<i class="fas fa-sun"></i> Mode Clair' : '<i class="fas fa-moon"></i> Mode Sombre';
    }
}

// --- TOAST NOTIFICATIONS HELPER ---
function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;

    let icon = 'fa-info-circle';
    if (type === 'success') icon = 'fa-check-circle';
    if (type === 'error') icon = 'fa-exclamation-circle';
    if (type === 'warning') icon = 'fa-exclamation-triangle';

    toast.innerHTML = `<div style="display:flex; align-items:center;"><i class="fas ${icon}"></i> <span>${escapeHTML(message)}</span></div> <span style="cursor:pointer; font-weight:bold; opacity:0.5; font-size: 1.2rem;" onclick="this.parentElement.style.animation='fadeOut 0.3s forwards'; setTimeout(() => this.parentElement.remove(), 300)">×</span>`;

    container.appendChild(toast);

    // Auto remove after 3s
    setTimeout(() => {
        if (toast.parentElement) {
            toast.style.animation = 'fadeOut 0.3s ease-out forwards';
            toast.addEventListener('animationend', () => toast.remove());
        }
    }, 4000);
}

function restoreFromBackup(slotIdx) {
    const keys = ['DNB_Manager_Current', 'DNB_Manager_Backup_1', 'DNB_Manager_Backup_2', 'DNB_Manager_Backup_3'];
    const key = keys[slotIdx];
    const data = localStorage.getItem(key);

    if (!data) return showToast("❌ Aucun backup trouvé pour cet emplacement.", "error");

    showConfirm(`⚠️ Restaurer le Backup ${slotIdx} ?\n\nCela écrasera les données actuelles. La page va se recharger.`, () => {
        // On met ce backup en 'Current' pour que le reload le charge
        if (!safeSetItem('DNB_Manager_Current', data)) return;
        location.reload();
    });
}

// --- MODALE DE CONFIRMATION PERSONNALISÉE ---
function showConfirm(message, onConfirm, onCancel) {
    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.55);z-index:99999;display:flex;align-items:center;justify-content:center;';
    const box = document.createElement('div');
    box.style.cssText = 'background:white;border-radius:12px;padding:28px 30px;max-width:460px;width:90%;box-shadow:0 10px 30px rgba(0,0,0,0.25);font-family:inherit;';
    const lines = String(message).split('\n').map(l => escapeHTML(l.trim())).filter(l => l);
    const title = lines[0];
    const body = lines.slice(1).join('<br>');
    box.innerHTML = `
        <div style="font-size:1.05rem;font-weight:bold;color:#161541;margin-bottom:${body ? '12px' : '22px'};">${title}</div>
        ${body ? `<div style="font-size:0.88rem;color:#4b5254;line-height:1.6;margin-bottom:22px;">${body}</div>` : ''}
        <div style="display:flex;gap:10px;justify-content:flex-end;">
            <button id="sc-cancel" style="padding:8px 20px;border:1px solid #d5d9f3;border-radius:6px;background:#f7f8ff;cursor:pointer;font-size:0.9rem;color:#4b5254;">Annuler</button>
            <button id="sc-ok" style="padding:8px 22px;border:none;border-radius:6px;background:#9a4a2e;color:white;cursor:pointer;font-size:0.9rem;font-weight:bold;">Confirmer</button>
        </div>`;
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    const close = () => { if (document.body.contains(overlay)) document.body.removeChild(overlay); };
    box.querySelector('#sc-cancel').onclick = () => { close(); if (onCancel) onCancel(); };
    box.querySelector('#sc-ok').onclick   = () => { close(); if (onConfirm) onConfirm(); };
    overlay.addEventListener('click', e => { if (e.target === overlay) { close(); if (onCancel) onCancel(); } });
}

// --- MODALE D'ALERTE PERSONNALISÉE (remplace alert() pour messages longs/importants) ---
function showAlertModal(message, type = 'info') {
    const colors = { error:'#9a4a2e', success:'#2f6f5e', warning:'#7d6224', info:'#161541' };
    const color = colors[type] || colors.info;
    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.55);z-index:99999;display:flex;align-items:center;justify-content:center;';
    const box = document.createElement('div');
    box.style.cssText = 'background:white;border-radius:12px;padding:28px 30px;max-width:520px;width:90%;box-shadow:0 10px 30px rgba(0,0,0,0.25);font-family:inherit;';
    const lines = String(message).split('\n').map(l => escapeHTML(l.trim())).filter(l => l);
    const title = lines[0];
    const body = lines.slice(1).join('<br>');
    box.innerHTML = `
        <div style="color:${color};font-size:1.05rem;font-weight:bold;margin-bottom:${body ? '12px' : '22px'};">${title}</div>
        ${body ? `<div style="font-size:0.88rem;color:#23282a;line-height:1.6;margin-bottom:22px;">${body}</div>` : ''}
        <div style="text-align:right;">
            <button style="padding:8px 28px;border:none;border-radius:6px;background:${color};color:white;cursor:pointer;font-weight:bold;">OK</button>
        </div>`;
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    const close = () => { if (document.body.contains(overlay)) document.body.removeChild(overlay); };
    box.querySelector('button').onclick = close;
    overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
}
