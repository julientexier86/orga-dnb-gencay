// === MODULE: pont PRONOTE (cœur, sans interface) ===
// Transforme les cours renvoyés par le relais local « Pont PRONOTE » (Espace Direction, lecture seule)
// en lignes au format des imports EDT existants :
//   - surveillances : colonnes Date / Durée / Professeur / Classe / Matière (lues par processEdtData)
//   - oral         : colonnes Jour / Heure début / Durée / Professeur / Classe / Matière (lues par OralJuryPP.lireCoursDuJour)
// Ce fichier ne touche ni au DOM ni à DB : il est testé dans tests/pont_pronote.test.js.
(function (racine) {
    'use strict';

    const RELAIS = 'http://127.0.0.1:47800';
    const IGNORER_DEFAUT = /DNB|BREVET|EXAMEN|EPREUVE|ÉPREUVE/i;
    const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
    const deux = n => String(n).padStart(2, '0');
    const cleJour = d => `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;
    const jourTexte = d => `${JOURS[d.getDay()]} ${deux(d.getDate())}/${deux(d.getMonth() + 1)}/${d.getFullYear()}`;
    const heureTexte = d => `${deux(d.getHours())}h${deux(d.getMinutes())}`;
    const dureeTexte = min => `${Math.floor(min / 60)}h${deux(min % 60)}`;

    // « 3ème A », « 3e A », « 3EME-A » → « 3A » (même règle que l'oral par classe)
    function normaliserClasse(c) {
        let s = String(c == null ? '' : c).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[°º]/g, '').replace(/\s+/g, '');
        s = s.replace(/^(\d)(?:EME|IEME|E)(?=[A-Z0-9])/, '$1');
        return s.replace(/-/g, '');
    }

    /** Dates utiles : épreuves écrites (AAAA-MM-JJ, sans doublon, triées) et oral. */
    function periode(epreuves, oral) {
        const toutes = [...new Set([...(epreuves || []), ...(oral ? [oral] : [])].filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort();
        return toutes.length ? { du: toutes[0], au: toutes[toutes.length - 1], jours: toutes } : null;
    }

    /**
     * @param {Object[]} cours  [{ classe, debut, fin, matiere, profs[], annule, statut }] (ISO)
     * @param {{ epreuves: string[], oral?: string, liberees: string[], ignorer?: RegExp }} p
     */
    function construireLignes(cours, p) {
        const libres = new Set((p.liberees || []).map(normaliserClasse));
        const jours = new Set(p.epreuves || []);
        const ignorer = p.ignorer || IGNORER_DEFAUT;
        const r = { annules: [], maintenus: [], oral: [], compte: { ignoresExamen: 0, profAbsent: 0, annulesAutres: 0, sansProf: 0, doublons: 0 }, profs: [] };
        const vus = { annules: new Set(), maintenus: new Set(), oral: new Set() };
        const profs = new Set();

        (cours || []).forEach(c => {
            const d = new Date(c.debut), f = new Date(c.fin);
            if (isNaN(d) || isNaN(f)) return;
            const jour = cleJour(d);
            const pourEpreuve = jours.has(jour), pourOral = p.oral === jour;
            if (!pourEpreuve && !pourOral) return;
            if (ignorer.test(c.matiere || '')) { r.compte.ignoresExamen++; return; }
            if (/absen/i.test(c.statut || '')) { r.compte.profAbsent++; return; }
            const adultes = (c.profs || []).map(x => String(x).trim()).filter(Boolean);
            if (!adultes.length) { r.compte.sansProf++; return; }
            const liberee = libres.has(normaliserClasse(c.classe));
            const duree = Math.max(1, Math.round((f - d) / 60000));

            adultes.forEach(prof => {
                profs.add(prof);
                const base = { Professeur: prof, Classe: c.classe, 'Matière': c.matiere || '' };
                if (pourEpreuve) {
                    // Classe libérée : surveillance « due », même si PRONOTE a déjà annulé le cours (à cause de l'examen).
                    // Autre classe : cours maintenu, sauf annulé (le professeur est alors libre).
                    const cible = liberee ? 'annules' : (c.annule ? null : 'maintenus');
                    if (cible === null) r.compte.annulesAutres++;
                    else {
                        const k = `${prof}|${c.debut}|${c.fin}`;
                        if (vus[cible].has(k)) r.compte.doublons++;
                        else { vus[cible].add(k); r[cible].push({ Date: `${jourTexte(d)} ${heureTexte(d)}`, 'Durée': dureeTexte(duree), ...base }); }
                    }
                }
                if (pourOral) {
                    // Cours d'une autre classe annulé (souvent parce que le professeur siège au jury) : gardé
                    // avec le statut « Annulé » — il ne l'occupe pas, mais c'est une heure substituée au bilan.
                    const k = `${prof}|${c.classe}|${c.debut}`;
                    if (!vus.oral.has(k)) { vus.oral.add(k); r.oral.push({ Jour: jourTexte(d), 'Heure début': heureTexte(d), 'Durée': dureeTexte(duree), ...base, Statut: (!liberee && c.annule) ? 'Annulé' : '' }); }
                }
            });
        });
        r.profs = [...profs].sort((a, b) => a.localeCompare(b, 'fr'));
        return r;
    }

    /** Classes libérées proposées : celles des candidats, sinon les 3e de PRONOTE. */
    function classesLiberees(classesCandidats, classesPronote) {
        const cand = [...new Set((classesCandidats || []).map(c => String(c || '').trim()).filter(Boolean))];
        if (cand.length) {
            const parNorme = new Map((classesPronote || []).map(c => [normaliserClasse(c), c]));
            return cand.map(c => parNorme.get(normaliserClasse(c)) || c).sort();
        }
        return (classesPronote || []).filter(c => normaliserClasse(c).startsWith('3')).sort();
    }

    const api = { RELAIS, IGNORER_DEFAUT, normaliserClasse, periode, construireLignes, classesLiberees };
    racine.PontPronote = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
