// === MODULE: oral / rationalisation des jurys par classe (interface) ===
// Étape 3 : bouton « Rationaliser les jurys » (chevauchements, changements de salle, heures à pourvoir)
// avec un avant / après à valider ; « Annuler la dernière rationalisation ».
// Étape 5 : bilan des professeurs sollicités — cours annulés, temps en jury, HSE et coût.
// Le calcul est dans 14-jury-rationalisation-core.js (OralJuryRationalisation).

function jprTaux() {
    const c = jppConfig();
    const t = c && typeof c.tauxHSE === 'number' ? c.tauxHSE : OralJuryRationalisation.TAUX_HSE_DEFAUT;
    return t;
}

function jprParams(rot) {
    const c = jppConfig();
    const g = DB.oralConfig.general || {};
    const classes = jppClasses();
    const jurys = jppJurys();
    const dist = DB.oralConfig.distribution || {};
    const faite = Object.entries(dist).some(([j, l]) => jurys.includes(j) && l && l.length);
    const passages = {};
    if (faite) Object.entries(dist).forEach(([jury, slots]) => { passages[jury] = (slots || []).map(s => jppMin(s.startTime)).filter(m => m != null); });
    const cap = jppCapacite();
    return {
        rotation: rot || oralRotation(),
        cours: c.cours, classesOral: classes, profs: jppProfs(),
        presidents: classes.map(cl => ({ classe: cl, prof: jppProf(c.pp[cl]) })).filter(x => x.prof),
        complementaires: c.complementaires.map(j => { const h = jppHoraires(j); return { nom: j.nom, president: jppProf(j.president), membre: jppProf(j.membre), debut: jppMin(h.debut), fin: jppMin(h.fin) }; }),
        jour: {
            debut: jppMin(g.start || '08:00') ?? 480, fin: jppMin(g.end || '17:00') ?? 1020,
            pauses: (DB.oralConfig.pauses || []).map(p => ({ debut: jppMin(p.start), fin: jppMin(p.end) })).filter(p => p.debut != null && p.fin != null)
        },
        passages: faite ? passages : undefined,
        dureePassage: faite ? cap.duree : 0,
        taux: jprTaux()
    };
}

const jprHeures = m => { const h = Math.floor(m / 60), r = Math.round(m % 60); return r ? `${h} h ${String(r).padStart(2, '0')}` : `${h} h`; };
const jprEuros = v => v.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });

// ---------- Étape 5 : bilan ----------
function jprBlocBilan() {
    const e = escapeHTML;
    const c = jppConfig();
    if (!c || !c.cours.length) return '';
    const lignes = OralJuryRationalisation.bilan(jprParams());
    const taux = jprTaux();
    const tot = lignes.reduce((a, l) => ({ hse: a.hse + l.minutesHSE, cout: a.cout + l.cout, jury: a.jury + l.minutesJury }), { hse: 0, cout: 0, jury: 0 });
    const cours = l => (l.coursAnnules.length || l.coursSubstitues.length)
        ? l.coursAnnules.map(x => `${jppH(x.debut)}–${jppH(x.fin)} ${e(x.classe)}${x.matiere ? ' · ' + e(x.matiere) : ''}${x.minutesPause ? ` <small class="jpr-muet">(${x.minutesPause >= x.fin - x.debut ? 'pendant la pause : non compté' : jprHeures(x.minutesPause) + ' pendant la pause, non compté'})</small>` : ''}`).concat(l.coursSubstitues.map(x => `${jppH(x.debut)}–${jppH(x.fin)} ${e(x.classe)}${x.matiere ? ' · ' + e(x.matiere) : ''} <small class="jpr-subst">substitué${x.minutes < x.fin - x.debut ? ' (' + jprHeures(x.minutes) + ')' : ''}</small>`)).join('<br>')
        : '<span class="jpr-muet">aucun</span>';
    return `<div class="jpp-etape">
        <h4>5. Enseignants sollicités : cours annulés et heures supplémentaires</h4>
        <p class="jpp-aide">Pour chaque professeur qui siège (présidents, seconds membres, jurys complémentaires) : ses cours <b>annulés</b> ce jour-là (avec une classe à l'oral), son temps en jury, et ce qui dépasse son emploi du temps, payé en <b>HSE</b>. Un cours avec une autre classe que le jury fait sauter (président…) est une heure <b>substituée</b> : déjà dans son service, jamais payée. Le temps de ses cours annulés avec une classe à l'oral compense le reste, même à un autre moment de la journée (calcul en volume). Les pauses ne comptent pas. Le décompte suit les désignations actuelles : à refaire après toute modification.</p>
        <div class="jpp-ligne">
          <label class="jpr-taux">Taux de l'HSE (€ brut)
            <input type="number" min="0" step="0.01" value="${e(taux.toFixed(2))}" data-jpr="taux" aria-label="Taux brut d'une heure supplémentaire effective en euros">
          </label>
          <span class="jpp-aide">Barème 2025-2026 : certifié ou PLP classe normale 42,32 € · hors classe 46,56 € · agrégé classe normale 61,06 €.</span>
        </div>
        <div class="jpr-tableau"><table class="jpp-table jpr-bilan">
          <caption class="sr-only">Bilan des professeurs sollicités pour l'oral</caption>
          <thead><tr><th scope="col">Professeur</th><th scope="col">Rôle</th><th scope="col">En jury</th><th scope="col">Cours annulés ou substitués</th><th scope="col">Compensé par son emploi du temps</th><th scope="col">HSE</th><th scope="col">Coût</th></tr></thead>
          <tbody>${lignes.map(l => `<tr>
            <th scope="row">${e(l.nom)}</th><td>${e(l.roles.join(', '))}</td><td>${jprHeures(l.minutesJury)}</td><td>${cours(l)}</td>
            <td>${jprHeures(l.minutesCouvertes)}${l.minutesLibereesNonUtilisees ? `<br><small class="jpr-muet">+ ${jprHeures(l.minutesLibereesNonUtilisees)} libérée(s) non utilisée(s)</small>` : ''}</td>
            <td class="${l.minutesHSE ? 'jpr-hse' : ''}">${l.direction ? '<span class="jpr-muet">direction : pas d\'HSE</span>' : (l.minutesHSE ? jprHeures(l.minutesHSE) : '—')}</td><td>${l.cout ? jprEuros(l.cout) : '—'}</td></tr>`).join('')}</tbody>
          <tfoot><tr><th scope="row">Total</th><td>${lignes.length} professeur${lignes.length > 1 ? 's' : ''}</td><td>${jprHeures(tot.jury)}</td><td></td><td></td><td>${jprHeures(tot.hse)}</td><td><b>${jprEuros(tot.cout)}</b></td></tr></tfoot>
        </table></div>
        <div class="jpp-ligne"><button type="button" class="btn btn-dark" data-jpr="xlsx">📊 Exporter le bilan (Excel)</button></div>
      </div>`;
}

function jprExporter() {
    const lignes = OralJuryRationalisation.bilan(jprParams());
    const taux = jprTaux();
    const date = ((DB.oralConfig || {}).general || {}).date || '';
    const rows = lignes.map(l => ({
        'Professeur': l.nom, 'Rôle': l.roles.join(', '),
        'Temps en jury (h)': +(l.minutesJury / 60).toFixed(2),
        'Cours annulés': l.coursAnnules.map(x => `${jppH(x.debut)}-${jppH(x.fin)} ${x.classe}${x.matiere ? ' ' + x.matiere : ''}${x.minutesPause ? ' (pause : ' + x.minutesPause + ' min non comptées)' : ''}`).join(' ; '),
        'Cours substitués (autre classe)': l.coursSubstitues.map(x => `${jppH(x.debut)}-${jppH(x.fin)} ${x.classe}${x.matiere ? ' ' + x.matiere : ''}`).join(' ; '),
        'Heures substituées': +(l.minutesSubstituees / 60).toFixed(2),
        'Heures compensées par l\'emploi du temps': +(l.minutesCouvertes / 60).toFixed(2),
        'Heures libérées non utilisées': +(l.minutesLibereesNonUtilisees / 60).toFixed(2),
        'HSE (h)': l.heuresHSE, 'Taux (€)': taux, 'Coût (€)': l.cout
    }));
    rows.push({ 'Professeur': 'TOTAL', 'HSE (h)': +rows.reduce((a, r) => a + r['HSE (h)'], 0).toFixed(2), 'Coût (€)': +rows.reduce((a, r) => a + r['Coût (€)'], 0).toFixed(2) });
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Bilan oral');
    XLSX.writeFile(wb, `Bilan_HSE_oral${date ? '_' + date : ''}.xlsx`);
}

