/**
 * Mode examens : produit, à partir des cours PRONOTE, les fichiers qu'Orga Exam sait déjà importer.
 *   - edt-cours-annules.csv  → Planning, zone « Cours annulés » (surveillances dues)
 *   - edt-cours-maintenus.csv→ Planning, zone « Cours maintenus »
 *   - edt-oral-AAAA-MM-JJ.csv→ Jurys, « un jury par classe » (cours du jour de l'oral)
 * Fonctions pures et testées : aucune requête ici.
 */
import type { CoursPPMS } from "./rendu";

export type ParametresExamens = {
  epreuves: string[];          // dates AAAA-MM-JJ des épreuves écrites
  oral?: string;               // date AAAA-MM-JJ de l'oral (facultatif)
  liberees: string[];          // libellés des classes libérées (classes qui composent)
  ignorer: RegExp;             // matières à écarter (examen saisi comme un cours dans EDT…)
};

export type Ligne = Record<string, string>;
export type ResultatExamens = {
  annules: Ligne[]; maintenus: Ligne[]; oral: Ligne[];
  compte: { ignoresExamen: number; profAbsent: number; annulesAutres: number; sansProf: number; doublons: number };
  profs: string[];
};

const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const deux = (n: number) => String(n).padStart(2, "0");
export const cleJour = (d: Date) => `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;
const jourTexte = (d: Date) => `${JOURS[d.getDay()]} ${deux(d.getDate())}/${deux(d.getMonth() + 1)}/${d.getFullYear()}`;
const heureTexte = (d: Date) => `${deux(d.getHours())}h${deux(d.getMinutes())}`;
const dureeTexte = (min: number) => `${Math.floor(min / 60)}h${deux(min % 60)}`;

/** « 3ème A », « 3e A », « 3EME-A » → « 3A » (même règle qu'Orga Exam). */
export function normaliserClasse(c: string): string {
  let s = c.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[°º]/g, "").replace(/\s+/g, "");
  s = s.replace(/^(\d)(?:EME|IEME|E)(?=[A-Z0-9])/, "$1");
  return s.replace(/-/g, "");
}

export function classesTroisieme(classes: string[]): string[] {
  return classes.filter((c) => normaliserClasse(c).startsWith("3"));
}

export function construireExamens(cours: CoursPPMS[], p: ParametresExamens): ResultatExamens {
  const libres = new Set(p.liberees.map(normaliserClasse));
  const jours = new Set(p.epreuves);
  const r: ResultatExamens = { annules: [], maintenus: [], oral: [], compte: { ignoresExamen: 0, profAbsent: 0, annulesAutres: 0, sansProf: 0, doublons: 0 }, profs: [] };
  const vus = { annules: new Set<string>(), maintenus: new Set<string>(), oral: new Set<string>() };
  const profs = new Set<string>();

  for (const c of cours) {
    const d = new Date(c.debut), f = new Date(c.fin);
    const jour = cleJour(d);
    const pourEpreuve = jours.has(jour), pourOral = p.oral === jour;
    if (!pourEpreuve && !pourOral) continue;

    if (p.ignorer.test(c.matiere)) { r.compte.ignoresExamen++; continue; }
    if (/absen/i.test(c.statut)) { r.compte.profAbsent++; continue; }
    const adultes = c.profs.filter((x) => x.trim());
    if (!adultes.length) { r.compte.sansProf++; continue; }

    const liberee = libres.has(normaliserClasse(c.classe));
    const duree = Math.max(1, Math.round((f.getTime() - d.getTime()) / 60000));

    for (const prof of adultes) {
      profs.add(prof);
      const base = { Professeur: prof, Classe: c.classe, "Matière": c.matiere };
      if (pourEpreuve) {
        // Classe libérée : le cours aurait dû avoir lieu → surveillance « due », même s'il est déjà annulé dans PRONOTE.
        // Autre classe : cours maintenu, sauf s'il est annulé (le professeur est alors libre).
        const cible = liberee ? "annules" : (c.annule ? null : "maintenus");
        if (cible === null) r.compte.annulesAutres++;
        else {
          const k = `${prof}|${c.debut}|${c.fin}`;
          if (vus[cible].has(k)) r.compte.doublons++;
          else { vus[cible].add(k); r[cible].push({ Date: `${jourTexte(d)} ${heureTexte(d)}`, "Durée": dureeTexte(duree), ...base }); }
        }
      }
      if (pourOral && (liberee || !c.annule)) {
        const k = `${prof}|${c.classe}|${c.debut}`;
        if (!vus.oral.has(k)) {
          vus.oral.add(k);
          r.oral.push({ Jour: jourTexte(d), "Heure début": heureTexte(d), "Durée": dureeTexte(duree), ...base });
        }
      }
    }
  }
  const tri = (a: Ligne, b: Ligne) => (a.Date ?? a.Jour! + a["Heure début"]).localeCompare(b.Date ?? b.Jour! + b["Heure début"]) || a.Professeur!.localeCompare(b.Professeur!);
  r.annules.sort(tri); r.maintenus.sort(tri); r.oral.sort((a, b) => a["Heure début"]!.localeCompare(b["Heure début"]!) || a.Classe!.localeCompare(b.Classe!));
  r.profs = [...profs].sort((a, b) => a.localeCompare(b, "fr"));
  return r;
}

/** CSV UTF-8 avec BOM, séparateur « ; » (lu par Excel et par Orga Exam). */
export function enCSV(lignes: Ligne[], colonnes: string[]): string {
  const echap = (v: string) => /[;"\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
  return "\uFEFF" + [colonnes.join(";"), ...lignes.map((l) => colonnes.map((c) => echap(l[c] ?? "")).join(";"))].join("\r\n") + "\r\n";
}

export const COLONNES_SURVEILLANCE = ["Date", "Durée", "Professeur", "Classe", "Matière"];
export const COLONNES_ORAL = ["Jour", "Heure début", "Durée", "Professeur", "Classe", "Matière"];
