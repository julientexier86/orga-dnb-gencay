#!/bin/zsh
# PPMS : « Où sont les classes ? » — page hors ligne à partir de l'Espace Direction PRONOTE (lecture seule).
cd "$(dirname "$0")"
command -v node >/dev/null 2>&1 || { echo "Node.js n'est pas installé : https://nodejs.org (version LTS), puis relancez."; read -k1; exit 1; }
node pont-pronote.mjs "$@" && open "$HOME/Documents/PPMS-direct/derniere.html"
echo; echo "Appuyez sur une touche pour fermer."; read -k1
