# 🎓 Orga Exam Gençay

> **Le poste de pilotage du DNB** — du premier import d'élèves en septembre jusqu'au rapport de résultats en juillet, tout se passe ici.

![100% local](https://img.shields.io/badge/données-100%25%20locales-2ecc71) ![Hors ligne](https://img.shields.io/badge/fonctionne-hors%20ligne-3498db) ![Vanilla JS](https://img.shields.io/badge/vanilla-JS-f7df1e) ![Zéro serveur](https://img.shields.io/badge/serveur-aucun-9b59b6) ![Deploy](https://img.shields.io/badge/Deploy-GitHub%20Pages-222?logo=githubpages&logoColor=white)

Application locale de préparation et de gestion des examens en collège : **DNB blanc, DNB officiel** et sessions personnalisées. Élèves, aménagements, salles, surveillances, convocations, oraux, secrétariat d'examen, résultats et statistiques — dans un seul fichier HTML à ouvrir dans le navigateur.

https://julientexier86.github.io/orga-dnb-gencay/

---

## ⚡ Démarrage en 30 secondes

1. **Télécharger** ou cloner le dépôt.
2. **Ouvrir** `index.html` dans Chrome, Edge ou Firefox.
3. **Configurer** l'établissement (nom, année, logo, type d'examen)… et c'est parti.

<details>
<summary>💡 Si le navigateur bloque les fichiers locaux</summary>

Lancer un mini-serveur depuis le dossier du projet :

```bash
python3 -m http.server 8765
```

Puis ouvrir <http://localhost:8765>.
</details>

---

## 📚 Les deux guides à connaître

