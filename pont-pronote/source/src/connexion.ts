/** Connexion sécurisée à l'Espace Direction et récupération des cours de toutes les classes. */
import { input, password, confirm } from "@inquirer/prompts";
import { execFileSync } from "node:child_process";
import { Instance } from "@/structures/Instance";
import { AdministratorAuthenticator } from "@/structures/authentication/AdministratorAuthenticator";
import { NOTSpace } from "@/types/authentication";
import { Detention } from "@/routes/PageEmploiDuTemps/Detention";
import type { Administrator } from "@/structures/users/Administrator";
import { journaliser } from "./garde";
import type { CoursPPMS } from "./rendu";

export const UAI_DEFAUT = "0860016A"; // Collège Jean Jaurès, Gençay
export const UAI_RE = /^\d{7}[A-Za-z]$/;
/** PRONOTE hébergé par Index Éducation : https://<uai>.index-education.net/pronote/ */
export const urlPronote = (uai: string) => `https://${uai.toLowerCase()}.index-education.net/pronote/`;
/** Hôtes que la garde laisse passer : instances hébergées par Index (un UAI) et le serveur de démonstration. */
export const hotePronoteAutorise = (h: string) => /^\d{7}[a-z]\.index-education\.net$/.test(h) || h === "demo.index-education.net";
export const URL_COLLEGE = urlPronote(UAI_DEFAUT);
export const URL_DEMO = "https://demo.index-education.net/pronote/";
const SERVICE_TROUSSEAU = "ppms-direct";

export type OptionsConnexion = { demo: boolean; uai?: string; identifiant?: string; trousseau: boolean; journal: string };
/** Identifiants fournis directement (mode relais) : aucune question posée dans le terminal. */
export type Identifiants = { identifiant: string; motDePasse: string; pin?: string };
export class BesoinPIN extends Error { constructor() { super("Code PIN de double authentification requis."); } }
export class CompteAModifier extends Error {}

/** Interrupteur partagé avec la garde : autorise la requête PIN uniquement pendant l'étape PIN. */
export const etatPIN = { enCours: false };
export type Classe = { kind: number; id: string; label: string };