// ---------- Rationalisation : fenêtre avant / après ----------
function jprFenetre(titre) {
    const retour = document.activeElement;
    const overlay = document.createElement('div');
    overlay.className = 'fen-overlay';
    const box = document.createElement('div');
    box.className = 'fen-box jpr-box';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-labelledby', 'jpr-titre');
    box.innerHTML = `<h2 class="fen-titre" id="jpr-titre">${escapeHTML(titre)}</h2>`;
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    const fermer = () => { overlay.remove(); if (retour && retour.focus) retour.focus(); };
    overlay.addEventListener('keydown', ev => { if (ev.key === 'Escape') { ev.preventDefault(); fermer(); } });
    return { box, fermer };
}

function jprRationaliser() {
    const e = escapeHTML;
    const c = jppConfig();
    const p = jprParams();
    const r = OralJuryRationalisation.rationaliser(p);
    const a = r.avant, b = r.apres;
    const hse = l => l.reduce((s, x) => s + x.cout, 0);
    const ligne = (lib, x, y, fmt = v => v) => `<tr><th scope="row">${lib}</th><td>${fmt(x)}</td><td class="${y < x ? 'jpr-mieux' : ''}">${fmt(y)}</td></tr>`;
    const ops = r.operations.slice().sort((x, y) => x.debut - y.debut || x.classe.localeCompare(y.classe)).map(o => {
        const hh = `${jppH(o.debut)}–${jppH(o.fin)}`;
        if (o.type === 'echange') return `<li>${hh} : <b>${e(o.apres || '—')}</b> passe en ${e(o.classe)}, ${e(o.avant || '—')} part en ${e(o.autreClasse)}</li>`;
        if (o.type === 'prolongation') return `<li>${hh}, ${e(o.classe)} : <b>${e(o.apres)}</b> reste dans le jury (heure à pourvoir comblée)</li>`;
        if (o.type === 'libere') return `<li>${hh}, ${e(o.classe)} : <b>${e(o.apres)}</b>, libéré à cette heure, comble l'heure à pourvoir</li>`;
        return `<li>${hh}, ${e(o.classe)} : ${e(o.avant)} retiré (${e(o.raison || '')})</li>`;
    });
    const chev = r.chevauchementsInitiaux.map(x => `<li><b>${e(x.prof)}</b> : ${e(x.a.classe)} ${jppH(x.a.debut)}–${jppH(x.a.fin)} et ${e(x.b.classe)} ${jppH(x.b.debut)}–${jppH(x.b.fin)} — ${x.deborde ? `le dernier passage déborde de ${x.minutes} min` : `${x.minutes} min en même temps`}</li>`);
    const rien = !ops.length;
    const { box, fermer } = jprFenetre('Rationaliser les jurys');
    box.insertAdjacentHTML('beforeend', `
      <div class="fen-texte">
        ${chev.length ? `<p class="jpp-alerte">⚠️ ${chev.length} chevauchement${chev.length > 1 ? 's' : ''} : un professeur attendu à deux endroits en même temps.</p><ul class="jpr-liste">${chev.join('')}</ul>` : '<p class="jpp-ok">✅ Aucun professeur attendu à deux endroits en même temps.</p>'}
        <table class="jpp-table jpr-comparaison"><thead><tr><th scope="col"></th><th scope="col">Actuel</th><th scope="col">Proposé</th></tr></thead><tbody>
          ${ligne('Chevauchements', a.chevauchements, b.chevauchements)}
          ${ligne('Heures à pourvoir', a.aPourvoir, b.aPourvoir)}
          ${ligne('Changements de salle', a.changements, b.changements)}
          ${ligne('Seconds membres différents', a.professeurs, b.professeurs)}
          ${ligne('Heures supplémentaires', a.minutesHSE, b.minutesHSE, jprHeures)}
          ${ligne('Coût HSE', hse(r.bilanAvant), hse(r.bilanApres), jprEuros)}
        </tbody></table>
        ${rien ? '<p>La rotation actuelle est déjà la plus simple possible : rien à changer.</p>' : `<p><b>${ops.length} modification${ops.length > 1 ? 's' : ''} proposée${ops.length > 1 ? 's' : ''}</b> :</p><ul class="jpr-liste">${ops.join('')}</ul>`}
        ${r.aArbitrer.length ? `<p class="jpp-alerte">À arbitrer à la main (personne de disponible pour remplacer) : ${r.aArbitrer.map(x => `${e(x.classe)} ${jppH(x.debut)} (${e(x.membre)})`).join(', ')}.</p>` : ''}
        <p class="jpp-aide">Les échanges se font entre professeurs qui siègent déjà à la même heure : personne n'est déplacé pendant un cours maintenu, et aucun professeur libre n'est ajouté d'office. Chaque créneau reste modifiable ensuite ; « Annuler la dernière rationalisation » rétablit la rotation actuelle.</p>
      </div>
      <div class="fen-actions">
        <button type="button" class="btn btn-secondary" data-jpr-fen="fermer">${rien ? 'Fermer' : 'Ne rien changer'}</button>
        ${rien ? '' : '<button type="button" class="btn btn-primary" data-jpr-fen="appliquer">Appliquer</button>'}
      </div>`);
    box.querySelector('[data-jpr-fen="fermer"]').addEventListener('click', fermer);
    const ok = box.querySelector('[data-jpr-fen="appliquer"]');
    if (ok) {
        ok.addEventListener('click', () => {
            c.choixAvantRationalisation = JSON.parse(JSON.stringify(c.choix || {}));
            Object.assign(c.choix, r.choix);
            jppRecalculerRepartition();
            jppEnregistrer();
            fermer();
            showToast(`Jurys rationalisés : ${b.changements} changement${b.changements > 1 ? 's' : ''} de salle au lieu de ${a.changements}.`, 'success');
        });
        ok.focus();
    } else box.querySelector('[data-jpr-fen="fermer"]').focus();
}

function jprAnnuler() {
    const c = jppConfig();
    if (!c.choixAvantRationalisation) return;
    c.choix = c.choixAvantRationalisation;
    delete c.choixAvantRationalisation;
    jppRecalculerRepartition();
    jppEnregistrer();
    showToast('Rotation rétablie telle qu\'avant la rationalisation.', 'info');
}

// ---------- Événements ----------
document.addEventListener('click', ev => {
    const b = ev.target.closest && ev.target.closest('#oral-jury-classe [data-jpr]');
    if (!b) return;
    const a = b.dataset.jpr;
    if (a === 'rationaliser') jprRationaliser();
    else if (a === 'annuler') jprAnnuler();
    else if (a === 'xlsx') jprExporter();
});
document.addEventListener('change', ev => {
    const el = ev.target;
    if (!el || el.dataset.jpr !== 'taux' || !el.closest('#oral-jury-classe')) return;
    const v = parseFloat(String(el.value).replace(',', '.'));
    const c = jppConfig();
    if (!isNaN(v) && v >= 0) c.tauxHSE = Math.round(v * 100) / 100; else delete c.tauxHSE;
    jppEnregistrer();
});
