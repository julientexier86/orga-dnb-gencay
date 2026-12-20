import { hotePronoteAutorise, urlPronote, UAI_RE } from "../src/connexion";
let ok = 0, ko = 0; const t = (n: string, c: boolean) => { console.log((c ? "✔ " : "✖ ") + n); c ? ok++ : ko++; };
t("UAI Gençay → bonne adresse", urlPronote("0860016A") === "https://0860016a.index-education.net/pronote/");
t("instance hébergée autorisée", hotePronoteAutorise("0860016a.index-education.net"));
t("démo autorisée", hotePronoteAutorise("demo.index-education.net"));
t("autre site refusé", !hotePronoteAutorise("pirate.example") && !hotePronoteAutorise("0860016a.index-education.net.pirate.example") && !hotePronoteAutorise("swie.index-education.com"));
t("UAI valide / invalide", UAI_RE.test("0860016A") && !UAI_RE.test("086001A") && !UAI_RE.test("0860016A/../x"));
console.log(`${ok} réussis, ${ko} échoués`); process.exit(ko ? 1 : 0);
