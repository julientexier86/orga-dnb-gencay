// === MODULE: oral / jury par classe (interface) ===
// Onglet « Jurys » de l'oral : choix du mode d'organisation, professeur principal par classe,
// import des cours du jour de l'oral, grille de rotation des seconds membres modifiable,
// documents (tableau des rotations, convocations des seconds membres).
// Le calcul est dans 12-jury-pp-core.js (OralJuryPP).

// ---------- Données ----------
function jppConfig() {
    if (!DB.oralConfig) return null;
    const c = DB.oralConfig.juryClasse = DB.oralConfig.juryClasse || {};
    c.pp = c.pp || {};
    c.salles = c.salles || {};
    c.cours = c.cours || [];
    c.choix = c.choix || {};
    return c;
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
    let minutes = fin - debut;
    (DB.oralConfig.pauses || []).forEach(p => {
        const a = Math.max(debut, jppMin(p.start) ?? 0), b = Math.min(fin, jppMin(p.end) ?? 0);
        if (b > a) minutes -= b - a;
    });
    return { passages: Math.max(0, Math.floor(minutes / (duree + harmo))), duree, harmo, debut: jppH(debut), fin: jppH(fin) };
}

function jppProf(id) {
    return (DB.teachers || []).find(t => String(t.id) === String(id)) || null;
}

const jppMin = h => OralJuryPP.heureEnMinutes(h);
const jppH = m => OralJuryPP.minutesEnHeure(m);

// Calcule la rotation à partir de l'état courant (emploi du temps, PP, choix, répartition).
function oralRotation(options = {}) {
    const c = jppConfig();
    if (!c) return { jurys: {}, alertes: [], aPourvoir: 0 };
    const g = DB.oralConfig.general || {};
    const debut = jppMin(g.start || '08:00') ?? 480;
    const fin = jppMin(g.end || '17:00') ?? 1020;
    const pauses = (DB.oralConfig.pauses || []).map(p => ({ debut: jppMin(p.start), fin: jppMin(p.end) })).filter(p => p.debut != null && p.fin != null);
    const dist = DB.oralConfig.distribution || {};
    // Seule une répartition faite en mode « un jury par classe » compte (jurys nommés comme les classes).
    const classes = jppClasses();
    const avecRepartition = !options.sansRepartition && Object.entries(dist).some(([j, l]) => classes.includes(j) && l && l.length);
    const passages = {}, restants = {};
    if (avecRepartition) {
        Object.entries(dist).forEach(([jury, slots]) => { passages[jury] = (slots || []).map(s => jppMin(s.startTime)).filter(m => m != null); });
        classes.forEach(cl => {
            const places = (dist[cl] || []).reduce((n, s) => n + ((s.students || []).length || 1), 0);
            restants[cl] = Math.max(0, jppEffectif(cl) - places);
        });
    }
    return OralJuryPP.calculerRotation({
        classes: classes.map(classe => ({ classe, pp: jppProf(c.pp[classe]) })),
        cours: c.cours, profs: DB.teachers || [], debut, fin, pauses, choix: c.choix,
        passages: avecRepartition ? passages : undefined,
        restants: avecRepartition ? restants : undefined
    });
}
window.oralRotation = oralRotation;

