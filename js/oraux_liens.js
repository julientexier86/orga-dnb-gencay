// === MODULE: oraux_liens ===
// Fait le lien entre le module Oral DNB V2 (DB.oralConfig) et les documents
// généraux (convocations élèves écrit + oral, convocations professeurs
// oral + surveillances). L'ancien module « Oraux (Ancien) » (DB.stage) a été
// retiré de l'interface : ses données restent lues en secours, pour les
// projets des sessions précédentes.

function timeToMin(t) {
    const [h, m] = String(t || '0:0').split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
}
function minToTime(min) {
    const h = Math.floor(min / 60), m = min % 60;
    return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
}

function oralNomCle(p) {
    return [p && p.nom, p && p.prenom].map(v => String(v || '').trim().toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')).join('|');
}

function oralSalleDuJury(juryId) {
    const oc = DB.oralConfig || {};
    const membre = (oc.teachers || []).find(t => t.jury == juryId && t.salle && String(t.salle).trim());
    if (membre) return String(membre.salle);
    const room = (oc.rooms || []).find(r => r.jury == juryId);
    return room ? (room.nom || room.name || room.libelle || `Salle ${room.id}`) : '';
}

/**
 * Passage à l'oral d'un élève de la base générale.
 * @returns {null | {source, date, time, end, juryName, room}}
 */
// Les anciennes bases Oral ont parfois leurs propres identifiants.
function oralMatch(person, rows, directory) {
    const id = String(person.id ?? '');
    const exact = id ? rows.filter(p => String(p.id ?? '') === id) : [];
    if (exact.length) return exact;
    const key = oralNomCle(person);
    const matches = rows.filter(p => key !== '|' && oralNomCle(p) === key);
    if (!matches.length) return [];
    if (matches.length > 1 || directory.filter(p => oralNomCle(p) === key).length > 1 ||
        directory.some(p => p !== person && p.id != null && String(p.id) !== id && String(p.id) === String(matches[0].id))) return null;
    return matches;
}

function getStudentOralAssignment(student) {
    if (!student) return null;
    const oc = DB.oralConfig;
    if (oc && oc.distribution && Object.keys(oc.distribution).length) {
        const rows = Object.entries(oc.distribution).flatMap(([juryId, slots]) =>
            (slots || []).flatMap(slot => (slot.students || []).map(p => ({ ...p, slot, juryId }))));
        const found = oralMatch(student, rows, DB.students || []);
        if (!found || found.length > 1) return { ambiguous:true };
        if (!found.length) return null;
        const { slot, juryId } = found[0];
        return { source:'v2', date:oc.general?.date || '', time:slot.startTime || '',
            end:slot.endTime || '', juryName:juryId, room:oralSalleDuJury(juryId) };
    }
    // Secours : ancien module (projets antérieurs)
    if (DB.stage && Array.isArray(DB.stage.planning)) {
        const p = DB.stage.planning.find(x => x.studentId == student.id);
        if (p) {
            const jury = (DB.stage.juries || []).find(j => j.id == p.juryId);
            return {
                source: 'stage', date: (DB.stage.config && DB.stage.config.date) || '',
                time: p.time || '', end: '', juryName: jury ? jury.name : '', room: jury ? (jury.room || '') : ''
            };
        }
    }
    return null;
}

/** Créneaux de jury d'oral d'un professeur de la base générale. */
function getTeacherOralDuties(teacher) {
    if (!teacher) return [];
    const oc = DB.oralConfig;
    if (oc && (oc.modeJury === 'classe' || oc.teachers?.some(t => t.jury))) {
        const matched = oralMatch(teacher, oc.teachers || [], DB.teachers || []);
        const moi = (matched || []).filter(t => t.jury);
        const date = (oc.general && oc.general.date) || '';
        const duties = [...new Set(moi.map(t => t.jury))].map(juryId => {
            const slots = ((oc.distribution || {})[juryId] || []).filter(s => s.startTime);
            const fiche = moi.find(t => t.jury === juryId) || {};
            const comp = oc.modeJury==='classe' && jppComplementaires().find(j=>j.nom===juryId);
            const hours = comp && jppHoraires(comp);
            const start = hours ? hours.debut : slots.length ? slots[0].startTime : (fiche.startTime || (oc.general && oc.general.start) || '');
            const end = hours ? hours.fin : slots.length ? slots[slots.length - 1].endTime : (fiche.endTime || (oc.general && oc.general.end) || '');
            return { date, start, end, room: oralSalleDuJury(juryId) || 'Salle ?', group: `Jury ${juryId}` };
        });
        if (oc.modeJury === 'classe') {
            for (const [jury, segments] of Object.entries(oralRotation().jurys)) {
                for (const r of segments) {
                    if (!r.membre || r.sansPassage || !r.passages || teacher.id == null ||
                        String(r.membre.id) !== String(teacher.id)) continue;
                    const group = 'Jury ' + jury;
                    const start = minToTime(r.debut), end = minToTime(r.fin);
                    if (!duties.some(d => d.group === group && d.start <= start && d.end >= end))
                        duties.push({date, start, end, room:oralSalleDuJury(jury) || 'Salle ?', group});
                }
            }
        }
        return duties.sort((a,b) => a.start.localeCompare(b.start));
    }
    if (!DB.stage || !DB.stage.juries || !DB.stage.config) return [];
    return DB.stage.juries
        .filter(j => j.members && j.members.some(memberId => String(memberId) === String(teacher.id)))
        .map(jury => {
            const room = DB.rooms.find(r => String(r.id) === String(jury.room) || r.nom === jury.room);
            return {
                date: DB.stage.config.date || '', start: DB.stage.config.start || '', end: DB.stage.config.end || '',
                room: room ? room.nom : 'Salle ?', group: jury.name || 'Jury oral'
            };
        });
}
