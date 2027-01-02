<p align="center"><img src="logo-orga-exam.svg" alt="Orga Exam" width="120"></p>

<h1 align="center">Orga Exam — Gençay</h1>

<p align="center"><b>Le poste de pilotage des examens du collège Jean Jaurès de Gençay.</b><br>
DNB blanc, DNB officiel et évaluations communes : de l'import des élèves en septembre au rapport de résultats en juillet.</p>

<p align="center">
<img alt="Données 100 % locales" src="https://img.shields.io/badge/données-100%25%20locales-000091">
<img alt="Fonctionne hors ligne" src="https://img.shields.io/badge/fonctionne-hors%20ligne-000091">
<img alt="Aucun serveur" src="https://img.shields.io/badge/serveur-aucun-000091">
<img alt="PDF à la charte de l'État" src="https://img.shields.io/badge/PDF-charte%20de%20l'État-E1000F">
<img alt="Tests automatiques" src="https://img.shields.io/badge/tests-automatiques-18753C">
<img alt="PRONOTE en direct" src="https://img.shields.io/badge/PRONOTE-en%20direct-5A3FE0">
</p>

<p align="center">👉 <b><a href="https://julientexier86.github.io/orga-dnb-gencay/">Ouvrir l'application</a></b></p>

---

## Pilotage des oraux

