# Corrections apportées à Blocksnote (vendor/blocksnote)

Base : BlocksHub/Blocksnote, commit `dae2b4ce420daede90c236fe161f37e491a097a8` (juin 2026).
Licence : MIT, voir `vendor/blocksnote/LICENSE`.

1. `structures/Session.ts` — **retrait du paramètre `bydlg`** (contournement de la délégation d'authentification ENT). Inutile : l'Espace Direction du collège n'est pas délégué à l'ENT. On ne garde que `?fd=1`.
2. `structures/Session.ts` — **lecture de l'identifiant de session** : PRONOTE 2026.2 écrit `Start ({"h":123,…})` (clés entre guillemets) ; l'expression régulière d'origine ne le lisait plus.
3. `structures/Settings.ts` — **champ `AnneeScolaire` absent en 2026.2** : repli sur les années des dates de début et de fin ; listes facultatives protégées (`?? []`).

Vérifié le 20/12/2026 sur le serveur de démonstration Index (PRONOTE 2026.2.9) jusqu'à l'étape « Identification ».
**Non vérifié** (nécessite une connexion réelle) : Authentification, ParametresUtilisateur, PageEmploiDuTemps en 2026.2.
4. `structures/Challenge.ts` — **nouveau calcul du défi (PRONOTE 2026.2)**. Le code officiel (`getNouveauChallenge`) chiffre désormais le défi reçu tel quel (AES-CBC, clé = MD5(identifiant en minuscules + SHA256(alea + mot de passe) en hexadécimal majuscule), IV = MD5 de l'IV de session). L'ancienne étape « déchiffrer, garder un caractère sur deux, rechiffrer » faisait échouer la connexion avec « Unable to solve the challenge ».
5. `structures/authentication/Authenticator.ts` — message d'erreur explicite en français si PRONOTE refuse la connexion.
6. `structures/authentication/AccountSecurity.ts` — **saisie du PIN (PRONOTE 2026.2)**. Le code d'origine n'envoyait jamais le PIN s'il n'y avait pas aussi un changement de mot de passe. Reproduit le parcours officiel : `csch_VerifierPIN` (action 0) puis `csch_EnregistrerChoixUtilisateur` (action 3) avec `avecIdentification: false` — l'appareil n'est pas enregistré, le PIN est redemandé à chaque lancement.
7. `structures/Instance.ts` — conserve le nom de l'établissement (`nomEtab`) renvoyé par PRONOTE, affiché pour vérifier qu'on interroge le bon collège.

Licence de Blocksnote : MIT (fichier `vendor/blocksnote/LICENSE`, qui fait foi ; la mention GPL-3.0 de son package.json d'origine n'est pas reprise par le fichier de licence).
