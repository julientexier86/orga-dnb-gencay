/**
 * Pont PRONOTE (Espace Direction) — lecture seule, exécution locale.
 *   node ppms-direct.mjs            → PPMS : « Où sont les classes ? » (page HTML hors ligne)
 *   node ppms-direct.mjs --examens  → Orga Exam : fichiers d'emploi du temps pour surveillances et oral
 */
import { input, confirm } from "@inquirer/prompts";
import { mkdirSync, writeFileSync, copyFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { journaliser, nombreRequetes, installerGarde } from "./garde";
import { genererPage, type Instantane } from "./rendu";
import { seConnecter, recupererCours, etatPIN, URL_DEMO, UAI_DEFAUT, urlPronote } from "./connexion";
import { demarrerRelais } from "./relais";
import { construireExamens, enCSV, classesTroisieme, COLONNES_SURVEILLANCE, COLONNES_ORAL } from "./examens";

type Options = {
  demo: boolean; semaine: boolean; date?: string; sortie?: string; identifiant?: string; trousseau: boolean;
  examens: boolean; epreuves?: string; oral?: string; liberees?: string; ignorer?: string; uai?: string;
};

function lireOptions(argv: string[]): Options {
  const o: Options = { demo: false, semaine: false, trousseau: false, examens: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--demo") o.demo = true;
    else if (a === "--semaine") o.semaine = true;
    else if (a === "--trousseau") o.trousseau = true;
    else if (a === "--examens") o.examens = true;
    else if (a === "--date") o.date = argv[++i];
    else if (a === "--sortie") o.sortie = argv[++i];
    else if (a === "--identifiant") o.identifiant = argv[++i];
    else if (a === "--epreuves") o.epreuves = argv[++i];
    else if (a === "--oral") o.oral = argv[++i];
    else if (a === "--liberees") o.liberees = argv[++i];
    else if (a === "--ignorer") o.ignorer = argv[++i];
    else if (a === "--uai") o.uai = argv[++i]!;
    else if (a === "--aide" || a === "-h") {
      console.log(`PPMS : node pont-pronote.mjs [--uai 0860016A] [--demo] [--semaine] [--date AAAA-MM-JJ] [--identifiant nom] [--trousseau] [--sortie dossier]
Relais : node pont-pronote.mjs --relais
Examens : node pont-pronote.mjs --examens [--uai 0860016A] [--epreuves AAAA-MM-JJ,AAAA-MM-JJ] [--oral AAAA-MM-JJ] [--liberees 3A,3B] [--ignorer "DNB|BREVET"]`);
      process.exit(0);
    }
  }
  return o;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const lireDate = (s: string) => new Date(s + "T00:00:00");
function enFrancais(s: string) {
  if (!s) return "";
  const m = s.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return m ? `${m[3]}-${m[2]!.padStart(2, "0")}-${m[1]!.padStart(2, "0")}` : s.trim();
}

function bornesPPMS(o: Options): { debut: Date; fin: Date } {
  const base = o.date ? lireDate(o.date) : new Date();
  base.setHours(0, 0, 0, 0);
  if (!o.semaine) {
    if (!o.date && base.getDay() === 0) base.setDate(base.getDate() + 1);
    const fin = new Date(base); fin.setHours(23, 59, 0, 0);
    return { debut: base, fin };
  }
  const lundi = new Date(base);
  lundi.setDate(base.getDate() + ((base.getDay() === 0 ? -6 : 1) - base.getDay()));
  const samedi = new Date(lundi); samedi.setDate(lundi.getDate() + 5); samedi.setHours(23, 59, 0, 0);
  return { debut: lundi, fin: samedi };
}

async function modePPMS(o: Options) {
  const sortie = o.sortie ?? join(homedir(), "Documents", "PPMS-direct");
  mkdirSync(sortie, { recursive: true, mode: 0o700 });
  const journal = join(sortie, "journal.log");
  await demanderUAI(o);
  garder(o, journal);
  const { compte, classes, etablissement } = await seConnecter({ demo: o.demo, uai: o.uai, identifiant: o.identifiant, trousseau: o.trousseau, journal });
  const { debut, fin } = bornesPPMS(o);
  const cours = await recupererCours(compte, classes, debut, fin);

  const inst: Instantane = {
    etablissement,
    demo: o.demo, recupereLe: new Date().toISOString(),
    periode: { debut: debut.toISOString(), fin: fin.toISOString() },
    classes: classes.map((c) => c.label), cours
  };
  const jour = debut.toISOString().slice(0, 10);
  const fichier = join(sortie, `ppms-${o.demo ? "demo-" : ""}${jour}${o.semaine ? "-semaine" : ""}.html`);
  writeFileSync(fichier, genererPage(inst), { encoding: "utf8", mode: 0o600 });
  copyFileSync(fichier, join(sortie, o.demo ? "derniere-demo.html" : "derniere.html"));
  journaliser(journal, `--- Fin PPMS : ${nombreRequetes()} requêtes, ${cours.length} cours, page ${fichier}`);
  console.log(`\n✔ ${cours.length} cours récupérés en ${nombreRequetes()} requêtes.\n✔ Page hors ligne : ${fichier}\n  Journal : ${journal}\n`);
}

async function modeExamens(o: Options) {
  // 1. Paramètres (demandés à l'écran s'ils ne sont pas passés en option) — AVANT la connexion
  const epreuvesTxt = o.epreuves ?? await input({
    message: "Dates des épreuves écrites (JJ/MM/AAAA, séparées par des virgules) :", required: true
  });
  const epreuves = epreuvesTxt.split(/[,\s]+/).filter(Boolean).map(enFrancais);
  const oralTxt = o.oral ?? await input({ message: "Date de l'oral (JJ/MM/AAAA, laisser vide s'il n'y en a pas) :" });
  const oral = oralTxt.trim() ? enFrancais(oralTxt) : undefined;
  for (const d of [...epreuves, ...(oral ? [oral] : [])]) if (!DATE_RE.test(d)) throw new Error(`Date illisible : « ${d} » (attendu JJ/MM/AAAA).`);
  const ignorer = new RegExp(o.ignorer ?? "DNB|BREVET|EXAMEN|EPREUVE|ÉPREUVE", "i");

  const sortie = o.sortie ?? join(homedir(), "Documents", "Orga-Exam-PRONOTE", `${[...epreuves].sort()[0] ?? oral}${o.demo ? "-demo" : ""}`);
  mkdirSync(sortie, { recursive: true, mode: 0o700 });
  const journal = join(sortie, "journal.log");

  // 2. Connexion et choix des classes libérées
  await demanderUAI(o);
  garder(o, journal);
  const { compte, classes, etablissement } = await seConnecter({ demo: o.demo, uai: o.uai, identifiant: o.identifiant, trousseau: o.trousseau, journal });
  const labels = classes.map((c) => c.label);
  let liberees = o.liberees ? o.liberees.split(/[,;]+/).map((s) => s.trim()).filter(Boolean) : classesTroisieme(labels);
  if (!o.liberees) {
    console.log(`Classes libérées détectées (3e) : ${liberees.join(", ") || "aucune"}`);
    if (!await confirm({ message: "Est-ce bien la liste des classes qui composent ?", default: true })) {
      const saisie = await input({ message: `Classes libérées, séparées par des virgules (parmi : ${labels.join(", ")}) :`, required: true });
      liberees = saisie.split(/[,;]+/).map((s) => s.trim()).filter(Boolean);
    }
  }

  // 3. Une seule requête par classe sur toute la période utile
  const dates = [...epreuves, ...(oral ? [oral] : [])].sort();
  const debut = lireDate(dates[0]!); const fin = lireDate(dates[dates.length - 1]!); fin.setHours(23, 59, 0, 0);
  const cours = await recupererCours(compte, classes, debut, fin);

  // 4. Fichiers Orga Exam
  const r = construireExamens(cours, { epreuves, oral, liberees, ignorer });
  const ecrire = (nom: string, contenu: string) => { writeFileSync(join(sortie, nom), contenu, { encoding: "utf8", mode: 0o600 }); return join(sortie, nom); };
  const fichiers: string[] = [];
  if (epreuves.length) {
    fichiers.push(ecrire("edt-cours-annules.csv", enCSV(r.annules, COLONNES_SURVEILLANCE)));
    fichiers.push(ecrire("edt-cours-maintenus.csv", enCSV(r.maintenus, COLONNES_SURVEILLANCE)));
  }
  if (oral) fichiers.push(ecrire(`edt-oral-${oral}.csv`, enCSV(r.oral, COLONNES_ORAL)));

  const rapport = [
    `Pont PRONOTE → Orga Exam — ${etablissement}`,
    `Récupéré le ${new Date().toLocaleString("fr-FR")} (${nombreRequetes()} requêtes, ${cours.length} cours lus)`,
    ``,
    `Épreuves : ${epreuves.join(", ") || "—"}    Oral : ${oral ?? "—"}`,
    `Classes libérées : ${liberees.join(", ")}`,
    ``,
    `edt-cours-annules.csv   : ${r.annules.length} lignes  → Planning, zone « Cours annulés » (surveillances dues)`,
    `edt-cours-maintenus.csv : ${r.maintenus.length} lignes  → Planning, zone « Cours maintenus »`,
    oral ? `edt-oral-${oral}.csv : ${r.oral.length} lignes  → Jurys, « un jury par classe »` : `(pas d'oral demandé)`,
    ``,
    `Écartés : ${r.compte.ignoresExamen} cours dont la matière ressemble à l'examen lui-même (${ignorer.source}),`,
    `          ${r.compte.profAbsent} cours avec professeur absent, ${r.compte.annulesAutres} cours annulés d'autres classes (professeur libre),`,
    `          ${r.compte.sansProf} cours sans professeur, ${r.compte.doublons} doublons (groupes communs à plusieurs classes).`,
    ``,
    `${r.profs.length} professeurs présents dans les fichiers.`,
    `À vérifier dans Orga Exam : dates des épreuves configurées AVANT l'import, et noms rapprochés (statuts 🟢/🔴/⚪).`,
    `Limite : seules les activités rattachées à une classe sont vues (pas les réunions ou décharges sans classe).`
  ].join("\n");
  ecrire("rapport.txt", rapport + "\n");
  journaliser(journal, `--- Fin EXAMENS : ${nombreRequetes()} requêtes, ${cours.length} cours`);
  console.log(`\n${rapport}\n\n✔ Dossier : ${sortie}\n`);
}

async function demanderUAI(o: Options) {
  if (o.demo || o.uai) return;
  o.uai = (await input({ message: "Code UAI de l'établissement (ex. 0860016A) :", required: true, validate: (v) => /^\d{7}[A-Za-z]$/.test(v.trim()) || "7 chiffres et une lettre" })).trim().toUpperCase();
}

function garder(o: Options, journal: string) {
  installerGarde({ hoteAutorise: new URL(o.demo ? URL_DEMO : urlPronote(o.uai ?? UAI_DEFAUT)).host, journal, pauseMs: 800, pinAutorise: () => etatPIN.enCours });
}

async function principal() {
  const o = lireOptions(process.argv.slice(2));
  if (process.argv.includes("--relais")) await demarrerRelais();
  else if (o.examens) await modeExamens(o); else await modePPMS(o);
}

principal().catch((e: unknown) => {
  console.error(`\n✖ ${e instanceof Error ? e.message : String(e)}\n`);
  if (e instanceof Error && e.stack) {
    const pile = e.stack.split("\n").slice(1, 4).map((l) => l.trim().replace(/\(.*\//, "(")).join("\n    ");
    console.error(`  Détail technique (sans donnée personnelle) :\n    ${pile}\n`);
  }
  process.exit(1);
});
