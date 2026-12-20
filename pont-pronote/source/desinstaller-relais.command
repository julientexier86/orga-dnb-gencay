#!/bin/zsh
# Arrête et retire le relais « Pont PRONOTE ».
ID="fr.college-gencay.pont-pronote"
launchctl bootout "gui/$(id -u)/$ID" 2>/dev/null
mv "$HOME/Library/LaunchAgents/$ID.plist" "$HOME/.Trash/" 2>/dev/null
echo "✔ Pont PRONOTE arrêté et retiré du démarrage (le fichier de configuration est dans la Corbeille)."
echo; echo "Appuyez sur une touche pour fermer."; read -k1
