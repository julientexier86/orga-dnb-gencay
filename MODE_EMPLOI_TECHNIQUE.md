# Mode d'emploi technique — imports et données

Guide de référence des imports de données d'Orga Exam Gençay : formats de fichiers, colonnes reconnues, extraction depuis Pronote / EDT / Cyclades, et fonctionnement du calcul des heures enseignants.

Complète le [CALENDRIER_UTILISATION.md](CALENDRIER_UTILISATION.md) (quel module à quel moment) : ici, on décrit **comment** préparer chaque fichier et **ce que l'application en fait**.

---

## 1. Règles générales des imports

- **Formats acceptés** : `.xlsx`, `.xls`, `.csv`. Seule la **première feuille** du classeur est lue.
- **Détection d'en-tête** : l'application scanne les 20 premières lignes pour trouver la ligne de titres (mots-clés : nom, salle, classe, matière…). Les lignes de garde Pronote au-dessus des titres ne gênent donc pas.
- **Détection des colonnes** : par mots-clés dans le nom de colonne, sans casse. Une fenêtre de **mapping** s'ouvre pour les élèves, professeurs et notes : vérifier chaque correspondance proposée et corriger à la main si besoin ; une colonne peut être « (Ignorer) ».
- **Nombres** : virgule ou point décimal acceptés (`12,5` = `12.5`). Les cellules vides sont ignorées.
- **Deux modes d'import** :
  - **Fusion** (défaut) : met à jour les fiches existantes, ajoute les nouvelles, ne touche pas au reste.
  - **Remplacement** : pour les notes, une cellule vide du fichier **efface** la note existante.
- **Verrous** : si la section (notes, simulation…) est cadenassée, l'import est refusé — déverrouiller d'abord.
- **Fichier ouvert dans Excel** : fermer le fichier avant l'import, sinon la lecture échoue.
- Toujours **Sauvegarder Projet** avant un import massif.

---

## 2. Import des élèves

**Où :** Données → Élèves → bouton d'import Excel/CSV.

### Extraction depuis Pronote

1. Ressources → Élèves → sélectionner les classes de 3e.
2. Ajouter les colonnes utiles à la liste affichée : Nom, Prénom, Classe, Sexe (et MEF si suivi des niveaux).
3. Copier-coller dans Excel ou utiliser l'export CSV/Excel de la liste (l'icône d'export dépend de la version de Pronote).
4. Enregistrer en `.xlsx` ou `.csv`.

Un export SIECLE (base élèves) fonctionne aussi : les intitulés `Nom de famille`, `Prénom 1`, `Division`, `Sexe` sont reconnus.

### Colonnes reconnues automatiquement

| Champ | Mots-clés détectés | Obligatoire |
|---|---|---|
| Nom | nom, name, student | **Oui** |
| Prénom | prénom, prenom, firstname | Recommandé |
| Classe | classe, division, groupe | Recommandé (sinon « Non Classé ») |
| Sexe | sexe, genre, civilité | Recommandé (statistiques filles/garçons) |
| Code MEF / niveau | mef, formation, niveau | Non |
| Code anonymat | ano, secret, mat | Non (peut être renseigné plus tard) |

### Ce que fait l'application

- Le nom est stocké en MAJUSCULES ; le doublon exact Nom + Prénom n'est pas réimporté.
- Sexe : toute valeur contenant « f » → F (Féminin, F, Fille…), sinon M. Vérifier après import les cas particuliers dans l'écran Élèves.
- Le code anonymat sert ensuite à sécuriser les imports de notes en cas d'homonymes.
- Les codes générés par l'application ont la forme `DNB2027-4821` : 4 chiffres tirés au hasard, sans lien avec la classe ni l'ordre alphabétique (5 chiffres au-delà de 9 000 candidats).

---

## 3. Import des professeurs

**Où :** Données → Professeurs.

Extraction Pronote : Ressources → Professeurs, colonnes Civilité, Nom, Prénom, Matière (discipline principale), export ou copier-coller vers Excel.

