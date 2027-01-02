// Planification des oraux. Aucune lecture du DOM ni mutation de la session.
// Un passage occupe son jury et sa salle jusqu'à la fin de la délibération.
(function () {
    'use strict';
    const min = t => /^(?:[01]?\d|2[0-3]):[0-5]\d$/.test(t) ?
        Number(t.split(':')[0]) * 60 + Number(t.split(':')[1]) : NaN;
    const hour = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
    const positive = n => Math.max(0, Math.round(Number(n) || 0));
    const key = x => String(x ?? '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const room = j => key(j?.room);
    const name = p => [p.prenom, p.nom].filter(Boolean).join(' ') || p.id;
    const overlaps = (a,b,c,d) => a < d && c < b;
    const unique = a => [...new Set(a)];
    const byId = a => new Map(a.map(x => [x.id,x]));
    const classKey = x => key(x).replace(/\s|[-°º]/g,'').replace(/^(\d+)(?:eme|ieme|e)(?=\w)/,'$1');
    const rule = (s,k) => s.rules?.[k] || (k==='own'?'off':'hard');
    const half = (c,x) => x.date + (x.start<(c.split.get(x.date)||'12:00')?' AM':' PM');
    const frozen = x => x.lock || x.fixed;
    function context(s) {
        const groups = new Map(), classes = new Map(), lessons = new Map();
        const rooms = new Map(s.juries.map(j=>[j.id,room(j)]));
        for (const p of s.students) {
            const k = p.groupId ? 'g:' + p.groupId : 's:' + p.id;
            if (!groups.has(k)) groups.set(k, []);
            groups.get(k).push(p);
        }
        for (const t of s.teachers) {
            classes.set(t.id,new Set((t.classes || []).map(classKey)));
            lessons.set(t.id,[]);
        }
        for (const l of s.courses || []) {
            for (const cl of String(l.classe || '').split(/[,;+\/]/)) classes.get(l.id)?.add(classKey(cl).split(/[_.]/)[0]);
            if (!l.annule) lessons.get(l.id)?.push(l);
        }
        const split=new Map();
        for(const d of s.days) {
            const lunch=(d.pauses||[]).find(p=>min(p.start)<=800&&min(p.end)>=720);
            if(lunch)split.set(d.date,lunch.start);
        }
        return {s, groups, classes, lessons, split, rooms, students:byId(s.students), teachers:byId(s.teachers), juries:byId(s.juries),
            prep:positive(s.prep), gap:positive(s.gap), size:Math.max(1,positive(s.size)), bounds:new WeakMap()};
    }
    const extra = pupils => Math.max(0,...pupils.map(p=>positive(p.extra)));
    const duration = (s,pupils) => positive(pupils.length>1?s.group:s.indiv)+extra(pupils);
    const deliberation = (s,pupils) => Math.max(0,positive(s.gap)-(s.absorb?extra(pupils):0));
    // Les heures stockées sont toujours celles de l'oral, jamais celles du service.
    function timing(s,x) {
        const pupils = s.students.filter(p=>x.ids.includes(p.id));
        const start = min(x.start)-positive(s.prep);
        return {arrival:start<0?'Hors journée':hour(start), finish:hour(min(x.end)+deliberation(s,pupils))};
    }
    function bounds(c,x) {
        if (!c.bounds.has(x)) {
            const pupils = x.ids.map(id=>c.students.get(id)).filter(Boolean);
            c.bounds.set(x,[min(x.start)-c.prep,min(x.end)+deliberation(c.s,pupils)]);
        }
        return c.bounds.get(x);
    }
    function crew(c,j,ids,pupils,ignore=null,skipCapacity=false) {
        const errors = [], soft = [];
        const report = (k,msg) => {
            const level = rule(c.s,k);
            if (level!=='off') (level==='soft'?soft:errors).push(msg);
        };
        const staff = unique(ids).map(id => c.teachers.get(id)).filter(Boolean);
        if (staff.length < c.size) errors.push('Jury incomplet');
        if (ids.length !== unique(ids).length) errors.push('Membre en double');
        if (unique(ids).length !== staff.length) errors.push('Examinateur introuvable');
        for (const [i,t] of staff.entries()) {
            for (const u of staff.slice(i+1)) {
                if (t.pairs?.includes(u.id)||u.pairs?.includes(t.id)) report('pair','Paire exclue · '+name(t)+' et '+name(u));
            }
            if (!skipCapacity && positive(t.max)) {
                const prev = c.s.slots.reduce((n,x)=>n+(x!==ignore && x.members.includes(t.id)?x.ids.length:0),0);
                if (prev+pupils.length>positive(t.max)) report('cap','Plafond de '+name(t)+' dépassé ('+t.max+' candidats)');
            }
        }
        for (const p of pupils) {
            const cl = classKey(p.classe);
            if (c.s.classMode && !j.complement && classKey(j.classe || j.id) !== cl) errors.push('Jury hors classe');
            if (key(p.langue) && !staff.some(t => key(t.langue).split(/\s*[,;/|+]\s*/).includes(key(p.langue))))
                report('language','Langue non couverte (' + p.langue + ')');
            for (const t of staff) {
                if ((p.avoid || []).includes(t.id) || (t.avoid || []).some(x => classKey(x) === cl))
                    report('avoid','Incompatibilité avec ' + name(t));
                if (cl && c.classes.get(t.id)?.has(cl)) report('own',name(t)+' enseigne en '+p.classe);
            }
        }
        return {staff, errors:unique(errors), soft:unique(soft)};
    }
    function preferences(s,x) {
        const c = context(s), j=c.juries.get(x.jury);
        return j?crew(c,j,x.members,x.ids.map(id=>c.students.get(id)).filter(Boolean),x).soft:[];
    }
    function obstacle(p, date, isTeacher) {
        const periods = (p.off || []).filter(r => !r.date || r.date === date)
            .map(r => [min(r.start || '00:00'),r.end ? min(r.end) : 1440]);
        if (isTeacher && p.startTime) periods.push([0,min(p.startTime)]);
        if (isTeacher && p.endTime) periods.push([min(p.endTime),1440]);
        return periods.map(([a,b]) => [a,b,'Indisponibilité de ' + name(p)]);
    }
    function blocks(c,j,staff,pupils,day,ignore) {
        const ranges = (day.pauses || []).map(p => [min(p.start), min(p.end),'Pause']);
        for (const t of staff) ranges.push(...obstacle(t,day.date,true));
        for (const p of pupils) ranges.push(...obstacle(p,day.date,false));
        for (const other of c.s.slots) {
            if (other === ignore || other.date !== day.date) continue;
            const occupied = c.rooms.get(other.jury);
            let why;
            if (j.id === other.jury) why = 'Jury occupé';
            else if (occupied && occupied === c.rooms.get(j.id)) why = 'Salle occupée';
            else {
                const busy = staff.find(t => other.members.includes(t.id));
                if (busy) why = name(busy) + ' siège déjà dans un autre jury';
            }
            if (why) ranges.push([...bounds(c,other),why]);
        }
        return ranges;
    }
    function inspect(c,x) {
        const errors = [];
        const j = c.juries.get(x.jury);
        if (!j) return ['Jury introuvable'];
        const a = min(x.start), b = min(x.end), [arrival,stop]=bounds(c,x);
        const day = c.s.days.find(d => d.date && d.date === x.date && arrival >= min(d.start) && stop <= min(d.end));
        if (!day) errors.push('Hors des horaires de session');
        if (!(a < b)) errors.push('Horaire invalide');
        if (!room(j)) errors.push('Salle à renseigner');
        const pupils = x.ids.map(id => c.students.get(id)).filter(Boolean);
        if (!pupils.length || pupils.length !== x.ids.length) errors.push('Candidat introuvable');
        if (unique(x.ids).length !== x.ids.length || c.s.slots.some(y => x !== y && y.ids.some(id => x.ids.includes(id))))
            errors.push('Candidat convoqué plusieurs fois');
        if (pupils.some(p => p.groupId && c.groups.get('g:' + p.groupId).some(q => !x.ids.includes(q.id))))
            errors.push('Groupe incomplet');
        if (b-a < duration(c.s,pupils)) errors.push('Durée insuffisante');
        const team = crew(c,j,x.members,pupils,x);
        errors.push(...team.errors);
        for (const [from,to,why] of blocks(c,j,team.staff,pupils,day || {date:x.date},x)) {
            if (overlaps(arrival,stop,from,to)) errors.push(why);
        }
        return unique(errors);
    }
    function check(s,x) { return inspect(context(s),x); }

    const chronological = (l,r) => l.date.localeCompare(r.date) || min(l.start)-min(r.start) || l.jury.localeCompare(r.jury,'fr',{numeric:true});
    const weights = {
        equity: [16,0,0,0], cost:[0.2,12,0.2,0.5], school:[0.2,0,20,0.5],
        comfort:[0.1,0,0,15], balanced:[3,2,2,3]
    };
    function cost(c,x,team,load) {
        const [balance,overtime,school,comfort]=weights[c.s.strategy] || weights.equity;
        const [a,b]=bounds(c,x);
        let hse=0, lessons=0, holes=0;
        if (overtime || school || comfort) for(const t of team.staff) {
            const occupied=merge(c.lessons.get(t.id).filter(l=>l.date===x.date).map(l=>[Math.max(a,min(l.start)),Math.min(b,min(l.end))]));
            const minutes=span(occupied);
            if(!t.noHSE)hse+=b-a-minutes;
            lessons+=minutes;
            const prev=c.s.slots.filter(q=>q.members.includes(t.id));
            const gaps=prev.filter(q=>half(c,q)===half(c,x)).map(q=>{
                const [l,h]=bounds(c,q);
                return Math.max(0,l-b,a-h);
            });
            holes+=gaps.length?Math.min(...gaps):(prev.length?65:25);
        }
        return balance*(load.get(x.jury)||0)+overtime*hse+school*lessons+comfort*holes;
    }
    // Une fenêtre est exprimée en minutes de présence, préparation et délibération comprises.
    function candidates(c,j,pupils,d,rot,load) {
        const members=[...j.members];
        if(rot) {
            if(!rot.id)return [];
            members.push(rot.id);
        }
        const team=crew(c,j,members,pupils);
        if(team.errors.length)return [];
        const len=duration(c.s,pupils), spanM=c.prep+len+deliberation(c.s,pupils);
        if(!len)return [];
        const low=Math.max(min(d.start),rot?min(rot.start)-c.prep:0);
        const high=Math.min(min(d.end)-spanM,rot?min(rot.end)-1-c.prep:1440);
        const closed=merge(blocks(c,j,team.staff,pupils,d));
        const windows=[];
        let cursor=low;
        for(const [a,b] of closed) {
            if(a-cursor>=spanM)windows.push([cursor,Math.min(high,a-spanM)]);
            cursor=Math.max(cursor,b);
            if(cursor>high)break;
        }
        if(cursor<=high)windows.push([cursor,high]);
        const out=[];
        const late=c.s.late&&extra(pupils);
        for (const [from,to] of windows) {
            if(!(from<=to))continue;
            const points=new Set([from]);
            if (late) {
                // Sans pause méridienne déclarée, midi sépare les demi-journées.
                const split=min(c.split.get(d.date)||'12:00');
                points.clear();
                points.add(from+spanM<=split?Math.min(to,split-spanM):to);
            } else if (['school','cost','balanced'].includes(c.s.strategy)) {
                for(const t of team.staff)for(const l of c.lessons.get(t.id))if(l.date===d.date) {
                    for(const m of [min(l.start),min(l.end),min(l.start)-spanM,min(l.end)-spanM])
                        if(m>=from&&m<=to)points.add(m);
                }
            }
            for(const a of points) {
                const start=a+c.prep;
                const x={jury:j.id,date:d.date,start:hour(start),end:hour(start+len),ids:pupils.map(p=>p.id),members,lock:false,fixed:false};
                out.push({x,soft:team.soft.length,complement:Number(!!j.complement),score:c.s.strategy?cost(c,x,team,load):load.get(j.id)||0});
            }
            if(!late && !c.s.strategy)break;
        }
        if(late && out.length) {
            const h=half(c,out[0].x);
            return [out.filter(v=>half(c,v.x)===h).at(-1)];
        }
        return out;
    }
    function choices(c,pupils,juries=c.s.juries,onlyDay=null) {
        const load=new Map();
        for(const p of c.s.slots) {
            const [a,b]=bounds(c,p);
            load.set(p.jury,(load.get(p.jury)||0)+b-a);
        }
        const options=[];
        for(const j of juries) {
            for(const d of c.days) {
                if(onlyDay && d.date!==onlyDay)continue;
                const rotations=Array.isArray(j.rotation)?j.rotation.filter(r=>!r.date||r.date===d.date):[null];
                for(const rot of rotations)options.push(...candidates(c,j,pupils,d,rot,load));
            }
        }
        options.sort((a,b)=>a.soft-b.soft || a.complement-b.complement ||
            ((!c.s.strategy||c.s.strategy==='equity')?a.x.date.localeCompare(b.x.date):0) ||
            a.score-b.score || chronological(a.x,b.x));
        return options;
    }
    const groupOf=(c,x)=>x.ids.map(id=>c.students.get(id)).filter(Boolean);
    const current=(c,slots)=>({...c,s:{...c.s,slots}});
    const movable=x=>!frozen(x);
    // Chemin augmentant : chaque donneur libère au plus un passage avant
    // d'accueillir le nouveau groupe. Aucun mouvement partiel n'est publié.
    function chain(c,job,juries,depth,budget) {
        if(--budget.n<0)return null;
        const direct=choices(c,job,juries)[0];
        if(direct)return c.s.slots.concat(direct.x);
        if(depth<=0)return null;
        for(const j of juries) {
            const rest=juries.filter(q=>q!==j);
            if(!rest.length||crew(c,j,j.members,job,null,true).errors.length)continue;
            for(const old of c.s.slots.filter(q=>q.jury===j.id&&movable(q))) {
                if(--budget.n<0)return null;
                const next=c.s.slots.filter(q=>q!==old);
                const fit=choices(current(c,next),job,[j])[0];
                if(!fit)continue;
                const result=chain(current(c,next.concat(fit.x)),groupOf(c,old),rest,depth-1,budget);
                if(result)return result;
            }
        }
        return null;
    }
    // Remonter depuis un jury peu chargé. Lorsqu'un déplacement direct
    // A → C est impossible, essayer B → C, puis A → B, sur des copies.
    function balanceLoad(c) {
        const juries=c.s.juries;
        const count=(slots,j)=>slots.reduce((n,x)=>n+(x.jury===j.id?x.ids.length:0),0);
        const dispersion=slots=>juries.reduce((n,j)=>n+count(slots,j)**2,0);
        let budget=480;
        function feed(slots,target,visited,before) {
            const sorted=juries.filter(j=>!visited.has(j.id)).sort((a,b)=>count(slots,b)-count(slots,a));
            for(const source of sorted) {
                for(const donor of slots.filter(x=>x.jury===source.id&&movable(x))) {
                    if(--budget<0)return null;
                    const draft=slots.filter(x=>x!==donor);
                    const fit=choices(current(c,draft),groupOf(c,donor),[target]).find(x=>!x.soft);
                    if(!fit)continue;
                    draft.push(fit.x);
                    if(dispersion(draft)<before)return draft;
                    if(visited.size===1&&count(slots,source)>count(slots,target)) {
                        const next=feed(draft,source,new Set([...visited,source.id]),before);
                        if(next)return next;
                    }
                }
            }
            return null;
        }
        while(budget>0) {
            const slots=c.s.slots;
            const ordered=juries.slice().sort((a,b)=>count(slots,a)-count(slots,b));
            if(!ordered.length||count(slots,ordered.at(-1))-count(slots,ordered[0])<2)break;
            const before=dispersion(slots);
            let better=null;
            for(const target of ordered) {
                if(count(slots,ordered.at(-1))-count(slots,target)<2)break;
                better=feed(slots,target,new Set([target.id]),before);
                if(better||budget<=0)break;
            }
            if(!better)break;
            c.s.slots=better;
        }
    }
    function smooth(c) {
        const {strategy}=c.s;
        const optimizeHours=strategy==='cost'||strategy==='school';
        // Déplacer les demi-journées de un ou deux candidats vers une autre
        // demi-journée du même jury. N'accepter que les déplacements complets.
        for(const j of c.s.juries) {
            const rows=c.s.slots.filter(x=>x.jury===j.id);
            const halves=unique(rows.map(x=>half(c,x)));
            for(const h of halves) {
                const small=c.s.slots.filter(x=>x.jury===j.id&&half(c,x)===h);
                if(!small.length||small.some(frozen)||small.flatMap(x=>x.ids).length>2)continue;
                const draft=c.s.slots.filter(x=>!small.includes(x));
                const active=new Set(draft.filter(x=>x.jury===j.id).map(x=>half(c,x)));
                if(!active.size)continue;
                for(const old of small) {
                    const item=choices(current(c,draft),groupOf(c,old),[j]).find(v=>active.has(half(c,v.x))&&!v.soft);
                    if(!item)break;
                    draft.push(item.x);
                }
                if(draft.length!==c.s.slots.length)continue;
                if(optimizeHours&&objective(c.s,draft)>objective(c.s,c.s.slots))continue;
                c.s.slots=draft;
            }
        }
        // Refermer les trous d'au moins 30 minutes sans avancer le début
        // de service du jury ni sacrifier une préférence d'aménagement.
        for(const j of c.s.juries) {
            const rows=c.s.slots.filter(x=>x.jury===j.id).sort(chronological);
            for(let i=1;i<rows.length;i++) {
                const old=rows[i],prev=rows[i-1];
                if(frozen(old)||half(c,prev)!==half(c,old)||bounds(c,old)[0]-bounds(c,prev)[1]<30)continue;
                const job=groupOf(c,old);
                if(c.s.late&&extra(job))continue;
                const draft=c.s.slots.filter(x=>x!==old);
                const fit=choices(current(c,draft),job,[j],old.date).find(v=>!v.soft&&half(c,v.x)===half(c,old)&&v.x.start<old.start&&bounds(c,v.x)[0]>=bounds(c,prev)[1]);
                if(!fit)continue;
                draft.push(fit.x);
                if(optimizeHours&&objective(c.s,draft)>objective(c.s,c.s.slots))continue;
                c.s.slots=draft;rows[i]=fit.x;
            }
        }
    }
    function objective(s,slots) {
        const r=stats({...s,slots});
        return s.strategy==='cost'?r.hours:r.cancelled;
    }
    function plan(s) {
        const slots=(s.slots||[]).filter(frozen).map(x=>({...x,ids:[...x.ids],members:[...x.members]}));
        const c=context({...s,slots});
        c.days=s.days.filter(d=>d.date).slice().sort((a,b)=>a.date.localeCompare(b.date)||min(a.start)-min(b.start));
        const held=new Set(slots.flatMap(x=>x.ids));
        const jobs=[...c.groups.values()].filter(g=>!g.some(p=>held.has(p.id)));
        const priority=g=>g.reduce((n,p)=>n+(key(p.langue)?100:0)+(p.off?.length||0)*50+(p.avoid?.length||0)*10+positive(p.extra)+1,0);
        jobs.sort((u,v)=>priority(v)-priority(u));
        const fixed=!!s.strategy&&!s.classMode&&!s.juries.some(j=>Array.isArray(j.rotation));
        const budget={n:1200};
        for(const pupils of jobs) {
            const option=choices(c,pupils)[0];
            if(option)c.s.slots.push(option.x);
            else if(fixed&&budget.n>0)c.s.slots=chain(c,pupils,s.juries,2,budget)||c.s.slots;
        }
        if(fixed) {
            if(s.strategy==='equity'||s.strategy==='balanced')balanceLoad(c);
            smooth(c);
        }
        return c.s.slots.sort(chronological);
    }

    // Un intervalle couvert par plusieurs cours ou groupes n'est décompté qu'une fois.
    function merge(ranges) {
        const out = [];
        for (const [a,b] of ranges.filter(([i,j]) => i<j).sort((x,y) => x[0]-y[0])) {
            const prev = out.at(-1);
            if (prev && a <= prev[1]) prev[1] = Math.max(prev[1],b);
            else out.push([a,b]);
        }
        return out;
    }
    const span = ranges => ranges.reduce((sum,[a,b]) => sum+b-a,0);
    const round = n => Math.round(n*100)/100;
    function stats(s) {
        const c = context(s);
        const placed = new Set(), rooms = new Set(), team = new Map(), issues = [];
        let end = '', cancelled = 0, idle = 0, overtime = 0;
        for (const x of s.slots) {
            for (const err of inspect(c,x)) issues.push(x.date + ' · ' + x.start + ' · ' + x.jury + ' — ' + err);
            x.ids.filter(id => c.students.has(id)).forEach(id => placed.add(id));
            const r = room(c.juries.get(x.jury));
            if (r) rooms.add(r);
            if (!(min(x.start) < min(x.end))) continue;
            const [arrival,stop]=bounds(c,x);
            if (!end || stop > min(end)) end = hour(stop);
            for (const id of unique(x.members)) {
                if (!team.has(id)) team.set(id,new Map());
                const days = team.get(id);
                if (!days.has(x.date)) days.set(x.date,[]);
                days.get(x.date).push([arrival,stop]);
            }
        }
        for (const p of s.students) if (!placed.has(p.id)) issues.push(name(p) + ' — sans passage');
        const loads = [];
        for (const [id,days] of team) {
            let count = 0, minutes = 0, covered = 0, holes = 0;
            for (const [date,ranges] of days) {
                const busy = merge(ranges);
                const lessons = (s.courses || []).filter(t => t.id===id && t.date===date && !t.annule)
                    .map(t => [min(t.start),min(t.end)]).filter(([a,b]) => busy.some(([i,j]) => overlaps(a,b,i,j)));
                cancelled += unique(lessons.map(([a,b]) => a+'-'+b)).length;
                count += ranges.length;
                minutes += span(busy);
                covered += span(merge(lessons)) + span(busy) - span(merge([...lessons,...busy]));
                // Un cours ou une pause programmée entre deux passages n'est pas un temps mort.
                const windows = s.days.filter(d => d.date===date);
                const pauses = windows.flatMap(d => (d.pauses || []).map(p => [min(p.start),min(p.end)]));
                const classes = (s.courses || []).filter(t => t.id===id && t.date===date && !t.annule)
                    .map(t => [min(t.start),min(t.end)]);
                for (let k=1; k<busy.length; k++) {
                    const a=busy[k-1][1], b=busy[k][0];
                    const active = merge(windows.map(w => [Math.max(a,min(w.start)),Math.min(b,min(w.end))]));
                    const omit = merge([...pauses,...classes]);
                    holes += span(merge([...active,...omit])) - span(omit);
                }
            }
            const extra = c.teachers.get(id)?.noHSE ? 0 : minutes-covered;
            idle += holes;
            overtime += extra;
            loads.push({id,count,minutes,covered,idle:holes,hours:round(extra/60)});
        }
        return {placed:placed.size,people:loads.length,rooms:rooms.size,end,idle,hours:round(overtime/60),
            cost:round(overtime*(Number(s.rate)||0)/60),cancelled,loads,issues};
    }
    function diagnose(s,juryId) {
        const c=context(s),j=c.juries.get(juryId);
        if(!j)return ['Jury introuvable'];
        const causes=new Map(),notes=[];
        const teams=j.rotation?j.rotation.map(r=>j.members.concat(r.id)):[j.members];
        let pool=0;
        for(const pupils of c.groups.values()) {
            const reasons=teams.map(ids=>crew(c,j,ids,pupils,null,true).errors);
            if(reasons.some(r=>!r.length))pool+=pupils.length;
            else for(const reason of unique(reasons.flat()))causes.set(reason,(causes.get(reason)||0)+pupils.length);
        }
        const n=s.slots.filter(x=>x.jury===juryId).flatMap(x=>x.ids).length;
        notes.push(n+' affectés · '+pool+' candidats compatibles sur '+s.students.length+' avant contrôle des horaires et plafonds.');
        if(!teams.length)notes.push('Aucune plage avec second membre.');
        if(!room(j))notes.push('Salle à renseigner.');
        for(const [why,count] of [...causes].sort((a,b)=>b[1]-a[1]).slice(0,5))notes.push(count+' · '+why);
        for(const id of unique(teams.flat())) {
            const t=c.teachers.get(id);if(!t)continue;
            if(t.max&&rule(s,'cap')!=='off')notes.push(name(t)+' · '+s.slots.filter(x=>x.members.includes(id)).flatMap(x=>x.ids).length+' sur '+t.max+' candidats dans la session.');
            if(t.off?.length)notes.push(name(t)+' · '+t.off.length+' indisponibilité(s).');
            if(rule(s,'own')!=='off'&&!c.classes.get(id).size)notes.push(name(t)+' · classes enseignées à vérifier.');
        }
        return notes;
    }
    const api = {plan,check,stats,timing,preferences,diagnose};
    if (typeof window !== 'undefined') window.OralPlan = api;
    if (typeof module !== 'undefined') module.exports = api;
})();
