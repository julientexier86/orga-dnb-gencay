// === MODULE: pont PRONOTE (fenêtre « Récupérer depuis PRONOTE ») ===
// Récupère les emplois du temps de l'Espace Direction PRONOTE via le relais local « Pont PRONOTE »
// installé sur l'ordinateur (127.0.0.1:47800, lecture seule), puis alimente les imports existants :
//   - Planning : cours annulés (surveillances dues) et cours maintenus ;
//   - Oral « un jury par classe » : cours du jour de l'oral.
// Identifiant, mot de passe et PIN ne sont ni enregistrés ni conservés : ils partent vers le relais local,
// qui les transmet à PRONOTE puis les oublie. Aucune autre adresse n'est autorisée (voir la politique de sécurité).

(function () {
    'use strict';
    const P = window.PontPronote;
    const KIT = 'https://github.com/julientexier86/orga-dnb-gencay/raw/main/pont-pronote/Pont-PRONOTE.zip';
    const UAI_RE = /^\d{7}[A-Za-z]$/;
    const e = s => (typeof escapeHTML === 'function' ? escapeHTML(String(s == null ? '' : s)) : String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
    const dateFR = d => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

    function datesEpreuves() {
        return [...new Set((DB.exams || []).map(x => String(x.date || '').slice(0, 10)).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort();
    }
    function dateOral() {
        const d = ((DB.oralConfig || {}).general || {}).date;
        return /^\d{4}-\d{2}-\d{2}$/.test(d || '') ? d : '';
    }
    function classesCandidats() {
        return [...new Set((DB.students || []).map(s => String(s.classe || '').trim()).filter(c => c && c !== 'Non Classé'))].sort();
    }

    // Le navigateur peut demander l'autorisation d'accéder aux applications de cet ordinateur
    // (« réseau local ») : la requête attend la réponse de l'utilisateur, d'où le délai long.
    async function relaisDisponible() {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 60000);
        try {
            const r = await fetch(P.RELAIS + '/etat', { signal: ctrl.signal, cache: 'no-store' });
            const j = await r.json();
            return j && j.pont === 'pronote' ? { ok: true } : { ok: false, raison: 'réponse inattendue' };
        } catch (err) { return { ok: false, raison: err && err.name === 'AbortError' ? 'délai dépassé' : 'connexion refusée par le navigateur ou relais arrêté' }; } finally { clearTimeout(t); }
    }

    function fenetre(parent) {
        if (parent) {
            const box = document.createElement('dialog');
            box.className = 'opop pont-box';
            box.setAttribute('aria-labelledby', 'pont-titre');
            parent.append(box);
            box.onclose = () => box.remove();
            box.showModal();
            return { box, fermer: () => box.close() };
        }
        const retour = document.activeElement;
        const overlay = document.createElement('div');
        overlay.className = 'fen-overlay';
        const box = document.createElement('div');
        box.className = 'fen-box pont-box';
        box.setAttribute('role', 'dialog');
        box.setAttribute('aria-modal', 'true');
        box.setAttribute('aria-labelledby', 'pont-titre');
        overlay.appendChild(box);
        document.body.appendChild(overlay);
        const fermer = () => { overlay.remove(); if (retour && retour.focus) retour.focus(); };
        overlay.addEventListener('keydown', ev => { if (ev.key === 'Escape') { ev.preventDefault(); fermer(); } });
        return { box, fermer };
    }

    function ecranRelaisAbsent(box, fermer, relancer, raison) {
        box.innerHTML = `
          <h2 class="fen-titre" id="pont-titre">Récupérer depuis PRONOTE</h2>
          <div class="fen-texte">
            <p><b>Le relais « Pont PRONOTE » ne répond pas sur cet ordinateur.</b></p>
            <p>PRONOTE n'accepte pas qu'une page web l'interroge directement. Un petit relais, installé une seule fois sur l'ordinateur, fait le lien en lecture seule ; vos identifiants ne quittent pas l'ordinateur, sauf vers PRONOTE.</p>
            <ol>
              <li>Télécharger le <a href="${KIT}" target="_blank" rel="noopener"><b>kit Pont PRONOTE</b></a> (Mac, Node.js nécessaire) et le décompresser ;</li>
              <li>double-cliquer <b>installer-relais.command</b> (une seule fois : le relais redémarre ensuite tout seul) ;</li>
              <li>revenir ici et cliquer « Réessayer ».</li>
            </ol>
            <p><b>Déjà installé ?</b> Le navigateur bloque peut-être l'accès : s'il a demandé l'autorisation d'accéder aux <i>appareils du réseau local</i> ou aux <i>applications de cet appareil</i>, il faut l'accepter (sinon : cadenas à gauche de l'adresse → Paramètres du site → Réseau local → Autoriser). Safari peut refuser ce type d'accès : utiliser alors Chrome, Edge ou Firefox.</p>
            <p class="pont-note">Détail : ${e(raison || 'inconnu')}. Sinon, l'import par fichier (export EDT en .csv ou .xlsx) reste disponible.</p>
          </div>
          <div class="fen-actions">
            <button type="button" class="btn btn-secondary" data-pont="fermer">Fermer</button>
            <button type="button" class="btn btn-primary" data-pont="reessayer">Réessayer</button>
          </div>`;
        box.querySelector('[data-pont="fermer"]').addEventListener('click', fermer);
        box.querySelector('[data-pont="reessayer"]').addEventListener('click', relancer);
        box.querySelector('[data-pont="reessayer"]').focus();
    }

    function ecranFormulaire(box, fermer, contexte, atelier) {
        const epreuves = contexte === 'oral' ? [] : datesEpreuves();
        const oral = contexte === 'planning' ? '' : (atelier?.date || dateOral());
        const per = P.periode(epreuves, oral);
        const classes = atelier?.classes || classesCandidats();
        box.innerHTML = `
          <h2 class="fen-titre" id="pont-titre">Récupérer depuis PRONOTE</h2>
          <div class="fen-texte">
            <p>Emplois du temps de toutes les classes, lus dans l'Espace Direction (lecture seule) pour :</p>
            <ul class="pont-dates">
              ${epreuves.length ? `<li>🟢🔴 surveillances : ${epreuves.map(d => e(dateFR(d))).join(', ')}</li>` : (contexte !== 'oral' ? '<li class="pont-alerte">Aucune date d\'épreuve configurée (onglet Épreuves).</li>' : '')}
              ${oral ? `<li>${atelier ? "Session active" : "🎤 oral « un jury par classe »"} : ${e(dateFR(oral))}</li>` : (contexte !== 'planning' ? '<li class="pont-alerte">Date de l\'oral non renseignée (Configuration de l\'oral).</li>' : '')}
            </ul>
          </div>
          <form class="pont-form" autocomplete="on" novalidate>
            <label>Code UAI de l'établissement
              <input type="text" name="uai" value="${e(String((DB.config || {}).rne || '').trim().toUpperCase())}" placeholder="ex. 0860016A" maxlength="8" autocapitalize="characters" spellcheck="false">
            </label>
            <label>Classes qui composent (libérées)
              <input type="text" name="liberees" value="${e(classes.join(', '))}" placeholder="vide = toutes les 3e de PRONOTE">
            </label>
            <label>Identifiant PRONOTE (Espace Direction)
              <input type="text" name="identifiant" autocomplete="username" required spellcheck="false" autocapitalize="off">
            </label>
            <label>Mot de passe
              <input type="password" name="motDePasse" autocomplete="current-password" required>
            </label>
            <label>Code PIN <small>(si PRONOTE le demande)</small>
              <input type="password" name="pin" inputmode="numeric" autocomplete="off" maxlength="8">
            </label>
            <label class="pont-demo"><input type="checkbox" name="demo"> Essai sur le serveur de démonstration d'Index</label>
            <p class="pont-note">Rien n'est enregistré : identifiant, mot de passe et PIN servent à cette récupération puis sont effacés. L'appareil n'est pas enregistré dans PRONOTE.</p>
            <p class="pont-etat" role="status" aria-live="polite"></p>
            <div class="fen-actions">
              <button type="button" class="btn btn-secondary" data-pont="fermer">Annuler</button>
              <button type="submit" class="btn btn-primary" ${per ? '' : 'disabled'}>Récupérer</button>
            </div>
          </form>`;
        const form = box.querySelector('form');
        const etat = box.querySelector('.pont-etat');
        box.querySelector('[data-pont="fermer"]').addEventListener('click', fermer);
        form.querySelector('[name="identifiant"]').focus();

        form.addEventListener('submit', async ev => {
            ev.preventDefault();
            const f = form.elements;
            if (!f.identifiant.value.trim() || !f.motDePasse.value) { etat.textContent = 'Identifiant et mot de passe sont nécessaires.'; return; }
            const uai = f.uai.value.trim().toUpperCase();
            if (!f.demo.checked && !UAI_RE.test(uai)) { etat.className = 'pont-etat pont-alerte'; etat.textContent = 'Code UAI invalide : 7 chiffres et une lettre (ex. 0860016A).'; f.uai.focus(); return; }
            const bouton = form.querySelector('[type="submit"]');
            bouton.disabled = true;
            etat.className = 'pont-etat';
            etat.textContent = 'Connexion à PRONOTE et lecture des emplois du temps… (une vingtaine de secondes)';
            const corps = { uai, identifiant: f.identifiant.value.trim(), motDePasse: f.motDePasse.value, pin: f.pin.value.trim(), du: per.du, au: per.au, demo: f.demo.checked };
            let rep, json;
            try {
                rep = await fetch(P.RELAIS + '/cours', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Pont-Pronote': '1' }, body: JSON.stringify(corps), cache: 'no-store' });
                json = await rep.json();
            } catch (err) {
                json = { erreur: 'Le relais Pont PRONOTE ne répond plus. Vérifiez qu\'il est installé, puis réessayez.' };
                rep = { ok: false };
            } finally {
                corps.motDePasse = ''; corps.pin = '';
            }
            if (!rep.ok) {
                bouton.disabled = false;
                etat.className = 'pont-etat pont-alerte';
                etat.textContent = json.erreur || 'Récupération impossible.';
                if (json.besoinPIN) { f.pin.value = ''; f.pin.focus(); } else if (rep.status === 401) { f.motDePasse.value = ''; f.pin.value = ''; f.motDePasse.focus(); }
                return;
            }
            f.motDePasse.value = ''; f.pin.value = '';
            if (atelier) {
                if (!box.open) return;
                const liste = f.liberees.value.split(/[,;]+/).map(x => x.trim()).filter(Boolean);
                const liberees = liste.length ? liste : P.classesLiberees([], json.classes);
                const rows = P.construireLignes(json.cours || [], { epreuves: [], oral, liberees }).oral;
                f.identifiant.value = '';
                fermer();
                atelier.preview(rows, json.demo ? 'PRONOTE démo' : 'PRONOTE');
                return;
            }
            if (!json.demo && DB.config && !DB.config.rne) DB.config.rne = uai; // mémorisé pour la prochaine fois (donnée publique)
            appliquer(json, { epreuves, oral, liberees: f.liberees.value }, box, fermer);
        });
    }

    function appliquer(json, p, box, fermer) {
        const saisies = String(p.liberees || '').split(/[,;]+/).map(s => s.trim()).filter(Boolean);
        const liberees = saisies.length ? saisies : P.classesLiberees([], json.classes);
        const l = P.construireLignes(json.cours || [], { epreuves: p.epreuves, oral: p.oral, liberees });
        const faits = [];

        if (p.epreuves.length) {
            if (!DB.edt) DB.edt = {};
            processEdtData(l.annules, 'edt_cancelled');
            processEdtData(l.maintenus, 'edt_maintained');
            faits.push(`🟢 <b>${l.annules.length}</b> cours annulés (surveillances dues)`, `🔴 <b>${l.maintenus.length}</b> cours maintenus`);
        }
        if (p.oral && window.OralJuryPP && typeof jppConfig === 'function') {
            const { cours, rapport } = OralJuryPP.lireCoursDuJour(l.oral, { dateOral: p.oral });
            const c = jppConfig();
            c.cours = cours;
            c.import = { fichier: `PRONOTE (direct)${json.demo ? ' — démo' : ''}`, le: new Date().toISOString(), ...rapport };
            if (typeof jppRecalculerRepartition === 'function') jppRecalculerRepartition();
            if (typeof jppEnregistrer === 'function') jppEnregistrer();
            faits.push(`🎤 <b>${cours.length}</b> cours du jour de l'oral`);
        }
        if (typeof autoSave === 'function') autoSave();

        const ec = l.compte;
        box.innerHTML = `
          <h2 class="fen-titre" id="pont-titre">Emplois du temps récupérés</h2>
          <div class="fen-texte">
            <p>${e(json.etablissement || 'PRONOTE')} · ${e(new Date(json.recupereLe).toLocaleString('fr-FR'))}</p>
            <ul>${faits.map(x => `<li>${x}</li>`).join('')}</ul>
            <p>Classes libérées : ${e(liberees.join(', ') || 'aucune')}</p>
            <p class="pont-note">Écartés : ${ec.ignoresExamen} cours dont la matière ressemble à l'examen lui-même, ${ec.profAbsent} avec professeur absent, ${ec.annulesAutres} cours annulés d'autres classes (professeur libre), ${ec.doublons} doublons de groupes.</p>
            <p>À vérifier : les statuts 🟢 / 🔴 / ⚪ des professeurs dans le planning. Un professeur sans statut = nom différent entre PRONOTE et la liste des professeurs.</p>
          </div>
          <div class="fen-actions"><button type="button" class="btn btn-primary" data-pont="fermer">Fermer</button></div>`;
        const b = box.querySelector('[data-pont="fermer"]');
        b.addEventListener('click', () => { fermer(); if (p.oral && typeof renderOralJuryClasse === 'function') renderOralJuryClasse(); });
        b.focus();
        if (typeof showToast === 'function') showToast('Emplois du temps PRONOTE importés.', 'success');
    }

    async function ouvrirPontPronote(contexte, atelier) {
        const { box, fermer } = fenetre(atelier?.parent);
        const attente = '<h2 class="fen-titre" id="pont-titre">Récupérer depuis PRONOTE</h2><p class="fen-texte" role="status">Recherche du relais Pont PRONOTE sur cet ordinateur…<br><br>Si le navigateur demande l\'autorisation d\'accéder aux <b>appareils du réseau local</b> (ou aux applications de cet appareil), cliquez sur <b>Autoriser</b> : c\'est le relais.</p>';
        const lancer = async () => {
            box.innerHTML = attente;
            const r = await relaisDisponible();
            if (!box.isConnected) return;
            if (r.ok) ecranFormulaire(box, fermer, contexte, atelier);
            else ecranRelaisAbsent(box, fermer, lancer, r.raison);
        };
        lancer();
    }
    window.ouvrirPontPronote = ouvrirPontPronote;

    // Boutons « Récupérer depuis PRONOTE » (planning et oral), y compris ceux affichés après coup.
    document.addEventListener('click', ev => {
        const b = ev.target.closest && ev.target.closest('[data-pont-pronote]');
        if (b) { ev.preventDefault(); ouvrirPontPronote(b.getAttribute('data-pont-pronote')); }
    });
})();