| Champ | Mots-clés | Remarque |
|---|---|---|
| Nom | nom, name | Obligatoire, stocké en MAJUSCULES |
| Prénom | prénom, prenom | Sert au rapprochement EDT (initiale) |
| Civilité | civ, genre, civilité | « M. » par défaut si absente — reprise telle quelle sur les convocations |
| Matière | matière, discipline, poste | « Divers » si absente ; les enseignants de **français** sont priorisés pour la fin d'épreuve de français (dictée) |

**Important pour l'EDT** : le nom et le prénom importés ici doivent correspondre à ceux du fichier EDT (voir §5, rapprochement par tokens). Un professeur `DUPONT Marie` en base et `Mme DUPONT M.` dans l'EDT se rapprochent correctement ; `DUPONT-MARTIN` vs `DUPONT` non.

---

## 4. Import des salles

**Où :** Données → Salles. Import direct sans mapping.

| Champ | Mots-clés | Défaut |
|---|---|---|
| Nom | nom, salle | Obligatoire |
| Capacité | capacité, places | 20 si absente |

Les attributs tiers-temps / salle aménagée se cochent ensuite dans l'écran Salles.

---

## 5. Extraction EDT / Pronote pour les surveillances

C'est l'import le plus technique. Objectif : dire à l'application, pour chaque enseignant et chaque créneau d'épreuve, s'il est **libéré** (cours annulé → surveillance « due »), **occupé** (cours maintenu avec une autre classe) ou **libre** (surveillance en HSE).

**Où :** Planning → zone d'import EDT, **deux fichiers séparés** :

1. **Cours annulés** (zone verte) : les cours que les enseignants auraient dû assurer avec les classes libérées par l'examen (les 3e, et toute classe libérée).
2. **Cours maintenus** : les cours qui ont lieu quand même avec les autres classes pendant les jours d'épreuves.

### Récupération directe depuis PRONOTE (sans fichier)

Le bouton **⚡ Récupérer depuis PRONOTE** (Planning, et étape 1 de l'oral « un jury par classe ») lit les emplois du temps de toutes les classes dans l'**Espace Direction**, en lecture seule, et remplit d'un coup les cours annulés, les cours maintenus et les cours du jour de l'oral.

- **Prérequis, une seule fois par ordinateur** : le relais local « Pont PRONOTE » (`installer-relais.command`). PRONOTE n'accepte pas d'être interrogé directement par une page web : le relais, qui n'écoute que l'ordinateur lui-même (`127.0.0.1:47800`), fait le lien. C'est la seule adresse autorisée par la politique de sécurité de l'application, en plus d'elle-même.
- **Dates** : celles des épreuves configurées et la date de l'oral (Configuration de l'oral) — à renseigner avant.
- **Classes libérées** : proposées à partir des classes des candidats ; vide = toutes les 3e de PRONOTE.
- **Connexion** : identifiant, mot de passe et, si PRONOTE le demande, code PIN. Rien n'est enregistré, ni par l'application ni par le relais ; l'appareil n'est pas enregistré dans PRONOTE.
- **Règles** : un cours d'une classe libérée compte comme dû même s'il est déjà annulé dans PRONOTE ; un cours annulé d'une autre classe rend le professeur libre ; les cours dont la matière ressemble à l'examen (DNB, BREVET, EXAMEN, EPREUVE), « professeur absent » et les retenues sont écartés.
- Au premier usage, le navigateur peut demander l'autorisation d'**accéder aux applications de cet appareil** : l'accepter (c'est le relais).

Si le relais n'est pas installé, la fenêtre l'explique et l'import par fichier ci-dessous reste disponible.

### Comment produire ces fichiers

Depuis **EDT (Index Éducation)** ou **Pronote** :

1. Se placer sur les jours d'épreuves.
2. Lister les cours de la période (extraction de cours / liste des cours selon la version) avec les colonnes : **professeur, date + heure de début, durée**.
3. Séparer en deux fichiers : les cours des classes libérées (→ « annulés ») et les autres (→ « maintenus »). Un tri sur la colonne classe suffit.
4. Exporter chaque liste en CSV ou Excel.

Si l'extraction n'est pas disponible, un tableau construit à la main fonctionne — il suffit de respecter les colonnes ci-dessous.

### Format attendu

