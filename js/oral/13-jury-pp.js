// === MODULE: oral / jury par classe (interface) ===
// Onglet « Jurys » de l'oral : choix du mode d'organisation, professeur principal par classe,
// import des cours du jour de l'oral, grille de rotation des seconds membres modifiable,
// jurys complémentaires (membres fixes) pour les élèves sans place dans le jury de leur classe,
// documents (tableau des rotations, convocations des membres de jury).
// Le calcul est dans 12-jury-pp-core.js (OralJuryPP).

// ---------- Données ----------
function jppConfig() {
    if (!DB.oralConfig) return null;
    const c = DB.oralConfig.juryClasse = DB.oralConfig.juryClasse || {};
    c.pp = c.pp || {};
    c.salles = c.salles || {};
    c.cours = c.cours || [];
    c.choix = c.choix || {};
    c.complementaires = c.complementaires || [];
    return c;
}

// ---------- Jurys complémentaires ----------
// { nom: 'C1', president: idProf, membre: idProf, salle, debut: 'HH:MM', fin: 'HH:MM' }
function jppComplementaires() {
    const c = jppConfig();
    return c ? c.complementaires : [];
}
function jppEstComplementaire(nom) {
    return jppComplementaires().some(j => j.nom === nom);
}
window.jppEstComplementaire = jppEstComplementaire;
// Tous les jurys du mode « un jury par classe » : jurys de classe puis jurys complémentaires.
function jppJurys() {
    return jppClasses().concat(jppComplementaires().map(j => j.nom));
}
window.jppJurys = jppJurys;
function jppHoraires(j) {
    const g = (DB.oralConfig && DB.oralConfig.general) || {};
    return { debut: j.debut || g.start || '08:00', fin: j.fin || g.end || '17:00' };
}
// Professeurs pris toute la plage d'un jury complémentaire : ni second membre ailleurs, ni proposés.
function jppOccupes() {
    const occ = [];
    jppComplementaires().forEach(j => {
        const h = jppHoraires(j);
        [j.president, j.membre].forEach(id => {
            const p = jppProf(id);
            if (p) occ.push({ id: p.id, nom: OralJuryPP.libelleProf(p), prenom: p.prenom, debut: jppMin(h.debut), fin: jppMin(h.fin), motif: `${OralJuryPP.libelleProf(p)} siège dans le jury complémentaire ${j.nom}` });
        });
    });
    return occ;
}

function oralModeClasse() {
    return !!(DB.oralConfig && DB.oralConfig.modeJury === 'classe');
}
window.oralModeClasse = oralModeClasse;

// Classes des candidats (module oral, sinon élèves de la base), triées.
function jppClasses() {
    const src = (DB.oralConfig && DB.oralConfig.students && DB.oralConfig.students.length) ? DB.oralConfig.students : (DB.students || []);
    return [...new Set(src.map(s => String(s.classe || '').trim()).filter(Boolean))]
        .sort((a, b) => a.localeCompare(b, 'fr', { numeric: true }));
}

function jppEffectif(classe) {
    const src = (DB.oralConfig && DB.oralConfig.students && DB.oralConfig.students.length) ? DB.oralConfig.students : (DB.students || []);
    return src.filter(s => String(s.classe || '').trim() === classe).length;
}

// Nombre de passages individuels qu'un jury peut tenir dans la journée (durées de l'assistant de répartition).
function jppCapacite() {
    const g = DB.oralConfig.general || {};
    const duree = parseInt(document.getElementById('oral-dur-indiv')?.value, 10) || 15;
    const harmo = parseInt(document.getElementById('oral-dur-harm')?.value, 10) || 5;
    const debut = jppMin(g.start || '08:00') ?? 480, fin = jppMin(g.end || '17:00') ?? 1020;
    // Plages entre les pauses : le dernier passage d'une plage peut s'harmoniser pendant la pause.
    const pauses = (DB.oralConfig.pauses || []).map(p => [jppMin(p.start), jppMin(p.end)]).filter(([a, b]) => a != null && b != null && b > debut && a < fin).sort((x, y) => x[0] - y[0]);
    let passages = 0, curseur = debut;
    pauses.concat([[fin, fin]]).forEach(([a, b]) => {
        const plage = Math.max(0, Math.min(a, fin) - curseur);
        if (plage >= duree) passages += Math.floor((plage + harmo) / (duree + harmo));
        curseur = Math.max(curseur, b);
    });
    return { passages, duree, harmo, debut: jppH(debut), fin: jppH(fin) };
}

// Personnels de direction : peuvent siéger (président, second membre, jury complémentaire), sans HSE.
const JPP_DIRECTION = [
    { id: 'PERDIR1', nom: 'PERDIR 1', prenom: '', direction: true },
    { id: 'PERDIR2', nom: 'PERDIR 2', prenom: '', direction: true }
];
function jppProfs() {
    return (DB.teachers || []).concat(JPP_DIRECTION);
}
function jppProf(id) {
    return jppProfs().find(t => String(t.id) === String(id)) || null;
}

const jppMin = h => OralJuryPP.heureEnMinutes(h);
const jppH = m => OralJuryPP.minutesEnHeure(m);