function lireTrousseau(compte: string): string | null {
  if (process.platform !== "darwin") return null;
  try {
    return execFileSync("security", ["find-generic-password", "-s", SERVICE_TROUSSEAU, "-a", compte, "-w"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch { return null; }
}
function ecrireTrousseau(compte: string) {
  // « -w » sans valeur : macOS demande lui-même le mot de passe (il ne transite pas par ce programme).
  execFileSync("security", ["add-generic-password", "-U", "-s", SERVICE_TROUSSEAU, "-a", compte, "-w"], { stdio: "inherit" });
}

export async function seConnecter(o: OptionsConnexion, ids?: Identifiants): Promise<{ compte: Administrator; classes: Classe[]; etablissement: string }> {
  const uai = (o.uai ?? UAI_DEFAUT).trim();
  if (!o.demo && !UAI_RE.test(uai)) throw new Error(`Code UAI invalide : « ${uai} » (7 chiffres et une lettre).`);
  const url = o.demo ? URL_DEMO : urlPronote(uai);
  const silencieux = !!ids;
  const log = (m: string) => { if (!silencieux) console.log(m); };
  journaliser(o.journal, `--- Démarrage (${o.demo ? "DÉMO" : "COLLÈGE"}) ${url}`);
  log(`\n${o.demo ? "Serveur de DÉMONSTRATION Index" : "PRONOTE du collège"} — ${url}\n`);

  const instance = await Instance.createFromURL(url);
  const espace = instance.workspaces.find((w) => w.type === NOTSpace.ADMINISTRATOR);
  if (!espace) throw new Error("Espace Direction introuvable sur cette instance.");
  if (espace.delegated) throw new CompteAModifier("Dans cet établissement, l'Espace Direction passe par l'ENT : connexion directe impossible. Utilisez l'import par fichier.");

  const identifiant = ids?.identifiant ?? o.identifiant ?? await input({ message: "Identifiant PRONOTE (Espace Direction) :", required: true, default: o.demo ? "demonstration" : undefined });
  let mdp = ids ? ids.motDePasse : (o.trousseau ? lireTrousseau(identifiant) : null);
  const depuisTrousseau = mdp !== null;
  if (!mdp) mdp = await password({ message: "Mot de passe (saisie masquée, jamais enregistré sur disque) :", mask: "*" });

  const auth = new AdministratorAuthenticator(instance);
  await auth.credentials(identifiant, mdp);

  const secu = auth.security;
  if (secu.mustChangePassword) throw new CompteAModifier("PRONOTE demande de changer le mot de passe : faites-le dans le navigateur, puis relancez. (L'outil ne modifie jamais le compte.)");
  if (secu.mustEnterPIN) {
    if (ids && !ids.pin) throw new BesoinPIN();
    const pin = ids?.pin ?? await password({ message: "Code PIN de double authentification :", mask: "*" });
    secu.pin(pin); // l'appareil n'est PAS enregistré : PIN redemandé à chaque lancement
    etatPIN.enCours = true;
  } else if (secu.mustUpdatePIN) {
    throw new CompteAModifier("PRONOTE demande de définir un code PIN : faites-le dans le navigateur, puis relancez. (L'outil ne modifie jamais le compte.)");
  }

  let compte: Administrator;
  try { compte = await auth.finalize(); } finally { etatPIN.enCours = false; }
  if (!(compte.user as unknown as { ressource?: unknown }).ressource) {
    throw new Error("Connexion incomplète : PRONOTE n'a pas renvoyé le profil (étape de sécurité non validée ?).");
  }
  log(`✔ Connecté : ${compte.user.fullName}`);

  if (!ids && o.trousseau && !depuisTrousseau && process.platform === "darwin") {
    if (await confirm({ message: "Mémoriser le mot de passe dans le trousseau macOS (chiffré par le système) ?", default: false })) {
      console.log("macOS va vous redemander le mot de passe (deux fois) pour le ranger dans le trousseau :");
      ecrireTrousseau(identifiant);
    }
  }
  mdp = "";
  // L'Espace Direction liste les classes (genre 1) ET tous les groupes (genre 2 : langues, options, demi-groupes).
  // L'emploi du temps d'une classe contient déjà les cours de ses groupes : on n'interroge que les classes.
  const toutes = compte.user.classes;
  const classes = toutes.some((c) => c.kind === 1) ? toutes.filter((c) => c.kind === 1) : toutes;
  journaliser(o.journal, `Classes retenues : ${classes.length} sur ${toutes.length} ressources (groupes écartés)`);
  return { compte, classes, etablissement: instance.name ?? (o.demo ? "Serveur de démonstration Index" : `UAI ${uai.toUpperCase()}`) };
}

/** Une requête par classe, en série ; retenues (données individuelles d'élèves) jamais conservées. */
export async function recupererCours(compte: Administrator, classes: Classe[], debut: Date, fin: Date, silencieux = false): Promise<CoursPPMS[]> {
  const out = (m: string) => { if (!silencieux) process.stdout.write(m); };
  out(`→ ${classes.length} classes, du ${debut.toLocaleDateString("fr-FR")} au ${fin.toLocaleDateString("fr-FR")}\n`);
  const cours: CoursPPMS[] = [];
  for (const classe of classes) {
    out(`  · ${classe.label} … `);
    const edt = await compte.timetable(classe, {
      from: debut, to: fin,
      withAbsences: false, withClassCouncil: false, withStudentDetentions: false,
      withAvailabilities: false, withGridPreferences: false
    });
    let n = 0;
    for (const c of edt.lessons) {
      if (c instanceof Detention) continue;
      const l = c as unknown as { from: Date; to: Date; subject?: string; teachers: string[]; rooms: string[]; groups: string[]; staffs: string[]; canceled: boolean; status?: string };
      cours.push({
        classe: classe.label, debut: l.from.toISOString(), fin: l.to.toISOString(),
        matiere: typeof l.subject === "string" ? l.subject : "", profs: l.teachers, salles: l.rooms,
        groupes: l.groups, personnels: l.staffs, annule: l.canceled, statut: l.status ?? ""
      });
      n++;
    }
    out(`${n} cours\n`);
  }
  return cours;
}
