// Données FICTIVES → fichiers du pont → lus par le VRAI code d'import d'Orga Exam.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import { construireExamens, enCSV, COLONNES_SURVEILLANCE, COLONNES_ORAL, classesTroisieme } from "../src/examens";
import type { CoursPPMS } from "../src/rendu";

const OE = process.env.OE ?? "/tmp/oe";
const req = createRequire(import.meta.url);
const XLSX = req(`${OE}/js/vendor/xlsx.full.min.js`);
const J = req(`${OE}/js/oral/12-jury-pp-core.js`);
let ok = 0, ko = 0; const t = (n: string, c: boolean, x = "") => { console.log((c ? "✔ " : "✖ ") + n + (x ? "  " + x : "")); c ? ok++ : ko++; };

const c = (classe: string, jour: string, h: string, min: number, prof: string[], matiere: string, annule = false, statut = ""): CoursPPMS => {
  const d = new Date(`${jour}T${h}:00`); const f = new Date(d.getTime() + min * 60000);
  return { classe, debut: d.toISOString(), fin: f.toISOString(), matiere, profs: prof, salles: ["101"], groupes: [], personnels: [], annule, statut };
};
const E1 = "2027-01-26", E2 = "2027-01-27", OR = "2027-01-28";
const cours: CoursPPMS[] = [
  c("3A", E1, "08:00", 55, ["M. ALPHA P."], "MATHEMATIQUES", true),          // annulé (examen) → dû
  c("3A", E1, "09:00", 55, ["Mme BRAVO M."], "FRANCAIS"),                     // → dû
  c("3A", E1, "08:00", 120, ["M. GOLF G.", "Mme HOTEL H."], "DNB BLANC"),     // examen saisi comme cours → écarté
  c("3B", E1, "10:15", 55, ["Mme CHARLIE C."], "ANGLAIS LV1"),                // groupe commun 3A/3B
  c("3A", E1, "10:15", 55, ["Mme CHARLIE C."], "ANGLAIS LV1"),                // doublon → 1 seule ligne
  c("4A", E1, "09:00", 55, ["M. ALPHA P."], "MATHEMATIQUES"),                 // maintenu
  c("5A", E1, "10:15", 55, ["M. DELTA D."], "EPS", true),                     // annulé autre classe → libre
  c("4A", E2, "14:30", 55, ["Mme ECHO E."], "SVT", false, "Prof. absent"),    // absent → écarté
  c("3B", E2, "13:30", 115, ["M. FOXTROT F."], "TECHNOLOGIE"),                // → dû, 1h55
  c("3A", OR, "08:00", 55, ["Mme BRAVO M."], "FRANCAIS", true),               // oral : cours 3A (annulé pour l'oral) gardé
  c("3A", OR, "09:00", 55, ["M. ALPHA P."], "MATHEMATIQUES"),
  c("4A", OR, "09:00", 55, ["Mme CHARLIE C."], "ANGLAIS LV1"),                // autre classe maintenue : sert à savoir qui est occupé
  c("5A", OR, "10:15", 55, ["M. DELTA D."], "EPS", true),                     // autre classe annulée → absent du fichier
];
t("3e détectées", JSON.stringify(classesTroisieme(["3A", "3ème B", "4A", "5A"])) === '["3A","3ème B"]');
const r = construireExamens(cours, { epreuves: [E1, E2], oral: OR, liberees: ["3A", "3B"], ignorer: /DNB|BREVET|EXAMEN|EPREUVE/i });
t("annulés : 4 lignes", r.annules.length === 4, JSON.stringify(r.annules.map((l) => l.Professeur)));
t("maintenus : 1 ligne", r.maintenus.length === 1);
t("oral : 3 lignes", r.oral.length === 3);
t("compteurs", r.compte.ignoresExamen === 1 && r.compte.profAbsent === 1 && r.compte.annulesAutres === 1 && r.compte.doublons === 1, JSON.stringify(r.compte));

const csvA = enCSV(r.annules, COLONNES_SURVEILLANCE), csvM = enCSV(r.maintenus, COLONNES_SURVEILLANCE), csvO = enCSV(r.oral, COLONNES_ORAL);
writeFileSync("/tmp/edt-cours-annules.csv", csvA); writeFileSync("/tmp/edt-oral.csv", csvO);
const lire = (csv: string) => { const wb = XLSX.read(new TextEncoder().encode(csv), { type: "array" }); return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: "" }); };

// --- Surveillances : on exécute la VRAIE fonction processEdtData d'Orga Exam dans un bac à sable
const src = readFileSync(`${OE}/js/planning_distribution.js`, "utf8");
const debutF = src.indexOf("function processEdtData(data, type) {");
let prof = 0, i = debutF; for (; i < src.length; i++) { if (src[i] === "{") prof++; if (src[i] === "}") { prof--; if (prof === 0) break; } }
const fnSrc = src.slice(debutF, i + 1);
const findKeySrc = readFileSync(`${OE}/js/data_import.js`, "utf8").match(/function findKey[\s\S]*?\n}\n/)![0];
const ctx: any = { DB: { exams: [{ date: "2027-01-26" }], edt: {} }, document: { getElementById: () => ({ set innerHTML(_v: string) {} }) }, console: { log() {}, warn() {} }, alert() {} };
vm.createContext(ctx); vm.runInContext(findKeySrc + fnSrc + "\nthis.processEdtData = processEdtData;", ctx);
for (const [type, csv, attendu] of [["edt_cancelled", csvA, 4], ["edt_maintained", csvM, 1]] as const) {
  try { ctx.processEdtData(lire(csv), type); } catch { /* la fin de la fonction touche au DOM ; les données sont déjà lues */ }
  const liste = ctx.DB.edt[type === "edt_cancelled" ? "cancelled" : "maintained"];
  t(`Orga Exam lit ${type} : ${liste.length}/${attendu}`, liste.length === attendu);
  if (type === "edt_cancelled") {
    const fox = liste.find((x: any) => x.profName.includes("FOXTROT"));
    t("date/heure/durée exactes (27/01 13h30, 115 min)", fox && fox.start.getDate() === 27 && fox.start.getMonth() === 0 && fox.startMin === 810 && fox.endMin - fox.startMin === 115, fox ? `${fox.start} ${fox.startMin}-${fox.endMin}` : "");
  }
}

// --- Oral : VRAIE fonction lireCoursDuJour
const o = J.lireCoursDuJour(lire(csvO), { dateOral: OR });
t(`Orga Exam lit l'oral : ${o.cours.length} cours, colonnes ${JSON.stringify(o.rapport.colonnes)}`, o.cours.length === 3 && o.rapport.illisibles === 0);
const alpha = o.cours.find((x: any) => x.prof.includes("ALPHA"));
t("oral : ALPHA 3A 9h00–9h55", alpha && alpha.classe === "3A" && alpha.debut === 540 && alpha.fin === 595);
console.log(`\n${ok} réussis, ${ko} échoués`); process.exit(ko ? 1 : 0);
