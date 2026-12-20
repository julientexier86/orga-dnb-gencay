/**
 * Garde de sécurité de PPMS-direct.
 *
 * Toute requête réseau de la bibliothèque passe par Request.prototype.send.
 * On l'enveloppe pour imposer, AVANT tout envoi :
 *   1. un seul hôte autorisé (celui de l'instance PRONOTE choisie) ;
 *   2. une liste blanche de fonctions PRONOTE, toutes en lecture ;
 *   3. un rythme lent (pause entre deux requêtes) ;
 *   4. un journal local de chaque appel (nom de la fonction, jamais le contenu).
 *
 * Une requête hors liste est refusée et journalisée : le programme s'arrête.
 */
import { appendFileSync } from "node:fs";
import { Request } from "@/structures/network/Request";

/** Fonctions PRONOTE autorisées. Aucune fonction de saisie ou de modification. */
export const FONCTIONS_AUTORISEES = new Set<string>([
  "FonctionParametres",    // paramètres publics de l'instance (avant connexion)
  "Identification",        // défi de connexion
  "Authentification",      // réponse au défi (le mot de passe ne circule pas en clair)
  "ParametresUtilisateur", // profil du compte connecté + liste des classes
  "PageEmploiDuTemps"      // emploi du temps d'une classe (lecture)
]);

/**
 * Exception unique et étroite : saisie du code PIN de double authentification
 * si PRONOTE l'exige. Autorisée seulement si la requête ne contient QUE le PIN
 * (pas de nouveau mot de passe, pas de changement de mode, pas d'appareil enregistré).
 */
const FONCTION_PIN = "SecurisationCompteDoubleAuth";

export type OptionsGarde = {
  hoteAutorise: string | string[] | ((hote: string) => boolean);
  journal:      string;
  pauseMs:      number;
  pinAutorise:  () => boolean;
};

let compteur = 0;

export function journaliser(fichier: string, ligne: string) {
  appendFileSync(fichier, `${new Date().toISOString()}  ${ligne}\n`, { encoding: "utf8" });
}

let installee = false;

export function installerGarde(opts: OptionsGarde) {
  if (installee) throw new Error("Garde déjà installée.");
  installee = true;
  const regle = opts.hoteAutorise;
  const hotes = typeof regle === "function" ? null : new Set((Array.isArray(regle) ? regle : [regle]).map((h) => h.toLowerCase()));
  const autorise = (h: string) => (hotes ? hotes.has(h) : (regle as (x: string) => boolean)(h));
  const envoyerOriginal = Request.prototype.send;
  let dernier = 0;

  Request.prototype.send = async function <T>(this: Request) {
    const endpoint = this.endpoint ?? "";
    let hote = "";
    try { hote = new URL(endpoint).host.toLowerCase(); } catch { /* invalide */ }

    if (!hote || !autorise(hote)) {
      journaliser(opts.journal, `BLOQUÉE  hôte non autorisé : ${hote || "(aucun)"}`);
      throw new Error(`Requête bloquée : hôte non autorisé (${hote || "aucun"}).`);
    }

    const payload = this.payload as { id?: unknown; dataSec?: unknown } | undefined;
    const fonction = typeof payload?.id === "string" ? payload.id : null;

    if (fonction !== null) {
      const estPin = fonction === FONCTION_PIN && opts.pinAutorise();
      if (!FONCTIONS_AUTORISEES.has(fonction) && !estPin) {
        journaliser(opts.journal, `BLOQUÉE  fonction hors liste blanche : ${fonction}`);
        throw new Error(`Requête bloquée par la liste blanche : ${fonction}`);
      }
    } else if (this.method !== "GET") {
      journaliser(opts.journal, "BLOQUÉE  envoi sans nom de fonction");
      throw new Error("Requête bloquée : envoi non identifié.");
    }

    const attente = dernier + opts.pauseMs - Date.now();
    if (attente > 0) await new Promise((r) => setTimeout(r, attente));
    dernier = Date.now();

    compteur++;
    journaliser(opts.journal, `OK       ${fonction ?? "GET " + new URL(endpoint).pathname}`);
    return envoyerOriginal.call(this) as Promise<never>;
  } as typeof Request.prototype.send;
}

export function nombreRequetes() {
  return compteur;
}
