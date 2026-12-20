// Test réel, sans identifiants : poignée de main publique avec le serveur de DÉMO d'Index.
import { rmSync, readFileSync } from "node:fs";
import { installerGarde } from "../src/garde";
import { Instance } from "@/structures/Instance";
import { Session } from "@/structures/Session";
import { Settings } from "@/structures/Settings";
import { Request } from "@/structures/network/Request";
import { NOTSpace } from "@/types/authentication";

const J = "/tmp/ppms-test-journal.log"; rmSync(J, { force: true });
installerGarde({ hoteAutorise: "demo.index-education.net", journal: J, pauseMs: 300, pinAutorise: () => false });
let ok = 0, ko = 0; const t = (n: string, c: boolean) => { console.log((c ? "✔ " : "✖ ") + n); c ? ok++ : ko++; };

// 1. hôte étranger refusé
try { await new Request().setEndpoint("https://exemple.org/").send(); t("hôte étranger bloqué", false); }
catch (e) { t("hôte étranger bloqué", String(e).includes("hôte non autorisé")); }

// 2. poignée de main réelle (lecture publique) sur la démo, sans bydlg
const inst = await Instance.createFromURL("https://demo.index-education.net/pronote/");
const ws = inst.workspaces.find((w) => w.type === NOTSpace.ADMINISTRATOR)!;
t("Espace Direction présent sur la démo", !!ws);
const s = await Session.create(inst.source, ws);
t("session ouverte sans paramètre de contournement (id " + s.id + ")", !!s.id);
const st = await Settings.load(s);
t("FonctionParametres autorisée et lue", !!st);

// 3. fonction d'écriture refusée AVANT envoi
try { await s.manager.enqueueRequest(new Request().setPronotePayload(s, "SaisieAbsences", {})); t("SaisieAbsences bloquée", false); }
catch (e) { t("SaisieAbsences bloquée", String(e).includes("liste blanche")); }
try { await s.manager.enqueueRequest(new Request().setPronotePayload(s, "SecurisationCompteDoubleAuth", {})); t("changement de sécurité du compte bloqué", false); }
catch (e) { t("changement de sécurité du compte bloqué", String(e).includes("liste blanche")); }

const j = readFileSync(J, "utf8"); console.log("\n--- journal ---\n" + j);
t("journal sans contenu sensible", !/dataSec|password|mdp/i.test(j));
console.log(`\n${ok} réussis, ${ko} échoués`); process.exit(ko ? 1 : 0);
