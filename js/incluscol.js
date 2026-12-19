// =========================================================
// === IMPORT INCLUSCOL : aménagements d'examen (codes MH) ===
// =========================================================
// Lit l'extraction Excel d'INCLUSCOL (une ligne par candidat, codes « MH… » séparés par des virgules)
// et pose les aménagements correspondants sur les élèves déjà importés, retrouvés par nom et prénom.
// Seuls le nom, le prénom, la date de naissance (pour départager les homonymes) et les codes sont lus :
// téléphones, mails et type de plan (PAP, PPS, PAI) ne sont ni lus ni conservés.

// Nomenclature des aménagements du DNB (formulaire de l'académie de Poitiers, session 2027,
// complété par le formulaire national). `label` : code utilisé dans l'application quand un
// aménagement existant correspond déjà ; sinon le code MH lui-même devient un aménagement.
const INCLUSCOL_CATALOGUE = {
    // Organisation du temps
    MH102: { nom: "Tiers-temps aux épreuves écrites", label: "TTEMPS", rubrique: "Temps" },
    MH101: { nom: "Mi-temps aux épreuves écrites (situation exceptionnelle)", rubrique: "Temps" },
    MH135: { nom: "Mi-temps aux épreuves écrites (situation exceptionnelle)", rubrique: "Temps" },
    MH103: { nom: "Tiers-temps aux épreuves orales", rubrique: "Temps" },
    MH130: { nom: "Mi-temps aux épreuves orales (situation exceptionnelle)", rubrique: "Temps" },
    MH136: { nom: "Mi-temps aux épreuves orales (situation exceptionnelle)", rubrique: "Temps" },
    MH118: { nom: "Pause avec temps compensatoire (se lever, toilettes)", rubrique: "Temps" },
    MH119: { nom: "Pause avec temps compensatoire pour soins", rubrique: "Temps" },
    MH120: { nom: "Se lever ou faire une pause, sans temps compensatoire", rubrique: "Temps" },
    MH121: { nom: "Sortie possible avant la fin de la première heure", label: "SORT", rubrique: "Temps" },
    MH126: { nom: "Pause avec temps compensatoire, dans la limite d'un tiers-temps", rubrique: "Temps" },
    MH139: { nom: "Temps compensatoire pour soins, sortie accompagnée (limite 1/3 temps)", rubrique: "Temps" },
    // Locaux et installation
    MH201: { nom: "Accès facile aux sanitaires", rubrique: "Locaux" },
    MH202: { nom: "Proximité de l'infirmerie", rubrique: "Locaux" },
    MH204: { nom: "Locaux au rez-de-chaussée ou avec ascenseur", rubrique: "Locaux" },
    MH205: { nom: "Locaux au rez-de-chaussée ou avec ascenseur", rubrique: "Locaux" },
    MH206: { nom: "Locaux accessibles en fauteuil roulant", rubrique: "Locaux" },
    MH207: { nom: "Proximité d'une prise de courant", rubrique: "Locaux" },
    MH208: { nom: "Position pour lecture labiale", rubrique: "Locaux" },
    MH209: { nom: "Conditions d'éclairage particulières", rubrique: "Locaux" },
    MH210: { nom: "Table adaptée au fauteuil roulant", rubrique: "Locaux" },
    MH211: { nom: "Poste de travail ou mobilier adapté", rubrique: "Locaux" },
    MH212: { nom: "Seul dans une salle (situation exceptionnelle)", rubrique: "Locaux", isole: true },
    MH214: { nom: "Salle à faible effectif", rubrique: "Locaux" },
    MH219: { nom: "Accessibilité PMR", rubrique: "Locaux" },
    MH220: { nom: "Seul dans une salle (situation exceptionnelle)", rubrique: "Locaux", isole: true },
    MH221: { nom: "Salle à faible effectif", rubrique: "Locaux" },
    // Sujets
    MH301: { nom: "Sujet en braille intégral", rubrique: "Sujets" },
    MH302: { nom: "Sujet en braille abrégé", rubrique: "Sujets" },
    MH303: { nom: "Sujet agrandi, Arial 20", rubrique: "Sujets" },
    MH304: { nom: "Sujet agrandi, format A3", rubrique: "Sujets" },
    MH306: { nom: "Sujet au format numérique (PDF)", rubrique: "Sujets" },
    MH310: { nom: "Sujet agrandi, Arial 16", rubrique: "Sujets" },
    MH316: { nom: "Sujet agrandi, Arial 24", rubrique: "Sujets" },
    MH317: { nom: "Sujet au format numérique non modifiable", rubrique: "Sujets" },
    // Aides techniques
    MH401: { nom: "Surveillant porteur d'un système haute fréquence", rubrique: "Aides techniques" },
    MH402: { nom: "Calculatrice simple non programmable", rubrique: "Aides techniques" },
    MH403: { nom: "Matériel spécifique (déficience visuelle, haute fréquence…)", rubrique: "Aides techniques" },
    MH404: { nom: "Correcteur d'orthographe (sauf réécriture et dictée)", rubrique: "Aides techniques" },
    MH405: { nom: "Logiciels spécifiques utilisés en classe, hors connexion", rubrique: "Aides techniques" },
    MH413: { nom: "Ordinateur ou tablette du candidat, hors connexion", label: "ORDI", rubrique: "Aides techniques" },
    MH414: { nom: "Ordinateur du centre d'examen, hors connexion", label: "ORDI", rubrique: "Aides techniques" },
    MH415: { nom: "Correcteur d'orthographe (hors DNB)", rubrique: "Aides techniques" },
    MH419: { nom: "Matériel particulier apporté par le candidat", rubrique: "Aides techniques" },
    MH420: { nom: "Matériel spécifique pour déficience visuelle", rubrique: "Aides techniques" },
    MH421: { nom: "Ordinateur ou tablette du candidat, hors connexion, près d'une prise", label: "ORDI", rubrique: "Aides techniques" },
    MH422: { nom: "Ordinateur du centre, hors connexion, près d'une prise", label: "ORDI", rubrique: "Aides techniques" },
    // Aides humaines
    MH502: { nom: "Assistant spécialisé, déficience auditive (lecture labiale)", rubrique: "Aides humaines" },
    MH503: { nom: "Interprète LSF (épreuves orales)", rubrique: "Aides humaines" },
    MH504: { nom: "Codeur LfPC", rubrique: "Aides humaines" },
    MH505: { nom: "Aide à l'installation matérielle dans la salle", rubrique: "Aides humaines" },
    MH506: { nom: "Aide pour le passage aux toilettes", rubrique: "Aides humaines" },
    MH507: { nom: "Lecture du sujet à voix haute avec reformulation", rubrique: "Aides humaines", reformulation: true },
    MH508: { nom: "Consignes lues à voix haute, face au candidat", rubrique: "Aides humaines" },
    MH512: { nom: "Secrétaire lecteur", label: "LECT", rubrique: "Aides humaines", reformulation: true },
    MH513: { nom: "Secrétaire scripteur (sauf dictée)", label: "SCRIPT", rubrique: "Aides humaines", isole: true },
    MH514: { nom: "Assistance d'un AESH", label: "AESH", rubrique: "Aides humaines" },
    MH516: { nom: "Secrétaire lecteur-scripteur", label: "LECT", rubrique: "Aides humaines" },
    MH521: { nom: "Reformulation des consignes", rubrique: "Aides humaines", reformulation: true },
    MH522: { nom: "Découpage des consignes complexes", rubrique: "Aides humaines", reformulation: true },
    MH523: { nom: "Explicitation des sens second et métaphorique", rubrique: "Aides humaines", reformulation: true },
    MH524: { nom: "Secrétaire lecteur (lecture sans reformulation)", label: "LECT", rubrique: "Aides humaines", reformulation: true },
    MH525: { nom: "Assistant spécialisé, déficience visuelle", rubrique: "Aides humaines" },
    MH526: { nom: "Interprète LSF (épreuves orales)", rubrique: "Aides humaines" },
    MH527: { nom: "Codeur LfPC", rubrique: "Aides humaines" },
    MH528: { nom: "Aide à l'installation matérielle, accompagnement avant l'épreuve", rubrique: "Aides humaines" },
    MH529: { nom: "Reformulation du sujet et des consignes, à la demande", rubrique: "Aides humaines", reformulation: true },
    MH530: { nom: "Consignes lues en articulant, face au candidat (déficience auditive)", rubrique: "Aides humaines" },
    MH533: { nom: "Assistance d'un AESH", label: "AESH", rubrique: "Aides humaines" },
    MH534: { nom: "Séquençage des consignes complexes, à la demande", rubrique: "Aides humaines", reformulation: true },
    // Adaptations, notation, dispenses
    MH601: { nom: "Consignes orales données par écrit", rubrique: "Adaptations" },
    MH602: { nom: "Communication écrite aux épreuves orales", rubrique: "Adaptations" },
    MH605: { nom: "Dispense de l'évaluation de LV2", rubrique: "Dispenses" },
    MH606: { nom: "Dispense de la tâche cartographique (histoire-géographie)", rubrique: "Dispenses" },
    MH609: { nom: "Conservation des notes", rubrique: "Dispenses" },
    MH610: { nom: "Étalement des épreuves sur plusieurs sessions", rubrique: "Dispenses" },
    MH611: { nom: "Dictée aménagée", label: "DICT", rubrique: "Adaptations" },
    MH621: { nom: "Dispense de langue vivante (candidats individuels)", rubrique: "Dispenses" },
    MH624: { nom: "Adaptation de l'oral de soutenance de projet", rubrique: "Adaptations" },
    MH627: { nom: "Adaptation de l'exercice d'algorithmique", rubrique: "Adaptations" },
    MH628: { nom: "Neutralisation de l'exercice d'algorithmique", rubrique: "Adaptations" },
    MH631: { nom: "Épreuves en milieu hospitalier", rubrique: "Adaptations" },
    MH632: { nom: "Passage en priorité aux épreuves orales", rubrique: "Adaptations" },
    MH665: { nom: "Qualité rédactionnelle, orthographe comprise, non prise en compte", rubrique: "Adaptations" },
    MH670: { nom: "Consignes orales données par écrit (déficience auditive)", rubrique: "Adaptations" },
    MH671: { nom: "Communication écrite avec le jury aux épreuves orales", rubrique: "Adaptations" },
};