// Calcule la rotation à partir de l'état courant (emploi du temps, PP, choix, répartition).
function oralRotation(options = {}) {
    if (DB.oralConfig?.rotationEdition && !options.sansRepartition) return DB.oralConfig.rotationEdition;
    const c = jppConfig();
    if (!c) return { jurys: {}, alertes: [], aPourvoir: 0 };
    const g = DB.oralConfig.general || {};
    const debut = jppMin(g.start || '08:00') ?? 480;
    const fin = jppMin(g.end || '17:00') ?? 1020;
    const pauses = (DB.oralConfig.pauses || []).map(p => ({ debut: jppMin(p.start), fin: jppMin(p.end) })).filter(p => p.debut != null && p.fin != null);
    const dist = DB.oralConfig.distribution || {};
    // Seule une répartition faite en mode « un jury par classe » compte (jurys nommés comme les classes).
    const classes = jppClasses();
    const jurys = jppJurys();
    const avecRepartition = !options.sansRepartition && Object.entries(dist).some(([j, l]) => jurys.includes(j) && l && l.length);
    const passages = {}, restants = {};
    if (avecRepartition) {
        Object.entries(dist).forEach(([jury, slots]) => { passages[jury] = (slots || []).map(s => jppMin(s.startTime)).filter(m => m != null); });
        // Élèves de chaque classe placés quelque part (jury de la classe ou jury complémentaire)
        const places = {};
        Object.entries(dist).forEach(([jury, slots]) => {
            if (!jurys.includes(jury)) return;
            (slots || []).forEach(s => (s.students || []).forEach(st => { const k = String(st.classe || '').trim(); places[k] = (places[k] || 0) + 1; }));
        });
        classes.forEach(cl => { restants[cl] = Math.max(0, jppEffectif(cl) - (places[cl] || 0)); });
    }
    return OralJuryPP.calculerRotation({
        classes: classes.map(classe => ({ classe, pp: jppProf(c.pp[classe]) })),
        cours: c.cours, profs: jppProfs(), debut, fin, pauses, choix: c.choix,
        passages: avecRepartition ? passages : undefined,
        restants: avecRepartition ? restants : undefined,
        occupes: options.sansComplementaires ? [] : jppOccupes()
    });
}
window.oralRotation = oralRotation;

// Second membre d'un jury au début d'un passage (« HH:MM »), ou '' s'il n'y en a pas.
window.getSecondMembreOral = function (jury, startTime) {
    if (!oralModeClasse()) return '';
    const comp = jppComplementaires().find(j => j.nom === jury);
    if (comp) { const p = jppProf(comp.membre); return p ? OralJuryPP.libelleProf(p) : ''; }
    const r = oralRotation();
    const m = OralJuryPP.membreA(r.jurys[jury], jppMin(startTime));
    return m ? m.nom : '';
};

// Les professeurs principaux deviennent les membres permanents des jurys de l'oral.
function jppSynchroniserJurys() {
    const c = jppConfig();
    const classes = jppClasses();
    const g = DB.oralConfig.general || {};
    DB.oralConfig.teachers = DB.oralConfig.teachers || [];
    const jurys = jppJurys();
    const attendu = {};
    classes.forEach(cl => { if (c.pp[cl]) attendu[c.pp[cl]] = cl; });
    c.complementaires.forEach(j => [j.president, j.membre].forEach(id => { if (id) attendu[id] = j.nom; }));
    DB.oralConfig.teachers.forEach(t => {
        if ((jurys.includes(t.jury) || /^C\d+$/.test(t.jury || '')) && attendu[t.id] !== t.jury) { t.jury = ''; delete t.role; }
    });
    classes.forEach(classe => {
        const p = jppProf(c.pp[classe]);
        if (!p) return;
        let t = DB.oralConfig.teachers.find(x => String(x.id) === String(p.id));
        if (!t) {
            t = { id: p.id, civ: p.civ || 'M.', nom: p.nom || '', prenom: p.prenom || '', matiere: p.matieres || p.matiere || '', startTime: g.start || '08:00', endTime: g.end || '17:00', langue: '', jury: '', salle: '' };
            DB.oralConfig.teachers.push(t);
        }
        t.jury = classe;
        t.salle = c.salles[classe] || t.salle || '';
        t.role = 'Président (professeur principal)';
    });
    c.complementaires.forEach(j => {
        const h = jppHoraires(j);
        [[j.president, 'Président'], [j.membre, 'Second membre']].forEach(([id, role]) => {
            const p = jppProf(id);
            if (!p) return;
            let t = DB.oralConfig.teachers.find(x => String(x.id) === String(p.id));
            if (!t) {
                t = { id: p.id, civ: p.civ || 'M.', nom: p.nom || '', prenom: p.prenom || '', matiere: p.matieres || p.matiere || '', langue: '', jury: '', salle: '' };
                DB.oralConfig.teachers.push(t);
            }
            Object.assign(t, { jury: j.nom, salle: j.salle || '', startTime: h.debut, endTime: h.fin, role: `${role} (jury complémentaire)` });
        });
    });
}
window.jppSynchroniserJurys = jppSynchroniserJurys;

function jppChangerMode(mode) {
    const c = jppConfig();
    if (mode === (DB.oralConfig.modeJury || 'fixe')) return;
    if (mode === 'classe') {
        // On garde la composition des jurys fixes pour pouvoir y revenir.
        c.sauvegardeFixe = (DB.oralConfig.teachers || []).map(t => ({ id: t.id, jury: t.jury || '', salle: t.salle || '' }));
        (DB.oralConfig.teachers || []).forEach(t => { t.jury = ''; });
        DB.oralConfig.modeJury = 'classe';
        jppSynchroniserJurys();
    } else {
        DB.oralConfig.modeJury = 'fixe';
        (DB.oralConfig.teachers || []).forEach(t => {
            const s = (c.sauvegardeFixe || []).find(x => String(x.id) === String(t.id));
            t.jury = s ? s.jury : '';
            if (s) t.salle = s.salle;
            delete t.role;
        });
    }
    if (Object.keys(DB.oralConfig.distribution || {}).length) {
        showToast("Mode des jurys changé : relancez la répartition des candidats.", 'info');
    }
    jppEnregistrer();
}

