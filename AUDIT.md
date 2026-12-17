# Audit et suivi des corrections — Orga Exam Gençay

Audit réalisé le 17 décembre 2026 (lecture du code, exécution dans Chrome, test d'injection avec un fichier projet piégé, mesure avec 400 élèves fictifs, recherche de données personnelles dans l'historique Git). Ce fichier suit la mise en œuvre du plan d'action.

## Plan d'action

| # | Point | État | Ce qui a été fait |
|---|---|---|---|
| 1 | Injection HTML par les noms d'élèves, salles, jurys | Corrigé | Une centaine d’interpolations passées dans `escapeHTML()` ; nettoyage systématique des données (`sanitizeDB`) au chargement, à la restauration et avant chaque affichage (`js/securite.js`) ; toasts et fenêtres de confirmation échappés. Le fichier projet piégé de l'audit ne s'exécute plus. |
| 2 | « 100 % hors ligne » faux | Corrigé | Google Fonts retiré (polices système, comme le Répertoire des projets) ; ExcelJS 4.3.0 vendorisé dans `js/vendor/` avec message d'erreur si absent ; polices Open Sans inutilisées supprimées. Un test vérifie qu'aucune ressource n'est chargée en ligne. |
| 3 | `sauvegarder.command` publiait tout le dossier | Corrigé | Le script n'ajoute plus que le code, refuse tout fichier de données, demande un message de commit et lance les tests avant l'envoi. `.gitignore` bloque CSV, Excel, PDF, JSON, ZIP, dossiers `donnees/`, `exports/`, `imports/`. |
| 4 | Chargement d'un projet sans validation | Corrigé | `normalizeDB()` refuse ce qui n'est pas un projet, complète les rubriques manquantes, corrige les types. Appliqué à l'ouverture d'un `.data` et à la restauration automatique. Un fichier refusé laisse le projet en cours intact. |
| 5 | Pas de bouton d'effacement (RGPD) | Corrigé | Bouton **Effacer les données de ce navigateur** en bas du menu : confirmation par saisie de « EFFACER », suppression du projet, des 3 sauvegardes automatiques et des sauvegardes nommées ; la sauvegarde automatique est bloquée pendant l'effacement. |
| 6 | Mobile inutilisable | Corrigé | Menu latéral repliable (bouton « Menu », fermeture par Échap ou en touchant le fond), mises en page inline assouplies, tableaux défilants. Les 34 sections tiennent dans 390 px sans défilement horizontal. |
| 7 | Accessibilité | Corrigé en grande partie | Libellés associés automatiquement aux champs (142 sur 151, y compris ceux créés dynamiquement) ; focus visible orange ; `prefers-reduced-motion` ; favicon (plus de 404) ; bouton « Ouvrir un projet » en français ; `alert()` (121 appels) remplacé par des messages non bloquants. **Reste** : 16 `confirm()` et 9 `prompt()` natifs conservés, car ils conditionnent la suite du code (accessibles, mais à remplacer progressivement par des fenêtres). |
| 8 | Déploiement sans tests, tout le dépôt publié | Corrigé | Le workflow lance `npm ci`, `npm test`, `npm run build` ; seule `dist/` (index.html, style.css, js/) est publiée, et seulement si les tests passent. Les pull requests sont testées sans publication. |
| 9 | Aucun test des calculs | Corrigé | Calculs regroupés dans `js/calculs_dnb.js` (une seule règle pour simulation, notes, relevés et statistiques) ; 12 tests de calcul + 8 tests de sécurité + test de cohérence. |
| 10 | `oral_dnb.js` géant, deux modules d'oraux | Corrigé | Découpé en 11 fichiers `js/oral/` (contenu identique, vérifié ligne à ligne). Module « Oraux (Ancien) » retiré de l'interface (415 lignes HTML, `stage_orals.js`) ; les convocations élèves (écrit + oral) et professeurs (oral + surveillances) lisent désormais l'Oral DNB V2, avec repli sur les données de l'ancien module pour les projets antérieurs. |
| + | Charte « La fabrique » | Fait | Fond lavande, encre #161541, accent violet, bordures 2 px, cartes à ombre dure, menu en pilules, titre « Orga / Exam » en dégradé, polices système. Mode sombre adapté. Les documents générés (PDF) gardent leur mise en page. |

## Corrections de calcul trouvées en route

- **Sciences saisies en texte** : l'ancien `getDetailSciences()` additionnait des chaînes (`"12" + "14"`), ce qui pouvait donner une moyenne absurde. Corrigé et testé.
- **Note « sci » directe** : les statistiques la prenaient en compte, la simulation et les relevés non. Les trois écrans appliquent maintenant la même règle.
- **Virgule française** : « 12,5 » est désormais lu comme 12,5 (avant : 12).

## À vérifier par l'équipe de direction

- **Pondération HG/EMC en mode séparé** : l'application calcule `(HG × 1,5 + EMC × 0,5) / 2`. Je ne l'ai pas modifiée ; à confronter au barème officiel de la session.
- **Convocations avec oral** : testées avec des données fictives (élève et professeur rapprochés par identifiant ou par nom). À contrôler sur un vrai projet avant impression.

## Limites

