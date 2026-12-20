#!/bin/zsh
# Essai sur le serveur de démonstration d'Index (aucune donnée réelle).
cd "$(dirname "$0")"
command -v node >/dev/null 2>&1 || { echo "Node.js n'est pas installé : https://nodejs.org (version LTS), puis relancez."; read -k1; exit 1; }
node pont-pronote.mjs --demo "$@" && open "$HOME/Documents/PPMS-direct/derniere-demo.html"
echo; echo "Appuyez sur une touche pour fermer."; read -k1
