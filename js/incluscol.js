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

// Applique les codes : ajoute les aménagements (sans retirer ceux déjà posés à la main)
function incluscolAppliquer(rapproches) {
    if (!DB.config) DB.config = {};
    if (!DB.config.labels) DB.config.labels = [];
    const crees = [];
    let poses = 0;
    rapproches.filter(r => r.eleve).forEach(r => {
        const s = r.eleve;
        if (!s.labels) s.labels = [];
        r.codes.forEach(code => {
            const lab = incluscolLabelPour(code);
            if (!DB.config.labels.some(l => l.code === lab)) {
                const def = INCLUSCOL_CATALOGUE[code] || { nom: "Aménagement " + code + " (code inconnu de l'application)", rubrique: "Autre" };
                DB.config.labels.push({ id: generateUniqueId(), code: lab, name: def.nom, color: INCLUSCOL_COULEURS[def.rubrique] || "#161541", isole: !!def.isole, reformulation: !!def.reformulation, rubrique: def.rubrique });
                crees.push(lab);
            }
            if (!s.labels.includes(lab)) { s.labels.push(lab); poses += 1; }
            if (lab === "TTEMPS") s.tt = true;
        });
        s.incluscol = { codes: r.codes.slice(), importeLe: new Date().toISOString().slice(0, 10) };
    });
    saveDB();
    return { crees, poses };
}

function incluscolOuvrirFichier() {
    if (!DB.students || !DB.students.length) return showToast("Importez d'abord la liste des élèves, puis le fichier INCLUSCOL.", "warning");
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".xlsx,.xls,.csv";
    input.onchange = () => {
        const f = input.files[0];
        if (!f) return;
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
    };
    input.click();
}

// Aperçu avant application : rien n'est modifié tant que l'utilisateur n'a pas validé
function incluscolApercu(lu, rapproches) {
    const trouves = rapproches.filter(r => r.eleve);
    const manquants = rapproches.filter(r => !r.eleve);
    const inconnus = [...new Set(rapproches.flatMap(r => r.codes).filter(c => !INCLUSCOL_CATALOGUE[c]))];
    const overlay = document.createElement("div");
    overlay.className = "incluscol-voile";
    overlay.innerHTML = `
      <div class="incluscol-boite" role="dialog" aria-modal="true" aria-labelledby="incluscolTitre">
        <h3 id="incluscolTitre">Import INCLUSCOL : ${trouves.length} élève(s) retrouvé(s) sur ${rapproches.length}</h3>
        ${lu.decision ? "" : `<p class="incluscol-alerte"><b>Attention :</b> ce fichier contient les <b>demandes</b> (colonnes ${lu.colonnes.map(c => "« " + escapeHTML(c) + " »").join(" et ")}), pas encore les décisions du recteur. Revérifiez les aménagements à réception des notifications.</p>`}
        <div class="incluscol-tableau">
          <table>
            <thead><tr><th>Élève</th><th>Classe</th><th>Aménagements</th></tr></thead>
            <tbody>${trouves.map(r => `<tr><td>${escapeHTML(r.eleve.nom)} ${escapeHTML(r.eleve.prenom)}</td><td>${escapeHTML(r.eleve.classe || "")}</td><td>${r.codes.map(c => `<span class="incluscol-code" title="${escapeHTML((INCLUSCOL_CATALOGUE[c] || {}).nom || "Code inconnu")}">${escapeHTML(incluscolLabelPour(c) === c ? c : incluscolLabelPour(c) + " (" + c + ")")}</span>`).join(" ")}</td></tr>`).join("")}</tbody>
          </table>
        </div>
        ${manquants.length ? `<p class="incluscol-alerte"><b>${manquants.length} candidat(s) non retrouvé(s)</b> parmi les élèves importés${manquants.some(r => r.homonymes) ? " (dont des homonymes)" : ""} : ${manquants.map(r => escapeHTML(r.nom + " " + r.prenom) + (r.homonymes ? " (homonymes)" : "")).join(", ")}. Ajoutez-les à la main dans l'onglet Aménagements.</p>` : ""}
        ${inconnus.length ? `<p class="incluscol-alerte">Codes absents de la nomenclature connue : ${inconnus.map(escapeHTML).join(", ")}. Ils seront créés tels quels ; renommez-les dans « Codes & Couleurs ».</p>` : ""}
        <p class="incluscol-aide">Les aménagements sont <b>ajoutés</b> à ceux déjà saisis. Seuls les noms, prénoms et codes sont utilisés : téléphones, mails et type de plan ne sont pas enregistrés.</p>
        <div class="incluscol-boutons">
          <button type="button" class="btn btn-secondary" data-act="annuler">Annuler</button>
          <button type="button" class="btn btn-secondary" data-act="ok-pdf" ${trouves.length ? "" : "disabled"}>Ajouter et télécharger les fiches PDF</button>
          <button type="button" class="btn btn-primary" data-act="ok" ${trouves.length ? "" : "disabled"}>Ajouter les aménagements</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);
    const fermer = () => overlay.remove();
    overlay.querySelector('[data-act="annuler"]').onclick = fermer;
    overlay.addEventListener("keydown", e => { if (e.key === "Escape") fermer(); });
    const valider = (avecPdf) => {
        const { crees, poses } = incluscolAppliquer(rapproches);
        fermer();
        if (typeof renderLabels === "function") renderLabels();
        if (typeof renderAmenagements === "function") renderAmenagements();
        if (typeof renderStudents === "function") renderStudents();
        showToast(`${poses} aménagement(s) ajouté(s) à ${trouves.length} élève(s)${crees.length ? ", " + crees.length + " nouveau(x) code(s)" : ""}.`, "success");
        if (avecPdf) exportFichesAmenagementsPDF(trouves.map(r => r.eleve));
    };
    overlay.querySelector('[data-act="ok"]').onclick = () => valider(false);
    overlay.querySelector('[data-act="ok-pdf"]').onclick = () => valider(true);
    overlay.querySelector('[data-act="ok"]').focus();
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
    lignes.sort((a, b) => INCLUSCOL_RUBRIQUES.indexOf(a.rubrique) - INCLUSCOL_RUBRIQUES.indexOf(b.rubrique) || a.code.localeCompare(b.code));
    return lignes;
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

    // Hauteur d'une fiche, pour ne jamais la couper entre deux pages
    const mesurer = lignes => {
        let h = 14;
        let rub = null;
        lignes.forEach(l => {
            if (l.rubrique !== rub) { h += 6; rub = l.rubrique; }
            doc.setFontSize(9.5);
            h += doc.splitTextToSize(`${l.nom}`, larg - 30).length * 4.2;
            if (l.prevoir) { doc.setFontSize(8.5); h += doc.splitTextToSize(l.prevoir, larg - 34).length * 3.8; }
            h += 1.5;
        });
        return h + 3;
    };

    liste.forEach(s => {
        const lignes = incluscolDetailEleve(s);
        const h = mesurer(lignes);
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
            const nom = doc.splitTextToSize(l.nom, larg - 30);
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
        doc.setDrawColor(...C.filet);
        doc.setLineWidth(0.3);
        doc.line(M, y + 1, W - M, y + 1);
        y += 4;
    });
    doc.save(`Amenagements_par_eleve.pdf`);
}

if (typeof module !== "undefined") module.exports = { INCLUSCOL_A_PREVOIR, INCLUSCOL_CATALOGUE, incluscolNorm, incluscolDate, incluscolLabelPour, incluscolRapprocher };
