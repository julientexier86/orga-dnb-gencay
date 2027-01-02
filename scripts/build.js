// Prépare le dossier dist/ publié sur GitHub Pages : uniquement l'application
// (index.html, style.css, js/). Ni tests, ni scripts, ni configuration locale.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const dist = path.join(root, 'dist');
const A_PUBLIER = ['LIRE-MOI.txt','Test-PRONOTE.html','Oral.html','index.html', 'style.css', 'logo-orga-exam.svg', 'js'];

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist);
for (const item of A_PUBLIER) {
    fs.cpSync(path.join(root, item), path.join(dist, item), { recursive: true });
}
fs.writeFileSync(path.join(dist, '.nojekyll'), '');

let n = 0;
(function count(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) f.isDirectory() ? count(path.join(d, f.name)) : n++; })(dist);
console.log(`dist/ prêt : ${n} fichiers (${A_PUBLIER.join(', ')}).`);
