/**
 * Relais local « Pont PRONOTE » pour Orga Exam (et autres pages autorisées).
 *
 * Pourquoi : PRONOTE n'autorise pas les appels venant d'une autre page web (pas de CORS).
 * Le relais tourne sur le Mac, n'écoute QUE 127.0.0.1, et transmet à PRONOTE en lecture seule.
 *
 * Défenses :
 *  - écoute sur 127.0.0.1 uniquement ; refus de toute connexion non locale ;
 *  - en-tête Host vérifié (protection contre le « DNS rebinding ») ;
 *  - Origin vérifiée (liste fermée) + en-tête « X-Pont-Pronote » obligatoire (force la vérification préalable du navigateur) ;
 *  - sans état : aucun identifiant, mot de passe ni session conservé après la réponse ;
 *  - une demande à la fois ; après 3 refus de connexion en 15 min, pause de 15 min (protège le compte du verrouillage) ;
 *  - toutes les requêtes vers PRONOTE passent par la garde (liste blanche lecture seule, hôte unique, journal).
 */
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { homedir } from "node:os";
import { join } from "node:path";
import { mkdirSync } from "node:fs";
import { installerGarde, journaliser, nombreRequetes } from "./garde";
import { seConnecter, recupererCours, etatPIN, BesoinPIN, CompteAModifier, UAI_RE, hotePronoteAutorise } from "./connexion";

export const PORT = 47800;
export const VERSION = "1.2.0";
export const ORIGINES = new Set(["https://julientexier86.github.io", "null"]);
const ORIGINE_LOCALE = /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/;
const HOTES = new Set([`127.0.0.1:${PORT}`, `localhost:${PORT}`]);

export function origineAutorisee(o: string | undefined): boolean {
  return !!o && (ORIGINES.has(o) || ORIGINE_LOCALE.test(o));
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

type Etat = { occupe: boolean; echecs: number[]; bloqueJusqua: number; derniereTentative: number };
const etat: Etat = { occupe: false, echecs: [], bloqueJusqua: 0, derniereTentative: 0 };

function repondre(res: ServerResponse, code: number, corps: unknown, origine?: string) {
  const h: Record<string, string> = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Vary": "Origin"
  };
  if (origineAutorisee(origine)) h["Access-Control-Allow-Origin"] = origine!;
  res.writeHead(code, h);
  res.end(JSON.stringify(corps));
}

function lireCorps(req: IncomingMessage, max = 8192): Promise<string> {
  return new Promise((ok, ko) => {
    let n = 0; const morceaux: Buffer[] = [];
    req.on("data", (c: Buffer) => { n += c.length; if (n > max) { ko(new Error("trop gros")); req.destroy(); } else morceaux.push(c); });
    req.on("end", () => ok(Buffer.concat(morceaux).toString("utf8")));
    req.on("error", ko);
  });
}