// Relance la répartition sans fenêtre si elle a déjà été faite en mode « un jury par classe ».
function jppRecalculerRepartition() {
    const jurys = jppJurys();
    const dejaFaite = Object.entries(DB.oralConfig.distribution || {}).some(([j, l]) => jurys.includes(j) && l && l.length);
    if (dejaFaite && typeof runOralAlgorithm === 'function') runOralAlgorithm({ silencieux: true });
}

function jppEnregistrer() {
    if (typeof autoSave === 'function') autoSave();
    if (typeof renderOralTeachersTable === 'function') renderOralTeachersTable();
    else renderOralJuryClasse();
    if (typeof renderOralVisualDistribution === 'function') renderOralVisualDistribution();
}

// ---------- Import des cours du jour ----------
function jppImporter(fichier) {
    if (!fichier) return;
    const lecteur = new FileReader();
    lecteur.onload = e => {
        try {
            const octets = new Uint8Array(e.target.result);
            let classeur;
            if (/\.(csv|txt)$/i.test(fichier.name)) {
                // CSV : UTF-8 (avec ou sans BOM), sinon Windows-1252 (exports EDT / Excel français)
                let texte;
                try { texte = new TextDecoder('utf-8', { fatal: true }).decode(octets); } catch (err) { texte = new TextDecoder('windows-1252').decode(octets); }
                classeur = XLSX.read(texte.replace(/^\uFEFF/, ''), { type: 'string' });
            } else {
                classeur = XLSX.read(octets, { type: 'array' });
            }
            const feuille = classeur.Sheets[classeur.SheetNames[0]];
            const lignes = XLSX.utils.sheet_to_json(feuille, { defval: '' });
            const { cours, rapport } = OralJuryPP.lireCoursDuJour(lignes, { dateOral: (DB.oralConfig.general || {}).date || '' });
            const c = jppConfig();
            if (!cours.length) {
                const manque = ['professeur', 'classe'].filter(k => !rapport.colonnes[k]);
                if (!rapport.colonnes.debut && !rapport.colonnes.jour) manque.push('heure de début');
                alert(`Aucun cours lu dans ce fichier.\n\n${manque.length ? 'Colonnes introuvables : ' + manque.join(', ') + '.' : (rapport.autreJour ? `${rapport.autreJour} cours ont lieu un autre jour que celui de l'oral (Configuration de l'oral).` : 'Vérifiez le format des heures.')}`);
                return;
            }
            c.cours = cours;
            c.import = { fichier: fichier.name, le: new Date().toISOString(), ...rapport };
            jppRecalculerRepartition();
            jppEnregistrer();
            showToast(`${rapport.retenus} cours importés pour le jour de l'oral.`, 'success');
        } catch (err) {
            console.error(err);
            alert("Lecture du fichier impossible : enregistrez l'export en .xlsx ou .csv.");
        }
    };
    lecteur.readAsArrayBuffer(fichier);
}