const INCLUSCOL_COULEURS = {
    "Temps": "#6b4a72", "Locaux": "#2f6f5e", "Sujets": "#1f5f9a", "Aides techniques": "#7d6224",
    "Aides humaines": "#9a4a2e", "Adaptations": "#5b3df5", "Dispenses": "#4f5b5c", "Autre": "#161541",
};

function incluscolNorm(v) {
    return String(v == null ? "" : v).normalize("NFD").replace(/[\u0300-\u036f]/g, "")
        .toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
}

function incluscolDate(v) {
    if (v instanceof Date) return v.toISOString().slice(0, 10);
    const s = String(v == null ? "" : v).trim();
    const m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);
    if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    return iso ? iso[0] : "";
}

// Code de l'aménagement dans l'application, pour un code MH
function incluscolLabelPour(code) {
    const def = INCLUSCOL_CATALOGUE[code];
    return def && def.label ? def.label : code;
}

// Lecture d'un classeur INCLUSCOL : renvoie { lignes, colonnesCodes }
function incluscolLire(wb) {
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "", raw: false });
    if (!rows.length) throw new Error("Le fichier est vide.");
    const entetes = rows[0].map(h => incluscolNorm(h));
    const col = (...noms) => entetes.findIndex(h => noms.some(n => h === n || h.startsWith(n)));
    const iNom = col("NOM"), iPrenom = col("PRENOM");
    if (iNom < 0 || iPrenom < 0) throw new Error("Colonnes « nom » et « prenom » introuvables : est-ce bien une extraction INCLUSCOL ?");
    const iNaiss = col("DATE DE NAISSANCE");
    // Colonnes de codes : décision si elle existe, sinon les demandes (candidat et équipe pédagogique)
    const iDecision = entetes.findIndex(h => h.includes("AMENAGEMENT") && (h.includes("DECISION") || h.includes("ACCORDE")));
    const iCodes = iDecision >= 0 ? [iDecision] : entetes.map((h, i) => (h.includes("AMENAGEMENT") ? i : -1)).filter(i => i >= 0);
    if (!iCodes.length) throw new Error("Aucune colonne d'aménagements trouvée dans le fichier.");
    const lignes = rows.slice(1).filter(r => String(r[iNom] || "").trim()).map(r => {
        const codes = new Set();
        iCodes.forEach(i => String(r[i] || "").toUpperCase().split(/[^A-Z0-9]+/).forEach(c => { if (/^MH\d{3}$/.test(c)) codes.add(c); }));
        return { nom: String(r[iNom]).trim(), prenom: String(r[iPrenom]).trim(), naissance: iNaiss >= 0 ? incluscolDate(r[iNaiss]) : "", codes: [...codes].sort() };
    });
    return { lignes, decision: iDecision >= 0, colonnes: iCodes.map(i => rows[0][i]) };
}

