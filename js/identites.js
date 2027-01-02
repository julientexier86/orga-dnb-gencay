// Les noms sont une vue de compatibilité pour les anciennes éditions.
// L'identité persistante et le dernier libellé affiché restent liés au poste.
window.Identites = (() => {
    const groups = ['planning','planningReserve'];
    const normalize = value => String(value || '').trim().replace(/\s+/g,' ').toLocaleLowerCase('fr');
    const label = t => window.getTeacherPlanningName(t);
    const valid = (group,k) => group === 'planning' ? getPlanningDuty(k) : getReserveDuty(k);
    function sync() {
        const people = DB.teachers || [];
        for (const t of people) if (t.id == null || t.id === '') t.id = generateUniqueId();
        const refs = DB.serviceIds ||= {};
        const problems = [];
        const roster = people.map(t=>({t,id:String(t.id),name:label(t),base:[t.nom,t.prenom].filter(Boolean).join(' ')}));
        for (const group of groups) {
            const names = DB[group] || {};
            const ids = refs[group] ||= {};
            for (const k of Object.keys(ids)) if (!names[k]) delete ids[k];
            for (const [k,name] of Object.entries(names)) {
                if (!name) continue;
                const prev = Object.hasOwn(ids,k) && ids[k];
                const same = prev && normalize(name)===normalize(prev.label);
                const candidates = same ? roster.filter(p=>p.id===String(prev.id)) :
                    roster.filter(p=>[p.name,p.base].some(n=>normalize(n)===normalize(name)));
                const match = candidates[0];
                if (valid(group,k) && candidates.length===1 && roster.filter(p=>p.id===match.id).length===1) {
                    ids[k]={id:match.id,label:match.name};
                    names[k]=match.name;
                } else {
                    // Conserver aussi les anciennes lignes quand une salle ou un professeur disparaît.
                    const original = same ? prev.original || name : name;
                    const pending = 'À identifier · '+original;
                    ids[k]={id:same?prev.id:null,original,label:pending};
                    names[k]=pending;
                    problems.push({group,k,original,duty:valid(group,k)});
                }
            }
        }
        return problems;
    }
    function courses(){return [...(DB.edt?.maintained||[]),...(DB.edt?.cancelled||[])];}
    function matches(c) {
        return (DB.teachers||[]).filter(t=>matchesEdtTeacher(t,c)===true);
    }
    function entries(){
        const map=new Map();
        for(const c of courses()){
            const key=JSON.stringify([c.profName,c.profId??null]);
            if(!map.has(key))map.set(key,{name:c.profName,rows:[],matches:matches(c)});
            map.get(key).rows.push(c);
        }
        return [...map.values()];
    }
    function shift(from,to,apply=false) {
        if(!Number.isInteger(to)||to<1900||to>2200||from===to)throw Error('Choisir deux années distinctes.');
        const changes=courses().filter(c=>new Date(c.start).getFullYear()===from).map(c=>{
            const move=v=>{
                const d=new Date(v), month=d.getMonth(),hour=d.getHours();
                d.setFullYear(d.getFullYear()+to-from);
                if(d.getMonth()!==month||d.getHours()!==hour)throw Error('Une date ou une heure est impossible dans l’année choisie. Aucun cours modifié.');
                return d;
            };
            return {c,start:move(c.start),end:move(c.end)};
        });
        if(!changes.length)throw Error('Aucun cours dans cette année.');
        if(apply)for(const {c,start,end} of changes) Object.assign(c,{start,end,dayKey:start.getDate()+'/'+start.getMonth()});
        return changes.length;
    }
    return {sync,entries,shift,courses};
})();
