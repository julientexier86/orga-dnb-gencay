<p align="center">👉 <b><a href="https://github.com/julientexier86/orga-dnb-gencay/raw/main/pont-pronote/Pont-PRONOTE.zip">Télécharger le kit Pont PRONOTE (.zip)</a></b></p>

# Pont PRONOTE

Petit outil installé **sur l'ordinateur du personnel de direction**. Il lit en **lecture seule** les emplois du temps de l'**Espace Direction** de PRONOTE, pour :

- **Orga Exam** : le bouton **⚡ Récupérer depuis PRONOTE** remplit en un clic les cours annulés, les cours maintenus et les cours du jour de l'oral ;
- **le PPMS** : une page hors ligne « Où sont les classes ? », par classe, par salle ou pour toute la journée ;
- **les examens sans navigateur** : les mêmes fichiers CSV que l'export EDT, à importer dans Orga Exam.

Conçu au collège Jean Jaurès de Gençay (académie de Poitiers), décembre 2026.

---

## Avant de commencer

| Il faut | Pourquoi |
|---|---|
| Un **Mac** | les scripts d'installation sont pour macOS (Windows : pas encore) |
| **Node.js** (version LTS, gratuit) | moteur du relais : <https://nodejs.org> |
| PRONOTE **hébergé par Index Éducation** | adresse du type `https://<UAI>.index-education.net/pronote/` |
| Un **Espace Direction en connexion directe** | si l'Espace Direction passe par l'ENT, la connexion directe est impossible : l'outil le détecte et l'annonce |
| Le **code UAI** de l'établissement | pour trouver le bon PRONOTE (ex. `0860016A`) |
| L'**accord du chef d'établissement** | l'outil agit avec vos identifiants ; voir « À savoir » plus bas |

## Installer le relais pour Orga Exam (une seule fois)

1. Décompresser le kit où vous voulez, par exemple dans un dossier `Applications` de votre dossier personnel. **Ne plus le déplacer ensuite** : le relais démarre depuis cet emplacement.
2. Double-cliquer **`installer-relais.command`**.
   - Si macOS refuse d'ouvrir un fichier téléchargé : **clic droit → Ouvrir → Ouvrir**.
3. Le message « ✔ Pont PRONOTE installé et actif » confirme l'installation. Le relais redémarre tout seul à chaque ouverture de session.