// Rapprochement avec les élèves de l'application
function incluscolRapprocher(lignes, eleves) {
    const index = new Map();
    eleves.forEach(s => {
        const k = incluscolNorm(s.nom) + "|" + incluscolNorm(s.prenom);
        if (!index.has(k)) index.set(k, []);
        index.get(k).push(s);
    });
    return lignes.map(l => {
        let cands = index.get(incluscolNorm(l.nom) + "|" + incluscolNorm(l.prenom)) || [];
        if (cands.length > 1 && l.naissance) {
            const parDate = cands.filter(s => incluscolDate(s.ddn) === l.naissance);
            if (parDate.length) cands = parDate;
        }
        return { ...l, eleve: cands.length === 1 ? cands[0] : null, homonymes: cands.length > 1 };
    });
}

// Crée au besoin l'aménagement de l'application qui correspond à un code MH ; renvoie son code
function incluscolAssurerLabel(code, crees) {
    if (!DB.config) DB.config = {};
    if (!DB.config.labels) DB.config.labels = [];
    const lab = incluscolLabelPour(code);
    if (!DB.config.labels.some(l => l.code === lab)) {
        const def = INCLUSCOL_CATALOGUE[code] || { nom: "Aménagement " + code + " (code inconnu de la nomenclature)", rubrique: "Autre" };
        DB.config.labels.push({ id: generateUniqueId(), code: lab, name: def.nom, color: INCLUSCOL_COULEURS[def.rubrique] || "#161541", isole: !!def.isole, reformulation: !!def.reformulation, rubrique: def.rubrique });
        if (crees) crees.push(lab);
    }
    return lab;
}

// Remet les aménagements de l'application d'accord avec les codes MH d'un élève
function incluscolSynchroniser(s, avant) {
    if (!s.labels) s.labels = [];
    const apres = (s.incluscol && s.incluscol.codes) || [];
    const gardes = new Set(apres.map(incluscolLabelPour));
    (avant || []).forEach(c => {
        const lab = incluscolLabelPour(c);
        if (!gardes.has(lab)) s.labels = s.labels.filter(l => l !== lab);
    });
    apres.forEach(c => { const lab = incluscolAssurerLabel(c); if (!s.labels.includes(lab)) s.labels.push(lab); });
    s.tt = s.labels.includes("TTEMPS");
}

// Applique l'import. Les exceptions déjà décidées par l'établissement (ajouts, retraits) sont conservées.
function incluscolAppliquer(rapproches) {
    const crees = [];
    let poses = 0;
    rapproches.filter(r => r.eleve).forEach(r => {
        const s = r.eleve;
        const prec = s.incluscol || null;
        const avant = prec ? prec.codes.slice() : [];
        const ajouts = prec ? prec.codes.filter(c => !(prec.origine || []).includes(c)) : [];
        const retraits = prec ? (prec.origine || []).filter(c => !prec.codes.includes(c)) : [];
        const codes = [...new Set([...r.codes.filter(c => !retraits.includes(c)), ...ajouts])].sort();
        r.codes.forEach(c => incluscolAssurerLabel(c, crees));
        const nAvant = (s.labels || []).length;
        s.incluscol = { origine: r.codes.slice(), codes, importeLe: new Date().toISOString().slice(0, 10), motif: prec ? prec.motif || "" : "" };
        incluscolSynchroniser(s, avant);
        poses += Math.max(0, s.labels.length - nAvant);
    });
    saveDB();
    return { crees, poses };
}

function incluscolRafraichir() {
    if (typeof renderLabels === "function") renderLabels();
    if (typeof renderAmenagements === "function") renderAmenagements();
}

// --- Panneau d'import, dans la page (pas de fenêtre à part) ---
let incluscolEnCours = null;