[Ouvrir le module Oral](https://julientexier86.github.io/orga-dnb-gencay/Oral.html) · [Lire le mode d’emploi](LIRE-MOI.txt) · [Télécharger l’application et les exemples fictifs](https://github.com/julientexier86/orga-dnb-gencay/releases/tag/oral-v3.2)

Dans **Documents**, choisir une édition puis **Word modifiable** ou **Télécharger le PDF**. Les 20 modèles reprennent les formats A4 et A3 du module classique. L’exercice de 36 ou 190 candidats permet de tester les jurys et les remplacements sans toucher au projet en cours. Les sauvegardes des utilisateurs restent locales.

## Sommaire

1. [En bref](#en-bref)
2. [⚡ Nouveau : les emplois du temps en direct depuis PRONOTE](#-nouveau--les-emplois-du-temps-en-direct-depuis-pronote)
3. [Démarrer](#démarrer)
4. [L'année avec Orga Exam](#lannée-avec-orga-exam)
5. [Ce que fait l'application](#ce-que-fait-lapplication)
6. [Les documents produits](#les-documents-produits)
7. [Vos données](#vos-données)
8. [Dépannage express](#dépannage-express)
9. [Pour aller plus loin](#pour-aller-plus-loin)
10. [Sous le capot](#sous-le-capot)
11. [Licence et mentions](#licence-et-mentions)

---

## En bref

Orga Exam rassemble dans une seule page tout ce qu'il faut pour organiser un examen au collège : élèves et aménagements, salles, répartition, surveillances, convocations, oral, secrétariat d'examen, notes, relevés et statistiques.

- **Rien à installer, rien en ligne.** L'application tourne dans le navigateur ; les données restent sur l'ordinateur et ne partent nulle part. (Seul le relais PRONOTE, facultatif, s'installe sur l'ordinateur.)
- **Des documents prêts à imprimer.** 58 PDF homogènes, à la charte graphique de l'État, plus des exports Excel, PowerPoint et agenda.
- **Pensée pour le jour J.** Tableau de bord, contrôles avant impression, suivi des absences et journal des incidents.
- **Branchée sur PRONOTE.** Les emplois du temps des jours d'examen se récupèrent en un clic, sans export ni fichier (voir ci-dessous).

---

## ⚡ Nouveau : les emplois du temps en direct depuis PRONOTE

Jusqu'ici, organiser les surveillances et l'oral demandait d'exporter les cours depuis EDT ou PRONOTE, de séparer les classes, puis d'importer deux ou trois fichiers. Le bouton **⚡ Récupérer depuis PRONOTE** fait tout cela en une fois.

### Ce que ça fait

En un clic, Orga Exam lit dans l'**Espace Direction** de PRONOTE les emplois du temps de toutes les classes pour les jours qui comptent, puis remplit directement :

| Où | Ce qui est rempli | À quoi ça sert |
|---|---|---|
| **Planning** | 🟢 cours annulés des classes qui composent | surveillances **dues** par les professeurs libérés |
| **Planning** | 🔴 cours maintenus des autres classes | professeurs **occupés**, jamais proposés |
| **Oral « un jury par classe »** | cours du jour de l'oral, toutes classes | **second membre** de chaque jury, heure par heure |

Les dates viennent de la configuration : dates des épreuves et date de l'oral. Les classes qui composent sont proposées à partir des classes des candidats.

### Comment s'en servir

1. **Une seule fois par ordinateur** : 👉 **[télécharger le kit Pont PRONOTE](https://github.com/julientexier86/orga-dnb-gencay/raw/main/pont-pronote/Pont-PRONOTE.zip)**, le décompresser, puis double-cliquer `installer-relais.command`. Le relais redémarre ensuite tout seul à chaque ouverture de session. Mode d'emploi complet : [`pont-pronote/`](pont-pronote/).
2. Renseigner les **dates des épreuves** et la **date de l'oral**.
3. Cliquer **⚡ Récupérer depuis PRONOTE**, dans le Planning ou à l'étape 1 de l'oral « un jury par classe ».
4. Saisir le **code UAI** de l'établissement (prérempli avec le RNE de la configuration), l'identifiant et le mot de passe de l'Espace Direction, et le **code PIN** si PRONOTE le demande.
5. Au premier usage, le navigateur peut demander l'accès aux **appareils du réseau local** ou aux **applications de cet appareil** : **Autoriser**, c'est le relais.
6. Vérifier dans le planning les statuts 🟢 / 🔴 / ⚪ des professeurs.

Compter une quinzaine de secondes : une lecture par classe.

### Pourquoi un relais

PRONOTE n'accepte pas qu'une page web l'interroge directement : son serveur refuse les appels venant d'un autre site. Le relais est un petit programme installé sur l'ordinateur. Il reçoit la demande d'Orga Exam et la transmet à PRONOTE.

### Ce qui est garanti

- **Lecture seule.** Le relais ne peut appeler que cinq fonctions de consultation de PRONOTE (liste blanche). Toute saisie ou modification est refusée **avant** d'être envoyée, et consignée dans un journal.
- **Rien n'est enregistré.** Identifiant, mot de passe et PIN servent à la récupération en cours, puis sont oubliés, par la page comme par le relais. L'appareil n'est pas enregistré dans PRONOTE : le PIN est redemandé à chaque fois.
- **Rien ne part sur Internet.** Le relais n'écoute que l'ordinateur lui-même (`127.0.0.1:47800`) et refuse toute autre page qu'Orga Exam. C'est la seule adresse autorisée par la politique de sécurité de l'application, et les tests le vérifient.
- **Compte protégé.** Après trois refus de connexion en quinze minutes, le relais fait une pause de quinze minutes, pour que le compte PRONOTE ne soit pas verrouillé.
- **Données minimales.** Seuls classe, horaires, matière, salle et professeurs sont lus. Aucune donnée d'élève n'est récupérée.

### Règles appliquées

- Un cours d'une classe qui compose compte comme **dû**, même si PRONOTE l'a déjà annulé à cause de l'examen.
- Un cours **annulé** d'une autre classe rend le professeur **libre** (⚪, heures supplémentaires possibles).
- Sont écartés : les cours dont la matière ressemble à l'examen lui-même (DNB, BREVET, EXAMEN, EPREUVE), les cours « professeur absent » et les retenues.

### Et si ça ne répond pas ?

**L'import par fichier reste toujours disponible**, exactement comme avant. Le bouton ⚡ s'ajoute à côté sans rien remplacer. Si le relais n'est pas installé, est arrêté, ou si une mise à jour de PRONOTE le rend momentanément inutilisable, on exporte les cours depuis EDT ou PRONOTE en `.csv` ou `.xlsx` et on les importe comme d'habitude. La fenêtre du bouton le rappelle d'elle-même. Les colonnes attendues sont décrites dans le [mode d'emploi technique](MODE_EMPLOI_TECHNIQUE.md#5-extraction-edt--pronote-pour-les-surveillances).

### À savoir

- **Accès non officiel.** Le relais dialogue avec PRONOTE comme le fait l'application mobile ; ce n'est pas un connecteur fourni par Index Éducation. Il agit avec les identifiants de la personne connectée, qui en reste responsable. À utiliser avec l'accord du chef d'établissement, responsable du traitement.
- **Espace Direction en connexion directe.** Si, dans un établissement, l'Espace Direction passe par l'ENT, la connexion directe est impossible : utiliser l'import par fichier.
- **Pour tous les collèges dont PRONOTE est hébergé par Index Éducation**, le code UAI suffit. **Pour l'instant sur Mac**, avec Node.js installé. Safari peut refuser l'accès au relais : utiliser alors Chrome, Edge ou Firefox.
- **Journal** du relais : `~/Library/Logs/Pont-PRONOTE/journal.log`. Il contient le nom des fonctions appelées, jamais un identifiant ni un contenu.

---

## Démarrer

**En ligne** : ouvrir <https://julientexier86.github.io/orga-dnb-gencay/>. Les données saisies restent dans le navigateur de l'ordinateur utilisé.

**En local** :

1. Télécharger ou cloner le dépôt.
2. Ouvrir `index.html` dans Chrome, Edge ou Firefox.

<details>
<summary>Le navigateur bloque les fichiers locaux ?</summary>

Lancer un petit serveur depuis le dossier du projet, puis ouvrir <http://localhost:8765> :

```bash
python3 -m http.server 8765
```
</details>

**Premiers réglages** (menu **Configuration**) : nom de l'établissement, ville, académie, année de session, type d'examen (DNB blanc, DNB officiel ou évaluation personnalisée), chef d'établissement, signature et logo.

---

## L'année avec Orga Exam

| Période | Ce qu'on fait dans l'application |
|---|---|
| Septembre – octobre | Configuration, import des élèves, des professeurs et des salles, saisie des aménagements |
| Novembre – décembre | Rétroplanning de l'équipe, répartition dans les salles, anonymat, planning des surveillances |
| 2 à 3 semaines avant | Convocations élèves, professeurs et AESH ; pochettes, affichages, étiquettes |
| Jour J | Tableau de bord : absences, retards, incidents, synthèse par épreuve |
| Après l'épreuve | Lots de copies, corrections, saisie des notes, relevés, statistiques |
| Mai – juin | Oral du DNB : candidats, jurys, passages, grilles, résultats, harmonisation |
| Juillet | Résultats officiels (CSV Cyclades), comparaison avec le DNB blanc, archives |

Le détail mois par mois est dans le **[calendrier d'utilisation](CALENDRIER_UTILISATION.md)**.

---

## Ce que fait l'application

### Pilotage
- **Tableau de bord** : checklist de préparation, contrôles de cohérence (salles en surcharge, élèves non placés, surveillances manquantes…), suivi du jour J et rapport de préparation.
- **Équipe** : rétroplanning calculé à partir de la date des épreuves (tâches, responsables, retards, rappels « cette semaine », export agenda `.ics` avec rappel la veille) et équité des surveillances (cible au prorata de la quotité, exemptions, propositions de rééquilibrage sans conflit).
- **Configuration** : identité de l'établissement, session, logo, signature, profils d'épreuves propres à chaque type d'examen.

### Données
- **Élèves, salles, professeurs** : import depuis Pronote, EDT ou un tableur, avec reconnaissance automatique des colonnes.
- **Aménagements** : tiers-temps, ordinateur, lecteur, scripteur, AESH, salles dédiées et salles individuelles.
  - **Règle des salles** appliquée par l'assistant de répartition (modifiable aménagement par aménagement, dans « Codes & Couleurs ») :
    - salle individuelle : seulement les élèves avec secrétaire scripteur (cochez « Salle individuelle » et, pour un tiers-temps, « Tiers Temps ») ;
    - salle de reformulation, commune : tout ce qui relève d'une aide orale (reformulation, séquençage, explicitation, lecture à voix haute), dans les salles cochées « Reformulation » ;
    - tiers-temps dans leurs salles ; la dictée aménagée n'impose pas de salle particulière.
  - **Import INCLUSCOL** : le bouton « Importer INCLUSCOL » ouvre un panneau dans l'onglet, sans quitter l'écran. On y dépose (ou choisit) l'extraction Excel d'INCLUSCOL, avec les codes `MH…` séparés par des virgules.
    - Chaque candidat est retrouvé par nom et prénom, avec la date de naissance pour départager les homonymes.
    - Un aperçu montre les élèves retrouvés, ceux qui manquent et les codes inconnus. Il signale aussi quand le fichier contient les demandes plutôt que les décisions.
    - Les aménagements sont ajoutés à ceux déjà saisis, sans en retirer. Un nouvel import conserve les exceptions décidées par l'établissement.
    - Les codes qui ont déjà un équivalent reprennent son comportement : MH102 → `TTEMPS`, MH513 → `SCRIPT`, MH533 → `AESH`, MH421 → `ORDI`, MH611 → `DICT`… Les autres sont créés sous leur code MH, avec leur libellé officiel (nomenclature DNB, session 2027).
    - Téléphones, mails et type de plan (PAP, PPS, PAI) ne sont ni lus ni conservés.
  - **Exceptions** : le bouton ✏️ devant chaque élève déplie le détail de ses aménagements.
    - On peut y retirer un aménagement prévu, en ajouter un autre choisi dans la nomenclature, et noter un motif ou une précision.
    - Les élèves modifiés portent la mention « exception » ; les codes retirés restent visibles (« Non retenus par l'établissement ») et « Revenir à l'import » annule les changements.
    - La fiche PDF signale les ajouts, les retraits et le motif.
  - **Fiche PDF par élève** : elle s'obtient au moment de l'import (« Ajouter et télécharger les fiches PDF ») ou par « Imprimer la liste » → « Fiche par élève ».
    - Pour chaque élève, avec sa classe et sa salle, chaque aménagement est rangé par rubrique (temps, locaux, sujets, aides techniques, aides humaines, adaptations, dispenses), avec son code MH et son libellé officiel.
    - Sous chaque aménagement figure ce qu'il faut prévoir : horaires tiers-temps, ordinateur près d'une prise, sujets agrandis à commander, secrétaire, AESH, coupon pour le correcteur…
  - **Par type d'aménagement** : un clic sur un code (« Codes & Couleurs ») filtre les élèves. Le compteur indique combien d'élèves ont chaque aménagement. « Trier par type d'aménagement » regroupe la liste par aménagement, et la liste imprimable propose la même vue en PDF.

### Répartition et surveillances
- **Répartition** : assistant automatique (alphabétique, par classe, salles tiers-temps), glisser-déposer, verrouillage, contrôle des capacités.
- **Anonymat** : codes uniques et aléatoires, listes globales ou par classe.
- **Planning des surveillances** : automatique ou manuel, vue par salle ou par professeur, import de l'emploi du temps (cours dus, maintenus ou en heures supplémentaires) et bilan des heures par enseignant.
- **Récupération directe depuis PRONOTE** : bouton « ⚡ Récupérer depuis PRONOTE » (planning et oral), via le relais local « Pont PRONOTE » installé une fois sur l'ordinateur — lecture seule, rien n'est enregistré ([détails](#-nouveau--les-emplois-du-temps-en-direct-depuis-pronote)).

### Convocations et secrétariat
- **Convocations** : élèves (écrit et oral sur le même document), professeurs (surveillances seules ou avec l'oral), AESH individuelles, émargement de remise.
- **Secrétariat** : pochettes d'organisation, de surveillants, de matières et de correction, affichages de salle, étiquettes de table et de copies, coupons d'aménagement, lots de copies, bordereaux et enveloppes pour les commissions, Local 86.

### Oral du DNB
Candidats, jurys et salles, répartition automatique avec pauses et langues, glisser-déposer, grille d'évaluation, convocations, pochettes de jury, émargements, saisie des notes, procès-verbal, harmonisation entre jurys et statistiques.

Deux organisations des jurys au choix (onglet **Jurys**) :

- **Jurys fixes** : chaque professeur reste dans le même jury toute la journée.
- **Un jury par classe**, pensé pour l'oral blanc. Le professeur principal préside le jury de sa classe toute la journée. Le second membre change d'heure en heure : c'est le professeur qui aurait eu la classe à cette heure, d'après l'emploi du temps du jour importé depuis EDT ou Pronote.
  - Les heures sans second membre sont signalées, avec des professeurs libérés ou libres à proposer. Aucun élève n'y est placé, et désigner quelqu'un relance la répartition.
  - **🧭 Rationaliser les jurys** : un bouton repère les professeurs attendus à deux endroits en même temps, y compris quand le dernier passage d'une heure déborde sur l'heure suivante ailleurs. Il propose ensuite des échanges de seconds membres pour qu'un professeur reste dans la même salle (Y en 3A, 3B puis 3C → Y garde un seul jury) et comble les heures à pourvoir par un professeur déjà dans le jury ou libéré à cette heure. Avant / après à valider, annulation possible.
  - **Bilan des enseignants sollicités** : pour chaque président, second membre ou membre de jury complémentaire, ses cours annulés ou substitués ce jour-là, son temps en jury, le temps en plus de son emploi du temps (**HSE** : une heure de cours d'une autre classe que le jury fait sauter est substituée, jamais payée) et son **coût** au taux choisi (barème 2025-2026 : 42,32 € pour un certifié classe normale). Export Excel.
  - Des jurys complémentaires, aux membres fixes, accueillent les élèves qui n'ont pas de place dans le jury de leur classe.
  - Un tableau des rotations et des convocations des membres de jury sont produits.
  - Voir le [mode d'emploi](MODE_EMPLOI_TECHNIQUE.md#6-cours-du-jour-de-loral-un-jury-par-classe).

### Résultats et statistiques
- **Notes du DNB blanc** : saisie ou import, détail HG/EMC et sciences, simulation des mentions (60 % épreuves, 40 % contrôle continu), relevés de notes.
- **Corrections** : répartition des lots entre correcteurs.
- **Statistiques** : graphiques et tableaux par classe, sexe et discipline, mentions, rapports PDF et PowerPoint (dont la synthèse : carte de chaleur classes × disciplines, une page par classe, faits marquants).
- **DNB officiel** : import du CSV Cyclades, comparaison élève par élève avec le DNB blanc, archive annuelle pour comparer les sessions.

---

## Les documents produits

L'application génère **58 documents PDF**, regroupés ainsi :

| Domaine | Documents |
|---|---|
| Salles et élèves | listes d'affichage, feuilles d'émargement, liste d'anonymat, étiquettes de copies et de table, récapitulatif des salles, liste des aménagements, coupons d'aménagement |
| Convocations | élèves, professeurs (surveillances seules ou avec l'oral), AESH, émargement de remise |
| Surveillances | tableau et planning des surveillances, bilan des heures supplémentaires, pochettes de surveillants avec procès-verbal de salle |
| Secrétariat | pochettes d'organisation, de matières et de correction, affichages, bordereaux de lots, pochettes de commission, couvertures d'enveloppes, Local 86 |
| Jour J | synthèse de préparation, absences et retards, synthèse par épreuve, journal du jour J, fiche de salle |
| Résultats | relevés de notes et leurs pochettes, comparatif, rapport statistique, rapport de synthèse |
| Oral | plannings et affichages, grille et fiches d'évaluation, pochettes de jury, émargements, bordereaux, convocations élèves et professeurs, résultats, harmonisation, statistiques, composition des jurys ; en jury par classe : tableau des rotations, convocations des membres de jury |
| Équipe | rétroplanning, équité des surveillances |

**Tous suivent la charte graphique de l'État** :

- bloc-marque « République française » (Marianne, intitulé, devise) en haut à gauche ;
- police Marianne, Bleu France `#000091` pour les titres et tableaux, Rouge Marianne `#E1000F` pour les alertes ;
- en-tête commun : établissement, académie, session, et logo du collège à droite s'il a été chargé ;
- pied de page numéroté : établissement, session, date de génération, « page x / y » (sauf documents à découper, plier ou afficher) ;
- dates au format français, année de session unique, noms de fichiers sans accents ni espaces.

S'y ajoutent des exports **Excel** (listes, planning, équité, résultats), **PowerPoint** (rapports statistiques) et **agenda** (`.ics` du rétroplanning).

---

## Vos données

### Où elles sont
Tout est enregistré dans le navigateur de l'ordinateur utilisé. Aucune donnée n'est envoyée sur Internet : la page l'interdit elle-même (politique de sécurité du contenu) et les tests le vérifient. La seule adresse autorisée est le relais Pont PRONOTE de l'ordinateur lui-même (`127.0.0.1`). Les identifiants PRONOTE ne sont jamais enregistrés.

### Sauvegarder
La sauvegarde automatique tourne en continu, mais elle vit dans le navigateur : un nettoyage du stockage peut tout effacer. Le bon réflexe est le bouton **Sauvegarder Projet**, qui produit un fichier `.data` complet à garder hors de la machine. À faire :

- avant une nouvelle répartition, un planning automatique ou un import ;
- avant une grosse modification de configuration ;
- avant l'impression finale ;
- en fin de session, pour archive.

Pour reprendre un projet ou changer d'ordinateur : **Ouvrir un projet (.data)** en bas du menu. Un fichier qui n'est pas un projet est refusé, un projet incomplet est complété, et tout contenu suspect est neutralisé à l'ouverture.

### Protéger
- **Poste partagé** : le bouton **Effacer les données de ce navigateur** supprime le projet en cours et toutes les sauvegardes internes. Les fichiers `.data` enregistrés ailleurs ne sont pas touchés.
- Les fichiers `.data` et les exports contiennent des données d'élèves mineurs (aménagements, notes) : les ranger dans un dossier protégé et les supprimer à la fin de la durée de conservation fixée par l'établissement.
- **Ne jamais déposer d'export (CSV, Excel, PDF, .data) dans le dossier du projet** : le dépôt GitHub est public. Le `.gitignore` et le script `sauvegarder.command` bloquent ces fichiers, mais la meilleure protection reste de les ranger ailleurs.

---

## Dépannage express

| Symptôme | Réflexe |
|---|---|
| Un changement n'apparaît pas | Recharger complètement la page, puis régénérer le document (un PDF déjà téléchargé ne se met pas à jour) |
| Mauvais examen ou mauvaise année sur les documents | **Configuration** : vérifier le type d'examen et la session, puis régénérer |
| L'académie ou le logo manquent sur les PDF | **Configuration** : renseigner le champ Académie, charger le logo |
| Un élève n'a pas de salle | **Répartition** : vérifier la zone tampon et les capacités ; sa convocation indique alors seulement l'oral |
| Les résultats officiels ne s'affichent pas | Utiliser le CSV Cyclades d'origine, contrôler le nombre d'élèves importés et non rapprochés |
| Totaux statistiques étonnants | Chercher les élèves sans sexe, sans notes ou en double |
| Problème d'import (colonnes, EDT, heures à zéro…) | Voir le [dépannage des imports](MODE_EMPLOI_TECHNIQUE.md#11-dépannage-des-imports) |
| ⚡ « Le relais ne répond pas » | Installer ([kit](https://github.com/julientexier86/orga-dnb-gencay/raw/main/pont-pronote/Pont-PRONOTE.zip)) ou relancer `installer-relais.command` ; accepter l'accès au réseau local dans le navigateur ; sous Safari, essayer Chrome. En attendant : **import par fichier** |
| ⚡ « PRONOTE a refusé l'identifiant ou le mot de passe » | Vérifier les identifiants de l'**Espace Direction** (pas ceux de l'ENT) ; ne pas insister : pause de sécurité après 3 refus |
| ⚡ Un professeur sans statut 🟢/🔴/⚪ après récupération | Son nom diffère entre PRONOTE et la liste des professeurs : harmoniser l'orthographe |

---

## Pour aller plus loin

| Guide | Pour répondre à… |
|---|---|
| 🗓️ **[Calendrier d'utilisation](CALENDRIER_UTILISATION.md)** | « On est en décembre, je fais quoi ? » — le fil de l'année, module par module |
| 🔧 **[Mode d'emploi technique](MODE_EMPLOI_TECHNIQUE.md)** | « Quelles colonnes dans mon fichier ? » — imports, EDT, heures, notes, CSV Cyclades |
| 🔍 **[Audit](AUDIT.md)** | L'état du code, les corrections apportées et ce qui reste à faire |

---

## Sous le capot

JavaScript sans framework ni outil de compilation. Toutes les bibliothèques sont copiées dans `js/vendor/` : l'application fonctionne entièrement hors ligne.

### Organisation du code

```text
index.html                      Interface : menu et écrans
style.css                       Styles (thème « La fabrique » en fin de fichier)
logo-orga-exam.svg              Logo animé de l'application

js/globals.js                   Base de données locale, nettoyage et normalisation des données
js/calculs_dnb.js               Calculs du DNB : moyennes, sciences, HG/EMC, 40/60, mentions
js/anonymat.js                  Codes d'anonymat uniques et aléatoires
js/config.js                    Configuration de l'établissement et des examens
js/exam_foundations.js          Profils d'examen, sauvegardes nommées, en-tête des PDF
js/data_import.js               Import de données
js/import_extended.js           Reconnaissance des colonnes Excel/CSV
js/pont_pronote_core.js         Cours PRONOTE → lignes des imports EDT (testé)
js/pont_pronote.js              Fenêtre « Récupérer depuis PRONOTE » (relais local 127.0.0.1:47800)
js/data_management.js           Élèves, salles et professeurs
js/teachers_amenagements.js     Aménagements
js/students_rooms.js            Répartition et affichage des salles
js/ui_extra.js                  Salles spéciales
js/planning_distribution.js     Planning des surveillances, bilan HSE, convocations professeurs
js/export_pdf_excel.js          Exports administratifs, convocations élèves, ouverture des projets
js/labels_engine.js             Étiquettes de table et de copies
js/v12_features.js              Secrétariat : pochettes, affichages, lots, correcteurs, AESH, Local 86
js/grades_simulation.js         Notes, simulation et relevés du DNB blanc
js/grades_extended.js           Saisie des notes, détails HG/EMC et sciences
js/datavis.js                   Statistiques, comparaison, sauvegarde automatique
js/datavis_reports.js           Rapports de synthèse PDF et PowerPoint
js/dashboard.js                 Tableau de bord, contrôles, jour J
js/organisation_core.js         Rétroplanning, équité des surveillances, agenda .ics
js/organisation.js              Écran « Équipe » et encart du tableau de bord
js/oraux_liens.js               Lien entre l'oral et les convocations de l'écrit
js/oral/01…11-*.js              Oral du DNB, un fichier par étape
js/oral/12-jury-pp-core.js      Jury par classe : lecture des cours du jour, rotation des seconds membres
js/oral/13-jury-pp.js           Jury par classe : écran, répartition, documents
js/fenetres.js                  Fenêtres accessibles (formulaires, choix)
js/ui.js                        Navigation et rafraîchissements
js/securite.js                  Nettoyage avant affichage, effacement des données, menu mobile
js/pdf_charte.js                Socle commun des PDF : charte de l'État (voir ci-dessous)

js/vendor/                      jsPDF 4.2.1, jsPDF-AutoTable 5.0.9, SheetJS 0.20.3 (cdn.sheetjs.com), Chart.js ; PptxGenJS et ExcelJS chargés au premier export ; Font Awesome
js/vendor/charte-etat-ressources.js   Police Marianne et image du bloc-marque

tests/                          Tests automatiques (npm test)
tests/e2e/                      Tests de bout en bout dans Chromium (npm run test:e2e)
scripts/build.js                Prépare dist/, le dossier publié sur GitHub Pages
sauvegarder.command             Envoi du code vers GitHub, en refusant tout fichier de données
```

### Créer ou modifier un PDF

Tous les PDF passent par `js/pdf_charte.js`, chargé juste après jsPDF. Il :

- remplace Helvetica par Marianne et convertit les anciennes couleurs vers la palette de l'État ;
- ajoute le pied de page numéroté et normalise le nom du fichier à l'enregistrement ;
- fournit les outils communs.

| Outil | Usage |
|---|---|
| `drawExamPdfHeader(doc, { title, subtitle, y, compact })` | En-tête commun ; renvoie la position où commencer le contenu |
| `addSmartLogo(doc, x, y, taille)` | Bloc-marque seul, dans un emplacement réservé |
| `PDF_CHARTE.couleurs` | `bleu`, `rouge`, `texte`, `gris`, `fond`, `bleuFond`, `vert`, `orange`… |
| `PDF_CHARTE.dateFR()` / `anneeSession()` / `salle(nom)` | Date française, année de session, libellé de salle sans doublon |

Un nouveau document doit simplement commencer par `drawExamPdfHeader`, puis s'ajouter à `tests/e2e/fixtures/generateurs-pdf.js` pour être contrôlé.

### Tester

```bash
npm test          # syntaxe, ESLint, calculs du DNB, anonymat, sécurité, socle PDF, jury par classe, hors ligne
npm run test:e2e  # parcours complets dans Chromium (CHROME_PATH=… si Chrome est déjà installé)
npm run build     # prépare dist/
```

Les tests de bout en bout ouvrent tous les écrans, vérifient la sécurité, la répartition, l'anonymat, les exports, l'affichage mobile et l'accessibilité. Ils génèrent aussi les 58 PDF sur un projet fictif et refusent :

- un générateur qui plante ou ne produit rien ;
- un texte « undefined », une date à l'américaine, une mauvaise année de session ou un « Salle Salle » ;
- un texte écrit hors de la page ;
- l'absence du bloc-marque ou du pied de page.

### Publier

Chaque envoi sur la branche `main` lance GitHub Actions : tests, puis tests de bout en bout, puis construction de `dist/`, puis publication sur GitHub Pages. Si un test échoue, rien n'est publié.

---

## Licence et mentions

Usage interne à l'établissement. Le projet n'est pas destiné à une diffusion publique sans adaptation de la gestion des données et des responsabilités associées.

Le kit **Pont PRONOTE** (dossier `pont-pronote/`) est publié sous licence MIT ; il inclut la bibliothèque Blocksnote (MIT). Il n'est ni édité ni approuvé par Index Éducation ; PRONOTE est une marque d'Index Éducation.

La police Marianne et le bloc-marque de la République française sont réservés aux services de l'État et aux établissements publics, dans le respect de la charte graphique de l'État. La devise utilise la police Spectral (licence SIL Open Font License).

<p align="center">🎓 Pour que, le jour J, tout soit déjà prêt.</p>
