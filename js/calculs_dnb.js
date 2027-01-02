// === MODULE: calculs_dnb ===
// Calculs du DNB regroupés en un seul endroit, sans dépendance à l'interface.
// Utilisés par : notes du DNB blanc, simulation, statistiques (mentions).
// Couverts par tests/calculs.test.js (npm test).
//
// Règles appliquées (note de service du 17 septembre 2026, session 2027) :
//   - épreuves terminales sur 20, coefficients : français 2, mathématiques 2,
//     histoire-géographie 1,5, EMC 0,5, sciences 2, oral 2. Une moyenne simple
//     de (Fr, Ma, HG-EMC, Sciences, Oral) avec HG-EMC = (HG×1,5 + EMC×0,5)/2
//     est strictement équivalente quand toutes les notes sont présentes ;
//   - sciences : deux disciplines sur trois notées chacune sur 10 (somme = /20).
//     Barème configurable : 'sur10' (officiel) ou 'sur20' (chaque discipline /20) ;
//   - contrôle continu = moyenne des moyennes annuelles des disciplines
//     obligatoires ; les points au-dessus de 10 des enseignements facultatifs
//     s'ajoutent au total, dans la limite d'une moyenne de 20 ;
//   - note finale = 40 % contrôle continu + 60 % épreuves (candidats scolaires) ;
//     candidats individuels : 100 % épreuves, sans oral, avec LVE (coef 2) ;
//   - admis à partir de 10 ; AB 12 ; B 14 ; TB 16 ; félicitations du jury 18.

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

    /**
     * Note de sciences sur 20.
     * - note « sci » directe si fournie (déjà sur 20) ;
     * - barème 'sur10' (officiel) : chaque discipline est notée sur 10, la note
     *   est la somme de deux disciplines ; avec un autre nombre de disciplines
     *   présentes, on ramène à 20 (moyenne × 2) ;
     * - barème 'sur20' : moyenne des disciplines notées chacune sur 20.
     */
    function moyenneSciences(grades, sciences, bareme) {
        if (!grades) return null;
        const direct = validNum(grades.sci);
        if (direct !== null) return direct;
        const actives = Array.isArray(sciences) ? sciences : SCIENCES_PAR_DEFAUT;
        const m = moyenne([
            actives.includes('SVT') ? validNum(grades.svt) : null,
            actives.includes('PC') ? validNum(grades.pc) : null,
            actives.includes('TECH') ? validNum(grades.tech) : null
        ]);
        if (m === null) return null;
        return bareme === 'sur10' ? Math.min(20, m * 2) : m;
    }

    /**
     * Note d'Histoire-géo / EMC sur 20.
     * Mode séparé : (HG × 1,5 + EMC × 0,5) / 2. Si l'une des deux manque, on
     * retient l'autre seule (et non un 0) : utiliser detailHGEMC pour savoir
     * si la note est incomplète.
     */
    function detailHGEMC(grades, separe) {
        if (!grades) return { note: null, incomplet: false };
        if (!separe) return { note: validNum(grades.hg), incomplet: false };
        const hg = validNum(grades.hg), emc = validNum(grades.emc);
        if (hg === null && emc === null) return { note: null, incomplet: false };
        if (hg === null) return { note: emc, incomplet: true, manque: 'HG' };
        if (emc === null) return { note: hg, incomplet: true, manque: 'EMC' };
        return { note: (hg * 1.5 + emc * 0.5) / 2, incomplet: false };
    }
    function noteHGEMC(grades, separe) { return detailHGEMC(grades, separe).note; }

    /** Contrôle continu sur 20, avec les points des enseignements facultatifs. */
    function controleContinu(grades, nbDisciplines) {
        const base = validNum(grades && grades.genAvg);
        if (base === null || base < 0) return 0;
        const bonus = ['facultatif', 'facultatif2'].reduce((t, k) => {
            const n = validNum(grades[k]);
            return t + (n !== null && n > 10 ? n - 10 : 0);
        }, 0);
        const n = Math.max(1, Number(nbDisciplines) || 11);
        return Math.min(20, base + bonus / n);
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
        const moySci = moyenneSciences(g, opts.sciences, opts.baremeSciences);
        const hgemc = detailHGEMC(g, opts.hgemcSepare);
        const ecrits = [validNum(g.fr), validNum(g.math), hgemc.note, moySci].filter(v => v !== null);
        const moyEcrits = ecrits.length ? ecrits.reduce((a, b) => a + b, 0) / ecrits.length : null;
        const incomplet = hgemc.incomplet;

        if (opts.individuel) {
            // Candidat individuel : épreuves seules (100 %), sans oral, avec LVE coef 2
            const notes = [[validNum(g.fr), 2], [validNum(g.math), 2], [hgemc.note, 2], [moySci, 2], [validNum(g.lve), 2]]
                .filter(([v]) => v !== null);
            const poids = notes.reduce((t, [, c]) => t + c, 0);
            const score = poids ? notes.reduce((t, [v, c]) => t + v * c, 0) / poids : 0;
            const officielle = opts.finaleOfficielle ? validNum(g.finalAvg) : null;
            const finale = officielle ?? score;
            return {
                moySci, moyEcrits, nbEcrits: ecrits.length, moyEpreuves: score, moyGen: 0, finale,
                aDesNotes: poids > 0 || officielle !== null, incomplet, individuel: true, mention: mentionDNB(finale)
            };
        }

        const oral = validNum(g.oral);
        const epreuves = oral !== null ? ecrits.concat([oral]) : ecrits;
        const moyEpreuves = epreuves.length ? epreuves.reduce((a, b) => a + b, 0) / epreuves.length : 0;

        const moyGen = controleContinu(g, opts.nbDisciplinesCC);
        let finale = 0;
        const officielle = opts.finaleOfficielle ? validNum(g.finalAvg) : null;
        const avecCC = validNum(g.genAvg) !== null;
        if (officielle !== null) finale = officielle;
        else if (avecCC && epreuves.length) finale = moyGen * 0.4 + moyEpreuves * 0.6;
        else finale = epreuves.length ? moyEpreuves : moyGen;
        const aDesNotes = officielle !== null || avecCC || epreuves.length > 0;
        return {
            moySci, moyEcrits, nbEcrits: ecrits.length, moyEpreuves, moyGen, finale, aDesNotes, incomplet,
            individuel: false, mention: mentionDNB(finale)
        };
    }

    /** Options à partir de la configuration de l'application. */
    function optionsDepuisConfig(config, extra) {
        const c = config || {};
        return Object.assign({
            sciences: c.scienceSubjects || SCIENCES_PAR_DEFAUT,
            hgemcSepare: !!c.splitHGEMC,
            baremeSciences: c.sciencesBareme === 'sur10' ? 'sur10' : 'sur20',
            nbDisciplinesCC: Number(c.nbDisciplinesCC) || 11
        }, extra || {});
    }

    /** Calcul complet pour une fiche élève (gère le statut de candidat individuel). */
    function pourEleve(student, config, extra) {
        return calculerDNB(student && student.grades, optionsDepuisConfig(config, Object.assign({ individuel: !!(student && student.individuel) }, extra || {})));
    }

    // Les statuts ne sont jamais transformés en notes, même pour une dispense.
    function gradeValue(value) {
        const code = String(value ?? '').trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\.$/, '');
        if (/^(ABS|ABSENT|ABSENTE|ABSENCE|ABJ|ABI)$/.test(code)) return 'ABS';
        if (/^(DIS|DISP|DISPENSE|DISPENSEE)$/.test(code)) return 'DISP';
        return validNum(value);
    }

    function gradeLabel(value, missing = 'Non renseigné') {
        const n = gradeValue(value);
        return n === 'ABS' ? 'Absence' : n === 'DISP' ? 'Dispense' : n ?? missing;
    }

    const gradeNames = {
        fr:'Français', math:'Mathématiques', hg:'HG', emc:'EMC', svt:'SVT', pc:'Physique-chimie',
        tech:'Technologie', sci:'Sciences', oral:'Oral', lve:'LVE', genAvg:'Contrôle continu'
    };

    // Les moyennes partielles restent consultables, sans décision simulée.
    function bilan(student, config = {}, officielle = false) {
        const g = student.grades || {};
        // Les imports officiels contiennent déjà la moyenne pondérée HG-EMC.
        const split = !!config.splitHGEMC && !student.officialMeta;
        const c = pourEleve(student, config, { finaleOfficielle: officielle, hgemcSepare: split });
        const importe = officielle && validNum(g.finalAvg) !== null;
        const active = ['fr','math','hg'];
        if (split) active.push('emc');
        if (gradeValue(g.sci) !== null) active.push('sci');
        else active.push(...(config.scienceSubjects || SCIENCES_PAR_DEFAUT).map(k=>k.toLowerCase()));
        active.push(c.individuel ? 'lve' : 'oral');
        // Une simulation sans contrôle continu reste possible. Si un statut est
        // signalé explicitement, il ne doit pas disparaître dans la simulation.
        if (!c.individuel && gradeValue(g.genAvg) !== null) active.push('genAvg');
        const pending = active.filter(k => validNum(g[k]) === null).map(k => ({
            subject:k, code:gradeValue(g[k]), text:(gradeNames[k] || k) + ' · ' + gradeLabel(g[k])
        }));
        const complet = importe || (!student.officialMeta && c.nbEcrits === 4 && !pending.length);
        const decision = complet ? c.mention.court : 'Incomplet';
        return { ...c, complet, pending, hg: noteHGEMC(g, split),
            note: complet ? c.finale : null, decision,
            epreuves: c.nbEcrits || validNum(c.individuel ? g.lve : g.oral) !== null ? c.moyEpreuves : null,
            cc: c.individuel || validNum(g.genAvg) === null ? null : c.moyGen,
            oral: c.individuel ? null : validNum(g.oral) };
    }

    const api = { gradeValue, gradeLabel, gradeNames, bilan, pourEleve, validNum, moyenne, moyenneSciences, noteHGEMC, detailHGEMC, controleContinu, mentionDNB, calculerDNB, optionsDepuisConfig, MENTIONS };
    root.CalculsDNB = api;
    root.validNum = validNum;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
