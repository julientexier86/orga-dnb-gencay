#!/bin/zsh
# Fichiers d'emploi du temps pour Orga Exam (surveillances et oral), sans passer par le navigateur.
cd "$(dirname "$0")"
command -v node >/dev/null 2>&1 || { echo "Node.js n'est pas installé : https://nodejs.org (version LTS), puis relancez."; read -k1; exit 1; }
node pont-pronote.mjs --examens "$@" && open "$HOME/Documents/Orga-Exam-PRONOTE"
echo; echo "Appuyez sur une touche pour fermer."; read -k1
