// === MODULE: anonymat ===
// Génère des codes d'anonymat uniques, sans lien avec la classe ni l'ordre
// alphabétique : DNB<année>-<4 chiffres> (5 chiffres au-delà de 9 000 candidats).
// Tirage sans remise (mélange de Fisher-Yates partiel) : pas de boucle
// « tant que le code existe déjà », donc arrêt garanti.
// Couvert par tests/anonymat.test.js.
(function (root) {
    'use strict';

    function entierAleatoire(max) {
        const c = root.crypto || (typeof require === 'function' ? require('crypto').webcrypto : null);
        if (c && c.getRandomValues) {
            const buf = new Uint32Array(1);
            const limite = Math.floor(0x100000000 / max) * max; // évite le biais de modulo
            let x;
            do { c.getRandomValues(buf); x = buf[0]; } while (x >= limite);
            return x % max;
        }
        return Math.floor(Math.random() * max);
    }

    /**
     * @param {number} n       nombre de codes à produire
     * @param {string} annee   année de session (ex. "2027")
     * @returns {string[]}     n codes distincts, dans un ordre aléatoire
     */
    function genererCodesAnonymat(n, annee) {
        n = Math.max(0, Math.floor(Number(n) || 0));
        const chiffres = n <= 9000 ? 4 : 5;
        const min = Math.pow(10, chiffres - 1);          // 1000 ou 10000
        const taille = Math.pow(10, chiffres) - min;      // 9000 ou 90000
        if (n > taille) throw new Error(`Trop de candidats (${n}) pour des codes à ${chiffres} chiffres.`);
        const remplacements = new Map();                  // mélange paresseux
        const codes = [];
        for (let i = 0; i < n; i++) {
            const j = i + entierAleatoire(taille - i);
            const vj = remplacements.has(j) ? remplacements.get(j) : j;
            const vi = remplacements.has(i) ? remplacements.get(i) : i;
            remplacements.set(j, vi);
            codes.push(`DNB${String(annee || '').trim() || 'XXXX'}-${min + vj}`);
        }
        return codes;
    }

    root.genererCodesAnonymat = genererCodesAnonymat;
    if (typeof module !== 'undefined' && module.exports) module.exports = { genererCodesAnonymat };
})(typeof window !== 'undefined' ? window : globalThis);