function incluscolOuvrirPanneau() {
    const zone = document.getElementById("incluscolZone");
    if (!zone) return;
    if (!zone.hidden && !incluscolEnCours) { zone.hidden = true; return; }
    incluscolEnCours = null;
    zone.hidden = false;
    zone.innerHTML = `
      <div class="incluscol-entete">
        <h3>Import INCLUSCOL</h3>
        <button type="button" class="btn btn-sm btn-secondary" onclick="incluscolFermerPanneau()">Fermer</button>
      </div>
      ${(DB.students || []).length ? `
      <label class="incluscol-depot" id="incluscolDepot">
        <input type="file" id="incluscolFichier" accept=".xlsx,.xls,.csv" hidden>
        <strong>Déposez ici le fichier d'extraction INCLUSCOL</strong>
        <span>ou cliquez pour le choisir (fichier Excel, tel qu'exporté)</span>
      </label>` : `<p class="incluscol-alerte">Importez d'abord la liste des élèves (Données → Élèves) : l'import INCLUSCOL retrouve les candidats parmi eux.</p>`}`;
    const input = document.getElementById("incluscolFichier");
    const depot = document.getElementById("incluscolDepot");
    if (!input) return;
    input.onchange = () => { if (input.files[0]) incluscolLireFichier(input.files[0]); };
    ["dragenter", "dragover"].forEach(ev => depot.addEventListener(ev, e => { e.preventDefault(); depot.classList.add("survol"); }));
    ["dragleave", "drop"].forEach(ev => depot.addEventListener(ev, e => { e.preventDefault(); depot.classList.remove("survol"); }));
    depot.addEventListener("drop", e => { const f = e.dataTransfer.files[0]; if (f) incluscolLireFichier(f); });
    zone.scrollIntoView({ block: "nearest" });
}

function incluscolFermerPanneau() {
    const zone = document.getElementById("incluscolZone");
    if (zone) { zone.hidden = true; zone.innerHTML = ""; }
    incluscolEnCours = null;
}

function incluscolLireFichier(f) {
    const reader = new FileReader();
    reader.onload = e => {
        try {
            const wb = XLSX.read(new Uint8Array(e.target.result), { type: "array" });
            const lu = incluscolLire(wb);
            incluscolApercu(lu, incluscolRapprocher(lu.lignes, DB.students));
        } catch (err) {
            showToast(err.message || "Fichier illisible.", "error");
        }
    };
    reader.readAsArrayBuffer(f);
}

// Compatibilité : ancien nom du bouton
function incluscolOuvrirFichier() { incluscolOuvrirPanneau(); }

// Aperçu dans le panneau : rien n'est modifié tant que l'utilisateur n'a pas validé
function incluscolApercu(lu, rapproches) {
    const zone = document.getElementById("incluscolZone");
    if (!zone) return;
    zone.hidden = false;
    incluscolEnCours = rapproches;
    const trouves = rapproches.filter(r => r.eleve);
    const manquants = rapproches.filter(r => !r.eleve);
    const inconnus = [...new Set(rapproches.flatMap(r => r.codes).filter(c => !INCLUSCOL_CATALOGUE[c]))];
    const puce = c => `<span class="incluscol-code" title="${escapeHTML((INCLUSCOL_CATALOGUE[c] || {}).nom || "Code inconnu")}">${escapeHTML(incluscolLabelPour(c) === c ? c : incluscolLabelPour(c) + " (" + c + ")")}</span>`;
    zone.innerHTML = `
      <div class="incluscol-entete">
        <h3>Import INCLUSCOL : ${trouves.length} élève(s) retrouvé(s) sur ${rapproches.length}</h3>
        <button type="button" class="btn btn-sm btn-secondary" onclick="incluscolFermerPanneau()">Annuler</button>
      </div>
      ${lu.decision ? "" : `<p class="incluscol-alerte"><b>Attention :</b> ce fichier contient les <b>demandes</b> (colonnes ${lu.colonnes.map(c => "« " + escapeHTML(c) + " »").join(" et ")}), pas encore les décisions du recteur. Revérifiez les aménagements à réception des notifications.</p>`}
      <div class="incluscol-tableau">
        <table>
          <thead><tr><th scope="col">Élève</th><th scope="col">Classe</th><th scope="col">Aménagements</th></tr></thead>
          <tbody>${trouves.map(r => `<tr><td>${escapeHTML(r.eleve.nom)} ${escapeHTML(r.eleve.prenom)}</td><td>${escapeHTML(r.eleve.classe || "")}</td><td>${r.codes.map(puce).join(" ")}</td></tr>`).join("")}</tbody>
        </table>
      </div>
      ${manquants.length ? `<p class="incluscol-alerte"><b>${manquants.length} candidat(s) non retrouvé(s)</b> parmi les élèves importés${manquants.some(r => r.homonymes) ? " (dont des homonymes)" : ""} : ${manquants.map(r => escapeHTML(r.nom + " " + r.prenom) + (r.homonymes ? " (homonymes)" : "")).join(", ")}.</p>` : ""}
      ${inconnus.length ? `<p class="incluscol-alerte">Codes absents de la nomenclature connue : ${inconnus.map(escapeHTML).join(", ")}. Ils seront créés tels quels.</p>` : ""}
      <p class="incluscol-aide">Les aménagements sont <b>ajoutés</b> à ceux déjà saisis ; les exceptions décidées par l'établissement sont conservées. Après l'import, le bouton ✏️ de chaque élève permet de retirer ou d'ajouter un aménagement. Téléphones, mails et type de plan ne sont pas enregistrés.</p>
      <div class="incluscol-boutons">
        <button type="button" class="btn btn-secondary" data-act="ok-pdf" ${trouves.length ? "" : "disabled"}>Ajouter et télécharger les fiches PDF</button>
        <button type="button" class="btn btn-primary" data-act="ok" ${trouves.length ? "" : "disabled"}>Ajouter les aménagements</button>
      </div>`;
    const valider = (avecPdf) => {
        const { crees, poses } = incluscolAppliquer(rapproches);
        incluscolFermerPanneau();
        incluscolRafraichir();
        showToast(`${poses} aménagement(s) ajouté(s) à ${trouves.length} élève(s)${crees.length ? ", " + crees.length + " nouveau(x) code(s)" : ""}.`, "success");
        if (avecPdf) exportFichesAmenagementsPDF(trouves.map(r => r.eleve));
    };
    zone.querySelector('[data-act="ok"]').onclick = () => valider(false);
    zone.querySelector('[data-act="ok-pdf"]').onclick = () => valider(true);
    zone.querySelector('[data-act="ok"]').focus();
}

// --- Exceptions : modifier les aménagements d'un élève ---
function incluscolEleve(id) {
    return DB.students.find(x => normalizeStudentId(x.id) === normalizeStudentId(id));
}

function incluscolPreparer(s) {
    if (!s.incluscol) {
        // Élève sans import : ses aménagements actuels servent de point de départ
        const codes = [];
        (s.labels || []).forEach(l => {
            const mh = Object.keys(INCLUSCOL_CATALOGUE).find(c => INCLUSCOL_CATALOGUE[c].label === l) || (INCLUSCOL_CATALOGUE[l] ? l : null);
            if (mh && !codes.includes(mh)) codes.push(mh);
        });
        s.incluscol = { origine: [], codes, importeLe: "", motif: "" };
    }
    return s.incluscol;
}

function incluscolRetirerCode(id, code) {
    const s = incluscolEleve(id);
    if (!s) return;
    const inc = incluscolPreparer(s);
    const avant = inc.codes.slice();
    inc.codes = inc.codes.filter(c => c !== code);
    incluscolSynchroniser(s, avant);
    saveDB();
    incluscolRafraichir();
}

function incluscolAjouterCode(id, code) {
    const s = incluscolEleve(id);
    if (!s || !/^MH\d{3}$/.test(code)) return;
    const inc = incluscolPreparer(s);
    const avant = inc.codes.slice();
    if (!inc.codes.includes(code)) inc.codes = [...inc.codes, code].sort();
    incluscolSynchroniser(s, avant);
    saveDB();
    incluscolRafraichir();
}

function incluscolRetablir(id) {
    const s = incluscolEleve(id);
    if (!s || !s.incluscol) return;
    const avant = s.incluscol.codes.slice();
    s.incluscol.codes = s.incluscol.origine.slice();
    incluscolSynchroniser(s, avant);
    saveDB();
    incluscolRafraichir();
}

function incluscolMotif(id, texte) {
    const s = incluscolEleve(id);
    if (!s) return;
    incluscolPreparer(s).motif = String(texte || "").slice(0, 400);
    saveDB();
}

// Éditeur affiché sous la ligne de l'élève (onglet Aménagements)
function incluscolEditeurHtml(s) {
    const inc = s.incluscol || { origine: [], codes: [], motif: "" };
    const id = jsArg(normalizeStudentId(s.id));
    const origine = inc.origine || [];
    const retraits = origine.filter(c => !inc.codes.includes(c));
    const options = INCLUSCOL_RUBRIQUES.filter(r => r !== "Autre").map(r => `<optgroup label="${escapeHTML(r)}">${Object.keys(INCLUSCOL_CATALOGUE)
        .filter(c => INCLUSCOL_CATALOGUE[c].rubrique === r && !inc.codes.includes(c))
        .map(c => `<option value="${c}">${c} — ${escapeHTML(INCLUSCOL_CATALOGUE[c].nom)}</option>`).join("")}</optgroup>`).join("");
    const ligne = c => {
        const def = INCLUSCOL_CATALOGUE[c] || { nom: "Code inconnu de la nomenclature" };
        const ajoute = origine.length && !origine.includes(c);
        return `<li><span class="incluscol-code">${escapeHTML(c)}</span> ${escapeHTML(def.nom)}${ajoute ? ' <em class="incluscol-exception">ajouté par l\'établissement</em>' : ''}
            <button type="button" class="btn btn-sm btn-danger" onclick="incluscolRetirerCode(${id}, ${jsArg(c)})" aria-label="Retirer ${escapeHTML(c)}">Retirer</button></li>`;
    };
    return `<div class="incluscol-editeur">
        <div class="incluscol-editeur-col">
          <h4>Aménagements prévus${inc.importeLe ? ` <small>(import INCLUSCOL du ${escapeHTML(inc.importeLe.split("-").reverse().join("/"))})</small>` : ""}</h4>
          ${inc.codes.length ? `<ul>${inc.codes.map(ligne).join("")}</ul>` : '<p class="incluscol-aide">Aucun aménagement avec code MH.</p>'}
          ${retraits.length ? `<p class="incluscol-aide"><b>Non retenus par l'établissement :</b> ${retraits.map(c => `<span class="incluscol-code barre">${escapeHTML(c)}</span>`).join(" ")}
            <button type="button" class="btn btn-sm btn-secondary" onclick="incluscolRetablir(${id})">Revenir à l'import</button></p>` : ""}
        </div>
        <div class="incluscol-editeur-col">
          <label for="incluscolAjout_${escapeHTML(normalizeStudentId(s.id))}"><b>Ajouter exceptionnellement</b></label>
          <div class="incluscol-ajout">
            <select id="incluscolAjout_${escapeHTML(normalizeStudentId(s.id))}"><option value="">Choisir dans la nomenclature…</option>${options}</select>
            <button type="button" class="btn btn-sm btn-primary" onclick="incluscolAjouterCode(${id}, document.getElementById('incluscolAjout_' + ${jsArg(normalizeStudentId(s.id))}).value)">Ajouter</button>
          </div>
          <label for="incluscolMotif_${escapeHTML(normalizeStudentId(s.id))}"><b>Motif ou précision</b> (figure sur la fiche)</label>
          <textarea id="incluscolMotif_${escapeHTML(normalizeStudentId(s.id))}" rows="2" maxlength="400" onchange="incluscolMotif(${id}, this.value)" placeholder="ex. décision du chef de centre, logiciel autorisé…">${escapeHTML(inc.motif || "")}</textarea>
          <button type="button" class="btn btn-sm btn-dark" onclick="exportFichesAmenagementsPDF([incluscolEleve(${id})])">🧾 Fiche PDF de cet élève</button>
        </div>
      </div>`;
}

// Ce qu'il faut concrètement prévoir le jour de l'épreuve, pour les codes les plus fréquents
const INCLUSCOL_A_PREVOIR = {
    MH102: "Horaires tiers-temps : salle et surveillance prolongées d'un tiers de la durée de chaque épreuve écrite.",
    MH101: "Horaires mi-temps : salle et surveillance prolongées de la moitié de la durée.",
    MH135: "Horaires mi-temps : salle et surveillance prolongées de la moitié de la durée.",
    MH103: "Tiers-temps à l'oral : allonger le créneau de passage.",
    MH121: "L'élève peut sortir avant la fin de la première heure.",
    MH139: "Sorties pour soins, accompagnées ; temps compensé dans la limite d'un tiers-temps.",
    MH118: "Pauses possibles avec temps compensé.",
    MH126: "Pauses possibles avec temps compensé, dans la limite d'un tiers-temps.",
    MH201: "Placer l'élève dans une salle proche des sanitaires.",
    MH202: "Placer l'élève dans une salle proche de l'infirmerie.",
    MH212: "Salle individuelle et surveillant dédié.",
    MH220: "Salle individuelle et surveillant dédié.",
    MH214: "Salle à faible effectif.",
    MH221: "Salle à faible effectif.",
    MH303: "Commander les sujets en caractères agrandis (Arial 20).",
    MH304: "Commander les sujets agrandis au format A3.",
    MH310: "Commander les sujets en caractères agrandis (Arial 16).",
    MH316: "Commander les sujets en caractères agrandis (Arial 24).",
    MH306: "Commander le sujet au format numérique.",
    MH317: "Commander le sujet au format numérique non modifiable.",
    MH402: "Calculatrice simple, non programmable et sans mémoire, autorisée : la vérifier.",
    MH404: "Correcteur d'orthographe autorisé, sauf réécriture et dictée, hors connexion.",
    MH405: "Logiciels habituels autorisés, hors connexion : les vérifier sur le poste avant l'épreuve.",
    MH413: "L'élève vient avec son ordinateur ou sa tablette, hors connexion.",
    MH414: "Préparer un ordinateur du centre, hors connexion.",
    MH421: "L'élève vient avec son ordinateur ou sa tablette, hors connexion ; table près d'une prise.",
    MH422: "Préparer un ordinateur du centre, hors connexion ; table près d'une prise.",
    MH513: "Secrétaire scripteur à prévoir (sauf pour la dictée), en salle individuelle.",
    MH512: "Secrétaire lecteur à prévoir ; salle de reformulation.",
    MH524: "Secrétaire lecteur à prévoir ; salle de reformulation.",
    MH514: "Présence de l'AESH de l'élève (convocation AESH).",
    MH533: "Présence de l'AESH de l'élève (convocation AESH).",
    MH528: "Aide à l'installation matérielle avant le début de l'épreuve.",
    MH529: "Assistant pour reformuler le sujet et les consignes, à la demande de l'élève ; salle de reformulation.",
    MH534: "Assistant pour séquencer les consignes complexes, à la demande de l'élève ; salle de reformulation.",
    MH523: "Assistant pour expliciter les sens second et métaphorique ; salle de reformulation.",
    MH611: "Dictée aménagée : prévoir le texte à trous fourni avec les sujets.",
    MH665: "Signaler l'aménagement au correcteur (coupon joint à la copie).",
    MH605: "Pas d'évaluation de LV2.",
    MH606: "Dispense de la tâche cartographique : le signaler au correcteur.",
    MH627: "Exercice d'algorithmique adapté : vérifier le sujet reçu.",
    MH628: "Exercice d'algorithmique neutralisé : le signaler au correcteur.",
    MH632: "Passage en priorité à l'oral.",
    // Temps
    MH130: "Oral : allonger le créneau de passage de la moitié de sa durée.",
    MH136: "Oral : allonger le créneau de passage de la moitié de sa durée.",
    MH119: "Sorties pour soins possibles, temps compensé : noter les heures de sortie et de retour sur le procès-verbal.",
    MH120: "L'élève peut se lever ou faire une pause, sans temps supplémentaire : prévenir les surveillants.",
    // Locaux
    MH204: "Salle au rez-de-chaussée ou desservie par un ascenseur.",
    MH205: "Salle au rez-de-chaussée ou desservie par un ascenseur.",
    MH206: "Salle et circulations accessibles en fauteuil roulant (sanitaires compris).",
    MH207: "Table près d'une prise de courant.",
    MH208: "Placer l'élève face au surveillant, pour la lecture labiale ; consignes données de face, sans masque.",
    MH209: "Éclairage adapté : place près d'une fenêtre ou lampe d'appoint, selon le besoin indiqué.",
    MH210: "Table à hauteur réglable ou adaptée au fauteuil roulant.",
    MH211: "Mobilier ou poste de travail adapté : le vérifier dans la salle avant l'épreuve.",
    MH219: "Salle et circulations accessibles (PMR), sanitaires compris.",
    // Sujets
    MH301: "Commander les sujets en braille intégral.",
    MH302: "Commander les sujets en braille abrégé.",
    // Aides techniques
    MH401: "Le surveillant porte le micro du système haute fréquence fourni par l'élève.",
    MH403: "Matériel spécifique de l'élève autorisé : le vérifier avant l'épreuve.",
    MH415: "Ne concerne pas le DNB : à vérifier avec la décision.",
    MH419: "L'élève apporte son matériel : le vérifier avant l'épreuve.",
    MH420: "Matériel pour déficience visuelle (loupe, plage braille…) : le vérifier ; table près d'une prise si besoin.",
    // Aides humaines
    MH502: "Assistant spécialisé (lecture labiale) à prévoir.",
    MH503: "Interprète en langue des signes à prévoir pour l'oral.",
    MH504: "Codeur LfPC à prévoir.",
    MH505: "Aide à l'installation du matériel avant le début de l'épreuve.",
    MH506: "Accompagnement aux toilettes à prévoir (AESH ou personnel désigné).",
    MH507: "Lecteur pour lire le sujet à voix haute et le reformuler ; salle de reformulation.",
    MH508: "Le surveillant lit les consignes à voix haute, face à l'élève.",
    MH516: "Secrétaire lecteur-scripteur à prévoir (sauf pour la dictée), en salle individuelle.",
    MH521: "Assistant pour reformuler les consignes ; salle de reformulation.",
    MH522: "Assistant pour découper les consignes complexes ; salle de reformulation.",
    MH525: "Assistant spécialisé (déficience visuelle) à prévoir.",
    MH526: "Interprète en langue des signes à prévoir pour l'oral.",
    MH527: "Codeur LfPC à prévoir.",
    MH530: "Le surveillant lit les consignes en articulant, face à l'élève.",
    // Adaptations
    MH601: "Remettre par écrit les consignes données à l'oral (annonces de début et de fin comprises).",
    MH602: "Oral : l'élève peut communiquer par écrit avec le jury ; prévenir le jury.",
    MH670: "Remettre par écrit les consignes données à l'oral (annonces de début et de fin comprises).",
    MH671: "Oral : l'élève peut communiquer par écrit avec le jury ; prévenir le jury.",
    MH624: "Oral de soutenance adapté : prévenir le jury et lui transmettre la décision.",
    MH631: "Épreuves passées en milieu hospitalier : organisation avec la division des examens.",
    // Dispenses
    MH609: "Notes conservées d'une session précédente : rien à prévoir le jour de l'épreuve.",
    MH610: "Épreuves étalées sur plusieurs sessions : vérifier les épreuves à passer cette année.",
    MH621: "Pas d'épreuve de langue vivante.",
};
const INCLUSCOL_RUBRIQUES = ["Temps", "Locaux", "Sujets", "Aides techniques", "Aides humaines", "Adaptations", "Dispenses", "Autre"];

// Aménagements d'un élève, détaillés : codes MH importés, puis aménagements saisis à la main
function incluscolDetailEleve(s) {
    const lignes = [];
    const codes = (s.incluscol && s.incluscol.codes) || [];
    const couverts = new Set();
    codes.forEach(code => {
        const def = INCLUSCOL_CATALOGUE[code] || { nom: "Code inconnu de la nomenclature", rubrique: "Autre" };
        lignes.push({ rubrique: def.rubrique, code, nom: def.nom, prevoir: INCLUSCOL_A_PREVOIR[code] || "" });
        couverts.add(incluscolLabelPour(code));
    });
    (s.labels || []).forEach(lab => {
        if (couverts.has(lab)) return;
        const def = ((DB.config && DB.config.labels) || []).find(l => l.code === lab);
        const cat = INCLUSCOL_CATALOGUE[lab];
        lignes.push({ rubrique: cat ? cat.rubrique : "Autre", code: lab, nom: (def && def.name) || (cat && cat.nom) || lab,
            prevoir: INCLUSCOL_A_PREVOIR[lab] || (lab === "TTEMPS" ? INCLUSCOL_A_PREVOIR.MH102 : "") });
    });
    const origine = (s.incluscol && s.incluscol.origine) || [];
    if (origine.length) lignes.forEach(l => { if (/^MH\d{3}$/.test(l.code) && !origine.includes(l.code)) l.ajoute = true; });
    lignes.sort((a, b) => INCLUSCOL_RUBRIQUES.indexOf(a.rubrique) - INCLUSCOL_RUBRIQUES.indexOf(b.rubrique) || a.code.localeCompare(b.code));
    return lignes;
}

// Codes présents dans INCLUSCOL mais non retenus par l'établissement
function incluscolNonRetenus(s) {
    const inc = s.incluscol;
    if (!inc) return [];
    return (inc.origine || []).filter(c => !inc.codes.includes(c));
}

// PDF : une fiche par élève, avec chaque aménagement attendu et ce qu'il faut prévoir
function exportFichesAmenagementsPDF(eleves) {
    const liste = (eleves || DB.students || []).filter(s => (s.labels || []).length || (s.incluscol && s.incluscol.codes && s.incluscol.codes.length))
        .sort((a, b) => String(a.classe || "").localeCompare(String(b.classe || ""), "fr", { numeric: true }) || String(a.nom).localeCompare(String(b.nom), "fr") || String(a.prenom).localeCompare(String(b.prenom), "fr"));
    if (!liste.length) return showToast("Aucun élève avec aménagement.", "warning");
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF("p", "mm", "a4");
    const C = (typeof PDF_CHARTE !== "undefined") ? PDF_CHARTE.couleurs : { bleu: [0, 0, 145], bleuClair: [227, 227, 253], bleuFond: [245, 245, 254], texte: [58, 58, 58], gris: [102, 102, 102], filet: [221, 221, 221] };
    const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
    const M = 14, bas = H - 16, larg = W - 2 * M;
    const salleDe = {};
    if (DB.distribution) Object.keys(DB.distribution).forEach(r => (DB.distribution[r] || []).forEach(x => { salleDe[normalizeStudentId(x.id)] = r; }));
    const demandes = liste.some(s => s.incluscol);
    const entete = () => drawExamPdfHeader(doc, {
        title: `Aménagements par élève — ${typeof getExamDisplayName === "function" ? getExamDisplayName() : "DNB"}`,
        subtitle: `${liste.length} élève${liste.length > 1 ? "s" : ""}${demandes ? " · d'après l'extraction INCLUSCOL : à confirmer avec les décisions du recteur" : ""}`,
        y: 8, compact: true
    });
    let y = entete();

    // Exceptions décidées par l'établissement
    const notes = s => {
        const n = [];
        const retraits = incluscolNonRetenus(s);
        if (retraits.length) n.push("Non retenu par l'établissement : " + retraits.map(c => c + " " + ((INCLUSCOL_CATALOGUE[c] || {}).nom || "")).join(" ; "));
        if (s.incluscol && s.incluscol.motif) n.push("Précision : " + s.incluscol.motif);
        return n;
    };

    // Hauteur d'une fiche, pour ne jamais la couper entre deux pages
    const mesurer = (lignes, s) => {
        let h = 14;
        let rub = null;
        lignes.forEach(l => {
            if (l.rubrique !== rub) { h += 6; rub = l.rubrique; }
            doc.setFontSize(9.5);
            h += doc.splitTextToSize(l.nom + (l.ajoute ? " (ajouté par l'établissement)" : ""), larg - 30).length * 4.2;
            if (l.prevoir) { doc.setFontSize(8.5); h += doc.splitTextToSize(l.prevoir, larg - 34).length * 3.8; }
            h += 1.5;
        });
        notes(s).forEach(t => { doc.setFontSize(8.5); h += doc.splitTextToSize(t, larg - 8).length * 3.8 + 1.5; });
        return h + 3;
    };

    liste.forEach(s => {
        const lignes = incluscolDetailEleve(s);
        const h = mesurer(lignes, s);
        if (y + h > bas) { doc.addPage(); y = entete(); }
        // Bandeau de l'élève
        doc.setFillColor(...C.bleuClair);
        doc.setDrawColor(...C.bleu);
        doc.setLineWidth(0.4);
        doc.roundedRect(M, y, larg, 10, 1.5, 1.5, "FD");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(11.5);
        doc.setTextColor(...C.bleu);
        doc.text(`${String(s.nom || "").toUpperCase()} ${s.prenom || ""}`.trim(), M + 3, y + 6.6);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        const infos = [s.classe ? `Classe ${s.classe}` : "", salleDe[normalizeStudentId(s.id)] ? PDF_CHARTE.salle(salleDe[normalizeStudentId(s.id)]) : "", s.tt ? "Tiers-temps" : ""].filter(Boolean).join(" · ");
        if (infos) doc.text(infos, W - M - 3, y + 6.6, { align: "right" });
        y += 14;
        let rub = null;
        lignes.forEach(l => {
            if (l.rubrique !== rub) {
                rub = l.rubrique;
                doc.setFont("helvetica", "bold");
                doc.setFontSize(8.5);
                doc.setTextColor(...C.gris);
                doc.text(rub.toUpperCase(), M + 2, y + 3);
                y += 6;
            }
            doc.setFont("helvetica", "bold");
            doc.setFontSize(8.5);
            doc.setTextColor(...C.bleu);
            doc.text(l.code, M + 4, y + 3);
            doc.setFont("helvetica", "normal");
            doc.setFontSize(9.5);
            doc.setTextColor(...C.texte);
            const nom = doc.splitTextToSize(l.nom + (l.ajoute ? " (ajouté par l'établissement)" : ""), larg - 30);
            doc.text(nom, M + 24, y + 3);
            y += nom.length * 4.2;
            if (l.prevoir) {
                doc.setFontSize(8.5);
                doc.setTextColor(...C.gris);
                const p = doc.splitTextToSize("→ " + l.prevoir, larg - 34);
                doc.text(p, M + 28, y + 2.6);
                y += p.length * 3.8;
            }
            y += 1.5;
        });
        notes(s).forEach(t => {
            doc.setFont("helvetica", "italic");
            doc.setFontSize(8.5);
            doc.setTextColor(...C.texte);
            const lt = doc.splitTextToSize(t, larg - 8);
            doc.text(lt, M + 4, y + 2.6);
            y += lt.length * 3.8 + 1.5;
        });
        doc.setDrawColor(...C.filet);
        doc.setLineWidth(0.3);
        doc.line(M, y + 1, W - M, y + 1);
        y += 4;
    });
    doc.save(`Amenagements_par_eleve.pdf`);
}

if (typeof module !== "undefined") module.exports = { incluscolSynchroniser, incluscolAppliquer, incluscolNonRetenus, INCLUSCOL_A_PREVOIR, INCLUSCOL_CATALOGUE, incluscolNorm, incluscolDate, incluscolLabelPour, incluscolRapprocher };
