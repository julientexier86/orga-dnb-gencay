// === MODULE: oral / rationalisation des jurys par classe (cœur, sans interface) ===
// À partir de la rotation calculée (OralJuryPP.calculerRotation) :
//   1. repère les chevauchements : un professeur attendu dans deux jurys en même temps, y compris
//      quand le passage commencé juste avant la fin de son heure déborde sur l'heure suivante
//      ailleurs (« presque à deux endroits en même temps ») ;
//   2. propose une rotation plus simple : échanges de seconds membres entre jurys à la même heure
//      pour qu'un professeur reste dans la même salle (Y en 3A, 3B puis 3C → Y reste en 3A) ;
//      prolongation d'un professeur déjà dans le jury pour combler une heure à pourvoir ;
//   3. dresse le bilan des professeurs sollicités : cours annulés ce jour-là, temps en jury,
//      temps en jury non compensé par le temps de ses cours annulés (HSE, calcul en volume) et leur coût.
// Ordre de priorité : aucun chevauchement > moins d'heures à pourvoir > moins de changements de
// salle > moins d'heures supplémentaires > moins de professeurs différents.
// Ce fichier ne touche ni au DOM ni à DB : il est testé dans tests/oral_rationalisation.test.js.
(function (racine) {
    'use strict';
    const J = racine.OralJuryPP || (typeof require === 'function' ? require('./12-jury-pp-core.js') : null);
    const TAUX_HSE_DEFAUT = 42.32; // € brut, certifié / PLP classe normale, barème 2025-2026

    const chevauche = (a1, a2, b1, b2) => a1 < b2 && b1 < a2;
    const cleProf = m => (m ? (m.id != null ? 'id:' + m.id : 'nom:' + m.nom) : '');
    const h = m => J.minutesEnHeure(m);

    // Longueur totale d'une liste d'intervalles [debut, fin] (fusionnés).
    function longueur(intervalles) {
        const t = intervalles.filter(x => x[1] > x[0]).sort((a, b) => a[0] - b[0]);
        let total = 0, d = null, f = null;
        t.forEach(([a, b]) => {
            if (d === null || a > f) { if (d !== null) total += f - d; d = a; f = b; } else f = Math.max(f, b);
        });
        return d === null ? total : total + f - d;
    }
    // Partie de [a, b] couverte par les intervalles
    function couvert(a, b, intervalles) {
        return longueur(intervalles.map(([x, y]) => [Math.max(a, x), Math.min(b, y)]).filter(([x, y]) => y > x));
    }

    /**
     * @param {Object} p
     *   rotation       : résultat de calculerRotation
     *   cours          : cours du jour de l'oral (lireCoursDuJour)
     *   classesOral    : classes à l'oral
     *   profs          : DB.teachers
     *   presidents     : [{ classe, prof }] professeurs principaux
     *   complementaires: [{ nom, president, membre, debut, fin }] (prof = objet DB.teachers)
     *   jour           : { debut, fin, pauses: [{debut, fin}] } (minutes)
     *   passages       : { classe: [minutes de début] } (facultatif) ; dureePassage (minutes, facultatif)
     */
    function preparer(p) {
        const profs = p.profs || [];
        const classesOral = p.classesOral || [];
        const ppCles = new Set((p.presidents || []).filter(x => x.prof).map(x => 'id:' + x.prof.id));
        const profDe = cle => {
            if (cle.startsWith('id:')) return profs.find(t => String(t.id) === cle.slice(3)) || null;
            return null;
        };
        const nomDe = (cle, m) => (m && m.nom) || (profDe(cle) ? J.libelleProf(profDe(cle)) : cle.replace(/^(id|nom):/, ''));
        // Cours d'un professeur (par l'objet base si possible, sinon par son nom d'emploi du temps)
        const memo = new Map();
        const coursDe = (cle, nom) => {
            const k = cle + '|' + (nom || '');
            if (!memo.has(k)) {
                const prof = profDe(cle);
                memo.set(k, (p.cours || []).filter(c => (prof ? J.nomCorrespond(c.prof, prof) : c.prof === nom)));
            }
            return memo.get(k);
        };
        const estOral = classe => classesOral.some(cl => J.classeCorrespond(classe, cl));
        const occupationsFixes = cle => (p.complementaires || []).filter(j => [j.president, j.membre].some(x => x && 'id:' + x.id === cle))
            .map(j => [j.debut, j.fin]);

        // Créneaux de second membre (hors pauses et heures sans passage)
        const creneaux = [];
        Object.entries((p.rotation && p.rotation.jurys) || {}).forEach(([classe, tr]) => tr.forEach(t => {
            if (t.pause || t.sansPassage) return;
            creneaux.push({ classe, debut: t.debut, fin: t.fin, membre: t.membre ? { ...t.membre } : null, source: t.source, edt: (t.candidats || []).map(x => cleProf(x)) });
        }));
        creneaux.sort((a, b) => a.debut - b.debut || a.classe.localeCompare(b.classe));

        // Fin réelle d'un créneau : le dernier passage commencé avant la fin se termine avec ce membre.
        const finReelle = c => {
            const debuts = ((p.passages || {})[c.classe] || []).filter(m => m >= c.debut && m < c.fin);
            const d = p.dureePassage || 0;
            return debuts.length && d ? Math.max(c.fin, Math.max(...debuts) + d) : c.fin;
        };
        return { profs, ppCles, profDe, nomDe, coursDe, estOral, occupationsFixes, creneaux, finReelle };
    }

    // Le professeur (clé) peut-il siéger sur ce créneau, compte tenu des autres affectations ?
    function peutSieger(ctx, cle, nom, cr, affect) {
        if (!cle || ctx.ppCles.has(cle)) return false;
        if (ctx.occupationsFixes(cle).some(([a, b]) => chevauche(a, b, cr.debut, cr.fin))) return false;
        if (ctx.coursDe(cle, nom).some(c => !c.annule && !ctx.estOral(c.classe) && chevauche(c.debut, c.fin, cr.debut, cr.fin))) return false;
        return !affect.some(x => x !== cr && x.membre && cleProf(x.membre) === cle && chevauche(x.debut, ctx.finReelle(x), cr.debut, ctx.finReelle(cr)));
    }

    // Chevauchements (y compris débordement du dernier passage) d'un même professeur
    function chevauchements(ctx, affect) {
        const res = [];
        const parProf = {};
        affect.forEach(x => { if (x.membre) (parProf[cleProf(x.membre)] = parProf[cleProf(x.membre)] || []).push(x); });
        Object.entries(parProf).forEach(([cle, liste]) => {
            liste.sort((a, b) => a.debut - b.debut);
            for (let i = 0; i < liste.length; i++) for (let k = i + 1; k < liste.length; k++) {
                const a = liste[i], b = liste[k];
                if (a.classe === b.classe) continue;
                const fa = ctx.finReelle(a), fb = ctx.finReelle(b);
                if (chevauche(a.debut, fa, b.debut, fb)) {
                    const deborde = !chevauche(a.debut, a.fin, b.debut, b.fin);
                    res.push({ prof: ctx.nomDe(cle, a.membre), cle, a, b, minutes: Math.min(fa, fb) - Math.max(a.debut, b.debut), deborde });
                }
            }
        });
        return res;
    }

    // Changements de salle : séances consécutives d'un professeur dans des jurys différents
    function changements(affect) {
        const parProf = {};
        affect.forEach(x => { if (x.membre) (parProf[cleProf(x.membre)] = parProf[cleProf(x.membre)] || []).push(x); });
        let n = 0;
        Object.values(parProf).forEach(l => { l.sort((a, b) => a.debut - b.debut); for (let i = 1; i < l.length; i++) if (l[i].classe !== l[i - 1].classe) n++; });
        return n;
    }

    /** Bilan par professeur sollicité : rôle, temps en jury, cours annulés, HSE. */
    function bilan(p, affect, ctxDonne) {
        const ctx = ctxDonne || preparer(p);
        const jour = p.jour || { debut: 480, fin: 1020, pauses: [] };
        const sansPauses = (a, b) => {
            let morceaux = [[a, b]];
            (jour.pauses || []).forEach(pa => {
                morceaux = morceaux.flatMap(([x, y]) => (pa.fin <= x || pa.debut >= y) ? [[x, y]] : [[x, Math.min(y, pa.debut)], [Math.max(x, pa.fin), y]].filter(([u, v]) => v > u));
            });
            return morceaux;
        };
        const lignes = {};
        const ligne = (cle, nom) => (lignes[cle] = lignes[cle] || { cle, nom, roles: new Set(), seances: [], intervalles: [] });
        (p.presidents || []).forEach(({ classe, prof }) => {
            if (!prof) return;
            const l = ligne('id:' + prof.id, J.libelleProf(prof));
            l.roles.add(`Président ${classe}`);
            l.intervalles.push(...sansPauses(jour.debut, jour.fin));
        });
        (p.complementaires || []).forEach(j => [[j.president, 'Président'], [j.membre, 'Second membre']].forEach(([prof, role]) => {
            if (!prof) return;
            const l = ligne('id:' + prof.id, J.libelleProf(prof));
            l.roles.add(`${role} ${j.nom}`);
            l.intervalles.push(...sansPauses(j.debut, j.fin));
        }));
        (affect || ctx.creneaux).forEach(x => {
            if (!x.membre) return;
            const cle = cleProf(x.membre);
            const l = ligne(cle, ctx.nomDe(cle, x.membre));
            l.roles.add('Second membre');
            l.seances.push({ classe: x.classe, debut: x.debut, fin: x.fin });
            l.intervalles.push(...sansPauses(x.debut, x.fin));
        });
        const taux = typeof p.taux === 'number' && p.taux >= 0 ? p.taux : TAUX_HSE_DEFAUT;
        return Object.values(lignes).map(l => {
            const annules = ctx.coursDe(l.cle, l.nom).filter(c => ctx.estOral(c.classe))
                .sort((a, b) => a.debut - b.debut)
                .map(c => {
                    // La partie d'un cours qui tombe pendant une pause de l'oral n'est pas libérée par l'oral
                    const hors = sansPauses(c.debut, c.fin);
                    const minutes = longueur(hors);
                    return { classe: c.classe, matiere: c.matiere || '', debut: c.debut, fin: c.fin, horsPause: hors, minutesPause: (c.fin - c.debut) - minutes };
                });
            const enJury = longueur(l.intervalles);
            // Cours avec une autre classe que le jury fait sauter (président, jury complémentaire) :
            // heures substituées, déjà dans son service — jamais payées en HSE.
            const substitues = ctx.coursDe(l.cle, l.nom).filter(c => !ctx.estOral(c.classe))
                .map(c => ({ classe: c.classe, matiere: c.matiere || '', debut: c.debut, fin: c.fin, minutes: couvert(c.debut, c.fin, l.intervalles) }))
                .filter(c => c.minutes > 0).sort((a, b) => a.debut - b.debut);
            const substitueTotal = couvert(0, 24 * 60, substitues.map(c => [c.debut, c.fin]).flatMap(([a, b]) => l.intervalles.map(([x, y]) => [Math.max(a, x), Math.min(b, y)])).filter(([x, y]) => y > x));
            // Calcul en volume, comme le bilan des surveillances : le temps libéré par ses cours annulés
            // compense le reste du temps en jury, quelle que soit l'heure ; ce qui dépasse est payé en HSE.
            const libereTotal = longueur(annules.flatMap(c => c.horsPause));
            const aCompenser = Math.max(0, enJury - substitueTotal);
            const couvre = Math.min(aCompenser, libereTotal) + substitueTotal;
            // Personnel de direction : siège dans le cadre de ses fonctions, jamais d'HSE.
            const direction = !!(ctx.profDe(l.cle) || {}).direction;
            const hseMin = direction ? 0 : Math.max(0, aCompenser - libereTotal);
            const nonUtilise = Math.max(0, libereTotal - aCompenser);
            l.seances.sort((a, b) => a.debut - b.debut);
            return {
                nom: l.nom, cle: l.cle, direction, roles: [...l.roles], seances: l.seances,
                minutesJury: enJury, coursAnnules: annules, minutesLiberees: libereTotal,
                coursSubstitues: substitues, minutesSubstituees: substitueTotal,
                minutesCouvertes: couvre, minutesHSE: hseMin, minutesLibereesNonUtilisees: nonUtilise,
                heuresHSE: Math.round(hseMin / 60 * 100) / 100,
                cout: Math.round(hseMin / 60 * taux * 100) / 100
            };
        }).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
    }

    function evaluer(p, ctx, affect, reference) {
        const ch = chevauchements(ctx, affect);
        const b = bilan(p, affect, ctx);
        return {
            chevauchements: ch.length,
            aPourvoir: affect.filter(x => !x.membre).length,
            changements: changements(affect),
            minutesHSE: b.reduce((s, l) => s + l.minutesHSE, 0),
            modifies: reference ? affect.filter((x, i) => cleProf(x.membre) !== cleProf(reference[i].membre)).length : 0,
            professeurs: new Set(affect.filter(x => x.membre).map(x => cleProf(x.membre))).size
        };
    }
    // À qualité égale, on touche le moins de créneaux possible : celui qui commence dans un jury y reste.
    const ORDRE = ['chevauchements', 'aPourvoir', 'changements', 'minutesHSE', 'modifies', 'professeurs'];
    const meilleur = (a, b) => { for (const k of ORDRE) { if (a[k] !== b[k]) return a[k] < b[k]; } return false; };

    /**
     * Rationalise la rotation.
     * @returns {{ avant, apres, chevauchementsInitiaux, operations, choix, affectations, bilanAvant, bilanApres }}
     *   choix : { 'classe|HH:MM': { id, nom } } — désignations à enregistrer (créneaux modifiés seulement)
     */
    function rationaliser(p) {
        const ctx = preparer(p);
        const initial = ctx.creneaux.map(x => ({ ...x, membre: x.membre ? { ...x.membre } : null }));
        let affect = initial.map(x => ({ ...x, membre: x.membre ? { ...x.membre } : null }));
        const chevauchementsInitiaux = chevauchements(ctx, affect);
        const operations = [];
        let score = evaluer(p, ctx, affect, initial);

        // 0. Chevauchements : on libère le créneau le plus tardif (il sera recomblé plus loin si possible)
        chevauchementsInitiaux.forEach(c => {
            const x = c.b;
            const y = affect.find(z => z.classe === x.classe && z.debut === x.debut);
            if (y && y.membre && cleProf(y.membre) === c.cle) {
                operations.push({ type: 'liberation', classe: y.classe, debut: y.debut, fin: y.fin, avant: y.membre.nom, apres: null,
                    raison: c.deborde ? `son dernier passage en ${c.a.classe} (${h(c.a.debut)}–${h(c.a.fin)}) se termine après ${h(c.b.debut)}` : `déjà en ${c.a.classe} à cette heure` });
                y.membre = null;
            }
        });
        score = evaluer(p, ctx, affect, initial);

        for (let tour = 0; tour < 300; tour++) {
            let mieux = null;
            const essayer = (modif, op) => {
                const copie = affect.map(x => ({ ...x, membre: x.membre ? { ...x.membre } : null }));
                if (!modif(copie)) return;
                const s = evaluer(p, ctx, copie, initial);
                if (meilleur(s, mieux ? mieux.s : score)) mieux = { s, copie, op };
            };
            // a) Échanges de seconds membres entre deux jurys aux heures qui se chevauchent
            for (let i = 0; i < affect.length; i++) for (let k = i + 1; k < affect.length; k++) {
                const A = affect[i], B = affect[k];
                if (A.classe === B.classe || !chevauche(A.debut, A.fin, B.debut, B.fin)) continue;
                if (!A.membre && !B.membre) continue;
                if (cleProf(A.membre) === cleProf(B.membre)) continue;
                essayer(c => {
                    const a = c[i], b = c[k];
                    const ma = a.membre, mb = b.membre;
                    a.membre = mb; b.membre = ma;
                    if (a.membre && !peutSieger(ctx, cleProf(a.membre), a.membre.nom, a, c)) return false;
                    if (b.membre && !peutSieger(ctx, cleProf(b.membre), b.membre.nom, b, c)) return false;
                    return true;
                }, { type: 'echange', i, k });
            }
            // b) Heure à pourvoir : prolonger un professeur déjà dans ce jury juste avant ou juste après,
            //    sinon un professeur libéré (sa classe de 3e est à l'oral) — jamais d'office un professeur libre.
            affect.forEach((x, i) => {
                if (x.membre) return;
                const voisins = affect.filter(z => z.classe === x.classe && z.membre && (z.fin === x.debut || z.debut === x.fin)).map(z => z.membre);
                const liberes = ctx.profs.filter(t => ctx.coursDe('id:' + t.id, J.libelleProf(t)).some(c => ctx.estOral(c.classe) && chevauche(c.debut, c.fin, x.debut, x.fin)))
                    .map(t => ({ id: t.id, nom: J.libelleProf(t) }));
                const vus = new Set();
                voisins.concat(liberes).forEach(m => {
                    const cle = cleProf(m);
                    if (vus.has(cle)) return; vus.add(cle);
                    essayer(c => {
                        if (!peutSieger(ctx, cle, m.nom, c[i], c)) return false;
                        c[i].membre = { ...m };
                        return true;
                    }, { type: voisins.includes(m) ? 'prolongation' : 'libere', i, m });
                });
            });
            if (!mieux) break;
            // Journal lisible de l'opération retenue
            if (mieux.op.type === 'echange') {
                const a = affect[mieux.op.i], b = affect[mieux.op.k];
                operations.push({ type: 'echange', classe: a.classe, autreClasse: b.classe, debut: a.debut, fin: a.fin,
                    avant: a.membre ? a.membre.nom : null, apres: b.membre ? b.membre.nom : null });
            } else {
                const a = affect[mieux.op.i];
                operations.push({ type: mieux.op.type, classe: a.classe, debut: a.debut, fin: a.fin, avant: null, apres: mieux.op.m.nom });
            }
            affect = mieux.copie;
            score = mieux.s;
        }

        // Un créneau vidé (chevauchement) qu'on n'a pas pu recombler garde son membre : à arbitrer à la main.
        const aArbitrer = [];
        affect.forEach((x, idx) => {
            if (!x.membre && initial[idx].membre) {
                x.membre = { ...initial[idx].membre };
                aArbitrer.push({ classe: x.classe, debut: x.debut, fin: x.fin, membre: x.membre.nom });
            }
        });
        if (aArbitrer.length) score = evaluer(p, ctx, affect, initial);

        // Désignations à enregistrer : créneaux dont le membre final diffère de la rotation de départ,
        // ou désignés à la main (on les conserve tels quels).
        const choix = {};
        affect.forEach((x, idx) => {
            const dep = initial[idx];
            if (cleProf(x.membre) !== cleProf(dep.membre) || dep.source === 'choix') {
                if (x.membre) choix[`${x.classe}|${h(x.debut)}`] = { id: x.membre.id ?? null, nom: x.membre.nom };
            }
        });
        return {
            avant: evaluer(p, ctx, initial, initial), apres: score,
            chevauchementsInitiaux, chevauchementsRestants: chevauchements(ctx, affect),
            operations: operations.filter(o => !(o.type === 'liberation' && aArbitrer.some(a => a.classe === o.classe && a.debut === o.debut))),
            aArbitrer, choix, affectations: affect,
            bilanAvant: bilan(p, initial, ctx), bilanApres: bilan(p, affect, ctx)
        };
    }

    const api = { TAUX_HSE_DEFAUT, rationaliser, bilan, chevauchements: (p) => { const ctx = preparer(p); return chevauchements(ctx, ctx.creneaux); }, longueur, couvert };
    racine.OralJuryRationalisation = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
