// === MODULE: calculs_dnb ===
// Calculs du DNB regroupés en un seul endroit, sans dépendance à l'interface.
// Utilisés par : notes du DNB blanc, simulation, statistiques (mentions).
// Couverts par tests/calculs.test.js (npm test).
//
// Règles appliquées (session 2026) :
//   - moyenne des épreuves écrites = moyenne simple de Français, Maths,
//     Histoire-géo/EMC et Sciences (moyenne des disciplines scientifiques retenues) ;
//   - moyenne des épreuves = écrits + oral (moyenne simple) ;
//   - note finale = 40 % contrôle continu + 60 % épreuves (si les deux existent) ;
//   - admis à partir de 10 ; AB 12 ; B 14 ; TB 16 ; félicitations 18.

(function (root) {
    'use strict';

    const SCIENCES_PAR_DEFAUT = ['SVT', 'PC', 'TECH'];
    const MENTIONS = [
        { min: 18, label: 'Félicitations du jury', court: 'TB (Félicitations)' },
        { min: 16, label: 'Très Bien', court: 'Très Bien' },
        { min: 14, label: 'Bien', court: 'Bien' },
        { min: 12, label: 'Assez Bien', court: 'Assez Bien' },
        { min: 10, label: 'Admis', court: 'Admis' },
        { min: -Infinity, label: 'Refusé', court: 'Refusé' }
    ];

    /** Nombre valide ou null. Accepte "12,5" (virgule française). */
    function validNum(v) {
        if (v === null || v === undefined || v === '') return null;
        if (typeof v === 'number') return Number.isFinite(v) ? v : null;
        const n = parseFloat(String(v).trim().replace(',', '.'));
        return Number.isFinite(n) ? n : null;
    }

    function moyenne(valeurs) {
        const ok = valeurs.filter(v => v !== null);
        return ok.length ? ok.reduce((a, b) => a + b, 0) / ok.length : null;
    }

    /** Moyenne de sciences : note « sci » directe si fournie, sinon moyenne des disciplines retenues. */
    function moyenneSciences(grades, sciences) {
        if (!grades) return null;
        const direct = validNum(grades.sci);
        if (direct !== null) return direct;
        const actives = Array.isArray(sciences) ? sciences : SCIENCES_PAR_DEFAUT;
        return moyenne([
            actives.includes('SVT') ? validNum(grades.svt) : null,
            actives.includes('PC') ? validNum(grades.pc) : null,
            actives.includes('TECH') ? validNum(grades.tech) : null
        ]);
    }

    /** Note d'Histoire-géo / EMC. En mode séparé : (HG × 1,5 + EMC × 0,5) / 2. */
    function noteHGEMC(grades, separe) {
        if (!grades) return null;
        if (separe) {
            const hg = validNum(grades.hg), emc = validNum(grades.emc);
            if (hg === null && emc === null) return null;
            return ((hg || 0) * 1.5 + (emc || 0) * 0.5) / 2;
        }
        return validNum(grades.hg);
    }

    function mentionDNB(note) {
        const n = validNum(note);
        return MENTIONS.find(m => (n === null ? -Infinity : n) >= m.min) || MENTIONS[MENTIONS.length - 1];
    }

    /**
     * Calcule toutes les moyennes d'un élève.
     * @param {object} grades  notes de l'élève (fr, math, hg, emc, svt, pc, tech, sci, oral, genAvg, finalAvg)
     * @param {object} opts    { sciences: ['SVT','PC','TECH'], hgemcSepare: false, finaleOfficielle: false }
     * @returns {{moySci, moyEcrits, nbEcrits, moyEpreuves, moyGen, finale, aDesNotes, mention}}
     */
    function calculerDNB(grades, opts) {
        opts = opts || {};
        const g = grades || {};
        const moySci = moyenneSciences(g, opts.sciences);
        const ecrits = [validNum(g.fr), validNum(g.math), noteHGEMC(g, opts.hgemcSepare), moySci].filter(v => v !== null);
        const moyEcrits = ecrits.length ? ecrits.reduce((a, b) => a + b, 0) / ecrits.length : null;

        const oral = validNum(g.oral);
        const epreuves = oral !== null ? ecrits.concat([oral]) : ecrits;
        const moyEpreuves = epreuves.length ? epreuves.reduce((a, b) => a + b, 0) / epreuves.length : 0;

        const moyGen = validNum(g.genAvg) || 0;
        let finale = 0;
        const officielle = validNum(g.finalAvg) || 0;
        if (opts.finaleOfficielle && officielle > 0) finale = officielle;
        else if (moyGen > 0 && moyEpreuves > 0) finale = moyGen * 0.4 + moyEpreuves * 0.6;
        else if (moyEpreuves > 0) finale = moyEpreuves;
        else if (moyGen > 0) finale = moyGen;

        const aDesNotes = finale > 0;
        return {
            moySci, moyEcrits, nbEcrits: ecrits.length, moyEpreuves, moyGen, finale, aDesNotes,
            mention: mentionDNB(finale)
        };
    }

    /** Options à partir de la configuration de l'application. */
    function optionsDepuisConfig(config, extra) {
        const c = config || {};
        return Object.assign({
            sciences: c.scienceSubjects || SCIENCES_PAR_DEFAUT,
            hgemcSepare: !!c.splitHGEMC
        }, extra || {});
    }

    const api = { validNum, moyenne, moyenneSciences, noteHGEMC, mentionDNB, calculerDNB, optionsDepuisConfig, MENTIONS };
    root.CalculsDNB = api;
    root.validNum = validNum;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
