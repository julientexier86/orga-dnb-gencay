#!/bin/zsh
# Installe le relais « Pont PRONOTE » : il démarre tout seul à l'ouverture de session,
# n'écoute que ce Mac (127.0.0.1:47800) et ne fait que des lectures dans PRONOTE.
cd "$(dirname "$0")"
NODE="$(command -v node)"
if [ -z "$NODE" ]; then echo "Node.js n'est pas installé : https://nodejs.org (version LTS), puis relancez."; read -k1; exit 1; fi
DIR="$(pwd)"
ID="fr.college-gencay.pont-pronote"
PL="$HOME/Library/LaunchAgents/$ID.plist"
LOGS="$HOME/Library/Logs/Pont-PRONOTE"
mkdir -p "$HOME/Library/LaunchAgents" "$LOGS"
cat > "$PL" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>$ID</string>
  <key>ProgramArguments</key><array><string>$NODE</string><string>$DIR/pont-pronote.mjs</string><string>--relais</string></array>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string>$LOGS/sortie.log</string>
  <key>StandardErrorPath</key><string>$LOGS/sortie.log</string>
</dict></plist>
EOF
launchctl bootout "gui/$(id -u)/$ID" 2>/dev/null
launchctl bootstrap "gui/$(id -u)" "$PL"
sleep 2
if curl -s http://127.0.0.1:47800/etat | grep -q pronote; then
  echo "✔ Pont PRONOTE installé et actif. Il redémarrera tout seul à chaque ouverture de session."
  echo "  Orga Exam peut maintenant récupérer les emplois du temps (bouton « Récupérer depuis PRONOTE »)."
else
  echo "✖ Le relais ne répond pas. Détails : $LOGS/sortie.log"
fi
echo; echo "Appuyez sur une touche pour fermer."; read -k1
