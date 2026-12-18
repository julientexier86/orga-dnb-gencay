// === MODULE: organisation_core ===
// Cœur de calcul de « Organisation de l'équipe », sans interface (testé par
// tests/organisation.test.js) :
//   - rétroplanning : tâches datées à partir de la 1re épreuve écrite et de l'oral ;
//   - équité des surveillances : cible pondérée par la quotité, écarts, indice ;
//   - export agenda (.ics) avec rappel la veille.
(function (root) {
    'use strict';

    const JOUR = 86400000;
    const ROLES = ['Direction', 'Secrétariat', 'Vie scolaire', 'Coordonnateur DNB', 'Professeurs principaux'];

    // offset en jours par rapport au jalon (E = 1re épreuve écrite, O = oral)
    const MODELES = [
        { id: 'eleves', jalon: 'E', j: -42, titre: "Vérifier la liste des élèves (classes, sexe, doublons)", role: 'Secrétariat', module: 'data-eleves' },
        { id: 'salles', jalon: 'E', j: -42, titre: "Déclarer les salles et leurs capacités (tiers-temps, salles individuelles)", role: 'Direction', module: 'data-salles' },
        { id: 'profs', jalon: 'E', j: -40, titre: "Mettre à jour les professeurs (civilités, quotités, exemptions)", role: 'Secrétariat', module: 'data-profs' },
        { id: 'amenagements', jalon: 'E', j: -35, titre: "Saisir les aménagements validés (décisions, pas les demandes)", role: 'Coordonnateur DNB', module: 'data-amenagements' },
        { id: 'dates', jalon: 'E', j: -35, titre: "Fixer dates, horaires et durées des épreuves", role: 'Direction', module: 'config' },
        { id: 'type', jalon: 'E', j: -30, titre: "Vérifier le type d'examen affiché (DNB blanc ou officiel)", role: 'Direction', module: 'config' },
        { id: 'edt', jalon: 'E', j: -28, titre: "Importer les cours annulés et maintenus (EDT)", role: 'Direction', module: 'planning-rooms' },
        { id: 'repartition', jalon: 'E', j: -21, titre: "Répartir les élèves en salles puis verrouiller", role: 'Direction', module: 'organization' },
        { id: 'planning', jalon: 'E', j: -21, titre: "Établir le planning des surveillances", role: 'Direction', module: 'planning-rooms' },
        { id: 'equite', jalon: 'E', j: -18, titre: "Contrôler l'équité des surveillances", role: 'Direction', module: 'equipe' },
        { id: 'vers-edt', jalon: 'E', j: -14, titre: "Transmettre les cours annulés / maintenus à la vie scolaire", role: 'Vie scolaire', module: 'view-edt' },
        { id: 'convoc-eleves', jalon: 'E', j: -14, titre: "Éditer et distribuer les convocations élèves", role: 'Secrétariat', module: 'convoc-eleves' },
        { id: 'convoc-profs', jalon: 'E', j: -14, titre: "Envoyer les convocations de surveillance aux professeurs", role: 'Secrétariat', module: 'convoc-profs' },
        { id: 'anonymat', jalon: 'E', j: -10, titre: "Générer les codes d'anonymat", role: 'Secrétariat', module: 'data-eleves' },
        { id: 'sujets', jalon: 'E', j: -7, titre: "Préparer sujets et pochettes (y compris sujets adaptés)", role: 'Secrétariat', module: 'sec-orga' },
        { id: 'affichages', jalon: 'E', j: -3, titre: "Imprimer affichages de salles et étiquettes de table", role: 'Vie scolaire', module: 'sec-affichages' },
        { id: 'veille', jalon: 'E', j: -1, titre: "Tableau de bord au vert, sauvegarder le projet (.data)", role: 'Direction', module: 'dashboard' },
        { id: 'jour-j', jalon: 'E', j: 0, titre: "Jour J : émargements, procès-verbaux, absents", role: 'Vie scolaire', module: 'dashboard' },
        { id: 'copies', jalon: 'E', j: 2, titre: "Constituer les lots de copies et les affecter aux correcteurs", role: 'Coordonnateur DNB', module: 'sec-lots' },
        { id: 'notes', jalon: 'E', j: 14, titre: "Importer les notes", role: 'Coordonnateur DNB', module: 'res-import' },
        { id: 'bilan', jalon: 'E', j: 18, titre: "Relevés, statistiques et bilan en conseil pédagogique", role: 'Direction', module: 'res-simul' },
        { id: 'oral-jurys', jalon: 'O', j: -28, titre: "Oral : constituer les jurys", role: 'Coordonnateur DNB', module: 'sec-oral-jurys' },
        { id: 'oral-repart', jalon: 'O', j: -21, titre: "Oral : répartir les candidats", role: 'Coordonnateur DNB', module: 'sec-oral-repart' },
        { id: 'oral-convoc', jalon: 'O', j: -14, titre: "Oral : convocations élèves et jurys", role: 'Secrétariat', module: 'sec-oral-secretariat' },
        { id: 'oral-docs', jalon: 'O', j: -2, titre: "Oral : grilles et procès-verbaux imprimés", role: 'Secrétariat', module: 'sec-oral-secretariat' },
        { id: 'oral-notes', jalon: 'O', j: 3, titre: "Oral : saisie des notes et harmonisation", role: 'Coordonnateur DNB', module: 'sec-oral-resultats' }
    ];

    function versDate(iso) {
        const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
        return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : null;
    }
    function versIso(ms) { return new Date(ms).toISOString().slice(0, 10); }

    /** Première date d'épreuve écrite (AAAA-MM-JJ) ou null. */
    function premiereEpreuve(exams) {
        const dates = (exams || []).map(e => e && e.date).filter(d => versDate(d) !== null).sort();
        return dates[0] || null;
    }

    /**
     * @param {object} p
     *   exams, oralDate, aujourdHui (AAAA-MM-JJ),
     *   etat: { taches: { id: { fait, le, responsable, note } }, personnalisees: [{ id, titre, date, responsable }] },
     *   auto: { id: true|false } (constat automatique dans les données)
     * @returns {{ jalons, taches: [{ id, titre, date, responsable, module, jalon, fait, auto, statut, joursRestants }] }}
     */
    function genererRetroplanning(p) {
        const etat = (p && p.etat) || {};
        const suivis = etat.taches || {};
        const auto = (p && p.auto) || {};
        const E = premiereEpreuve(p && p.exams);
        const O = versDate(p && p.oralDate) !== null ? String(p.oralDate).slice(0, 10) : null;
        const jalons = { E, O };
        const today = versDate(p && p.aujourdHui) ?? versDate(new Date().toISOString());
        const taches = [];

        MODELES.forEach(m => {
            const base = m.jalon === 'E' ? E : O;
            if (!base) return;
            const s = suivis[m.id] || {};
            taches.push({
                id: m.id, titre: m.titre, module: m.module, jalon: m.jalon, offset: m.j,
                date: versIso(versDate(base) + m.j * JOUR),
                responsable: s.responsable || m.role,
                note: s.note || '', personnalisee: false,
                faitManuel: !!s.fait, auto: auto[m.id] === true
            });
        });
        (etat.personnalisees || []).forEach(t => {
            if (!t || versDate(t.date) === null) return;
            const s = suivis[t.id] || {};
            taches.push({
                id: t.id, titre: t.titre, module: t.module || '', jalon: '', offset: null, date: t.date.slice(0, 10),
                responsable: s.responsable || t.responsable || 'Direction', note: s.note || '', personnalisee: true,
                faitManuel: !!s.fait, auto: false
            });
        });

        taches.forEach(t => {
            t.fait = t.faitManuel || t.auto;
            t.joursRestants = Math.round((versDate(t.date) - today) / JOUR);
            t.statut = t.fait ? 'fait' : t.joursRestants < 0 ? 'retard' : t.joursRestants <= 7 ? 'semaine' : 'avenir';
        });
        taches.sort((a, b) => a.date.localeCompare(b.date) || a.titre.localeCompare(b.titre));
        return { jalons, taches };
    }

    /**
     * Équité des surveillances.
     * @param {{ nom, minutes, quotite?, exempte? }[]} profs   minutes de surveillance attribuées
     * @returns {{ lignes, totalMinutes, indice, nbEligibles }}
     *   cible = total × quotité / somme des quotités des non-exemptés ;
     *   statut : 'surcharge' (> cible + 25 % et + 60 min), 'sous' (< cible − 25 % et − 60 min), 'ok', 'exempte'.
     *   indice : 100 = parfaitement équilibré (100 × (1 − Gini) de la charge ramenée à un temps plein).
     */
    function calculerEquite(profs) {
        const liste = (profs || []).map(p => ({
            nom: p.nom, minutes: Math.max(0, Number(p.minutes) || 0),
            quotite: Math.min(100, Math.max(1, Number(p.quotite) || 100)), exempte: !!p.exempte
        }));
        const eligibles = liste.filter(p => !p.exempte);
        const totalMinutes = liste.reduce((t, p) => t + p.minutes, 0);
        const sommeQuotites = eligibles.reduce((t, p) => t + p.quotite, 0) || 1;
        const lignes = liste.map(p => {
            if (p.exempte) return { ...p, cible: 0, ecart: p.minutes, ecartPct: null, statut: 'exempte' };
            const cible = totalMinutes * p.quotite / sommeQuotites;
            const ecart = p.minutes - cible;
            const ecartPct = cible > 0 ? ecart / cible : (p.minutes > 0 ? 1 : 0);
            const statut = ecart > 60 && ecartPct > 0.25 ? 'surcharge' : ecart < -60 && ecartPct < -0.25 ? 'sous' : 'ok';
            return { ...p, cible, ecart, ecartPct, statut };
        });
        // Gini sur la charge à temps plein (minutes / quotité)
        const charges = eligibles.map(p => p.minutes / (p.quotite / 100)).sort((a, b) => a - b);
        let indice = 100;
        const n = charges.length, somme = charges.reduce((a, b) => a + b, 0);
        if (n > 1 && somme > 0) {
            let cumul = 0;
            charges.forEach((c, i) => { cumul += (2 * (i + 1) - n - 1) * c; });
            const gini = cumul / (n * somme);
            indice = Math.round(100 * (1 - gini));
        }
        return { lignes, totalMinutes, indice, nbEligibles: eligibles.length };
    }

    // --- Agenda (.ics) ----------------------------------------------------
    function echapperIcs(t) { return String(t || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); }
    function plierIcs(ligne) {
        const morceaux = [];
        let reste = ligne;
        while (reste.length > 74) { morceaux.push(reste.slice(0, 74)); reste = ' ' + reste.slice(74); }
        morceaux.push(reste);
        return morceaux.join('\r\n');
    }
    /** Fichier .ics : un événement d'une journée par tâche non faite, rappel la veille à 9 h. */
    function versIcs(taches, opts) {
        const o = opts || {};
        const stamp = (o.maintenant || new Date().toISOString()).replace(/[-:]/g, '').slice(0, 15) + 'Z';
        const lignes = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Orga Exam Gençay//Retroplanning//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
            'X-WR-CALNAME:' + echapperIcs(o.nomAgenda || 'Rétroplanning DNB')];
        (taches || []).filter(t => !t.fait).forEach(t => {
            const d = t.date.replace(/-/g, '');
            const fin = versIso(versDate(t.date) + JOUR).replace(/-/g, '');
            lignes.push('BEGIN:VEVENT', `UID:${t.id}-${d}@orga-exam-gencay`, `DTSTAMP:${stamp}`,
                `DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${fin}`,
                'SUMMARY:' + echapperIcs(`[DNB] ${t.titre}`),
                'DESCRIPTION:' + echapperIcs(`Responsable : ${t.responsable}${t.note ? '\n' + t.note : ''}\nOrga Exam Gençay`),
                'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + echapperIcs(t.titre), 'TRIGGER:-PT15H', 'END:VALARM', 'END:VEVENT');
        });
        lignes.push('END:VCALENDAR');
        return lignes.map(plierIcs).join('\r\n') + '\r\n';
    }

    const api = { ROLES, MODELES, premiereEpreuve, genererRetroplanning, calculerEquite, versIcs };
    root.OrganisationEquipe = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
