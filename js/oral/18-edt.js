// Adaptateur sans accès au DOM. Le calendrier complet est vérifié avant de
// confier l'interprétation des colonnes et des noms au lecteur de l'oral classique.
(function (root) {
    'use strict';
    const J = typeof module !== 'undefined' ? require('./12-jury-pp-core.js') : root.OralJuryPP;
    const present = x => x != null && String(x).trim() !== '';
    const pad = n => String(n).padStart(2, '0');

    function calendar(y, m, d) {
        const value = y + '-' + pad(m) + '-' + pad(d);
        const stamp = Date.parse(value + 'T00:00:00Z');
        if (!Number.isFinite(stamp) || new Date(stamp).toISOString().slice(0, 10) !== value) {
            throw new RangeError('Date invalide');
        }
        return value;
    }

    // Conserver les heures locales de l'export et les numéros de jours Excel.
    function moment(value, year, isDay) {
        if (!present(value)) return {};
        if (value instanceof Date) {
            const minutes = value.getHours() * 60 + value.getMinutes();
            return { date: calendar(value.getFullYear(), value.getMonth()+1, value.getDate()),
                minutes: isDay && !minutes ? undefined : minutes };
        }
        if (typeof value === 'number') {
            if (value < 0 || !Number.isFinite(value)) throw new RangeError('Heure Excel invalide');
            const date = value >= 1 ? new Date((Math.floor(value)-25569)*86400000).toISOString().slice(0,10) : undefined;
            const minutes = Math.round((value % 1)*1440);
            return { date, minutes: isDay && !minutes ? undefined : minutes };
        }
        let text = String(value).trim();
        const iso = text.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})(?!\d)/);
        const fr = !iso && text.match(/\b(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{4}|\d{2}))?\b/);
        let date;
        if (iso) date = calendar(+iso[1],+iso[2],+iso[3]);
        if (fr) date = calendar(fr[3] ? +fr[3]+(fr[3].length===2 ? 2000 : 0) : year,+fr[2],+fr[1]);
        if (date) text = text.replace((iso || fr)[0], '');
        const time = text.match(/(?:^|[^0-9])(\d{1,2})\s*[:h]\s*(\d{0,2})(?!\d)/i);
        if (!time && !date) throw new RangeError('Date ou heure illisible');
        if (time && (+time[1]>23 || +time[2]>59)) throw new RangeError('Heure invalide');
        return { date, minutes: time ? +time[1]*60 + +time[2] : undefined };
    }

    function duration(value) {
        if (typeof value === 'number') return Math.round(value * (value < 1 ? 1440 : value <= 10 ? 60 : 1));
        const text = String(value).trim().replace(/\s/g, '').replace(',', '.');
        const hm = text.match(/^(\d+)[:h](\d{0,2})(?::00)?$/i);
        if (hm && +hm[2]<60) return +hm[1]*60 + +hm[2];
        if (/^\d+min$/i.test(text)) return parseInt(text,10);
        if (!/^\d+(\.\d+)?$/.test(text)) return NaN;
        return Math.round(Number(text) * (Number(text)<=10 ? 60 : 1));
    }

    function read(rows, date, teachers) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new RangeError('Date de session manquante');
        const year = +date.slice(0,4);
        calendar(year,+date.slice(5,7),+date.slice(8));
        const result = { groups: [], undated: 0, invalid: 0, other: 0 };
        const groups = new Map();
        const keys = J.lireCoursDuJour(rows).rapport.colonnes;
        const clean = [];
        for (const row of rows) {
            try {
                const day = moment(row[keys.jour], year, true);
                const start = moment(row[keys.debut], year, false);
                const end = moment(row[keys.fin], year, false);
                const dates = new Set([day.date,start.date,end.date].filter(Boolean));
                if (dates.size>1) throw new RangeError('Dates contradictoires');
                if (dates.size && !dates.has(date)) { result.other++; continue; }
                const a = start.minutes ?? day.minutes;
                const b = end.minutes ?? (a + duration(row[keys.duree]));
                if (!(a>=0 && a<b && b<1440)) throw new RangeError('Plage horaire invalide');
                if (!present(row[keys.classe]) || !/[A-Za-zÀ-ÿ]{2}/.test(String(row[keys.professeur] || ''))) {
                    throw new RangeError('Classe ou professeur manquant');
                }
                const normalized = {...row};
                if (keys.jour) delete normalized[keys.jour];
                if (keys.debut) delete normalized[keys.debut];
                if (keys.fin) delete normalized[keys.fin];
                normalized['Heure début'] = J.minutesEnHeure(a);
                normalized['Heure fin'] = J.minutesEnHeure(b);
                clean.push(normalized);
                if (!dates.size) result.undated++;
            } catch (e) {
                if (!(e instanceof RangeError)) throw e;
                result.invalid++;
            }
        }
        const {cours, rapport} = J.lireCoursDuJour(clean);
        result.invalid += rapport.illisibles;
        for (const c of cours) {
            if (!groups.has(c.prof)) {
                // La civilité M. en tête et une initiale M. en fin de nom sont distinctes.
                const fold = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase();
                const initial = fold(c.prof).match(/\s([A-Z])\.?$/);
                const matches = teachers.filter(t => J.nomCorrespond(c.prof,t) &&
                    (!initial || fold(t.prenom).startsWith(initial[1])));
                groups.set(c.prof, { prof:c.prof, match:matches.length===1 ? String(matches[0].id) : '',
                    ambiguous:matches.length>1, lessons:[] });
            }
            groups.get(c.prof).lessons.push({date, start:J.minutesEnHeure(c.debut), end:J.minutesEnHeure(c.fin),
                classe:c.classe, matiere:c.matiere, annule:!!c.annule});
        }
        result.groups = [...groups.values()];
        return result;
    }
    const api = {read};
    if (typeof module !== 'undefined') module.exports = api;
    else root.OralEDT = api;
})(typeof window !== 'undefined' ? window : globalThis);