| Colonne | Mots-clés reconnus | Formats acceptés |
|---|---|---|
| Date/heure de début | date, debut, jour, start | Date Excel native · numéro de série Excel · texte type `lundi 16/03 à 09h30` (il faut jour/mois **et** heure, ex. `16/03 9h30`, `16-03 09:30`) |
| Durée | durée, duree, fin, duration | `1h00`, `2h`, ou minutes (`90`) — défaut 60 min si absente |
| Professeur | professeur, prof, enseignant, nom | Texte libre : `Mme DUPONT M.`, `DUPONT Marie`… |

**Points techniques à connaître :**

- **L'année n'est pas lue dans le fichier** : elle est déduite de la date de la **première épreuve configurée**. Configurer les dates d'examen avant l'import EDT.
- Le rapprochement des créneaux se fait par **jour/mois + chevauchement en minutes** : un cours 10h30–11h30 bloque (ou libère) un créneau de surveillance 11h00–11h30.
- Le rapprochement des noms se fait par **tokens** : civilités ignorées (M., Mme, Dr…), accents et tirets neutralisés, il suffit qu'un mot du nom en base figure dans le nom EDT. En cas d'initiale (`DUPONT M.`), l'initiale doit correspondre au prénom en base.
- Chaque import **remplace** entièrement la liste précédente du même type (annulés ou maintenus) — réimporter le fichier complet, pas un complément.
- Après import, le statut s'affiche (`✅ N cours importés` + date du premier cours) : **vérifier que cette date est la bonne**. Zéro cours détecté = colonnes non reconnues.

### Interprétation dans le planning

Dans les listes déroulantes d'affectation, chaque enseignant apparaît avec son statut sur le créneau :

- 🟢 **DÛ** — cours annulé sur ce créneau : surveillance due, prioritaire ;
- 🔴 **Maintenu** — cours avec une autre classe : à ne pas affecter ;
- ⚪ **HSE** — libre d'après l'EDT : surveillance possible en heures supplémentaires.

Le **planning automatique** travaille en deux phases : d'abord les enseignants « dûs » (PHASE_DUE), puis les libres (PHASE_HSE), en respectant les maintenus et en équilibrant la charge.

---

## 6. Cours du jour de l'oral (un jury par classe)

Pour l'oral du DNB blanc, l'onglet **Jurys** propose deux organisations :

- **Jurys fixes** : chaque professeur reste dans le même jury toute la journée (fonctionnement habituel) ;
- **Un jury par classe** : chaque candidat passe devant le jury de sa classe. Le **professeur principal** le préside toute la journée ; le **second membre** change d'heure en heure. C'est le professeur qui aurait eu la classe à cette heure, puisque son cours est libéré par l'oral.

### Le fichier à importer

C'est l'export des **cours de toute la journée de l'oral, toutes classes**. Les cours des autres classes servent à savoir qui est libre.

Depuis EDT ou Pronote :

1. Se placer sur le jour de l'oral.
2. Afficher la liste des cours.
3. Exporter en Excel ou en CSV. Le CSV peut être en UTF-8 ou en Windows-1252, avec `;` ou `,` comme séparateur.

| Colonne | Mots-clés reconnus | Exemples |
|---|---|---|
| Professeur | professeur, enseignant, prof, personnel | `Mme DUPONT M.` ; `M. BERNARD L., Mme PETIT J.` (deux professeurs : une ligne chacun) |
| Classe | classe, division, groupe, public | `3ème A`, `3e A`, `3A`, `3A_ESP`, `3A, 3B` |
| Jour | date, jour | `mercredi 20/05/2027`, date Excel |
| Heure de début | heure début, début, heure, horaire | `08h30`, `8:30`, heure Excel ; ou dans la même cellule que le jour |
| Durée **ou** heure de fin | durée / fin | `1h00`, `2h`, `55` (minutes) ; `09h30` |
| Matière (facultatif) | matière, discipline | affichée à côté du nom |