- Pas de test avec de vrais fichiers Pronote, Cyclades ou EDT.
- Les exports PDF, Excel et PowerPoint n'ont pas tous été régénérés un par un ; la convocation élève avec oral a été vérifiée.
- Environ 900 styles inline et 360 `onclick` subsistent : ils empêchent encore une politique de sécurité de contenu (CSP) stricte.

---

# Audit n° 2 (17 décembre 2026) — suivi des corrections

Audit de la version refondue : règles officielles (note de service du BO spécial n° 4 du 17 septembre 2026, session 2027), ESLint, tests Chrome avec 600 élèves, axe-core.

| # | Action | État | Ce qui a été fait |
|---|---|---|---|
| A | Anonymat : blocage au-delà de 100 élèves par classe, classe lisible dans le code | Corrigé | `js/anonymat.js` : codes `DNB2027-XXXX` tirés sans remise (arrêt garanti), sans la classe ; 5 tests unitaires + test navigateur avec 700 élèves sans classe. |
| B | Répartition gardant des copies périmées des élèves | Corrigé | `relinkDistribution()` relie chaque place à la fiche de la liste principale à l'ouverture et avant chaque affichage ; un élève supprimé quitte aussi les salles. Testé (unitaire + navigateur : nom corrigé visible dans la répartition). |
| C | Oral : pauses et langues non réaffichées | Corrigé | Rendus internes exposés à `refreshOralConfigUI()` ; test navigateur. |
| D | `sauvegarder.command` bloqué sans `node_modules` | Corrigé | Installation automatique des outils de test au premier lancement ; sans réseau, envoi possible (GitHub teste). |
| E | GitHub Pages publiait tout le dépôt | Corrigé | Source de publication passée sur « GitHub Actions » : seul `dist/` (application) est publié, et seulement si les tests passent. |
| F | Barème des sciences | Corrigé | Réglage « Sur 10 par discipline (officiel) / Sur 20 » en Configuration ; somme des deux disciplines en barème officiel ; tests. **Réglage par défaut : sur 20** (comportement antérieur) — à basculer si les copies sont notées sur 10. |
| G | Enseignements facultatifs | Corrigé | Colonnes d'import `facultatif`, `facultatif2` ; points au-dessus de 10 ajoutés au total du contrôle continu (nombre de disciplines réglable, 11 par défaut), plafond 20 ; tests. Simulation, relevés et statistiques utilisent le même calcul. |
| H | EMC absente comptée 0 | Corrigé | Note manquante non comptée et signalée (« EMC manquante : non comptée ») ; tests. |
| I | Lecteur, scripteur, dictée dans des salles collectives | Corrigé | Aménagements « salle individuelle » (LECT, SCRIPT, DICT par défaut, réglable par aménagement) ; colonne « Salle individuelle » dans les salles ; l'assistant place ces élèves seuls et signale ceux sans salle. Test avec 600 élèves. |
| J | Import Cyclades en UTF-8 seulement | Corrigé | Détection UTF-8 / Windows-1252 / UTF-16 ; test. *Reste à confirmer avec un vrai fichier Cyclades.* |
| K | Logo et signature trop lourds (quota) | Corrigé | Réduction à 600 px à l'import, et au chargement pour les projets existants de plus de 300 Ko. |
| L | Modifier un élève / un professeur / un aménagement par `prompt()` | Corrigé | Fenêtres de formulaire (`js/fenetres.js`) : élève (nom, prénom, classe, sexe, tiers-temps, aménagements, candidat individuel), professeur, aménagement, note d'oral. Plus aucun `prompt()`. |
| M | `confirm()` natifs | Corrigé | Les 16 remplacés par `showConfirm` ou `showChoice` (Compléter / Tout remplacer). Annuler un import en mode Remplacement n'importe plus rien. Plus aucun `confirm()`. |
| N | Accessibilité | Corrigé | Libellage étendu aux fenêtres, zones défilantes atteignables au clavier, contrastes (ocre assombri) ; axe-core : 0 violation critique ou sérieuse sur 8 écrans (test automatique). |
| O | ESLint absent | Corrigé | `npm test` lance ESLint (règles de bugs bloquantes) ; variables globales implicites déclarées ; 11 avertissements non bloquants restants (variables inutilisées). |
| P | Tests navigateur absents de la CI | Corrigé | 13 tests Playwright (`tests/e2e`) lancés par GitHub avant toute publication : écrans, injection, fichier invalide, répartition, anonymat, réouverture, oral, convocation, effacement, mobile, accessibilité, réseau bloqué, exports. |
| Q | Pas de CSP | Fait en partie | Politique de sécurité de contenu : aucune connexion, image ou police extérieure, pas de plug-in ni d'envoi de formulaire ; testée (requête extérieure bloquée, exports PDF/Excel/PowerPoint fonctionnels, ouverture en fichier local). **Reste** `'unsafe-inline'` : environ 360 `onclick` et 930 styles en ligne à migrer pour l'interdire. |
| R | Candidats individuels | Corrigé | Case dans la fiche élève ; 100 % épreuves, sans oral ni contrôle continu, LVE coefficient 2 ; tests. |

Tests : 35 tests unitaires (`npm test`) et 13 tests de bout en bout (`npm run test:e2e`), tous au vert.