// Second membre d'un jury au début d'un passage (« HH:MM »), ou '' s'il n'y en a pas.
window.getSecondMembreOral = function (jury, startTime) {
    if (!oralModeClasse()) return '';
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
    DB.oralConfig.teachers.forEach(t => {
        if (classes.includes(t.jury) && String(c.pp[t.jury]) !== String(t.id)) t.jury = '';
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
    const classes = jppClasses();
    const dejaFaite = Object.entries(DB.oralConfig.distribution || {}).some(([j, l]) => classes.includes(j) && l && l.length);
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
            ${(DB.teachers || []).slice().sort((a, b) => String(a.nom).localeCompare(String(b.nom), 'fr')).map(t => `<option value="${e(t.id)}" ${String(c.pp[cl]) === String(t.id) ? 'selected' : ''}>${e(OralJuryPP.libelleProf(t))}</option>`).join('')}
          </select></td>
          <td><input type="text" data-jpp="salle" data-classe="${e(cl)}" value="${e(c.salles[cl] || '')}" placeholder="Salle" aria-label="Salle du jury de ${e(cl)}"></td></tr>`).join('') || '<tr><td colspan="4">Aucun candidat : importez les élèves dans l\'onglet Candidats.</td></tr>'}
        </tbody></table>
        ${tropPleines.length ? `<p class="jpp-alerte">⚠️ Avec ${cap.duree} min de passage et ${cap.harmo} min d'harmonisation, un jury fait passer au plus <b>${cap.passages} candidats</b> entre ${cap.debut} et ${cap.fin} (pauses déduites). ${e(tropPleines.join(', '))} ${tropPleines.length > 1 ? 'ont' : 'a'} plus de candidats : raccourcissez les passages ou l'harmonisation (assistant de répartition), prévoyez des passages en groupe, ou élargissez les horaires (Configuration de l'oral).</p>` : ''}
      </div>
      <div class="jpp-etape">
        <h4>3. Seconds membres, heure par heure</h4>
        <p class="jpp-aide"><span class="jpp-pastille edt"></span> d'après l'emploi du temps · <span class="jpp-pastille choix"></span> désigné à la main · <span class="jpp-pastille vide"></span> à pourvoir · <span class="jpp-pastille muet"></span> pause ou aucun passage. Pour une heure à pourvoir, les professeurs <b>libérés</b> (leur classe de 3e est à l'oral) sont proposés avant les professeurs <b>libres</b> (sans cours : heures supplémentaires).</p>
        ${rot.aPourvoir ? `<p class="jpp-alerte">⚠️ ${rot.aPourvoir} heure(s) à pourvoir.</p>` : (c.cours.length ? '<p class="jpp-ok">✅ Toutes les heures ont un second membre.</p>' : '')}
        <div class="jpp-grille">${classes.map(cl => jppLigneClasse(cl, rot)).join('')}</div>
        ${rot.alertes.filter(a => !/ : à pourvoir — /.test(a)).map(a => `<p class="jpp-alerte">${e(a)}</p>`).join('')}
        <div class="jpp-ligne">
          <button type="button" class="btn btn-dark" data-jpp="pdf-rotation">📄 Tableau des rotations (PDF)</button>
          <button type="button" class="btn btn-dark" data-jpp="pdf-convocations">📄 Convocations des seconds membres (PDF)</button>
        </div>
      </div>`;
    }
    html += '</div>';
    zone.innerHTML = html;
}
window.renderOralJuryClasse = renderOralJuryClasse;

function jppLigneClasse(classe, rot) {
    const e = escapeHTML;
    const c = jppConfig();
    const pp = jppProf(c.pp[classe]);
    const tranches = rot.jurys[classe] || [];
    const classes = jppClasses();
    const pps = classes.map(cl => jppProf(c.pp[cl])).filter(Boolean);
    const cases = tranches.map(t => {
        const horaire = `${jppH(t.debut)}–${jppH(t.fin)}`;
        if (t.pause) return `<div class="jpp-case muet"><span class="jpp-h">${horaire}</span><span>Pause</span></div>`;
        const cle = `${classe}|${jppH(t.debut)}`;
        const etat = t.membre ? (t.source === 'choix' ? 'choix' : 'edt') : (t.sansPassage ? 'muet' : 'vide');
        const dispo = OralJuryPP.profsDisponibles({ profs: DB.teachers || [], cours: c.cours, classesOral: classes, rotation: rot, pps, debut: t.debut, fin: t.fin });
        const val = t.membre ? (t.membre.id != null ? 'id:' + t.membre.id : 'nom:' + t.membre.nom) : '';
        const opt = (v, txt) => `<option value="${e(v)}" ${v === val ? 'selected' : ''}>${e(txt)}</option>`;
        let options = t.membre ? '' : `<option value="" selected>${t.sansPassage ? '— aucun passage —' : '⚠️ À pourvoir'}</option>`;
        if (t.membre) options += opt(val, t.membre.nom);
        const edt = t.candidats.filter(x => (x.id != null ? 'id:' + x.id : 'nom:' + x.nom) !== val);
        if (edt.length) options += `<optgroup label="Emploi du temps">${edt.map(x => opt(x.id != null ? 'id:' + x.id : 'nom:' + x.nom, `${x.nom}${x.matiere ? ' (' + x.matiere + ')' : ''}`)).join('')}</optgroup>`;
        const lib = dispo.filter(d => d.statut === 'libere' && 'id:' + d.id !== val);
        const libres = dispo.filter(d => d.statut === 'libre' && 'id:' + d.id !== val);
        if (lib.length) options += `<optgroup label="Libérés (classe de 3e à l'oral)">${lib.map(d => opt('id:' + d.id, d.nom)).join('')}</optgroup>`;
        if (libres.length) options += `<optgroup label="Libres (heures supplémentaires)">${libres.map(d => opt('id:' + d.id, d.nom)).join('')}</optgroup>`;
        if (t.source === 'choix') options += `<option value="__edt">↺ Revenir à l'emploi du temps</option>`;
        const titre = t.motif ? ` title="${e(t.motif)}"` : '';
        return `<div class="jpp-case ${etat}"${titre}><span class="jpp-h">${horaire}${t.passages != null ? ` · ${t.passages} passage${t.passages > 1 ? 's' : ''}` : ''}</span>
          <select data-jpp="membre" data-cle="${e(cle)}" aria-label="Second membre du jury ${e(classe)} de ${horaire}">${options}</select></div>`;
    }).join('');
    return `<div class="jpp-classe"><div class="jpp-entete"><b>${e(classe)}</b><span>${pp ? 'Président : ' + e(OralJuryPP.libelleProf(pp)) : '<span class="jpp-manque">Professeur principal à choisir</span>'}</span>${c.salles[classe] ? `<span>${e(PDF_CHARTE.salle(c.salles[classe]))}</span>` : ''}</div><div class="jpp-cases">${cases}</div></div>`;
}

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
});
document.addEventListener('change', ev => {
    const el = ev.target;
    if (el && el.name === 'jpp-mode' && el.closest('#oral-jury-classe')) jppChangerMode(el.value);
}, true);
document.addEventListener('click', ev => {
    const b = ev.target.closest && ev.target.closest('#oral-jury-classe [data-jpp^="pdf-"]');
    if (!b) return;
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
function jppPresident(classe) {
    const p = jppProf(jppConfig().pp[classe]);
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
    doc.autoTable({
        startY: y0, head: [['Jury', 'Président (professeur principal)', 'Salle', 'Horaire', 'Second membre', 'Passages']], body,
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

function exportOralSecondsMembresPDF() {
    const rot = oralRotation();
    const c = jppConfig();
    const membres = [];
    Object.values(rot.jurys).forEach(tr => tr.forEach(t => {
        if (!t.membre || t.pause || t.sansPassage) return;
        if (!membres.some(m => (m.id != null && String(m.id) === String(t.membre.id)) || (m.id == null && m.nom === t.membre.nom))) membres.push(t.membre);
    }));
    if (!membres.length) return alert("Aucun second membre désigné : importez les cours du jour de l'oral et choisissez les professeurs principaux.");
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
        const intro = doc.splitTextToSize(`Vous êtes convoqué(e) ${dateTexte} pour siéger, en qualité de second membre, dans les jurys de l'oral ci-dessous. Chaque jury est présidé par le professeur principal de la classe. Vous remplacez le cours que vous auriez eu avec cette classe.`, 180);
        doc.text(intro, 15, y0 + 14);
        const seances = OralJuryPP.seancesDe(rot, m).filter(s => {
            const t = (rot.jurys[s.classe] || []).find(x => x.debut === s.debut);
            return t && !t.sansPassage;
        });
        doc.autoTable({
            startY: y0 + 16 + intro.length * 5,
            head: [['Horaire', 'Jury', 'Salle', 'Président du jury']],
            body: seances.map(s => [`${jppH(s.debut)} – ${jppH(s.fin)}`, s.classe, c.salles[s.classe] ? PDF_CHARTE.salle(c.salles[s.classe]) : 'à préciser', jppPresident(s.classe)]),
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
    doc.save(`Oral_Convocations_seconds_membres_${PDF_CHARTE.anneeSession()}.pdf`);
}
window.exportOralSecondsMembresPDF = exportOralSecondsMembresPDF;