Les cours d'un autre jour que la **date de l'oral** (Configuration de l'oral) sont écartés. Les noms sont rapprochés de la liste des professeurs comme pour les surveillances : civilités et accents sont ignorés, et l'initiale doit correspondre au prénom.

### Ce que fait l'application

- Elle découpe la journée de chaque classe en tranches : un cours, un trou, une pause. Un intercours de moins de 15 minutes (09:25–09:30, fin de récréation…) est rattaché au cours qui précède, sinon au cours qui suit.
- Le second membre d'une tranche est le professeur qui a la classe, **sauf** dans trois cas :
  - c'est le professeur principal lui-même ;
  - c'est le professeur principal d'une autre classe, qui préside donc déjà un autre jury ;
  - le professeur siège déjà ailleurs au même moment.
- Une tranche sans second membre est **à pourvoir**. La liste de choix présente **tous les enseignants**, chacun avec sa situation à cette heure : **libérés** (leur classe est à l'oral, classe indiquée), **trou entre deux cours** (classes et horaires avant/après), **trou** avant le premier ou après le dernier cours, **pas là de la journée**, **cours avec une autre classe** (classe et matière, choix possible si tu annules ce cours), **PERDIR 1** et **PERDIR 2** (personnels de direction, aussi proposés comme présidents et dans les jurys complémentaires, jamais comptés en HSE), et en grisé ceux **déjà pris** (président, second membre ailleurs, jury complémentaire). Un cours annulé dans PRONOTE n'occupe personne.
- Toute tranche peut être modifiée à la main. « Revenir à l'emploi du temps » annule le choix.
- **La répartition suit le jury** : aucun candidat n'est placé sur une heure sans second membre. Désigner quelqu'un (ou changer de professeur principal, ou réimporter les cours) **relance la répartition aussitôt** ; les déplacements faits à la main dans la répartition sont alors recalculés.
- Après la répartition, une heure reste « à pourvoir » tant que des candidats de la classe attendent une place ou qu'elle coupe la journée du jury ; une heure qui n'est plus utile s'affiche « aucun passage ».
- Le second membre d'un passage est celui de l'heure où **commence** le passage : un passage commencé à 9 h 50 se termine avec le membre de 9 h, et le suivant arrive pour 10 h.
- Si un groupe de langue réunit deux professeurs, le premier est retenu et la tranche est signalée.

### Rationaliser les jurys

Le bouton **🧭 Rationaliser les jurys** (étape 3) analyse la rotation, puis propose des modifications dans une fenêtre avant / après. Rien ne change tant qu'on n'a pas cliqué **Appliquer**.

1. **Chevauchements.** Un professeur attendu dans deux jurys qui se recouvrent est signalé. C'est aussi le cas quand le **dernier passage** d'une heure déborde : un passage commencé à 9 h 50 en 3A se termine avec le membre de 9 h, qui ne peut donc pas être en 3B à 10 h. La durée des passages est celle de l'assistant de répartition, une fois la répartition faite.
2. **Moins de changements de salle.** Des échanges entre seconds membres qui siègent à la même heure gardent chaque professeur dans un même jury autant que possible. Exemple : Y attendu en 3A à 9 h, 3B à 10 h et 3C à 11 h garde un seul jury, et les autres professeurs sont redistribués.
3. **Heures à pourvoir.** Une heure sans second membre est comblée par un professeur déjà dans ce jury juste avant ou juste après, sinon par un professeur **libéré** à cette heure (sa classe de 3e est à l'oral). Un professeur libre, payé en HSE, n'est jamais ajouté d'office.

Ordre de priorité : aucun chevauchement, puis le moins d'heures à pourvoir, puis le moins de changements de salle, puis le moins d'HSE, et enfin le moins de créneaux modifiés. Un professeur n'est jamais placé sur une heure où il a cours avec une autre classe, et un professeur principal reste président.

Les choix retenus deviennent des désignations à la main, modifiables créneau par créneau. **↶ Annuler la dernière rationalisation** rétablit la rotation précédente.

### Enseignants sollicités : cours annulés et HSE

L'étape 5 dresse, pour chaque professeur qui siège (président, second membre, jury complémentaire) :

| Colonne | Calcul |
|---|---|
| En jury | temps passé en jury, pauses déduites ; un président compte toute la journée de l'oral |
| Pauses | une heure comprise dans une pause de l'oral n'a jamais de second membre, même si la classe a cours (chorale du midi…) ; la partie d'un cours qui tombe pendant une pause n'est pas comptée comme libérée |
| Cours annulés | ses cours du jour avec une classe à l'oral (d'après le fichier des cours du jour) |
| Cours substitués | ses cours avec **une autre classe** que le jury lui fait manquer (président, jury complémentaire), y compris ceux **déjà annulés dans PRONOTE** (la récupération directe les garde avec le statut « Annulé ») : heures déjà dans son service, **jamais payées en HSE** |
| Compensé par son emploi du temps | heures substituées, puis temps de ses cours annulés **quelle que soit l'heure** (calcul en volume, comme le bilan des surveillances) |
| HSE | temps en jury **au-delà** de son emploi du temps : seules les heures en plus de son EDT sont payées |
| Coût | HSE × taux |

Le **taux** se règle au-dessus du tableau. Barème 2025-2026, en € brut de l'heure : certifié ou PLP classe normale 42,32 € ; hors classe ou classe exceptionnelle 46,56 € ; agrégé classe normale 61,06 €. Le tableau s'exporte en Excel. Le décompte suit les désignations du moment : il se met à jour après chaque modification.

### Jurys complémentaires (élèves restants)

Quand le jury d'une classe est plein, l'étape 4 de l'onglet permet d'**ajouter un jury complémentaire** : président, second membre, salle et horaires, fixes sur toute la plage.

- La répartition place d'abord chaque élève devant le jury de sa classe. Seuls ceux qui n'y trouvent plus de place vont au jury complémentaire, quelle que soit leur classe. Le nombre d'élèves encore sans place est affiché.
- Un professeur principal ne peut pas en faire partie.
- Les professeurs proposés sont rangés en deux groupes :
  - **libres sur toute la plage** ;
  - **déjà pris sur une partie de la plage**, avec l'engagement en clair : « 2e membre 3A 09:30 », « cours 5C 08:30 ».
- Prendre un second membre d'une classe ferme ses heures dans ce jury de classe : il vaut mieux choisir des professeurs libres.
- Un membre de jury complémentaire n'est plus proposé comme second membre ailleurs pendant ses heures.
- Chaque modification relance la répartition.
- Ses membres reçoivent la convocation des membres de jury. Le jury figure en bas du tableau des rotations.

### Capacité

Un seul jury par classe limite le nombre de passages. Avec 15 min de passage et 5 min d'harmonisation, un jury fait passer 3 candidats par heure : 21 entre 8 h 30 et 16 h 30 avec une heure de pause.

Dans tous les modes, un passage doit être **fini avant une pause**, mais l'harmonisation qui le suit peut se faire au début de la pause. Exemple avec une récréation à 10 h 25 : un passage de 10 h 10 à 10 h 25 est accepté. En revanche, avant une heure sans second membre, passage **et** harmonisation doivent être terminés. L'onglet affiche « candidats / possibles » pour chaque classe. S'il manque de la place, plusieurs leviers existent :

- ajouter un jury complémentaire (voir ci-dessus) ;
- raccourcir les durées (assistant de répartition) ;
- prévoir des passages en groupe ;
- élargir les horaires (Configuration de l'oral).

### Documents

- **Tableau des rotations** : une page A4 paysage, avec par classe le président, la salle et le second membre heure par heure. Les heures à pourvoir sont en rouge.
- **Convocations des membres de jury** : une page par professeur (hors professeurs principaux), avec ses créneaux, les jurys, son rôle, les salles et les présidents. Les membres des jurys complémentaires y figurent aussi.
- Le **planning PDF de chaque jury** remplace la colonne « Type » par « 2e membre du jury ».

Revenir à **Jurys fixes** restaure la composition des jurys d'avant le changement.

---

## 7. Mesure des heures des enseignants (bilan HSE)

**Où :** Planning → Vue Professeurs → synthèse, et boutons d'export **Bilan HSE** (PDF et Excel).

Pour chaque enseignant, l'application calcule :

| Colonne | Source | Calcul |
|---|---|---|
| **Heures Libérées** | Fichier EDT « cours annulés » | Somme des durées des cours annulés rapprochés de l'enseignant (rapprochement strict : tous les tokens du nom en base doivent figurer dans le nom EDT ; un reliquat n'est accepté que s'il correspond à l'initiale du prénom) |
| **Heures Surv.** | Planning actuel | Somme des créneaux de surveillance affectés + créneaux de réserve |
| **Balance** | Différence | Heures Surv. − Heures Libérées ; `Eq` = équilibre, `+…` (rouge) = heures effectuées au-delà du dû → HSE à payer, `−…` (vert) = l'enseignant doit encore des heures |
| **Détail** | Planning | Liste datée de chaque surveillance (épreuve, salle, horaires) |

**Usage type** : après le planning, exporter le Bilan HSE Excel pour l'intendance (justification des HSE) et contrôler que les balances sont proches de l'équilibre. Une balance très négative signale un enseignant sous-utilisé par rapport à ses cours annulés ; très positive, un enseignant à décharger ou des HSE à prévoir.

**Piège classique** : un enseignant à 0h libérée alors que ses cours sont annulés = problème de rapprochement de nom entre la base professeurs et le fichier EDT (orthographe, nom composé, initiale). Corriger le nom d'un côté ou de l'autre et réimporter.

---

## 8. Import des notes du DNB blanc

**Où :** Résultats → Import Notes.

1. À l'ouverture, choisir le mode **HG/EMC** : note fusionnée ou colonnes séparées (si séparées, la note finale HG/EMC est pondérée 1,5 / 0,5).
2. Fenêtre de mapping des matières :

| Matière | Mots-clés |
|---|---|
| Français | français, francais, fr |
| Mathématiques | math, maths |
| Hist-Géo | hg, histoire, géo |
| EMC | emc, moral |
| SVT | svt, vie |
| Physique-Chimie | phys, pc, chimie |
| Technologie | tech, techno |
| Oral / Soutenance | oral, soutenance, stage |
| Enseignement facultatif (note /20) | facultatif, latin, lca, grec, chant |
| 2e enseignement facultatif | facultatif2, facultatif 2 |
| LVE écrite (candidats individuels) | lve, langue vivante |

3. L'élève est identifié par **Nom** (obligatoire) + Prénom, et en cas d'homonymes par le **code anonymat** ou la **classe**. Un homonyme non départageable est ignoré et listé dans le rapport d'import.
4. Le rapport final liste les élèves mis à jour et les non-trouvés : traiter systématiquement les non-trouvés (orthographe, élève absent de la base).

La note de **Sciences** est calculée à partir des matières activées en Configuration (SVT/PC/Techno présentes dans le fichier), selon le **barème choisi en Configuration** :

- **Sur 10 par discipline (officiel)** : deux disciplines notées chacune sur 10, la note sur 20 est leur somme (7/10 + 8/10 = 15/20). Si trois disciplines sont notées, on ramène à 20 (moyenne × 2).
- **Sur 20 par discipline** : moyenne des notes, chacune sur 20.

Vérifiez ce réglage avant le premier import : une erreur de barème décale toute la simulation.

**Enseignements facultatifs** : les points au-dessus de 10/20 s'ajoutent au total du contrôle continu (divisé par le « nombre de disciplines du contrôle continu » réglé en Configuration), sans dépasser 20.

**Histoire-géographie / EMC séparées** : si l'une des deux notes manque, l'autre est retenue seule et le relevé l'indique (« EMC manquante : non comptée »), au lieu de compter 0.

**Candidats individuels** (case dans la fiche de l'élève) : épreuves seules (100 %), sans contrôle continu ni oral, avec la LVE écrite (coefficient 2).

Une note de 0 importée est bien conservée (elle n'est plus confondue avec « pas de note »).

### Oral et contrôle continu (imports séparés)

Deux imports directs, sans mapping, identification élève identique :

- **Note d'oral** : colonne détectée par note, oral, soutenance, dnb ;
- **Moyenne générale / contrôle continu** : colonne détectée par moyenne, générale, socle, trimestre. C'est cette valeur qui alimente les 40 % de contrôle continu de la simulation.

Depuis Pronote : Notes → relevés ou export des moyennes par classe, une colonne moyenne générale suffit.

---

## 9. Import des résultats officiels (CSV Cyclades)

**Où :** Résultats → Import Notes → zone « résultats officiels ».

### Obtenir le fichier

Dans Cyclades (activité de consultation des résultats de l'établissement), exporter la **liste des candidats avec notes** au format CSV. Ne pas retravailler le fichier : l'application attend le format Cyclades d'origine (séparateur `;`, ligne d'en-tête commençant par `Série;` ou contenant `Nom candidat;Prénom candidat`).


Le fichier peut être enregistré en UTF-8 ou en Windows-1252 (export Excel français) : l'encodage est détecté automatiquement.
### Colonnes exploitées

- Obligatoires : **Nom candidat**, **Prénom candidat**, **Moyenne sur 20** — sinon l'import est refusé.
- Exploitées si présentes : Série, Division de classe, Numéro Candidat, INE, Résultat (mention), épreuves ponctuelles Français / Mathématiques / Histoire-géographie / EMC / Sciences (ou SVT + Physique-Chimie + Technologie séparées), Soutenance orale, Contrôle continu de 3e.
- HG et EMC ponctuels séparés sont recombinés en note HG/EMC pondérée 1,5 / 0,5.

### Ce que fait l'application

- Les résultats officiels sont stockés **à part** (`DB.officialResults`) : ils n'écrasent jamais les notes du DNB blanc ni les relevés.
- Chaque candidat est rapproché de la base élèves en 3 passes : nom + prénom exacts → nom + premier prénom + classe → nom + premier prénom unique. Le statut d'import affiche le nombre de non-rapprochés.
- Dans **DNB officiel & comparaison**, traiter chaque ligne « DNB officiel uniquement » / « DNB blanc uniquement » (orthographe différente, arrivée/départ en cours d'année).

---

## 10. Données, sauvegarde et restauration

- Toutes les données vivent dans le navigateur (`localStorage`), sur l'ordinateur utilisé — aucune donnée ne part sur un serveur.
- Sauvegarde automatique multi-emplacements avec rotation ~5 min ; au chargement, un bandeau propose de restaurer la dernière session.
- **Sauvegarder Projet** exporte un fichier JSON complet : c'est la seule sauvegarde qui survit à un nettoyage du navigateur. En conserver une copie datée hors machine avant chaque étape sensible.
- Changer de navigateur ou de poste = repartir du fichier projet exporté.

---

## 11. Dépannage des imports

| Symptôme | Cause probable | Correctif |
|---|---|---|
| « Colonne NOM introuvable » | En-tête non détecté ou intitulé exotique | Renommer la colonne (`Nom`), supprimer les lignes de garde au-delà de la 20e |
| 0 cours EDT détectés | Colonnes date/prof non reconnues, ou dates sans heure | Renommer en `Date`, `Durée`, `Professeur` ; format `16/03 09h30` |
| Date EDT sur la mauvaise année | Dates d'épreuves non configurées avant l'import | Configurer les épreuves, réimporter les deux fichiers EDT |
| Enseignant sans statut 🟢/🔴 dans le planning | Nom EDT ≠ nom en base (tokens) | Harmoniser l'orthographe (accents et civilités sont déjà neutralisés) |
| Heures Libérées à 0 dans le bilan HSE | Même cause : rapprochement strict nom + initiale | Vérifier prénom/initiale dans le fichier EDT |
| Élèves « non trouvés » à l'import des notes | Orthographe, homonymes, élève absent | Corriger le fichier ou renseigner le code anonymat / la classe |
| Notes écrasées par des vides | Import en mode **Remplacement** | Réimporter en mode **Fusion**, ou restaurer la sauvegarde |
| « Ligne d'en-tête officielle introuvable » (Cyclades) | CSV retravaillé ou mauvais export | Reprendre le CSV Cyclades d'origine, séparateur `;` |
| Fichier illisible | Fichier ouvert dans Excel | Fermer Excel et réimporter |
| Oral par classe : « Aucun cours lu » | Colonne classe absente, ou cours d'un autre jour que la date de l'oral | Exporter avec la colonne classe ; vérifier la date dans Configuration de l'oral |
| Oral par classe : toutes les heures à pourvoir | Classes écrites autrement (« Troisième A ») ou noms non rapprochés | Utiliser `3A` / `3ème A` ; harmoniser les noms avec la liste des professeurs |
