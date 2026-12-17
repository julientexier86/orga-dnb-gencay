// Analyse statique : uniquement les règles qui détectent de vrais bugs.
// Les fichiers partagent des variables globales (scripts classiques) :
// no-undef est désactivé, les erreurs de syntaxe et de logique restent bloquantes.
import globals from "globals";

export default [
    { ignores: ["js/vendor/**", "node_modules/**", "dist/**"] },
    {
        files: ["js/**/*.js"],
        languageOptions: { ecmaVersion: 2022, sourceType: "script", globals: { ...globals.browser } },
        rules: {
            "no-dupe-keys": "error", "no-duplicate-case": "error", "no-dupe-else-if": "error",
            "no-unreachable": "error", "no-self-assign": "error", "no-redeclare": "error",
            "no-func-assign": "error", "no-const-assign": "error", "use-isnan": "error",
            "valid-typeof": "error", "no-unsafe-finally": "error", "no-loss-of-precision": "error",
            "no-compare-neg-zero": "error", "no-sparse-arrays": "error", "no-unsafe-negation": "error",
            "no-cond-assign": ["error", "except-parens"],
            "no-unused-vars": ["warn", { vars: "local", args: "none", caughtErrors: "none" }],
            "no-empty": ["warn", { allowEmptyCatch: true }]
        }
    },
    {
        files: ["tests/**/*.js", "scripts/**/*.js", "js/calculs_dnb.js", "js/anonymat.js"],
        languageOptions: { globals: { ...globals.node, ...globals.browser } }
    }
];
