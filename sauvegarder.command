#!/bin/bash
# Envoie vers GitHub UNIQUEMENT le code de l'application.
# Les données d'élèves (exports, imports, sauvegardes .data) ne partent jamais :
# seuls les fichiers listés ci-dessous sont ajoutés, et le .gitignore bloque
# en plus csv, xlsx, pdf, json, zip, data…

cd "$(dirname "$0")" || exit 1

echo "======================================"
echo "🚀 SAUVEGARDE DU CODE VERS GITHUB"
echo "======================================"
echo ""

CODE=(index.html style.css logo-orga-exam.svg js tests test_smoke.js package.json package-lock.json
      README.md CALENDRIER_UTILISATION.md MODE_EMPLOI_TECHNIQUE.md AUDIT.md
      .gitignore .github sauvegarder.command scripts)

EXISTANTS=()
for f in "${CODE[@]}"; do [ -e "$f" ] && EXISTANTS+=("$f"); done
git add -- "${EXISTANTS[@]}"

# Garde-fou : refuser tout fichier de données qui serait déjà indexé
SUSPECTS=$(git diff --cached --name-only | grep -Ei '\.(data|csv|tsv|xlsx?|xlsm|ods|pdf|zip|pptx|docx)$')
if [ -n "$SUSPECTS" ]; then
  echo "⛔ Fichiers de données détectés, envoi annulé :"
  echo "$SUSPECTS"
  git reset -q
  read -p "Appuyez sur Entrée pour quitter..."
  exit 1
fi

if git diff --cached --quiet; then
  echo "✅ Tout est déjà à jour ! Aucune modification du code."
else
  echo "Fichiers envoyés :"
  git diff --cached --name-only | sed 's/^/  • /'
  echo ""
  read -p "Décrivez la modification (Entrée = message automatique) : " MSG
  [ -z "$MSG" ] && MSG="Mise à jour du $(date +'%d/%m/%Y à %H:%M')"
  TESTS_OK=1
  if command -v npm >/dev/null; then
    # Installe les outils de test la première fois (dossier node_modules absent)
    if [ ! -d node_modules ]; then
      echo "Installation des outils de test (une seule fois)…"
      npm ci --no-audit --no-fund >/dev/null 2>&1 || npm install --no-audit --no-fund >/dev/null 2>&1
    fi
    if [ -d node_modules ]; then
      npm test >/tmp/orga-exam-tests.log 2>&1 || TESTS_OK=0
    else
      echo "⚠️ Outils de test non installés (pas de réseau ?) : envoi sans tests, GitHub les lancera."
    fi
  fi
  if [ "$TESTS_OK" = 1 ]; then
    git commit -q -m "$MSG" && git push && echo "" && echo "✅ Sauvegarde terminée avec succès !"
  else
    echo "⛔ Les tests échouent (npm test) : rien n'a été envoyé."
    echo "   Détail : /tmp/orga-exam-tests.log"
    tail -n 15 /tmp/orga-exam-tests.log
    git reset -q
  fi
fi

echo ""
read -p "Appuyez sur Entrée pour quitter..."