// ---------- Rendu ----------
function renderOralJuryClasse() {
    const zone = document.getElementById('oral-jury-classe');
    if (!zone || !DB.oralConfig) return;
    const c = jppConfig();
    const mode = DB.oralConfig.modeJury || 'fixe';
    const e = escapeHTML;

    let html = `
    <div class="jpp-carte">
      <h3 class="jpp-titre">Organisation des jurys</h3>
      <div class="jpp-modes" role="radiogroup" aria-label="Organisation des jurys">
        <label class="jpp-mode ${mode === 'fixe' ? 'actif' : ''}"><input type="radio" name="jpp-mode" value="fixe" ${mode === 'fixe' ? 'checked' : ''}>
          <span><b>Jurys fixes</b><small>Chaque professeur reste dans le même jury toute la journée (tableau ci-dessous).</small></span></label>
        <label class="jpp-mode ${mode === 'classe' ? 'actif' : ''}"><input type="radio" name="jpp-mode" value="classe" ${mode === 'classe' ? 'checked' : ''}>
          <span><b>Un jury par classe</b><small>Le professeur principal préside toute la journée ; le second membre est le professeur qui aurait eu la classe à cette heure.</small></span></label>
      </div>`;

    if (mode === 'classe') {
        const classes = jppClasses();
        const rot = oralRotation();
        const imp = c.import;
        const cap = jppCapacite();
        const tropPleines = classes.filter(cl => jppEffectif(cl) > cap.passages);
        const dateOral = (DB.oralConfig.general || {}).date;
        html += `
      <div class="jpp-etape">
        <h4>1. Cours du jour de l'oral${dateOral ? ' (' + e(PDF_CHARTE.dateFR(dateOral + 'T12:00:00')) + ')' : ''}</h4>
        <p class="jpp-aide">Export des cours depuis EDT ou Pronote pour toute la journée, toutes classes : colonnes <b>professeur</b>, <b>classe</b>, <b>jour</b>, <b>heure de début</b> et <b>durée</b> (ou heure de fin), <b>matière</b> si possible. Les cours des autres classes servent à savoir qui est libre.</p>
        <div class="jpp-ligne">
          <button type="button" class="btn btn-pont-pronote" data-pont-pronote="oral">⚡ Récupérer depuis PRONOTE</button>
          <label class="btn btn-primary jpp-fichier">Importer les cours (.xlsx, .csv)<input type="file" accept=".xlsx,.xls,.csv" data-jpp="import" hidden></label>
          <span class="jpp-etat">${imp ? `✅ ${imp.retenus} cours lus dans « ${e(imp.fichier)} »${imp.autreJour ? ` · ${imp.autreJour} d'un autre jour écartés` : ''}${imp.illisibles ? ` · ${imp.illisibles} lignes illisibles` : ''}` : (c.cours.length ? `${c.cours.length} cours en mémoire` : '⚠️ Aucun cours importé : tous les seconds membres sont à pourvoir.')}</span>
        </div>
        ${!dateOral ? '<p class="jpp-alerte">Renseignez la date de l\'oral (onglet Configuration de l\'oral) pour écarter les cours des autres jours.</p>' : ''}
      </div>
      <div class="jpp-etape">
        <h4>2. Président de chaque jury : le professeur principal</h4>
        <table class="jpp-table"><thead><tr><th>Classe</th><th>Candidats</th><th>Professeur principal</th><th>Salle</th></tr></thead><tbody>
        ${classes.map(cl => `<tr><td><b>${e(cl)}</b></td><td class="${jppEffectif(cl) > cap.passages ? 'jpp-manque' : ''}">${jppEffectif(cl)} / ${cap.passages} possibles</td>
          <td><select data-jpp="pp" data-classe="${e(cl)}" aria-label="Professeur principal de ${e(cl)}"><option value="">— Choisir —</option>
            ${jppProfs().slice().sort((a, b) => String(a.nom).localeCompare(String(b.nom), 'fr')).map(t => `<option value="${e(t.id)}" ${String(c.pp[cl]) === String(t.id) ? 'selected' : ''}>${e(OralJuryPP.libelleProf(t))}</option>`).join('')}
          </select></td>
          <td><input type="text" data-jpp="salle" data-classe="${e(cl)}" value="${e(c.salles[cl] || '')}" placeholder="Salle" aria-label="Salle du jury de ${e(cl)}"></td></tr>`).join('') || '<tr><td colspan="4">Aucun candidat : importez les élèves dans l\'onglet Candidats.</td></tr>'}
        </tbody></table>
        ${tropPleines.length ? `<p class="jpp-alerte">⚠️ Avec ${cap.duree} min de passage et ${cap.harmo} min d'harmonisation, un jury fait passer au plus <b>${cap.passages} candidats</b> entre ${cap.debut} et ${cap.fin} (pauses déduites). ${e(tropPleines.join(', '))} ${tropPleines.length > 1 ? 'ont' : 'a'} plus de candidats : raccourcissez les passages ou l'harmonisation (assistant de répartition), prévoyez des passages en groupe, ou élargissez les horaires (Configuration de l'oral).</p>` : ''}
      </div>
      <div class="jpp-etape">
        <h4>3. Seconds membres, heure par heure</h4>
        <p class="jpp-aide"><span class="jpp-pastille edt"></span> d'après l'emploi du temps (même choisi à la main, s'il a la classe à cette heure) · <span class="jpp-pastille choix"></span> désigné à la main hors de son heure de cours · <span class="jpp-pastille vide"></span> à pourvoir · <span class="jpp-pastille muet"></span> pause ou aucun passage. La liste présente tous les enseignants avec leur situation : libéré, trou, pas là de la journée, en cours avec une autre classe.</p>
        ${rot.aPourvoir ? `<p class="jpp-alerte">⚠️ ${rot.aPourvoir} heure(s) à pourvoir.</p>` : (c.cours.length ? '<p class="jpp-ok">✅ Toutes les heures ont un second membre.</p>' : '')}
        ${c.cours.length ? `<div class="jpp-ligne">
          <button type="button" class="btn btn-primary" data-jpr="rationaliser" title="Repérer les chevauchements et limiter les changements de salle des seconds membres">🧭 Rationaliser les jurys</button>
          ${c.choixAvantRationalisation ? '<button type="button" class="btn btn-secondary" data-jpr="annuler">↶ Annuler la dernière rationalisation</button>' : ''}
        </div>` : ''}
        <div class="jpp-grille">${classes.map(cl => jppLigneClasse(cl, rot)).join('')}</div>
        ${rot.alertes.filter(a => !/ : à pourvoir — /.test(a)).map(a => `<p class="jpp-alerte">${e(a)}</p>`).join('')}
      </div>
      ${jppBlocComplementaires(classes)}
      ${typeof jprBlocBilan === 'function' ? jprBlocBilan() : ''}
      <div class="jpp-etape">
        <h4>6. Documents</h4>
        <div class="jpp-ligne">
          <button type="button" class="btn btn-dark" data-jpp="pdf-rotation">📄 Tableau des rotations (PDF)</button>
          <button type="button" class="btn btn-dark" data-jpp="pdf-convocations">📄 Convocations des membres de jury (PDF)</button>
        </div>
      </div>`;
    }
    html += '</div>';
    zone.innerHTML = html;
}
window.renderOralJuryClasse = renderOralJuryClasse;

// Étape 4 : jurys complémentaires pour les élèves sans place dans le jury de leur classe.
function jppBlocComplementaires(classes) {
    const e = escapeHTML;
    const c = jppConfig();
    const dist = DB.oralConfig.distribution || {};
    const jurys = jppJurys();
    const faite = Object.entries(dist).some(([j, l]) => jurys.includes(j) && l && l.length);
    const total = classes.reduce((n, cl) => n + jppEffectif(cl), 0);
    const places = Object.entries(dist).filter(([j]) => jurys.includes(j)).reduce((n, [, l]) => n + l.reduce((m, s) => m + ((s.students || []).length || 1), 0), 0);
    const restants = faite ? Math.max(0, total - places) : null;
    const pps = new Set(classes.map(cl => String(c.pp[cl] || '')).filter(Boolean));
    const profsTries = jppProfs().slice().sort((a, b) => String(a.nom).localeCompare(String(b.nom), 'fr'));
    // Ce qu'un professeur ferait sans ce jury : second membre d'une classe, ou cours avec une autre classe.
    const rotSans = oralRotation({ sansComplementaires: true });
    const engagements = (t, j) => {
        const h = jppHoraires(j);
        const d = jppMin(h.debut), f = jppMin(h.fin);
        const out = [];
        Object.entries(rotSans.jurys).forEach(([cl, tr]) => tr.forEach(x => {
            if (x.membre && x.debut < f && d < x.fin && ((x.membre.id != null && String(x.membre.id) === String(t.id)) || x.membre.nom === OralJuryPP.libelleProf(t))) out.push(`2e membre ${cl} ${jppH(x.debut)}`);
        }));
        c.cours.forEach(x => {
            if (!x.annule && x.debut < f && d < x.fin && OralJuryPP.nomCorrespond(x.prof, t) && !classes.some(cl => OralJuryPP.classeCorrespond(x.classe, cl))) out.push(`cours ${x.classe} ${jppH(x.debut)}`);
        });
        return out;
    };
    const options = (j, champ) => {
        const ailleurs = new Set();
        c.complementaires.forEach(x => { if (x !== j) [x.president, x.membre].forEach(id => id && ailleurs.add(String(id))); });
        const autre = String(champ === 'president' ? j.membre : j.president);
        const candidats = profsTries.filter(t => !pps.has(String(t.id)) && !ailleurs.has(String(t.id)) && String(t.id) !== autre)
            .map(t => ({ t, eng: engagements(t, j) }));
        const opt = ({ t, eng }) => `<option value="${e(t.id)}" ${String(j[champ]) === String(t.id) ? 'selected' : ''}>${e(OralJuryPP.libelleProf(t))}${eng.length ? ' — ' + e(eng.slice(0, 2).join(', ')) + (eng.length > 2 ? '…' : '') : ''}</option>`;
        const libres = candidats.filter(x => !x.eng.length), pris = candidats.filter(x => x.eng.length);
        return '<option value="">— Choisir —</option>'
            + (libres.length ? `<optgroup label="Libres sur toute la plage">${libres.map(opt).join('')}</optgroup>` : '')
            + (pris.length ? `<optgroup label="Déjà pris sur une partie de la plage (heures libérées ailleurs)">${pris.map(opt).join('')}</optgroup>` : '');
    };
    // Un membre qui a cours avec une classe qui n'est pas à l'oral pendant les heures du jury
    const avertir = j => {
        const h = jppHoraires(j);
        const d = jppMin(h.debut), f = jppMin(h.fin);
        return [j.president, j.membre].map(id => jppProf(id)).filter(Boolean).map(p => {
            const cours = c.cours.filter(x => !x.annule && x.debut < f && d < x.fin && OralJuryPP.nomCorrespond(x.prof, p) && !classes.some(cl => OralJuryPP.classeCorrespond(x.classe, cl)));
            return cours.length ? `${OralJuryPP.libelleProf(p)} a cours ${cours.map(x => `avec ${x.classe} de ${jppH(x.debut)} à ${jppH(x.fin)}`).join(', ')}.` : '';
        }).filter(Boolean);
    };
    const lignes = c.complementaires.map((j, i) => {
        const h = jppHoraires(j);
        const nb = (dist[j.nom] || []).reduce((n, s) => n + ((s.students || []).length || 1), 0);
        const alertes = avertir(j);
        return `<div class="jpp-comp">
          <div class="jpp-comp-entete"><b>Jury complémentaire ${e(j.nom)}</b>${faite ? `<span>${nb} élève${nb > 1 ? 's' : ''}</span>` : ''}
            <button type="button" class="btn-link jpp-suppr" data-jpp="comp-suppr" data-i="${i}" aria-label="Supprimer le jury complémentaire ${e(j.nom)}">Supprimer</button></div>
          <div class="jpp-comp-champs">
            <label>Président<select data-jpp="comp" data-i="${i}" data-champ="president">${options(j, 'president')}</select></label>
            <label>Second membre<select data-jpp="comp" data-i="${i}" data-champ="membre">${options(j, 'membre')}</select></label>
            <label>Salle<input type="text" data-jpp="comp" data-i="${i}" data-champ="salle" value="${e(j.salle || '')}" placeholder="Salle"></label>
            <label>De<input type="time" data-jpp="comp" data-i="${i}" data-champ="debut" value="${e(h.debut)}"></label>
            <label>À<input type="time" data-jpp="comp" data-i="${i}" data-champ="fin" value="${e(h.fin)}"></label>
          </div>
          ${alertes.map(a => `<p class="jpp-alerte">⚠️ ${e(a)}</p>`).join('')}
        </div>`;
    }).join('');
    return `<div class="jpp-etape">
        <h4>4. Jurys complémentaires (élèves restants)</h4>
        <p class="jpp-aide">Quand le jury d'une classe est plein, ses élèves restants passent devant un jury complémentaire, aux membres fixes toute la plage choisie. Ses membres ne sont plus proposés comme second membre ailleurs pendant ces heures ; un professeur principal ne peut pas en faire partie. Choisissez de préférence des professeurs <b>libres sur toute la plage</b> : prendre un second membre d'une classe ferme ses heures dans ce jury.</p>
        ${restants == null ? '' : restants ? `<p class="jpp-alerte">⚠️ ${restants} élève(s) sans place après la répartition.${c.complementaires.length ? '' : ' Ajoutez un jury complémentaire pour les accueillir.'}</p>` : '<p class="jpp-ok">✅ Tous les élèves ont une place.</p>'}
        ${lignes}
        <div class="jpp-ligne"><button type="button" class="btn btn-primary" data-jpp="comp-ajouter">＋ Ajouter un jury complémentaire</button></div>
      </div>`;
}

function jppLigneClasse(classe, rot) {
    const e = escapeHTML;
    const c = jppConfig();
    const pp = jppProf(c.pp[classe]);
    const tranches = rot.jurys[classe] || [];
    const classes = jppClasses();
    const presidents = classes.map(cl => ({ classe: cl, prof: jppProf(c.pp[cl]) })).filter(x => x.prof);
    const occupes = jppOccupes();
    const cases = tranches.map(t => {
        const horaire = `${jppH(t.debut)}–${jppH(t.fin)}`;
        if (t.pause) return `<div class="jpp-case muet"><span class="jpp-h">${horaire}</span><span>Pause</span></div>`;
        const cle = `${classe}|${jppH(t.debut)}`;
        const etat = t.membre ? (t.source === 'choix' && !t.duCours ? 'choix' : 'edt') : (t.sansPassage ? 'muet' : 'vide');
        const sit = OralJuryPP.situationProfs({ profs: jppProfs(), cours: c.cours, classesOral: classes, rotation: rot, presidents, debut: t.debut, fin: t.fin, occupes });
        const val = t.membre ? (t.membre.id != null ? 'id:' + t.membre.id : 'nom:' + t.membre.nom) : '';
        const opt = (v, txt) => `<option value="${e(v)}" ${v === val ? 'selected' : ''}>${e(txt)}</option>`;
        let options = t.membre ? '' : `<option value="" selected>${t.sansPassage ? '— aucun passage —' : '⚠️ À pourvoir'}</option>`;
        if (t.membre) options += opt(val, t.membre.nom);
        const edt = t.candidats.filter(x => (x.id != null ? 'id:' + x.id : 'nom:' + x.nom) !== val);
        if (edt.length) options += `<optgroup label="Emploi du temps">${edt.map(x => opt(x.id != null ? 'id:' + x.id : 'nom:' + x.nom, `${x.nom}${x.matiere ? ' (' + x.matiere + ')' : ''}`)).join('')}</optgroup>`;
        // Tous les enseignants, avec leur situation à cette heure
        const dejaListes = new Set([val, ...edt.map(x => x.id != null ? 'id:' + x.id : 'nom:' + x.nom)]);
        const tous = sit.filter(d => !dejaListes.has('id:' + d.id) && !(d.statut === 'pris' && d.siege === classe));
        JPP_GROUPES.forEach(([statut, titre]) => {
            const g = tous.filter(d => d.statut === statut);
            if (g.length) options += `<optgroup label="${e(titre)}">${g.map(d => `<option value="${e('id:' + d.id)}"${statut === 'pris' ? ' disabled' : ''}>${e(d.nom + ' — ' + d.detail)}</option>`).join('')}</optgroup>`;
        });
        if (t.source === 'choix') options += `<option value="__edt">↺ Revenir à l'emploi du temps</option>`;
        const titre = t.motif ? ` title="${e(t.motif)}"` : '';
        return `<div class="jpp-case ${etat}"${titre}><span class="jpp-h">${horaire}${t.passages != null ? ` · ${t.passages} passage${t.passages > 1 ? 's' : ''}` : ''}</span>
          <select data-jpp="membre" data-cle="${e(cle)}" aria-label="Second membre du jury ${e(classe)} de ${horaire}">${options}</select></div>`;
    }).join('');
    return `<div class="jpp-classe"><div class="jpp-entete"><b>${e(classe)}</b><span>${pp ? 'Président : ' + e(OralJuryPP.libelleProf(pp)) : '<span class="jpp-manque">Professeur principal à choisir</span>'}</span>${c.salles[classe] ? `<span>${e(PDF_CHARTE.salle(c.salles[classe]))}</span>` : ''}</div><div class="jpp-cases">${cases}</div></div>`;
}

const JPP_GROUPES = [
    ['libere', 'Libérés (leur classe est à l\'oral)'],
    ['direction', 'Direction (pas d\'HSE)'],
    ['entre', 'Trou entre deux cours'],
    ['trou', 'Trou (avant le premier ou après le dernier cours)'],
    ['absent', 'Pas là de la journée'],
    ['cours', 'Ont cours avec une autre classe'],
    ['pris', 'Déjà pris à cette heure']
];

// ---------- Événements (délégués) ----------
document.addEventListener('change', ev => {
    const el = ev.target;
    if (!el || !el.dataset || !el.dataset.jpp || !el.closest('#oral-jury-classe')) return;
    const c = jppConfig();
    if (el.dataset.jpp === 'import') { jppImporter(el.files && el.files[0]); el.value = ''; return; }
    if (el.dataset.jpp === 'pp') {
        if (el.value) c.pp[el.dataset.classe] = el.value; else delete c.pp[el.dataset.classe];
        jppSynchroniserJurys();
        if (el.value) jppRecalculerRepartition();
        return jppEnregistrer();
    }
    if (el.dataset.jpp === 'salle') {
        c.salles[el.dataset.classe] = el.value.trim();
        jppSynchroniserJurys();
        return jppEnregistrer();
    }
    if (el.dataset.jpp === 'membre') {
        const v = el.value;
        if (v === '__edt' || v === '') delete c.choix[el.dataset.cle];
        else if (v.startsWith('id:')) {
            const p = jppProf(v.slice(3));
            c.choix[el.dataset.cle] = { id: p ? p.id : v.slice(3), nom: p ? OralJuryPP.libelleProf(p) : v.slice(3) };
        } else c.choix[el.dataset.cle] = { id: null, nom: v.slice(4) };
        // La répartition suit le jury : une heure qui gagne (ou perd) son second membre s'ouvre (ou se ferme).
        jppRecalculerRepartition();
        return jppEnregistrer();
    }
    if (el.dataset.jpp === 'comp') {
        const j = c.complementaires[Number(el.dataset.i)];
        if (!j) return;
        j[el.dataset.champ] = el.value.trim();
        jppSynchroniserJurys();
        jppRecalculerRepartition();
        return jppEnregistrer();
    }
});
document.addEventListener('change', ev => {
    const el = ev.target;
    if (el && el.name === 'jpp-mode' && el.closest('#oral-jury-classe')) jppChangerMode(el.value);
}, true);
document.addEventListener('click', ev => {
    const b = ev.target.closest && ev.target.closest('#oral-jury-classe [data-jpp^="pdf-"], #oral-jury-classe [data-jpp^="comp-"]');
    if (!b) return;
    const c = jppConfig();
    if (b.dataset.jpp === 'comp-ajouter') {
        let n = 1;
        while (c.complementaires.some(j => j.nom === 'C' + n)) n++;
        const g = DB.oralConfig.general || {};
        c.complementaires.push({ nom: 'C' + n, president: '', membre: '', salle: '', debut: g.start || '08:00', fin: g.end || '17:00' });
        return jppEnregistrer();
    }
    if (b.dataset.jpp === 'comp-suppr') {
        c.complementaires.splice(Number(b.dataset.i), 1);
        jppSynchroniserJurys();
        jppRecalculerRepartition();
        return jppEnregistrer();
    }
    if (b.dataset.jpp === 'pdf-rotation') exportOralRotationPDF();
    if (b.dataset.jpp === 'pdf-convocations') exportOralSecondsMembresPDF();
});

// Le tableau des professeurs de l'oral est redessiné à chaque passage sur l'onglet : on suit.
if (typeof renderOralTeachersTable === 'function') {
    const _renderOralTeachersTable = renderOralTeachersTable;
    renderOralTeachersTable = function (...args) {
        const r = _renderOralTeachersTable.apply(this, args);
        renderOralJuryClasse();
        return r;
    };
}

// ---------- Documents ----------
function jppPresident(jury) {
    const comp = jppComplementaires().find(j => j.nom === jury);
    const p = jppProf(comp ? comp.president : jppConfig().pp[jury]);
    return p ? OralJuryPP.libelleProf(p) : 'à désigner';
}

function exportOralRotationPDF() {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const c = jppConfig();
    const rot = oralRotation();
    const dateOral = (DB.oralConfig.general || {}).date;
    const y0 = drawExamPdfHeader(doc, {
        title: "Oral : rotation des jurys", compact: true, y: 8,
        subtitle: `${dateOral ? PDF_CHARTE.dateFR(dateOral + 'T12:00:00') + ' · ' : ''}Président : professeur principal · second membre : professeur de la classe à cette heure`
    });
    // Une ligne par heure ; jury, président et salle fusionnés sur les lignes de la classe.
    const body = [];
    jppClasses().forEach(cl => {
        const heures = (rot.jurys[cl] || []).filter(t => !t.pause && !t.sansPassage);
        const lignes = heures.length ? heures : [null];
        lignes.forEach((t, i) => {
            const ligne = [];
            if (i === 0) {
                ligne.push({ content: cl, rowSpan: lignes.length }, { content: jppPresident(cl), rowSpan: lignes.length },
                    { content: c.salles[cl] ? PDF_CHARTE.salle(c.salles[cl]) : '', rowSpan: lignes.length });
            }
            ligne.push(t ? `${jppH(t.debut)} – ${jppH(t.fin)}` : '—', t ? (t.membre ? t.membre.nom : 'À pourvoir') : '', t && t.passages != null ? String(t.passages) : '');
            body.push(ligne);
        });
    });
    // Jurys complémentaires : membres fixes sur toute leur plage
    jppComplementaires().forEach(j => {
        const h = jppHoraires(j);
        const membre = jppProf(j.membre);
        const nb = ((DB.oralConfig.distribution || {})[j.nom] || []).length;
        body.push([`${j.nom}\n(compl.)`, jppPresident(j.nom), j.salle ? PDF_CHARTE.salle(j.salle) : '', `${h.debut} – ${h.fin}`, membre ? OralJuryPP.libelleProf(membre) : 'À pourvoir', String(nb)]);
    });
    doc.autoTable({
        startY: y0, head: [['Jury', 'Président', 'Salle', 'Horaire', 'Second membre', 'Passages']], body,
        styles: { fontSize: 9, cellPadding: 1.8, valign: 'middle' },
        headStyles: { fillColor: PDF_CHARTE.couleurs.bleu, textColor: 255, fontStyle: 'bold' },
        columnStyles: { 0: { cellWidth: 18, fontStyle: 'bold', halign: 'center' }, 1: { cellWidth: 62 }, 2: { cellWidth: 32 }, 3: { cellWidth: 32, halign: 'center' }, 5: { cellWidth: 22, halign: 'center' } },
        didParseCell: d => { if (d.section === 'body' && d.cell.raw === 'À pourvoir') { d.cell.styles.textColor = PDF_CHARTE.couleurs.rouge; d.cell.styles.fontStyle = 'bold'; } },
        margin: { bottom: 14 }
    });
    if (rot.aPourvoir) {
        const y = doc.lastAutoTable.finalY + 6;
        doc.setFontSize(9); doc.setTextColor(...PDF_CHARTE.couleurs.rouge);
        doc.text(`${rot.aPourvoir} heure(s) encore à pourvoir.`, 14, y);
    }
    doc.save(`Oral_Rotation_des_jurys_${PDF_CHARTE.anneeSession()}.pdf`);
}
window.exportOralRotationPDF = exportOralRotationPDF;

// Convocations des membres de jury autres que les professeurs principaux :
// seconds membres heure par heure et membres des jurys complémentaires.
function exportOralSecondsMembresPDF() {
    const rot = oralRotation();
    const c = jppConfig();
    const membres = [];
    const ajouter = m => { if (!membres.some(x => (x.id != null && String(x.id) === String(m.id)) || (x.id == null && x.nom === m.nom))) membres.push(m); };
    Object.values(rot.jurys).forEach(tr => tr.forEach(t => { if (t.membre && !t.pause && !t.sansPassage) ajouter(t.membre); }));
    jppComplementaires().forEach(j => [j.president, j.membre].forEach(id => { const p = jppProf(id); if (p) ajouter({ id: p.id, nom: OralJuryPP.libelleProf(p) }); }));
    if (!membres.length) return alert("Aucun membre de jury désigné : importez les cours du jour de l'oral et choisissez les professeurs principaux.");
    membres.sort((a, b) => a.nom.replace(/^(M\.|Mme)\s+/, '').localeCompare(b.nom.replace(/^(M\.|Mme)\s+/, ''), 'fr'));

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const dateOral = (DB.oralConfig.general || {}).date;
    const dateTexte = dateOral ? new Date(dateOral + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : 'le jour de l\'oral';
    membres.forEach((m, i) => {
        if (i) doc.addPage();
        const y0 = drawExamPdfHeader(doc, { title: "CONVOCATION", subtitle: "Membre de jury – épreuve orale", y: 8, margin: 15, compact: true });
        doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(0);
        doc.text(m.nom, 15, y0 + 6);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5);
        const seances = OralJuryPP.seancesDe(rot, m).filter(s => {
            const t = (rot.jurys[s.classe] || []).find(x => x.debut === s.debut);
            return t && !t.sansPassage;
        }).map(s => ({ ...s, jury: s.classe, salle: c.salles[s.classe], role: 'Second membre' }));
        jppComplementaires().forEach(j => {
            const h = jppHoraires(j);
            const role = String(j.president) === String(m.id) ? 'Président' : String(j.membre) === String(m.id) ? 'Second membre' : null;
            if (role) seances.push({ jury: `${j.nom} (complémentaire)`, debut: jppMin(h.debut), fin: jppMin(h.fin), salle: j.salle, role, president: role === 'Président' ? '—' : jppPresident(j.nom) });
        });
        seances.sort((a, b) => a.debut - b.debut);
        const intro = doc.splitTextToSize(`Vous êtes convoqué(e) ${dateTexte} pour siéger dans les jurys de l'oral ci-dessous. Les jurys de classe sont présidés par le professeur principal ; vous y remplacez le cours que vous auriez eu avec la classe.`, 180);
        doc.text(intro, 15, y0 + 14);
        doc.autoTable({
            startY: y0 + 16 + intro.length * 5,
            head: [['Horaire', 'Jury', 'Rôle', 'Salle', 'Président du jury']],
            body: seances.map(s => [`${jppH(s.debut)} – ${jppH(s.fin)}`, s.jury, s.role, s.salle ? PDF_CHARTE.salle(s.salle) : 'à préciser', s.president || jppPresident(s.jury)]),
            styles: { fontSize: 10, cellPadding: 2.5 },
            headStyles: { fillColor: PDF_CHARTE.couleurs.bleu, textColor: 255, fontStyle: 'bold' },
            margin: { left: 15, right: 15, bottom: 14 }
        });
        let y = doc.lastAutoTable.finalY + 10;
        doc.setFontSize(9.5); doc.setTextColor(...PDF_CHARTE.couleurs.texte);
        doc.text(doc.splitTextToSize("Merci de rejoindre la salle quelques minutes avant le début de votre créneau : le passage en cours se termine avec le membre précédent. Les grilles d'évaluation sont dans la pochette du jury.", 180), 15, y);
        y += 16;
        doc.setTextColor(0); doc.setFontSize(10.5);
        doc.text(`Fait à ${DB.config.city || ''}, le ${PDF_CHARTE.dateFR()}`, 120, y);
        const dir = DB.config.director || {};
        doc.setFont('helvetica', 'bold');
        doc.text(dir.civ || "Le chef d'établissement", 120, y + 7);
        if (dir.name) doc.text(dir.name, 120, y + 12);
    });
    doc.save(`Oral_Convocations_membres_jury_${PDF_CHARTE.anneeSession()}.pdf`);
}
window.exportOralSecondsMembresPDF = exportOralSecondsMembresPDF;
