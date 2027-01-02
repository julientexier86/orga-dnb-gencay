const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
test('Essai séparé du relais, six passages ou indisponibilité complète',()=>{
 const c={window:{},document:{getElementById:()=>({})},OralPlan:require('../js/oral/16-plan')};
 vm.runInNewContext(fs.readFileSync('js/essai_pronote.js','utf8'),c);
 const groups=[{prof:'FICTIF',lessons:[]},{prof:'AUTRE',lessons:[]}];
 assert.match(c.simulation35(groups,'2027-01-11'),/6 sur 6/);
 groups[1].lessons.push({start:'08:00',end:'18:00'});
 assert.match(c.simulation35(groups,'2027-01-11'),/0 sur 6/);
 assert.doesNotMatch(c.simulation35(groups,'2027-01-11'),/AUTRE|FICTIF/);
});