| 📖 | Guide | Pour répondre à… |
|---|---|---|
| 🗓️ | **[Calendrier d'utilisation](CALENDRIER_UTILISATION.md)** | « On est en décembre, je fais quoi dans l'appli ? » — le fil de l'année, module par module, de septembre à juillet |
| 🔧 | **[Mode d'emploi technique](MODE_EMPLOI_TECHNIQUE.md)** | « Quelles colonnes dans mon fichier ? » — imports élèves/profs, extraction EDT/Pronote, heures enseignants, notes, CSV Cyclades, dépannage |

---

## 🧰 Ce que l'application sait faire

| Module | En deux mots |
|---|---|
| 🏠 **Tableau de bord** | Checklist de préparation et contrôles de cohérence avant impression |
| ⚙️ **Configuration** | Établissement, session, logo, direction, profils d'épreuves séparés par type d'examen |
| 👨‍🎓 **Données** | Import élèves, professeurs, salles ; aménagements (tiers-temps, AESH, salles dédiées) |
| 🧩 **Répartition** | Assistant automatique + glisser-déposer, verrouillage, listes d'émargement |
| 👥 **Équipe** | Rétroplanning calculé depuis la date des épreuves (tâches, responsables, retards, encart « cette semaine » au tableau de bord, export agenda .ics avec rappel la veille, PDF à afficher) ; équité des surveillances (cible au prorata de la quotité, exemptions, indice, propositions de rééquilibrage sans conflit, export PDF/Excel) |
| 🎤 **Oraux DNB** | Candidats, jurys, répartition, grilles d'évaluation, procès-verbal, harmonisation, DataViz (l'ancien module « Oraux (Ancien) » a été retiré ; ses données restent lues pour les anciens projets) |
| 📅 **Planning** | Surveillances automatiques ou manuelles, import EDT (cours annulés/maintenus), statuts 🟢 Dû / 🔴 Maintenu / ⚪ HSE, **bilan des heures par enseignant** |
| ✉️ **Convocations** | Élèves, professeurs (oral + surveillances ou surveillances seules), AESH individuelles |
| 🗂️ **Secrétariat** | Pochettes (organisation, surveillants, matières, lots de copies), affichages, émargements, commissions d'anonymat |
| 📈 **Résultats** | Notes du DNB blanc, simulation de mentions, relevés, import **CSV Cyclades**, comparaison blanc/officiel élève par élève |
| 📊 **Statistiques** | Graphiques, tableaux par cohorte/sexe/classe, mentions, rapports **PDF & PowerPoint** (dont les versions « synthèse » : heatmap classes × disciplines, une page par classe, faits marquants automatiques) |
| 🗄️ **Archives** | Feuille statistique annuelle pour la comparaison entre sessions |

---

## 🧭 Les grands principes

- 🔌 **Zéro serveur, zéro cloud** : tout tourne dans le navigateur, les données restent sur l'ordinateur (`localStorage`). Aucune police, librairie ou statistique n'est chargée depuis Internet (vérifié par `npm test`).
- 🧪 **DNB blanc et DNB officiel sont étanches** : l'import des résultats Cyclades n'écrase jamais les notes du blanc ; les relevés de notes n'utilisent que le DNB blanc.
- 🖨️ **Vérifier avant d'imprimer** : type d'examen, année, dates, logo — le tableau de bord fait la checklist, un PDF témoin fait le reste.
- 🇫🇷 **Des PDF à la charte de l'État** : les 56 documents partagent le bloc-marque « République française », la police Marianne, le Bleu France et le Rouge Marianne, un en-tête commun (établissement, académie, session) et un pied de page numéroté. Le logo du collège, s'il est chargé, se place à droite de l'en-tête. L'académie se règle dans **Paramètres**.
- 💾 **Sauvegarder, encore et toujours** : voir ci-dessous.

---

## 💾 Vos données (à lire vraiment)

La sauvegarde automatique tourne en continu (plusieurs emplacements locaux, rotation toutes les ~5 min), **mais** elle vit dans le navigateur : un nettoyage du stockage peut tout effacer.

Le réflexe qui sauve : **Sauvegarder Projet** → un fichier complet à conserver, copie datée hors machine. À faire systématiquement :

- avant un reset de répartition ou un planning automatique ;
- avant un nouvel import ;
- avant une grosse modification de configuration ;
- avant l'impression finale ;
- à la fin de la session (archive).

Pour restaurer : **Ouvrir un projet (.data)** en bas du menu. Pour changer de poste ou de navigateur : c'est ce fichier qui voyage, pas le navigateur. Un fichier qui n'est pas un projet est refusé, un projet incomplet est complété, et les noms contenant des caractères dangereux (`< > "`) sont neutralisés à l'ouverture.

**Fin de session, poste partagé** : le bouton **Effacer les données de ce navigateur** (bas du menu) supprime le projet en cours, les 3 sauvegardes automatiques et les sauvegardes nommées. Les fichiers `.data` enregistrés sur l'ordinateur ne sont pas touchés. Ces fichiers contiennent des données d'élèves mineurs (aménagements, notes) : rangez-les dans un dossier protégé et supprimez-les à la fin de la durée de conservation prévue par l'établissement.

**Ne jamais déposer d'export (CSV, Excel, PDF, .data) dans le dossier du projet** : le dépôt GitHub est public. Le `.gitignore` et `sauvegarder.command` bloquent ces fichiers, mais la meilleure protection reste de les ranger ailleurs.

---

## 🆘 Dépannage express

| Symptôme | Réflexe |
|---|---|
| Un changement n'apparaît pas | Recharger complètement la page ; régénérer le document (un PDF téléchargé ne se met pas à jour) ; si GitHub Pages, vérifier que la dernière version est publiée |
| Les résultats officiels ne s'affichent pas | Vérifier que c'est bien le CSV Cyclades d'origine, contrôler le nombre d'importés et les non-rapprochés ; ne pas confondre écran DNB blanc et DNB officiel |
| Totaux statistiques bizarres | Chercher les élèves sans sexe, sans notes, les doublons, et les lignes « uniquement » dans la comparaison |
| Mauvais examen sur les documents | Configuration → sélectionner le bon type d'examen → régénérer |
| Problèmes d'import (colonnes, EDT, heures à zéro…) | Table de dépannage complète dans le [mode d'emploi technique](MODE_EMPLOI_TECHNIQUE.md#10-dépannage-des-imports) |

---

## 🏗️ Sous le capot

Vanilla JavaScript, sans framework ni bundler. Librairies vendorisées en local (`js/vendor/`) : l'application fonctionne **entièrement hors ligne**.

```text
index.html                    Interface et sections principales
style.css                     Styles (thème « La fabrique » en fin de fichier)
js/globals.js                 Base de données locale, sécurité des données (sanitizeDB, normalizeDB)
js/calculs_dnb.js             Calculs du DNB : moyennes, sciences, HG/EMC, 40/60, mentions (testés)
js/oraux_liens.js             Lien entre l'oral V2 et les convocations écrit + oral / surveillances + oral
js/anonymat.js                Codes d'anonymat uniques et aléatoires (testés)
js/organisation_core.js       Rétroplanning, équité des surveillances, agenda .ics (testés)
js/organisation.js            Écran « Équipe » et encart du tableau de bord
js/fenetres.js                Fenêtres accessibles : formulaires d'édition, choix multiples
js/ui.js                      Navigation et rafraîchissements
js/config.js                  Configuration établissement et examens
js/data_import.js             Import de données
js/import_extended.js         Mapping des imports Excel/CSV
js/data_management.js         Gestion élèves, salles et professeurs
js/students_rooms.js          Répartition et affichage des salles
js/teachers_amenagements.js   Aménagements et labels
js/labels_engine.js           Étiquettes de table et de copies
js/grades_simulation.js       Notes, simulation et relevés DNB blanc
js/grades_extended.js         Saisie des notes, détails HG/EMC et Sciences
js/planning_distribution.js   Planning des surveillances et bilan HSE
js/export_pdf_excel.js        Exports administratifs, chargement des projets
js/datavis.js                 Statistiques, comparaison, sauvegarde automatique
js/datavis_reports.js         Rapports synthèse PDF et PowerPoint
js/exam_foundations.js        Profils d'examen, sauvegardes nommées
js/v12_features.js            Secrétariat, pochettes, lots de copies, correcteurs
js/dashboard.js               Tableau de bord, contrôles, jour J
js/ui_extra.js                Salles spéciales
js/oral/01…11-*.js            Module Oral DNB V2, découpé par étape (socle, élèves, jurys,
                              glisser-déposer, grilles, secrétariat, résultats, convocations…)
js/securite.js                Nettoyage avant affichage, effacement des données,
                              libellés accessibles, menu mobile (chargé en dernier)
js/pdf_charte.js              Socle commun des PDF (charte de l'État) : bloc-marque, en-tête, pied de page,
                              palette, police Marianne, dates fr-FR, année de session, noms de fichiers (testé)
js/vendor/                    Librairies locales (jsPDF, SheetJS, Chart.js, PptxGenJS, ExcelJS, Font Awesome)
js/vendor/charte-etat-ressources.js  Marianne (réduite aux caractères latins) et image du bloc-marque
tests/                        Tests automatiques (npm test) et de bout en bout (tests/e2e, npm run test:e2e)
scripts/build.js              Prépare dist/ : seuls index.html, style.css et js/ sont publiés
```

Après une modification :

```bash
npm test          # syntaxe, ESLint, calculs du DNB, anonymat, sécurité des données, hors ligne
npm run test:e2e  # parcours complet dans Chromium (CHROME_PATH=… si Chrome est déjà installé),
                  # dont la génération des 56 PDF avec contrôle de la charte (tests/e2e/pdf.e2e.js)
npm run build     # prépare dist/ (ce que GitHub Pages publie)
git diff --check
```

---

## 📜 Licence

Usage interne à l'établissement. Le projet n'est pas destiné à une distribution publique sans adaptation de la gestion des données et des responsabilités associées.

---

<p align="center">🎓 Fait pour que le jour J, tout soit déjà prêt. ✨</p>