export function creerRelais(journal: string) {
  return createServer(async (req, res) => {
    const origine = req.headers.origin;
    const distant = req.socket.remoteAddress ?? "";
    const trace = (code: number, note = "") => journaliser(journal, `RELAIS   ${req.method} ${req.url} → ${code} (origine ${origine ?? "aucune"})${note ? " " + note : ""}`);

    // 1. Local uniquement, et Host attendu (anti DNS rebinding)
    if (!["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(distant) || !HOTES.has(String(req.headers.host ?? "").toLowerCase())) {
      trace(403, "hôte refusé"); res.writeHead(403); res.end(); return;
    }

    // 2. Vérification préalable du navigateur (CORS + accès au réseau local)
    if (req.method === "OPTIONS") {
      if (!origineAutorisee(origine)) { trace(403, "origine refusée"); res.writeHead(403); res.end(); return; }
      res.writeHead(204, {
        "Access-Control-Allow-Origin": origine!,
        "Access-Control-Allow-Methods": "GET, POST",
        "Access-Control-Allow-Headers": "Content-Type, X-Pont-Pronote",
        "Access-Control-Allow-Private-Network": "true",
        "Access-Control-Max-Age": "600",
        "Vary": "Origin"
      });
      res.end(); return;
    }

    const url = new URL(req.url ?? "/", `http://127.0.0.1:${PORT}`);

    if (req.method === "GET" && url.pathname === "/etat") {
      repondre(res, 200, { pont: "pronote", version: VERSION, occupe: etat.occupe }, origine); return;
    }

    if (req.method !== "POST" || url.pathname !== "/cours") { trace(404); repondre(res, 404, { erreur: "Adresse inconnue." }, origine); return; }

    // 3. Demande de cours : origine autorisée + en-tête dédié + JSON
    if (!origineAutorisee(origine) || req.headers["x-pont-pronote"] !== "1" || !String(req.headers["content-type"] ?? "").startsWith("application/json")) {
      trace(403, "demande non autorisée"); repondre(res, 403, { erreur: "Demande non autorisée." }, origine); return;
    }
    const maintenant = Date.now();
    etat.echecs = etat.echecs.filter((t) => maintenant - t < 15 * 60_000);
    if (etat.bloqueJusqua > maintenant) {
      const min = Math.ceil((etat.bloqueJusqua - maintenant) / 60_000);
      trace(429, "pause de sécurité"); repondre(res, 429, { erreur: `Trop de refus de connexion : pause de sécurité de ${min} min pour protéger votre compte PRONOTE.` }, origine); return;
    }
    if (etat.occupe || maintenant - etat.derniereTentative < 3000) { trace(429, "occupé"); repondre(res, 429, { erreur: "Une récupération est déjà en cours, patientez." }, origine); return; }

    let corps: { identifiant?: unknown; motDePasse?: unknown; pin?: unknown; du?: unknown; au?: unknown; demo?: unknown; uai?: unknown };
    try { corps = JSON.parse(await lireCorps(req)); } catch { trace(400); repondre(res, 400, { erreur: "Demande illisible." }, origine); return; }
    const { identifiant, motDePasse, pin, du, au } = corps;
    const demo = corps.demo === true;
    const uai = typeof corps.uai === "string" ? corps.uai.trim().toUpperCase() : "";
    if (!demo && !UAI_RE.test(uai)) { trace(400); repondre(res, 400, { erreur: "Code UAI de l'établissement manquant ou invalide (7 chiffres et une lettre)." }, origine); return; }
    if (typeof identifiant !== "string" || !identifiant.trim() || typeof motDePasse !== "string" || !motDePasse
      || (pin !== undefined && pin !== "" && typeof pin !== "string") || typeof du !== "string" || typeof au !== "string"
      || !DATE_RE.test(du) || !DATE_RE.test(au)) {
      trace(400); repondre(res, 400, { erreur: "Identifiant, mot de passe et dates (AAAA-MM-JJ) sont requis." }, origine); return;
    }
    const debut = new Date(du + "T00:00:00"), fin = new Date(au + "T23:59:00");
    if (!(fin >= debut) || (fin.getTime() - debut.getTime()) > 31 * 86_400_000) {
      trace(400); repondre(res, 400, { erreur: "Période invalide (31 jours au plus)." }, origine); return;
    }

    etat.occupe = true; etat.derniereTentative = maintenant;
    const avant = nombreRequetes();
    try {
      const { compte, classes, etablissement } = await seConnecter(
        { demo, uai, trousseau: false, journal },
        { identifiant: identifiant.trim(), motDePasse, pin: typeof pin === "string" && pin ? pin : undefined }
      );
      const cours = await recupererCours(compte, classes, debut, fin, true);
      trace(200, `${cours.length} cours, ${nombreRequetes() - avant} requêtes PRONOTE`);
      repondre(res, 200, {
        etablissement, uai: demo ? "" : uai, demo,
        recupereLe: new Date().toISOString(), du, au,
        classes: classes.map((c) => c.label), cours
      }, origine);
    } catch (e) {
      etatPIN.enCours = false;
      if (e instanceof BesoinPIN) { trace(401, "PIN demandé"); repondre(res, 401, { erreur: "Saisissez votre code PIN de double authentification.", besoinPIN: true }, origine); return; }
      if (e instanceof CompteAModifier) { trace(409); repondre(res, 409, { erreur: e.message }, origine); return; }
      const msg = e instanceof Error ? e.message : String(e);
      const refus = /refusé|challenge|PIN refusé|AES Key/i.test(msg);
      if (refus) {
        etat.echecs.push(Date.now());
        if (etat.echecs.length >= 3) { etat.bloqueJusqua = Date.now() + 15 * 60_000; etat.echecs = []; }
        trace(401, "connexion refusée");
        repondre(res, 401, { erreur: /PIN/i.test(msg) ? "Code PIN refusé." : "PRONOTE a refusé l'identifiant ou le mot de passe." }, origine); return;
      }
      trace(502, msg.slice(0, 120));
      repondre(res, 502, { erreur: `PRONOTE n'a pas répondu comme prévu : ${msg.slice(0, 200)}` }, origine);
    } finally {
      etat.occupe = false;
    }
  });
}

export async function demarrerRelais() {
  const dossier = process.platform === "darwin" ? join(homedir(), "Library", "Logs", "Pont-PRONOTE") : join(homedir(), ".pont-pronote");
  mkdirSync(dossier, { recursive: true, mode: 0o700 });
  const journal = join(dossier, "journal.log");
  installerGarde({
    hoteAutorise: hotePronoteAutorise,
    journal, pauseMs: 800, pinAutorise: () => etatPIN.enCours
  });
  const serveur = creerRelais(journal);
  await new Promise<void>((ok, ko) => { serveur.once("error", ko); serveur.listen(PORT, "127.0.0.1", ok); });
  journaliser(journal, `--- Relais démarré sur 127.0.0.1:${PORT} (v${VERSION})`);
  console.log(`Pont PRONOTE prêt sur http://127.0.0.1:${PORT} — journal : ${journal}`);
}
