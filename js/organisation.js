// === MODULE: organisation (interface) ===
// Écran « Équipe » : rétroplanning avec rappels et équité des surveillances.
// Calculs : js/organisation_core.js. Aucun onclick en ligne (délégation d'événements).
(function () {
    'use strict';
    const OE = window.OrganisationEquipe;
    let onglet = 'retro';
    let filtreResp = '';
    let suggestions = null;

    // ---------------------------------------------------------------- données
    function etatOrga() {
        if (!DB.organisation || typeof DB.organisation !== 'object') DB.organisation = { taches: {}, personnalisees: [] };
        if (!DB.organisation.taches) DB.organisation.taches = {};
        if (!Array.isArray(DB.organisation.personnalisees)) DB.organisation.personnalisees = [];
        return DB.organisation;
    }
    const aujourdHui = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
    const sauver = () => { if (typeof autoSave === 'function') autoSave(); };

    /** Constats automatiques tirés des données de l'application. */
    function constats() {
        const st = DB.students || [];
        const salles = (DB.rooms || []).filter(r => !(r.isSolo || r.isSpecial));
        const capacite = salles.reduce((t, r) => t + (parseInt(r.capacite, 10) || 0), 0);
        const planningPlein = Object.values(DB.planning || {}).filter(Boolean).length > 0;
        const eq = planningPlein ? OE.calculerEquite(chargesProfs()) : null;
        return {
            eleves: st.length > 0 && st.every(s => s.classe && s.sexe),
            salles: salles.length > 0 && capacite >= st.length,
            edt: !!(DB.edt && ((DB.edt.cancelled || []).length || (DB.edt.maintained || []).length)),
            repartition: !!(DB.uiState && DB.uiState.locked && DB.uiState.locked.distrib),
            equite: !!(eq && eq.nbEligibles > 1 && eq.indice >= 80 && !eq.lignes.some(l => l.statut === 'surcharge')),
            anonymat: st.length > 0 && st.every(s => s.anonymat),
            notes: st.length > 0 && st.some(s => s.grades && (s.grades.fr != null || s.grades.math != null))
        };
    }

    function retroplanning() {
        return OE.genererRetroplanning({
            exams: DB.exams, oralDate: DB.oralConfig && DB.oralConfig.general && DB.oralConfig.general.date,
            aujourdHui: aujourdHui(), etat: etatOrga(), auto: constats()
        });
    }

    // ------------------------------------------------- charges de surveillance
    function nomPlanning(t) { return window.getTeacherPlanningName ? window.getTeacherPlanningName(t) : `${t.nom} ${t.prenom || ''}`.trim(); }
    const norm = n => (typeof normalizePlanningTeacherName === 'function' ? normalizePlanningTeacherName(n) : String(n || '').trim());

    /** Créneaux de chaque professeur (planning + réserve), pour une affectation donnée. */
    function creneauxParProf(planning) {
        const parNom = new Map();
        const ajouter = (nom, c) => { const k = norm(nom); if (!parNom.has(k)) parNom.set(k, []); parNom.get(k).push(c); };
        Object.entries(planning || {}).forEach(([key, nom]) => {
            if (!nom || typeof getPlanningDuty !== 'function') return;
            const d = getPlanningDuty(key);
            if (d) ajouter(nom, { key, date: d.exam.date, start: d.slot.start, end: d.slot.end, minutes: d.minutes, type: d.type, libelle: `${d.exam.name} · ${d.roomName}` });
        });
        const reserves = typeof ensurePlanningReserve === 'function' ? ensurePlanningReserve() : {};
        Object.entries(reserves || {}).forEach(([key, nom]) => {
            if (!nom || typeof getReserveDuty !== 'function') return;
            const d = getReserveDuty(key);
            if (d) ajouter(nom, { key, reserve: true, date: d.exam.date, start: d.slot.start, end: d.slot.end, minutes: d.minutes, type: 'reserve', libelle: `${d.exam.name} · réserve` });
        });
        return parNom;
    }

    function chargesProfs(planning) {
        const parNom = creneauxParProf(planning || DB.planning);
        return (DB.teachers || []).map(t => {
            const c = parNom.get(norm(nomPlanning(t))) || [];
            return { nom: nomPlanning(t), teacher: t, minutes: c.reduce((s, x) => s + x.minutes, 0), nb: c.length,
                demiJournees: new Set(c.map(x => x.date + (window.toMin(x.start) < 750 ? 'm' : 'a'))).size,
                quotite: t.quotite || 100, exempte: !!t.exempteSurv };
        });
    }

    const toMin = h => (window.toMin ? window.toMin(h) : (([a, b]) => a * 60 + b)(String(h).split(':').map(Number)));
    const chevauche = (a, b) => a.date === b.date && toMin(a.start) < toMin(b.end) && toMin(b.start) < toMin(a.end);

    /** Propositions de transfert de surveillances : du plus chargé vers le moins chargé disponible. */
    function proposerReequilibrage(max) {
        const P = Object.assign({}, DB.planning);
        const props = [];
        for (let tour = 0; tour < (max || 15); tour++) {
            const charges = chargesProfs(P);
            const eq = OE.calculerEquite(charges);
            const lignes = eq.lignes.map((l, i) => ({ ...l, teacher: charges[i].teacher }));
            const trop = lignes.filter(l => l.statut === 'surcharge').sort((a, b) => b.ecart - a.ecart);
            const peu = lignes.filter(l => l.statut !== 'exempte' && l.ecart < 0).sort((a, b) => a.ecart - b.ecart);
            const parNom = creneauxParProf(P);
            let trouve = null;
            for (const o of trop) {
                const sesCreneaux = (parNom.get(norm(o.nom)) || []).filter(c => !c.reserve && c.type !== 'dict').sort((a, b) => a.minutes - b.minutes);
                for (const c of sesCreneaux) {
                    for (const u of peu) {
                        const t = u.teacher;
                        if ((parNom.get(norm(u.nom)) || []).some(x => chevauche(x, c))) continue;
                        let statut = null;
                        if (DB.edt && typeof getProfStatusForSlot === 'function') {
                            statut = getProfStatusForSlot(t, `${c.date}T${c.start}:00`, `${c.date}T${c.end}:00`).code;
                            if (statut === 'BUSY_CLASS') continue;
                        }
                        if (t.noHSE === true && statut !== 'DUE') continue;
                        const avant = Math.abs(o.ecart) + Math.abs(u.ecart);
                        const apres = Math.abs(o.ecart - c.minutes) + Math.abs(u.ecart + c.minutes);
                        if (apres >= avant) continue;
                        trouve = { key: c.key, de: o.nom, vers: u.nom, minutes: c.minutes, libelle: `${c.date.split('-').reverse().join('/')} ${c.start}-${c.end} · ${c.libelle}` };
                        break;
                    }
                    if (trouve) break;
                }
                if (trouve) break;
            }
            if (!trouve) break;
            P[trouve.key] = trouve.vers;
            props.push(trouve);
        }
        return props;
    }
    window.proposerReequilibrageSurveillances = proposerReequilibrage;

    // --------------------------------------------------------------- rendus
    const h = v => escapeHTML(v == null ? '' : String(v));
    const fmtDate = iso => new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
    const fmtH = m => { const s = m < 0 ? '−' : ''; m = Math.abs(Math.round(m)); return `${s}${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };
    const STATUTS = { fait: ['Fait', 'st-fait'], retard: ['En retard', 'st-retard'], semaine: ['Cette semaine', 'st-semaine'], avenir: ['À venir', 'st-avenir'] };

    function libelleEcheance(t) {
        if (t.fait) return t.auto && !t.faitManuel ? 'fait (constaté dans les données)' : 'fait';
        if (t.joursRestants === 0) return "aujourd'hui";
        return t.joursRestants < 0 ? `en retard de ${-t.joursRestants} j` : `dans ${t.joursRestants} j`;
    }

    function renderRetro(zone) {
        const { jalons, taches } = retroplanning();
        if (!jalons.E) {
            zone.innerHTML = `<p class="org-vide">Aucune date d'épreuve n'est fixée. Renseignez les dates dans <button type="button" class="org-lien" data-org="aller" data-cible="config">Configuration</button> : le rétroplanning se construit automatiquement à partir de la première épreuve écrite${'.'}</p>`;
            return;
        }
        const n = k => taches.filter(t => t.statut === k).length;
        const resps = [...new Set(taches.map(t => t.responsable))].sort();
        const visibles = taches.filter(t => !filtreResp || t.responsable === filtreResp);
        const semaines = new Map();
        visibles.forEach(t => {
            const d = new Date(t.date + 'T12:00:00'); const lundi = new Date(d); lundi.setDate(d.getDate() - ((d.getDay() + 6) % 7));
            const k = lundi.toISOString().slice(0, 10);
            if (!semaines.has(k)) semaines.set(k, []);
            semaines.get(k).push(t);
        });
        zone.innerHTML = `
            ${DB.oralStudio?.sessions?.[DB.oralStudio.active] ? '<p>Session de pilotage distincte · '+h(DB.oralStudio.sessions[DB.oralStudio.active].name)+' · '+h(DB.oralStudio.sessions[DB.oralStudio.active].days.map(d=>d.date).join(', '))+'. Le calendrier utilise la date du classique.</p>' : ''}
            <div class="org-jalons">
                <div><span>1re épreuve écrite</span><strong>${h(fmtDate(jalons.E))}</strong></div>
                <div><span>Oral classique</span><strong>${jalons.O ? h(fmtDate(jalons.O)) : 'date non fixée'}</strong></div>
                <div class="org-compteur st-retard"><strong>${n('retard')}</strong><span>en retard</span></div>
                <div class="org-compteur st-semaine"><strong>${n('semaine')}</strong><span>cette semaine</span></div>
                <div class="org-compteur st-fait"><strong>${n('fait')}</strong><span>faites sur ${taches.length}</span></div>
            </div>
            <div class="org-barre">
                <label for="orgFiltreResp">Responsable</label>
                <select id="orgFiltreResp"><option value="">Tous</option>${resps.map(r => `<option ${r === filtreResp ? 'selected' : ''}>${h(r)}</option>`).join('')}</select>
                <span class="org-espace"></span>
                <button type="button" class="btn btn-secondary" data-org="ajouter"><i class="fas fa-plus" aria-hidden="true"></i> Ajouter une tâche</button>
                <button type="button" class="btn btn-secondary" data-org="pdf-retro"><i class="fas fa-print" aria-hidden="true"></i> PDF à afficher</button>
                <button type="button" class="btn btn-primary" data-org="ics"><i class="fas fa-calendar-plus" aria-hidden="true"></i> Ajouter à mon agenda (.ics)</button>
            </div>
            <p class="org-aide">Les dates sont calculées à partir des épreuves. Certaines tâches se cochent seules quand l'application constate qu'elles sont faites (élèves complets, répartition verrouillée, codes d'anonymat…). Le fichier agenda contient les tâches restantes avec un rappel la veille ; à importer dans Outlook, Google Agenda ou le calendrier du téléphone.</p>
            ${[...semaines.entries()].map(([lundi, liste]) => `
                <section class="org-semaine" aria-label="Semaine du ${h(fmtDate(lundi))}">
                    <h4>Semaine du ${h(new Date(lundi + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }))}</h4>
                    <ul>${liste.map(t => `
                        <li class="org-tache ${STATUTS[t.statut][1]}">
                            <input type="checkbox" id="org-t-${h(t.id)}" data-org="cocher" data-id="${h(t.id)}" ${t.fait ? 'checked' : ''} ${t.auto && !t.faitManuel ? 'disabled' : ''}>
                            <label for="org-t-${h(t.id)}" class="org-titre">${h(t.titre)}${t.note ? `<small>${h(t.note)}</small>` : ''}</label>
                            <span class="org-date">${h(fmtDate(t.date))} · <em>${h(libelleEcheance(t))}</em></span>
                            <span class="org-resp">${h(t.responsable)}</span>
                            <span class="org-actions">
                                ${t.module ? `<button type="button" class="org-lien" data-org="aller" data-cible="${h(t.module)}">Ouvrir</button>` : ''}
                                <button type="button" class="org-lien" data-org="modifier" data-id="${h(t.id)}" aria-label="Modifier : ${h(t.titre)}">Modifier</button>
                                ${t.personnalisee ? `<button type="button" class="org-lien org-suppr" data-org="supprimer" data-id="${h(t.id)}" aria-label="Supprimer : ${h(t.titre)}">Supprimer</button>` : ''}
                            </span>
                        </li>`).join('')}</ul>
                </section>`).join('')}`;
    }

    function renderEquite(zone) {
        const charges = chargesProfs();
        const eq = OE.calculerEquite(charges);
        const lignes = eq.lignes.map((l, i) => ({ ...l, t: charges[i] })).sort((a, b) => (b.ecartPct ?? -9) - (a.ecartPct ?? -9));
        const couleur = eq.indice >= 85 ? 'st-fait' : eq.indice >= 70 ? 'st-semaine' : 'st-retard';
        if (!eq.totalMinutes) {
            zone.innerHTML = `<p class="org-vide">Aucune surveillance n'est encore attribuée. Établissez le <button type="button" class="org-lien" data-org="aller" data-cible="planning-rooms">planning des surveillances</button>, puis revenez ici.</p>${tableauQuotites(lignes)}`;
            return;
        }
        const maxMin = Math.max(...lignes.map(l => Math.max(l.minutes, l.cible || 0)), 1);
        zone.innerHTML = `
            <div class="org-jalons">
                <div class="org-compteur ${couleur}"><strong>${eq.indice}</strong><span>indice d'équité / 100</span></div>
                <div><span>Surveillances attribuées</span><strong>${fmtH(eq.totalMinutes)}</strong></div>
                <div class="org-compteur st-retard"><strong>${lignes.filter(l => l.statut === 'surcharge').length}</strong><span>surchargé(s)</span></div>
                <div class="org-compteur st-semaine"><strong>${lignes.filter(l => l.statut === 'sous').length}</strong><span>peu sollicité(s)</span></div>
            </div>
            <div class="org-barre">
                <button type="button" class="btn btn-primary" data-org="proposer"><i class="fas fa-scale-balanced" aria-hidden="true"></i> Proposer un rééquilibrage</button>
                <span class="org-espace"></span>
                <button type="button" class="btn btn-secondary" data-org="pdf-equite"><i class="fas fa-file-pdf" aria-hidden="true"></i> PDF</button>
                <button type="button" class="btn btn-secondary" data-org="xlsx-equite"><i class="fas fa-file-excel" aria-hidden="true"></i> Excel</button>
            </div>
            <p class="org-aide">Cible de chacun : total des surveillances partagé au prorata de la quotité, hors professeurs exemptés. « Surchargé » : plus de 25 % et plus d'une heure au-dessus de sa cible ; « peu sollicité » : l'inverse. L'indice vaut 100 quand la charge ramenée à un temps plein est identique pour tous.</p>
            ${suggestions ? blocSuggestions() : ''}
            ${tableauQuotites(lignes, maxMin)}`;
    }

    function tableauQuotites(lignes, maxMin) {
        const lib = { surcharge: 'Surchargé', sous: 'Peu sollicité', ok: 'Équilibré', exempte: 'Exempté' };
        return `<div class="org-table-wrap"><table class="org-table">
            <thead><tr><th>Professeur</th><th>Quotité</th><th>Exempté</th><th>Surveillances</th><th>Cible</th><th>Écart</th><th>Situation</th></tr></thead>
            <tbody>${lignes.map(l => {
                const idx = DB.teachers.indexOf(l.t.teacher);
                const barre = maxMin ? `<span class="org-jauge" aria-hidden="true"><i style="width:${Math.round(100 * l.minutes / maxMin)}%"></i>${l.cible ? `<b style="left:${Math.round(100 * l.cible / maxMin)}%"></b>` : ''}</span>` : '';
                return `<tr class="eq-${l.statut}">
                    <td>${h(l.nom)}${l.t.teacher.noHSE ? ' <small>(refuse les HSE)</small>' : ''}</td>
                    <td><input type="number" min="10" max="100" step="5" value="${h(l.quotite)}" data-org="quotite" data-idx="${idx}" aria-label="Quotité de ${h(l.nom)} en %"> %</td>
                    <td><input type="checkbox" ${l.exempte ? 'checked' : ''} data-org="exempte" data-idx="${idx}" aria-label="${h(l.nom)} exempté de surveillance">
                        ${l.exempte ? `<input type="text" class="org-motif" value="${h(l.t.teacher.motifExemption || '')}" placeholder="Motif" data-org="motif" data-idx="${idx}" aria-label="Motif d'exemption de ${h(l.nom)}">` : ''}</td>
                    <td>${fmtH(l.minutes)} <small>(${l.t.nb} créneau${l.t.nb > 1 ? 'x' : ''}, ${l.t.demiJournees} demi-j.)</small>${barre}</td>
                    <td>${l.statut === 'exempte' ? '—' : fmtH(l.cible)}</td>
                    <td>${l.statut === 'exempte' ? '—' : `${l.ecart > 0 ? '+' : ''}${fmtH(l.ecart)}`}</td>
                    <td><span class="org-chip eq-${l.statut}">${lib[l.statut]}</span></td></tr>`;
            }).join('')}</tbody></table></div>`;
    }

    function blocSuggestions() {
        if (!suggestions.length) return `<div class="org-suggestions"><p><strong>Aucun transfert possible</strong> qui améliore l'équilibre sans créer de conflit d'emploi du temps (cours maintenu, surveillance simultanée, refus d'HSE).</p></div>`;
        return `<div class="org-suggestions"><h4>${suggestions.length} transfert(s) proposé(s)</h4>
            <p class="org-aide">Chaque proposition respecte les cours maintenus, les surveillances déjà prévues au même moment et les refus d'HSE. Les dictées et la réserve ne sont pas déplacées.</p>
            <ol>${suggestions.map((s, i) => `<li><span>${h(s.libelle)} : <strong>${h(s.de)}</strong> → <strong>${h(s.vers)}</strong> (${fmtH(s.minutes)})</span>
                <button type="button" class="btn btn-secondary" data-org="appliquer" data-i="${i}">Appliquer</button></li>`).join('')}</ol>
            <div class="org-barre"><button type="button" class="btn btn-primary" data-org="tout-appliquer">Appliquer les ${suggestions.length}</button>
            <button type="button" class="btn btn-secondary" data-org="fermer-sugg">Ignorer</button></div></div>`;
    }

    function render() {
        const sec = document.getElementById('equipe');
        if (!sec) return;
        if (!sec.dataset.pret) {
            sec.dataset.pret = '1';
            sec.innerHTML = `<div class="card">
                <div class="card-header-flex"><h3><i class="fas fa-people-group" aria-hidden="true"></i> Organisation de l'équipe</h3></div>
                <div class="org-onglets" role="tablist" aria-label="Organisation de l'équipe">
                    <button type="button" role="tab" id="org-tab-retro" class="nav-pill" data-org="onglet" data-o="retro" aria-controls="org-zone">Rétroplanning</button>
                    <button type="button" role="tab" id="org-tab-equite" class="nav-pill" data-org="onglet" data-o="equite" aria-controls="org-zone">Équité des surveillances</button>
                </div>
                <div id="org-zone" role="tabpanel"></div></div>`;
            sec.addEventListener('click', clic);
            sec.addEventListener('change', changement);
        }
        sec.querySelectorAll('[data-org=onglet]').forEach(b => { const on = b.dataset.o === onglet; b.classList.toggle('active', on); b.setAttribute('aria-selected', String(on)); });
        const zone = sec.querySelector('#org-zone');
        zone.setAttribute('aria-labelledby', 'org-tab-' + onglet);
        if (onglet === 'retro') renderRetro(zone); else renderEquite(zone);
    }
    window.renderOrganisationEquipe = render; window.echeances35=retroplanning;

    // --------------------------------------------------------- actions
    function aller(id) {
        const btn = document.querySelector(`[onclick*="'${id}'"]`) || document.createElement('button');
        nav(id, btn);
    }

    function clic(e) {
        const b = e.target.closest('[data-org]');
        if (!b || b.tagName === 'INPUT' || b.tagName === 'SELECT') return;
        const act = b.dataset.org;
        if (act === 'onglet') { onglet = b.dataset.o; suggestions = null; render(); }
        else if (act === 'aller') aller(b.dataset.cible);
        else if (act === 'ics') exporterIcs();
        else if (act === 'pdf-retro') pdfRetro();
        else if (act === 'ajouter') formTache();
        else if (act === 'modifier') formTache(b.dataset.id);
        else if (act === 'supprimer') {
            const t = etatOrga().personnalisees.find(x => x.id === b.dataset.id);
            if (t) showConfirm(`Supprimer la tâche « ${t.titre} » ?`, () => {
                const o = etatOrga(); o.personnalisees = o.personnalisees.filter(x => x.id !== t.id); delete o.taches[t.id]; sauver(); render();
            });
        }
        else if (act === 'proposer') { suggestions = proposerReequilibrage(20); render(); }
        else if (act === 'fermer-sugg') { suggestions = null; render(); }
        else if (act === 'appliquer') appliquer([suggestions[+b.dataset.i]]);
        else if (act === 'tout-appliquer') appliquer(suggestions);
        else if (act === 'pdf-equite') pdfEquite();
        else if (act === 'xlsx-equite') xlsxEquite();
    }

    function changement(e) {
        const el = e.target;
        if (el.id === 'orgFiltreResp') { filtreResp = el.value; render(); return; }
        const act = el.dataset.org;
        if (act === 'cocher') {
            const o = etatOrga(); const s = o.taches[el.dataset.id] || (o.taches[el.dataset.id] = {});
            s.fait = el.checked; s.le = el.checked ? aujourdHui() : undefined;
            sauver(); render(); majWidget();
        } else if (act === 'quotite' || act === 'exempte' || act === 'motif') {
            const t = DB.teachers[+el.dataset.idx]; if (!t) return;
            if (act === 'quotite') t.quotite = Math.min(100, Math.max(10, parseInt(el.value, 10) || 100));
            if (act === 'exempte') t.exempteSurv = el.checked;
            if (act === 'motif') t.motifExemption = el.value.trim();
            suggestions = null; sauver(); render();
        }
    }

    function appliquer(liste) {
        (liste || []).filter(Boolean).forEach(s => { DB.planning[s.key] = s.vers; });
        suggestions = null;
        sauver();
        if (typeof renderPlanning === 'function') { try { renderPlanning(); } catch (err) { /* écran non affiché */ } }
        render();
        showToast(`${liste.length} surveillance(s) réattribuée(s). Pensez à renvoyer les convocations concernées.`, 'success');
    }

    function formTache(id) {
        const o = etatOrga();
        const { taches } = retroplanning();
        const t = id ? taches.find(x => x.id === id) : null;
        const perso = t ? t.personnalisee : true;
        const champs = [];
        if (perso) {
            champs.push({ id: 'titre', label: 'Tâche', value: t ? t.titre : '', required: true });
            champs.push({ id: 'date', label: 'Échéance', type: 'date', value: t ? t.date : aujourdHui(), required: true });
        }
        champs.push({ id: 'responsable', label: 'Responsable', value: t ? t.responsable : 'Direction', aide: `Fonction ou nom. Exemples : ${OE.ROLES.join(', ')}.` });
        champs.push({ id: 'note', label: 'Note (facultative)', value: t ? t.note : '' });
        openFormModal({
            titre: t ? `Modifier : ${t.titre}` : 'Ajouter une tâche', champs,
            valider: v => {
                const nid = t ? t.id : 'perso-' + Date.now().toString(36);
                if (perso) {
                    const existante = o.personnalisees.find(x => x.id === nid);
                    if (existante) Object.assign(existante, { titre: v.titre, date: v.date }); else o.personnalisees.push({ id: nid, titre: v.titre, date: v.date, responsable: v.responsable });
                }
                const s = o.taches[nid] || (o.taches[nid] = {});
                s.responsable = v.responsable; s.note = v.note;
                sauver(); render(); majWidget();
            }
        });
    }

    function telecharger(nom, contenu, type) {
        const url = URL.createObjectURL(new Blob([contenu], { type }));
        const a = document.createElement('a'); a.href = url; a.download = nom; document.body.appendChild(a); a.click();
        setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 500);
    }

    function exporterIcs() {
        const { taches } = retroplanning();
        const restantes = taches.filter(t => !t.fait && (!filtreResp || t.responsable === filtreResp));
        if (!restantes.length) return showToast('Aucune tâche restante à exporter.', 'info');
        const nom = `Retroplanning_DNB${filtreResp ? '_' + filtreResp.replace(/[^\p{L}\p{N}]+/gu, '_') : ''}.ics`;
        telecharger(nom, OE.versIcs(restantes, { nomAgenda: `Rétroplanning ${DB.config.examType || 'DNB'}${filtreResp ? ' — ' + filtreResp : ''}` }), 'text/calendar;charset=utf-8');
        showToast(`${restantes.length} tâche(s) exportée(s), avec rappel la veille.`, 'success');
    }

    function entetePdf(doc, titre) {
        return typeof drawExamPdfHeader === 'function' ? drawExamPdfHeader(doc, { title: titre, y: 8, logoSize: 22 }) : (doc.setFontSize(15), doc.text(titre, 105, 15, { align: 'center' }), 24);
    }

    function pdfRetro() {
        const { taches } = retroplanning();
        const { jsPDF } = window.jspdf; const doc = new jsPDF();
        const y = entetePdf(doc, `Rétroplanning — ${DB.config.examType || 'DNB'} ${DB.config.year || ''}`);
        doc.autoTable({
            startY: y + 2, head: [['Échéance', 'Tâche', 'Responsable', 'État']],
            body: taches.filter(t => !filtreResp || t.responsable === filtreResp).map(t => [t.date.split('-').reverse().join('/'), t.titre + (t.note ? `\n${t.note}` : ''), t.responsable, t.fait ? 'Fait' : t.statut === 'retard' ? 'En retard' : '']),
            styles: { fontSize: 9 }, headStyles: { fillColor: PDF_CHARTE.couleurs.bleu }, columnStyles: { 0: { cellWidth: 24 }, 2: { cellWidth: 38 }, 3: { cellWidth: 22 } }
        });
        doc.save('Retroplanning_DNB.pdf');
    }

    function donneesEquite() {
        const charges = chargesProfs(); const eq = OE.calculerEquite(charges);
        return { eq, lignes: eq.lignes.map((l, i) => ({ ...l, t: charges[i] })).sort((a, b) => a.nom.localeCompare(b.nom)) };
    }
    const libStatut = { surcharge: 'Surchargé', sous: 'Peu sollicité', ok: 'Équilibré', exempte: 'Exempté' };

    function pdfEquite() {
        const { eq, lignes } = donneesEquite();
        const { jsPDF } = window.jspdf; const doc = new jsPDF();
        let y = entetePdf(doc, 'Équité des surveillances');
        doc.setFontSize(10);
        doc.text(`Total attribué : ${fmtH(eq.totalMinutes)} · ${eq.nbEligibles} professeurs concernés · indice d'équité : ${eq.indice}/100`, 14, y + 4);
        doc.text('Cible : total partagé au prorata de la quotité, hors exemptés.', 14, y + 9);
        doc.autoTable({
            startY: y + 13, head: [['Professeur', 'Quotité', 'Surveillances', 'Cible', 'Écart', 'Situation']],
            body: lignes.map(l => [l.nom, `${l.quotite} %`, fmtH(l.minutes), l.statut === 'exempte' ? '—' : fmtH(l.cible), l.statut === 'exempte' ? '—' : fmtH(l.ecart), libStatut[l.statut] + (l.statut === 'exempte' && l.t.teacher.motifExemption ? ` (${l.t.teacher.motifExemption})` : '')]),
            styles: { fontSize: 9 }, headStyles: { fillColor: PDF_CHARTE.couleurs.bleu }
        });
        doc.save('Equite_surveillances.pdf');
    }

    function xlsxEquite() {
        const { lignes } = donneesEquite();
        const ws = XLSX.utils.json_to_sheet(lignes.map(l => ({
            Professeur: l.nom, 'Quotité (%)': l.quotite, 'Exempté': l.exempte ? 'oui' : '', Motif: l.t.teacher.motifExemption || '',
            'Surveillances (min)': Math.round(l.minutes), 'Cible (min)': l.statut === 'exempte' ? '' : Math.round(l.cible),
            'Écart (min)': l.statut === 'exempte' ? '' : Math.round(l.ecart), Situation: libStatut[l.statut]
        })));
        const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Équité');
        XLSX.writeFile(wb, 'Equite_surveillances.xlsx');
    }

    // ------------------------------------------ encart « cette semaine » du tableau de bord
    function majWidget() {
        const dash = document.getElementById('dashboard');
        if (!dash) return;
        let w = document.getElementById('org-widget');
        const { jalons, taches } = retroplanning();
        const urgentes = taches.filter(t => t.statut === 'retard' || t.statut === 'semaine');
        if (!jalons.E) { if (w) w.remove(); return; }
        if (!w) {
            w = document.createElement('div'); w.id = 'org-widget'; w.className = 'card org-widget';
            const premiere = dash.querySelector('.card');
            dash.insertBefore(w, premiere ? premiere.nextSibling : dash.firstChild);
            w.addEventListener('click', e => { if (e.target.closest('[data-org=voir]')) { const b = document.getElementById('btnEquipe'); nav('equipe', b || document.createElement('button')); } });
        }
        w.innerHTML = `<div class="card-header-flex"><h3><i class="fas fa-list-check" aria-hidden="true"></i> Équipe : à faire cette semaine</h3>
            <button type="button" class="btn btn-secondary" data-org="voir">Rétroplanning complet</button></div>
            ${urgentes.length ? `<ul class="org-widget-liste">${urgentes.slice(0, 6).map(t => `<li class="${STATUTS[t.statut][1]}"><strong>${h(t.titre)}</strong> <span>${h(fmtDate(t.date))} · ${h(libelleEcheance(t))} · ${h(t.responsable)}</span></li>`).join('')}</ul>
            ${urgentes.length > 6 ? `<p class="org-aide">… et ${urgentes.length - 6} autre(s).</p>` : ''}`
            : `<p class="org-aide">Rien d'urgent : aucune tâche en retard ni prévue dans les 7 prochains jours.</p>`}`;
    }
    window.majWidgetOrganisation = majWidget;

    // -------------------------------------------------- branchements
    const navOrig = window.nav;
    window.nav = function (id) { const r = navOrig.apply(this, arguments); if (id === 'equipe') render(); if (id === 'dashboard') majWidget(); return r; };
    if (navOrig && navOrig.__clean) window.nav.__clean = true;
    const dashOrig = window.renderDashboard;
    if (typeof dashOrig === 'function') window.renderDashboard = function () { const r = dashOrig.apply(this, arguments); majWidget(); return r; };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(majWidget, 300)); else setTimeout(majWidget, 300);
})();