Ensuite, dans [Orga Exam](https://julientexier86.github.io/orga-dnb-gencay/) :

1. renseigner les dates des épreuves et la date de l'oral ;
2. cliquer **⚡ Récupérer depuis PRONOTE**, dans le Planning ou à l'étape 1 de l'oral « un jury par classe » ;
3. saisir le **code UAI** (prérempli si le RNE est renseigné dans la configuration), l'identifiant et le mot de passe de l'**Espace Direction**, et le **code PIN** si PRONOTE le demande ;
4. au premier usage, le navigateur peut demander l'accès aux **appareils du réseau local** : **Autoriser**, c'est le relais ;
5. vérifier les statuts 🟢 / 🔴 / ⚪ des professeurs dans le planning.

Compter une quinzaine de secondes. Pour retirer le relais : `desinstaller-relais.command`.

**Safari** peut refuser l'accès au relais : utiliser alors Chrome, Edge ou Firefox.

## Les autres usages

| Double-cliquer | Pour |
|---|---|
| `ppms.command` | PPMS : page « Où sont les classes ? » dans `Documents/PPMS-direct/derniere.html` (fonctionne hors ligne, imprimable) |
| `examens.command` | fichiers pour Orga Exam (cours annulés, maintenus, oral) dans `Documents/Orga-Exam-PRONOTE/` |
| `essai-demo.command` | essai sur le serveur de démonstration d'Index (aucune donnée réelle) |

Ces commandes demandent le code UAI, l'identifiant, le mot de passe et, si besoin, le PIN dans la fenêtre du Terminal. Options : `--uai 0860016A` pour ne plus le taper, `--semaine` pour toute la semaine (PPMS), `--date AAAA-MM-JJ`.

## Ce qui est garanti

- **Lecture seule.** Seules cinq fonctions de consultation de PRONOTE sont autorisées (liste blanche). Toute saisie ou modification est refusée **avant** d'être envoyée, et consignée dans le journal.
- **Compte intact.** L'outil ne change ni mot de passe, ni PIN, ni appareils enregistrés. Si PRONOTE réclame un changement, il s'arrête et renvoie vers le navigateur. L'appareil n'est pas enregistré : le PIN est redemandé à chaque fois.
- **Rien n'est conservé.** Identifiant, mot de passe et PIN servent à la demande, puis sont oubliés.
- **Rien ne part ailleurs.** Le relais n'écoute que l'ordinateur (`127.0.0.1:47800`), n'accepte que la page d'Orga Exam (contrôle de l'origine, de l'hôte et d'un en-tête dédié) et ne contacte que PRONOTE (`*.index-education.net`).
- **Compte protégé.** Après trois refus de connexion en quinze minutes, le relais fait une pause de quinze minutes, pour que PRONOTE ne verrouille pas le compte.
- **Données minimales.** Classe, horaires, matière, salle et adultes. Aucune donnée d'élève : les retenues et les absences ne sont pas lues.
- **Traçabilité.** Le journal (`~/Library/Logs/Pont-PRONOTE/journal.log`, ou `Documents/PPMS-direct/journal.log`) contient la date et le nom de chaque fonction appelée, jamais un identifiant ni un contenu.

## À savoir

- **Ce n'est pas un outil d'Index Éducation.** Il dialogue avec PRONOTE comme le fait l'application mobile, grâce à la bibliothèque libre [Blocksnote](https://github.com/BlocksHub/Blocksnote) (licence MIT), corrigée pour PRONOTE 2026.2 (voir `PATCHES.md`). Les conditions d'Index interdisent l'ingénierie inversée ; le projet s'appuie sur l'exception d'interopérabilité de l'article L.122-6-1 du Code de la propriété intellectuelle. Chaque utilisateur agit avec ses propres identifiants et en reste responsable : à utiliser avec l'accord du chef d'établissement, responsable du traitement, et à inscrire au registre RGPD de l'établissement.
- **Une mise à jour de PRONOTE peut le rendre inutilisable**, pour tout le monde le même jour. L'**import par fichier** d'Orga Exam (export EDT en `.csv` ou `.xlsx`) reste alors la solution de secours, et il marche toujours.
- **Limites.** Seules les activités rattachées à une classe sont vues : une réunion ou une décharge sans classe n'apparaît pas. PRONOTE installé sur un serveur de l'établissement (non hébergé par Index) n'est pas pris en charge.

## En cas de problème

| Message | Que faire |
|---|---|
| « Le relais ne répond pas » (Orga Exam) | relancer `installer-relais.command` ; autoriser l'accès au réseau local dans le navigateur ; sous Safari, essayer Chrome |
| « PRONOTE a refusé l'identifiant ou le mot de passe » | utiliser les identifiants de l'**Espace Direction** (pas ceux de l'ENT) ; ne pas insister |
| « L'Espace Direction passe par l'ENT » | connexion directe impossible dans cet établissement : import par fichier |
| « Requête bloquée par la liste blanche » | la garde a fonctionné : ne pas contourner, signaler |
| Erreur après une mise à jour de PRONOTE | revenir à l'import par fichier et signaler le problème |

---

## Pour les développeurs

```
Pont-PRONOTE.zip          kit prêt à l'emploi (programme unique pont-pronote.mjs + scripts + LISEZMOI)
source/src/garde.ts       liste blanche des fonctions PRONOTE, hôtes autorisés, rythme, journal
source/src/connexion.ts   connexion Espace Direction (UAI, PIN), lecture des cours par classe
source/src/relais.ts      relais local 127.0.0.1:47800 pour Orga Exam (origine, Host, en-tête, sans état)
source/src/examens.ts     cours → fichiers Orga Exam (annulés, maintenus, oral)
source/src/rendu.ts       page PPMS hors ligne
source/vendor/blocksnote  bibliothèque Blocksnote figée et corrigée (PATCHES.md)
source/tests/             garde (serveur de démo, sans identifiants), hôtes, examens (lus par le vrai code d'Orga Exam), rendu
```

Reconstruire (Bun) : `cd source && bun install && bun run build` → `dist/pont-pronote.mjs`.
Tests : `bun tests/garde.test.ts`, `bun tests/hotes.test.ts`, `OE=.. TZ=Europe/Paris bun tests/examens.test.ts`.

Côté Orga Exam : `js/pont_pronote_core.js` (testé dans `tests/pont_pronote.test.js`) et `js/pont_pronote.js` (fenêtre, testée de bout en bout dans `tests/e2e/pont.e2e.js` avec un relais simulé).
