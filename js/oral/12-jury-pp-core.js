// === MODULE: oral / jury par classe (cœur, sans interface) ===
// Organisation de l'oral du DNB blanc « un jury par classe » :
//   - le professeur principal (PP) préside le jury de sa classe toute la journée ;
//   - le second membre change d'heure en heure : c'est le professeur qui aurait eu
//     la classe à cette heure d'après l'emploi du temps (son cours est libéré par l'oral) ;
//   - quand personne n'est désigné (pas de cours, cours du PP lui-même, professeur
//     qui préside déjà un autre jury…), l'heure est « à pourvoir » et l'on propose
//     des professeurs libres.
// Ce fichier ne touche ni au DOM ni à DB : il est testé dans tests/oral_jury_pp.test.js.
(function (racine) {
    'use strict';

    // ---------- Normalisation ----------
    const sansAccents = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '');

    // « 3ème A », « 3e A », « 3°A », « 3EME-A » → « 3A »
    function normaliserClasse(c) {
        let s = sansAccents(c).toUpperCase().replace(/[°º]/g, '').replace(/\s+/g, '');
        s = s.replace(/^(\d)(?:EME|IEME|E)(?=[A-Z0-9])/, '$1');
        return s.replace(/-/g, '');
    }

    // Le champ « classe » d'un cours vise-t-il cette classe ? Gère « 3A, 3B », « 3A_ESP », « [3A] ».
    function classeCorrespond(texteEdt, classe) {
        const cible = normaliserClasse(classe);
        if (!cible) return false;
        return String(texteEdt || '').split(/[,;+/|]/).some(morceau => {
            const n = normaliserClasse(morceau.replace(/[[\]()]/g, ' ').trim());
            if (!n) return false;
            if (n === cible) return true;
            // « 3A_ESP », « 3A.GR1 » : la classe suivie d'un séparateur de groupe
            return n.startsWith(cible) && /^[_.]/.test(n.slice(cible.length));
        });
    }

    const CIVILITES = new Set(['M', 'MR', 'MME', 'MLLE', 'MELLE', 'MM', 'DR', 'PR']);
    function jetons(nom) {
        return sansAccents(nom).toUpperCase().replace(/[^A-Z\s'-]/g, ' ').replace(/[-']/g, ' ')
            .split(/\s+/).filter(t => t && !CIVILITES.has(t));
    }

    // Un nom d'emploi du temps (« Mme DUPONT M. ») correspond-il à ce professeur ?
    function nomCorrespond(nomEdt, prof) {
        if (!prof) return false;
        const t = jetons(nomEdt);
        const noms = jetons(prof.nom);
        if (!noms.length || !noms.every(n => t.includes(n))) return false;
        const prenom = jetons(prof.prenom)[0];
        const initiales = t.filter(x => x.length === 1);
        if (prenom && initiales.length) return initiales.includes(prenom[0]);
        const prenomsEdt = t.filter(x => x.length > 1 && !noms.includes(x));
        if (prenom && prenomsEdt.length) return prenomsEdt.includes(prenom);
        return true;
    }

    const minutesEnHeure = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    const heureEnMinutes = h => {
        const r = String(h || '').match(/(\d{1,2})\s*[h:]\s*(\d{0,2})/i);
        return r ? parseInt(r[1], 10) * 60 + (parseInt(r[2], 10) || 0) : null;
    };

    // ---------- Lecture des cours du jour de l'oral ----------
    function trouverColonne(entetes, inclus, exclus = []) {
        for (const mot of inclus) {
            const k = entetes.find(e => {
                const n = sansAccents(e).toLowerCase();
                return n.includes(mot) && !exclus.some(x => n.includes(x));
            });
            if (k) return k;
        }
        return null;
    }

    function lireMoment(val) {
        // Renvoie { jour, mois, minutes } (chaque champ peut manquer)
        if (val == null || val === '') return {};
        if (val instanceof Date) return { jour: val.getDate(), mois: val.getMonth() + 1, minutes: val.getHours() * 60 + val.getMinutes() };
        if (typeof val === 'number') {
            const r = {};
            if (val >= 1) {
                const d = new Date(Math.round((Math.floor(val) - 25569) * 864e5));
                r.jour = d.getUTCDate(); r.mois = d.getUTCMonth() + 1;
            }
            const frac = val - Math.floor(val);
            if (frac > 0) r.minutes = Math.round(frac * 1440);
            return r;
        }
        const s = String(val).toLowerCase();
        const r = {};
        const d = s.match(/(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?/);
        if (d) { r.jour = parseInt(d[1], 10); r.mois = parseInt(d[2], 10); }
        const resteHeure = d ? s.replace(d[0], ' ') : s;
        const h = resteHeure.match(/(\d{1,2})\s*[h:]\s*(\d{0,2})/);
        if (h) r.minutes = parseInt(h[1], 10) * 60 + (parseInt(h[2], 10) || 0);
        return r;
    }

    function lireDuree(val) {
        if (val == null || val === '') return null;
        if (typeof val === 'number') return val < 1 ? Math.round(val * 1440) : (val <= 10 ? Math.round(val * 60) : Math.round(val));
        const s = String(val).toLowerCase().replace(/\s/g, '');
        const h = s.match(/^(\d+)h(\d{0,2})/);
        if (h) return parseInt(h[1], 10) * 60 + (parseInt(h[2], 10) || 0);
        const n = parseFloat(s.replace(',', '.'));
        if (isNaN(n)) return null;
        return n <= 10 ? Math.round(n * 60) : Math.round(n);
    }

    /**
     * Lit les lignes d'un export de cours EDT / Pronote.
     * Colonnes reconnues : professeur, classe, jour/date, heure de début, durée ou heure de fin, matière.
     * @param {Object[]} lignes  résultat de XLSX.utils.sheet_to_json
     * @param {Object}   options { dateOral: 'AAAA-MM-JJ' } — les cours d'un autre jour sont écartés
     */
    function lireCoursDuJour(lignes, options = {}) {
        const rapport = { lignes: (lignes || []).length, retenus: 0, autreJour: 0, illisibles: 0, colonnes: {} };
        const cours = [];
        if (!lignes || !lignes.length) return { cours, rapport };
        const entetes = Object.keys(lignes.reduce((acc, l) => Object.assign(acc, l), {}));
        const kProf = trouverColonne(entetes, ['professeur', 'enseignant', 'prof', 'personnel']);
        const kClasse = trouverColonne(entetes, ['classe', 'division', 'groupe', 'public']);
        const kFin = trouverColonne(entetes, ['heure fin', 'heure de fin', 'fin', 'end'], ['debut']);
        const kDebut = trouverColonne(entetes, ['heure debut', 'heure de debut', 'debut', 'heure', 'start', 'horaire'], ['fin']);
        const kJour = trouverColonne(entetes, ['date', 'jour'], kDebut ? [sansAccents(kDebut).toLowerCase()] : []);
        const kDuree = trouverColonne(entetes, ['duree', 'duration']);
        const kMatiere = trouverColonne(entetes, ['matiere', 'discipline', 'enseignement']);
        const kStatut = trouverColonne(entetes, ['statut', 'etat']);
        Object.assign(rapport.colonnes, { professeur: kProf, classe: kClasse, jour: kJour, debut: kDebut, fin: kFin, duree: kDuree, matiere: kMatiere });
        if (!kProf || !kClasse || !(kDebut || kJour)) return { cours, rapport };

        let cible = null;
        if (options.dateOral) {
            const m = String(options.dateOral).match(/(\d{4})-(\d{2})-(\d{2})/);
            if (m) cible = { jour: parseInt(m[3], 10), mois: parseInt(m[2], 10) };
        }

        lignes.forEach(l => {
            const prof = String(l[kProf] || '').trim();
            const classe = String(l[kClasse] || '').trim();
            if (!prof || !classe) { rapport.illisibles++; return; }
            const a = lireMoment(kJour ? l[kJour] : null);
            const b = lireMoment(kDebut ? l[kDebut] : null);
            const jour = b.jour ?? a.jour, mois = b.mois ?? a.mois;
            const debut = b.minutes ?? a.minutes;
            if (debut == null) { rapport.illisibles++; return; }
            if (cible && jour != null && mois != null && (jour !== cible.jour || mois !== cible.mois)) { rapport.autreJour++; return; }
            let fin = null;
            if (kFin) fin = lireMoment(l[kFin]).minutes ?? heureEnMinutes(l[kFin]);
            if (fin == null || fin <= debut) {
                const d = kDuree ? lireDuree(l[kDuree]) : null;
                fin = debut + (d || 60);
            }
            prof.split(/[;,]/).map(p => p.trim()).filter(p => /[A-Za-zÀ-ÿ]{2}/.test(p)).forEach(p => {
                const x = { prof: p, classe, debut, fin, matiere: kMatiere ? String(l[kMatiere] || '').trim() : '' };
                if (kStatut && /annul/i.test(String(l[kStatut] || ''))) x.annule = true;
                cours.push(x);
            });
            rapport.retenus++;
        });
        cours.sort((x, y) => x.debut - y.debut || x.classe.localeCompare(y.classe));
        return { cours, rapport };
    }

    // ---------- Rotation des seconds membres ----------
    const chevauche = (a1, a2, b1, b2) => a1 < b2 && b1 < a2;

    // Retrouve le professeur de la base derrière un nom d'emploi du temps.
    function identifier(nomEdt, profs) {
        const p = (profs || []).find(x => nomCorrespond(nomEdt, x));
        return p ? { id: p.id, nom: libelleProf(p), connu: true } : { id: null, nom: nomEdt, connu: false };
    }
    function libelleProf(p) {
        if (!p) return '';
        return [p.civ, String(p.nom || '').toUpperCase(), p.prenom].filter(Boolean).join(' ').trim();
    }

    /**
     * Découpe la journée d'une classe en tranches : chaque cours de la classe, et les trous entre eux.
     * Les tranches entièrement comprises dans une pause sont marquées « pause », même si la classe a cours.
     */
    function tranchesClasse(cours, classe, debutJour, finJour, pauses = []) {
        const propres = cours.filter(c => !c.annule && classeCorrespond(c.classe, classe))
            .map(c => ({ ...c, debut: Math.max(c.debut, debutJour), fin: Math.min(c.fin, finJour) }))
            .filter(c => c.fin > c.debut);
        // Bornes : début de journée, débuts et fins de cours, fin de journée
        const bornes = new Set([debutJour, finJour]);
        propres.forEach(c => { bornes.add(c.debut); bornes.add(c.fin); });
        pauses.forEach(p => [p.debut, p.fin].forEach(m => { if (m > debutJour && m < finJour) bornes.add(m); }));
        const liste = [...bornes].sort((a, b) => a - b);
        const tranches = [];
        for (let i = 0; i < liste.length - 1; i++) {
            const d = liste[i], f = liste[i + 1];
            const ici = propres.filter(c => chevauche(c.debut, c.fin, d, f));
            const enPause = pauses.some(p => d >= p.debut && f <= p.fin);
            // Une tranche comprise dans une pause de l'oral est une pause, même si la classe a cours
            // (chorale ou activité du midi) : aucun passage, donc aucun second membre.
            tranches.push({ debut: d, fin: f, cours: ici, pause: enPause });
        }
        // Fusionne les trous voisins et les cours identiques coupés par une borne d'une autre classe
        const fusion = [];
        tranches.forEach(t => {
            const prec = fusion[fusion.length - 1];
            const cle = x => x.pause + '|' + x.cours.map(c => c.prof + '/' + c.matiere).sort().join(';');
            if (prec && prec.fin === t.debut && cle(prec) === cle(t)) prec.fin = t.fin;
            else fusion.push({ ...t });
        });
        // Intercours (trou de moins de INTERCOURS minutes) : rattaché au cours qui précède,
        // sinon au cours qui suit ; le professeur qui sort termine le passage en cours.
        for (let i = 0; i < fusion.length; i++) {
            const t = fusion[i];
            if (t.cours.length || t.pause || t.fin - t.debut >= INTERCOURS) continue;
            const prec = fusion[i - 1], suiv = fusion[i + 1];
            if (prec && prec.cours.length && prec.fin === t.debut) { prec.fin = t.fin; fusion.splice(i--, 1); }
            else if (suiv && suiv.cours.length && suiv.debut === t.fin) { suiv.debut = t.debut; fusion.splice(i--, 1); }
        }
        return fusion;
    }
    const INTERCOURS = 15;

    // Désignation à la main pour une tranche : celle posée sur son début, sinon une désignation
    // posée dans ses 15 premières minutes (tranche élargie par un intercours ou un nouvel import).
    function choixPour(choix, classe, t) {
        const exacte = choix[`${classe}|${minutesEnHeure(t.debut)}`];
        if (exacte) return exacte;
        const cle = Object.keys(choix).find(k => {
            const [c, h] = k.split('|');
            const m = heureEnMinutes(h);
            return c === classe && m != null && m > t.debut && m < Math.min(t.fin, t.debut + INTERCOURS);
        });
        return cle ? choix[cle] : null;
    }

    /**
     * Calcule la rotation de tous les jurys.
     * @param {Object} p
     *   classes : [{ classe, pp: {id, nom, prenom, civ} }]
     *   cours   : résultat de lireCoursDuJour
     *   profs   : professeurs de la base (DB.teachers)
     *   debut, fin : journée de l'oral en minutes ; pauses : [{debut, fin}]
     *   choix   : { 'classe|debut': { id, nom } } — désignations à la main (prioritaires)
     *   passages: { classe: [minutes de début] } — facultatif : une fois la répartition faite,
     *             une heure sans aucun passage n'a pas besoin de second membre…
     *   restants: { classe: nombre de candidats non placés } — …sauf si des candidats attendent
     *             encore une place, ou si l'heure est un trou avant le dernier passage du jury
     *   occupes : [{ id, nom, debut, fin, motif }] — professeurs déjà pris (jury complémentaire…)
     * @returns {{ jurys: Object<string, Object[]>, alertes: string[], aPourvoir: number }}
     */
    function calculerRotation(p) {
        const profs = p.profs || [];
        const classes = p.classes || [];
        const choix = p.choix || {};
        const pps = classes.filter(c => c.pp).map(c => ({ classe: c.classe, pp: c.pp }));
        const estPP = nomOuProf => pps.find(x => (nomOuProf.id != null && String(x.pp.id) === String(nomOuProf.id)) || nomCorrespond(nomOuProf.nom || nomOuProf, x.pp));
        const jurys = {};
        const alertes = [];
        let aPourvoir = 0;
        const occupation = (prof, debut, fin) => (p.occupes || []).find(o => chevauche(o.debut, o.fin, debut, fin) &&
            ((o.id != null && prof.id != null) ? String(o.id) === String(prof.id) : nomCorrespond(prof.nom, o) || o.nom === prof.nom));

        classes.forEach(({ classe, pp }) => {
            const tranches = tranchesClasse(p.cours || [], classe, p.debut, p.fin, p.pauses || []);
            jurys[classe] = tranches.map(t => {
                const r = { debut: t.debut, fin: t.fin, pause: t.pause, cours: t.cours.map(c => ({ prof: c.prof, matiere: c.matiere })), candidats: [], membre: null, source: null, motif: '' };
                if (t.pause) return r;
                // Candidats issus de l'emploi du temps, hors PP de la classe et hors présidents d'autres jurys
                t.cours.forEach(c => {
                    const id = identifier(c.prof, profs);
                    if (pp && (nomCorrespond(c.prof, pp) || (id.id != null && String(id.id) === String(pp.id)))) { r.motif = r.motif || 'Le professeur principal a cours avec la classe'; return; }
                    const autre = estPP(id.id != null ? id : c.prof);
                    if (autre && autre.classe !== classe) { r.motif = `${id.nom} préside le jury de ${autre.classe}`; return; }
                    const pris = occupation(id, t.debut, t.fin);
                    if (pris) { r.motif = pris.motif || `${id.nom} siège dans un autre jury`; return; }
                    if (!r.candidats.some(x => x.nom === id.nom)) r.candidats.push({ ...id, matiere: c.matiere });
                });
                const designe = choixPour(choix, classe, t);
                if (designe) {
                    r.membre = designe; r.source = 'choix';
                    // Désigné à la main, mais c'est un professeur qui a la classe à cette heure : conforme à l'emploi du temps.
                    r.duCours = r.candidats.some(x => (x.id != null && designe.id != null) ? String(x.id) === String(designe.id) : x.nom === designe.nom);
                }
                else if (r.candidats.length) {
                    r.membre = { id: r.candidats[0].id, nom: r.candidats[0].nom };
                    r.source = 'edt';
                    if (r.candidats.length > 1) r.motif = `${r.candidats.length} professeurs ont la classe (groupes) : ${r.candidats.map(x => x.nom).join(', ')}`;
                } else if (!r.motif) r.motif = 'La classe n\'a pas cours à cette heure';
                return r;
            });
        });

        // Un professeur ne peut pas siéger dans deux jurys en même temps.
        const occupations = [];
        Object.entries(jurys).forEach(([classe, tr]) => tr.forEach(t => { if (t.membre) occupations.push({ classe, t }); }));
        occupations.forEach((a, i) => occupations.slice(i + 1).forEach(b => {
            if (!a.t.membre || !b.t.membre) return; // déjà libérée par un conflit précédent
            const meme = (a.t.membre.id != null && b.t.membre.id != null) ? String(a.t.membre.id) === String(b.t.membre.id) : a.t.membre.nom === b.t.membre.nom;
            if (meme && chevauche(a.t.debut, a.t.fin, b.t.debut, b.t.fin)) {
                // On garde la désignation à la main, sinon la première ; l'autre heure redevient à pourvoir.
                const perdant = (b.t.source === 'choix' && a.t.source !== 'choix') ? a : b;
                alertes.push(`${perdant.t.membre.nom} est déjà second membre d'un autre jury de ${minutesEnHeure(Math.max(a.t.debut, b.t.debut))} à ${minutesEnHeure(Math.min(a.t.fin, b.t.fin))} : heure de ${perdant.classe} à pourvoir.`);
                perdant.t.motif = `${perdant.t.membre.nom} siège déjà dans un autre jury`;
                perdant.t.membre = null; perdant.t.source = null;
            }
        }));

        if (p.passages) {
            Object.entries(jurys).forEach(([classe, tr]) => tr.forEach(t => {
                const debuts = p.passages[classe] || [];
                const dernier = debuts.length ? Math.max(...debuts) : -1;
                const attendent = ((p.restants || {})[classe] || 0) > 0;
                t.passages = debuts.filter(m => m >= t.debut && m < t.fin).length;
                // Une heure sans membre reste à pourvoir si des candidats attendent ou si elle coupe la journée du jury.
                t.sansPassage = !t.pause && t.passages === 0 && (!!t.membre || (!attendent && t.debut > dernier));
            }));
        }
        Object.entries(jurys).forEach(([classe, tr]) => tr.forEach(t => {
            if (!t.pause && !t.sansPassage && !t.membre) {
                aPourvoir++;
                alertes.push(`${classe}, ${minutesEnHeure(t.debut)}–${minutesEnHeure(t.fin)} : à pourvoir — ${t.motif}.`);
            }
        }));
        return { jurys, alertes, aPourvoir };
    }

    /**
     * Professeurs disponibles pour siéger de debut à fin.
     * « libéré » : son cours à cette heure était avec une classe à l'oral (prioritaire) ;
     * « libre »  : aucun cours à cette heure (heures supplémentaires).
     * Sont exclus : les présidents de jury, ceux qui ont cours avec une autre classe,
     * ceux qui siègent déjà comme second membre.
     */
    function profsDisponibles({ profs, cours, classesOral, rotation, pps, debut, fin, occupes }) {
        const res = [];
        (profs || []).forEach(p => {
            if ((pps || []).some(x => x && String(x.id) === String(p.id))) return;
            if ((occupes || []).some(o => o.id != null && String(o.id) === String(p.id) && chevauche(o.debut, o.fin, debut, fin))) return;
            const sesCours = (cours || []).filter(c => !c.annule && chevauche(c.debut, c.fin, debut, fin) && nomCorrespond(c.prof, p));
            const avecAutreClasse = sesCours.some(c => !(classesOral || []).some(cl => classeCorrespond(c.classe, cl)));
            if (avecAutreClasse) return;
            const siege = rotation && Object.values(rotation.jurys || {}).some(tr => tr.some(t => t.membre && chevauche(t.debut, t.fin, debut, fin) &&
                ((t.membre.id != null && String(t.membre.id) === String(p.id)) || (t.membre.id == null && nomCorrespond(t.membre.nom, p)))));
            if (siege) return;
            res.push({ id: p.id, nom: libelleProf(p), statut: sesCours.length ? 'libere' : 'libre' });
        });
        return res.sort((a, b) => (a.statut === b.statut ? a.nom.localeCompare(b.nom) : a.statut === 'libere' ? -1 : 1));
    }

    /**
     * Situation de chaque professeur sur une heure du jury, pour le choix du second membre :
     *   'libere'  : cours avec une classe à l'oral (libéré)
     *   'entre'   : trou entre deux cours
     *   'trou'    : libre, présent dans la journée (avant son premier ou après son dernier cours)
     *   'absent'  : aucun cours ce jour-là
     *   'cours'   : cours avec une autre classe
     *   'pris'    : président, second membre ailleurs ou jury complémentaire sur cette heure
     * Les cours annulés n'occupent personne. @returns [{ id, nom, statut, detail }]
     */
    function situationProfs({ profs, cours, classesOral, rotation, presidents, debut, fin, occupes }) {
        const h = m => minutesEnHeure(m).replace(/^0/, '').replace(':', ' h ');
        const estOral = cl => (classesOral || []).some(x => classeCorrespond(cl, x));
        const res = (profs || []).map(p => {
            const base = { id: p.id, nom: libelleProf(p) };
            const pres = (presidents || []).find(x => x.prof && String(x.prof.id) === String(p.id));
            if (pres) return { ...base, statut: 'pris', detail: `président ${pres.classe}` };
            const occ = (occupes || []).find(o => o.id != null && String(o.id) === String(p.id) && chevauche(o.debut, o.fin, debut, fin));
            if (occ) return { ...base, statut: 'pris', detail: 'jury complémentaire' };
            let siege = null;
            Object.entries((rotation && rotation.jurys) || {}).forEach(([cl, tr]) => tr.forEach(t => {
                if (!siege && t.membre && chevauche(t.debut, t.fin, debut, fin) &&
                    ((t.membre.id != null && String(t.membre.id) === String(p.id)) || (t.membre.id == null && nomCorrespond(t.membre.nom, p)))) siege = cl;
            }));
            const sesCours = (cours || []).filter(c => !c.annule && nomCorrespond(c.prof, p)).sort((a, b) => a.debut - b.debut);
            const ici = sesCours.filter(c => chevauche(c.debut, c.fin, debut, fin));
            const autres = ici.filter(c => !estOral(c.classe));
            const cls = l => [...new Set(l.map(c => c.classe))].join(', ');
            if (siege) return { ...base, statut: 'pris', detail: `2e membre ${siege}`, siege };
            if (p.direction) return { ...base, statut: 'direction', detail: 'direction, pas d\'HSE' };
            if (autres.length) return { ...base, statut: 'cours', detail: `cours avec ${cls(autres)}${autres[0].matiere ? ' · ' + autres[0].matiere : ''}` };
            if (ici.length) return { ...base, statut: 'libere', detail: `libéré (${cls(ici)})` };
            if (!sesCours.length) return { ...base, statut: 'absent', detail: 'pas là de la journée' };
            const avant = sesCours.filter(c => c.fin <= debut).pop();
            const apres = sesCours.find(c => c.debut >= fin);
            if (avant && apres) return { ...base, statut: 'entre', detail: `trou entre ${avant.classe} (fin ${h(avant.fin)}) et ${apres.classe} (${h(apres.debut)})` };
            if (avant) return { ...base, statut: 'trou', detail: `trou, dernier cours fini à ${h(avant.fin)} (${avant.classe})` };
            return { ...base, statut: 'trou', detail: `trou, premier cours à ${h(apres.debut)} (${apres.classe})` };
        });
        return res.sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
    }

    // Second membre présent au début d'un passage.
    function membreA(tranches, minutes) {
        const t = (tranches || []).find(x => minutes >= x.debut && minutes < x.fin);
        return t ? t.membre : null;
    }

    // Emploi du temps d'un second membre : [{ classe, debut, fin }]
    function seancesDe(rotation, prof) {
        const out = [];
        Object.entries((rotation && rotation.jurys) || {}).forEach(([classe, tr]) => tr.forEach(t => {
            if (!t.membre) return;
            const meme = t.membre.id != null && prof.id != null ? String(t.membre.id) === String(prof.id) : t.membre.nom === prof.nom;
            if (meme) out.push({ classe, debut: t.debut, fin: t.fin });
        }));
        return out.sort((a, b) => a.debut - b.debut);
    }

    const api = { normaliserClasse, classeCorrespond, nomCorrespond, lireCoursDuJour, tranchesClasse, calculerRotation, profsDisponibles, situationProfs, membreA, seancesDe, libelleProf, minutesEnHeure, heureEnMinutes };
    racine.OralJuryPP = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
