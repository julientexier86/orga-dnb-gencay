// === MODULE: pdf_charte ===
// Socle commun de tous les PDF, aligné sur la charte graphique de l'État :
//   - police Marianne (repli Helvetica si les ressources manquent) ;
//   - bloc-marque (pictogramme Marianne + « RÉPUBLIQUE FRANÇAISE » + devise) en haut à gauche ;
//   - palette Bleu France / Rouge Marianne, gris neutres ;
//   - pied de page numéroté « Établissement · Session · Généré le … · Page x / y » ;
//   - dates à la française, année de session unique, noms de fichiers propres.
//
// Les générateurs existants n'ont presque rien à changer : ce module s'accroche à jsPDF
// au chargement. Les anciennes couleurs (palette « Flat UI ») sont converties à la volée
// vers la palette de l'État ; le code nouveau utilise directement PDF_CHARTE.couleurs.
(function () {
    'use strict';

    const couleurs = Object.freeze({
        bleu: [0, 0, 145],          // Bleu France #000091 : titres, en-têtes de tableau, filets forts
        bleuClair: [227, 227, 253], // #E3E3FD : bandeaux et cartouches
        bleuFond: [245, 245, 254],  // #F5F5FE : lignes alternées, fonds d'encadrés
        rouge: [225, 0, 15],        // Rouge Marianne #E1000F : alertes, absents, n° d'anonymat
        rougeFond: [255, 233, 230], // #FFE9E6
        texte: [58, 58, 58],        // #3A3A3A
        gris: [102, 102, 102],      // #666666 : mentions (contraste 5,7:1)
        filet: [221, 221, 221],     // #DDDDDD
        fond: [246, 246, 246],      // #F6F6F6
        vert: [24, 117, 60],        // #18753C : succès
        orange: [179, 64, 0],       // #B34000 : avertissement
        jaune: [254, 236, 194],     // #FEECC2 : surlignage
        blanc: [255, 255, 255],
        noir: [0, 0, 0]
    });

    // Échelle catégorielle autorisée telle quelle (mentions, graphiques) : nuances de Bleu France.
    const echelle = Object.freeze([[0, 0, 145], [49, 49, 200], [90, 90, 230], [106, 106, 244], [166, 166, 250], [24, 117, 60], [225, 0, 15], [165, 88, 160], [0, 144, 129], [113, 96, 67]]);

    const hex = (r, g, b) => '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
    const autorisees = new Set([...Object.values(couleurs), ...echelle].map(c => hex(...c)));

    // Correspondances explicites de l'ancienne palette (relevées dans le code au 18/12/2026).
    const versBleu = ['#2c3e50', '#34495e', '#1f3452', '#2980b9', '#3498db', '#8e44ad', '#9b59b6', '#1abc9c', '#16a085', '#161541', '#506496'];
    const versTexte = ['#334155', '#505b6e', '#505050', '#1e1e1e', '#323232'];
    const versRouge = ['#e74c3c', '#c0392b', '#d92b84', '#d20000'];
    const versVert = ['#27ae60', '#2ecc71'];
    const versOrange = ['#e67e22', '#d35400', '#f39c12'];
    const versFond = ['#f8f9fa', '#f5f5f5', '#f0f0f0', '#ecf0f1', '#f8fafc', '#f5f7fa', '#f4f6f9', '#f1f2f6', '#ebeff5', '#edf2f7'];
    const versBleuFond = ['#f0f8ff', '#e6e6fa', '#e8f8f5', '#e5e9ff', '#d6eaf8', '#ebf5fb', '#e8daef'];
    const versRougeFond = ['#faf0e6', '#fae5d3', '#fdf2e9', '#fdedec'];
    const table = {};
    versBleu.forEach(h => { table[h] = couleurs.bleu; });
    versTexte.forEach(h => { table[h] = couleurs.texte; });
    versRouge.forEach(h => { table[h] = couleurs.rouge; });
    versVert.forEach(h => { table[h] = couleurs.vert; });
    versOrange.forEach(h => { table[h] = couleurs.orange; });
    versFond.forEach(h => { table[h] = couleurs.fond; });
    versBleuFond.forEach(h => { table[h] = couleurs.bleuFond; });
    versRougeFond.forEach(h => { table[h] = couleurs.rougeFond; });
    table['#f1c40f'] = couleurs.jaune;
    table['#7f8c8d'] = couleurs.gris;
    table['#9fb3ce'] = couleurs.bleuClair;

    function teinte(r, g, b) {
        const R = r / 255, G = g / 255, B = b / 255;
        const max = Math.max(R, G, B), min = Math.min(R, G, B), l = (max + min) / 2, d = max - min;
        if (d === 0) return { h: 0, s: 0, l };
        const s = d / (1 - Math.abs(2 * l - 1));
        let h = max === R ? ((G - B) / d) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
        h *= 60; if (h < 0) h += 360;
        return { h, s, l };
    }

    // Renvoie la couleur conforme à la charte pour un usage donné ('text' | 'fill' | 'draw').
    function convertir(usage, r, g, b) {
        const h = hex(r, g, b);
        if (autorisees.has(h)) return [r, g, b];
        if (table[h]) return table[h];
        const t = teinte(r, g, b);
        if (t.s < 0.12) {
            // Gris neutres : on ne garde que des textes assez contrastés (≥ 4,5:1 sur blanc).
            const lum = (r + g + b) / 3;
            if (usage === 'text' && lum > 105 && lum < 235) return couleurs.gris;
            return [r, g, b];
        }
        if (t.l > 0.86) {
            if (t.h < 20 || t.h >= 330 || (t.h >= 20 && t.h < 60)) return couleurs.rougeFond;
            return couleurs.bleuFond;
        }
        if (t.h < 15 || t.h >= 330) return couleurs.rouge;
        if (t.h < 50) return couleurs.orange;
        if (t.h < 70) return usage === 'fill' ? couleurs.jaune : couleurs.orange;
        if (t.h < 165) return couleurs.vert;
        return couleurs.bleu;
    }

    // ---------- Utilitaires partagés ----------
    function anneeSession() {
        const champ = typeof document !== 'undefined' ? document.getElementById('sessionYear') : null;
        const brut = (typeof DB !== 'undefined' && DB.config && DB.config.year) || (champ && champ.value) || new Date().getFullYear();
        return String(brut).trim();
    }
    function dateFR(d) {
        const date = d instanceof Date ? d : (d ? new Date(d) : new Date());
        if (isNaN(date.getTime())) return '';
        return date.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    }
    function libelleSession() {
        if (typeof getExamSessionLabel === 'function') return getExamSessionLabel();
        return `DNB Blanc - Session ${anneeSession()}`;
    }
    function etablissement() {
        const c = (typeof DB !== 'undefined' && DB.config) || {};
        return {
            nom: c.schoolName || 'Établissement',
            ville: c.city || '',
            academie: c.academie || 'Académie de Poitiers',
            rne: c.rne || ''
        };
    }
    // Un seul nettoyeur de noms de fichiers, pour tous les PDF : lettres sans accents,
    // chiffres, « _ » et « - » (sûr pour Windows, macOS, les ENT et les messageries).
    function nomFichier(nom) {
        let n = String(nom || 'document.pdf').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        const ext = /\.[a-z0-9]{2,4}$/i.test(n) ? n.slice(n.lastIndexOf('.')) : '';
        let base = ext ? n.slice(0, -ext.length) : n;
        base = base.replace(/Fiche_room_/g, 'Fiche_salle_')
            .replace(/[^A-Za-z0-9_-]+/g, '_')
            .replace(/_+/g, '_')
            .replace(/^_|_$/g, '');
        return (base || 'document') + (ext || '.pdf');
    }
    // « Salle 101 » reste « Salle 101 », « 101 » devient « Salle 101 ».
    function salle(nom) {
        const n = String(nom == null ? '' : nom).trim();
        return /^(salle|bureau|cdi|gymnase|réfectoire|refectoire|amphi|labo|permanence|foyer|préau|preau|atelier|vie scolaire)\b/i.test(n) ? n : `Salle ${n}`;
    }

    const R = (typeof window !== 'undefined' && window.CHARTE_ETAT_RESSOURCES) || null;
    const policeDisponible = !!(R && R.marianneRegular && R.marianneBold);
    const POLICE = policeDisponible ? 'Marianne' : 'helvetica';
    const caracteres = new Set(policeDisponible ? Array.from(R.caracteres) : []);

    // Remplace les caractères absents de Marianne (espaces fines, émojis…) par un équivalent sûr.
    function assainir(t) {
        if (!policeDisponible || typeof t !== 'string') return t;
        let out = '';
        for (const ch of t) {
            if (caracteres.has(ch) || ch === '\n' || ch === '\r' || ch === '\t') { out += ch; continue; }
            if (ch === '\u202f' || ch === '\u2009' || ch === '\u2007') out += '\u00a0';
            else if (ch === '\u2010' || ch === '\u2011') out += '-';
            else if (ch === '\u2122') out += 'TM';
            else if (ch === '\u2705' || ch === '\u2714') out += '\u2713';
            else if (ch === '\u274c' || ch === '\u2716') out += 'x';
            else if (ch === '\u26a0') out += '!';
            else if (/\p{M}/u.test(ch)) continue;
            else if (/[\p{Extended_Pictographic}\uFE0F\u200d]/u.test(ch)) continue;
            else {
                const base = ch.normalize('NFD').replace(/\p{M}/gu, '');
                out += caracteres.has(base) ? base : '?';
            }
        }
        return out;
    }

    function envelopper(doc) {
        if (doc.__charteEnveloppe) return;
        doc.__charteEnveloppe = true;

        const setFontOrig = doc.setFont;
        doc.setFont = function (nom, style, poids) {
            let n = nom, s = style;
            if (policeDisponible && (!n || /^(helvetica|arial|sans-serif)$/i.test(String(n)))) {
                n = 'Marianne';
                const st = String(s || 'normal').toLowerCase();
                s = st.includes('bold') ? (/(italic|oblique)/.test(st) ? 'bolditalic' : 'bold') : (/(italic|oblique)/.test(st) ? 'italic' : 'normal');
            }
            return setFontOrig.call(this, n, s, poids);
        };

        ['setFillColor', 'setTextColor', 'setDrawColor'].forEach(methode => {
            const orig = doc[methode];
            const usage = methode === 'setFillColor' ? 'fill' : methode === 'setTextColor' ? 'text' : 'draw';
            doc[methode] = function (...args) {
                if (this.__couleursLibres) return orig.apply(this, args);
                let rgb = null;
                if (Array.isArray(args[0])) args = args[0].slice();
                if (args.length === 3 && args.every(v => typeof v === 'number')) rgb = args;
                else if (args.length === 1 && typeof args[0] === 'string' && /^#?[0-9a-f]{6}$/i.test(args[0])) {
                    const h = args[0].replace('#', '');
                    rgb = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
                } else if (args.length === 1 && typeof args[0] === 'number' && usage === 'text') rgb = [args[0], args[0], args[0]];
                if (!rgb) return orig.apply(this, args);
                const [r, g, b] = convertir(usage, rgb[0], rgb[1], rgb[2]);
                return orig.call(this, r, g, b);
            };
        });

        const textOrig = doc.text;
        doc.text = function (texte, ...rest) {
            const propre = Array.isArray(texte) ? texte.map(assainir) : assainir(texte);
            return textOrig.call(this, propre, ...rest);
        };
        const splitOrig = doc.splitTextToSize;
        if (splitOrig) {
            doc.splitTextToSize = function (texte, ...rest) {
                return splitOrig.call(this, Array.isArray(texte) ? texte.map(assainir) : assainir(texte), ...rest);
            };
        }
        const getWOrig = doc.getTextWidth;
        if (getWOrig) doc.getTextWidth = function (texte) { return getWOrig.call(this, assainir(texte)); };

        const saveOrig = doc.save;
        doc.save = function (nom, options) {
            const propre = nomFichier(nom);
            try { finaliser(this, propre); } catch (e) { console.warn('Pied de page PDF :', e); }
            window.Controle?.watermark(this);
            if (capture) return capture(this, propre);
            return saveOrig.call(this, window.Controle?.file(propre,this.output("blob"),this.__recipe35)||propre, options);
        };

        doc.setFont(POLICE, 'normal');
        if (typeof doc.setLanguage === 'function') doc.setLanguage('fr-FR');
    }

    // ---------- Accroche à jsPDF ----------
    function installer() {
        const ns = typeof window !== 'undefined' && window.jspdf;
        if (!ns || !ns.jsPDF || ns.jsPDF.API.__charteEtat) return false;
        const API = ns.jsPDF.API;
        API.__charteEtat = true;

        if (policeDisponible) {
            API.events.push(['addFonts', function () {
                this.addFileToVFS('Marianne-Regular.ttf', R.marianneRegular);
                this.addFileToVFS('Marianne-Bold.ttf', R.marianneBold);
                this.addFont('Marianne-Regular.ttf', 'Marianne', 'normal');
                this.addFont('Marianne-Bold.ttf', 'Marianne', 'bold');
                // Marianne n'a pas d'italique embarquée : on garde le romain pour rester dans la charte.
                this.addFont('Marianne-Regular.ttf', 'Marianne', 'italic');
                this.addFont('Marianne-Bold.ttf', 'Marianne', 'bolditalic');
            }]);
        }
        // Dans jsPDF 2.5, setFont, setFillColor, text, save… sont créés pour chaque document :
        // on les enveloppe au moment où le document est prêt (événement « initialized »).
        API.events.push(['initialized', function () {
            try { envelopper(this); if (recordWord) recordWord(this); } catch (e) { console.warn('Charte PDF :', e); }
        }]);
        return true;
    }

    // ---------- Bloc-marque et en-tête ----------
    // Dessine le bloc-marque de l'État (pictogramme, « RÉPUBLIQUE FRANÇAISE », devise) ;
    // h = hauteur du bloc en mm. Renvoie {largeur, hauteur}.
    function blocMarque(doc, x, y, h = 22) {
        const l = h * (R && R.blocMarqueRatio ? R.blocMarqueRatio : 0.83);
        if (R && R.blocMarque) {
            doc.addImage(R.blocMarque, 'PNG', x, y, l, h, 'charte-bloc-marque', 'FAST');
            return { largeur: l, hauteur: h };
        }
        // Ressources absentes : intitulé seul, en texte.
        doc.setFont(POLICE, 'bold'); doc.setFontSize(h * 0.42);
        doc.text(['RÉPUBLIQUE', 'FRANÇAISE'], x, y + h * 0.35);
        doc.setFont(POLICE, 'normal');
        return { largeur: doc.getTextWidth('RÉPUBLIQUE'), hauteur: h * 0.6 };
    }

    // Logo de l'établissement (s'il a été chargé), contenu dans une boîte l × h.
    function logoEtablissement(doc, x, y, l, h, alignDroite = false) {
        const logo = doc.__oralMeta ? doc.__oralMeta.logo : typeof DB !== 'undefined' && DB.config && DB.config.logo;
        if (!logo) return 0;
        try {
            const p = doc.getImageProperties(logo);
            const ratio = p.width / p.height;
            let w = l, hh = l / ratio;
            if (hh > h) { hh = h; w = h * ratio; }
            doc.addImage(logo, p.fileType || 'PNG', alignDroite ? x + l - w : x, y + (h - hh) / 2, w, hh, 'logo-etab', 'FAST');
            return w;
        } catch (e) { return 0; }
    }

    // Marque complète : bloc-marque, puis logo de l'établissement à 2X sur sa droite,
    // centré verticalement (règle « avec logotype » de la charte, boîte 3,2X × 1,6X).
    function marque(doc, x, y, h = 22, options = {}) {
        if (options.fondBlanc) {
            doc.__couleursLibres = true;
            doc.setFillColor(255, 255, 255);
            doc.rect(x - 1.5, y - 1.5, h * (R && R.blocMarqueRatio ? R.blocMarqueRatio : 0.83) + 3, h + 3, 'F');
            doc.__couleursLibres = false;
        }
        const bloc = blocMarque(doc, x, y, h);
        const X = h / 5.6;
        let largeur = bloc.largeur;
        if (options.logo !== false) {
            const l = logoEtablissement(doc, x + bloc.largeur + 2 * X, y + bloc.hauteur / 2 - 1.1 * X, 3.6 * X, 2.2 * X);
            if (l) largeur = bloc.largeur + 2 * X + l;
        }
        return { largeur, hauteur: bloc.hauteur };
    }

    // En-tête commun : bloc-marque à gauche, établissement à droite, titre centré en Bleu France.
    function enTete(doc, options = {}) {
        const W = doc.internal.pageSize.getWidth();
        const m = options.marge ?? 14;
        const y = options.y ?? 10;
        const compact = !!options.compact;
        const hBloc = compact ? 19 : 25;
        const bloc = blocMarque(doc, m, y, hBloc);
        const e = doc.__oralMeta || etablissement();

        // Bloc établissement aligné à droite ; logo de l'établissement (s'il existe) tout à droite.
        const lLogo = options.logo === false ? 0 : logoEtablissement(doc, W - m - 22, y, 22, compact ? 13 : 16, true);
        const xd = W - m - (lLogo ? lLogo + 4 : 0);
        doc.setTextColor(...couleurs.texte);
        doc.setFont(POLICE, 'bold'); doc.setFontSize(compact ? 9 : 10);
        if (doc.__oralMeta && !compact) {
            const fit = (text, width) => {
                const lines = doc.splitTextToSize(text, width);
                return lines.length > 1 ? lines[0].slice(0, -2) + '…' : text;
            };
            const width = xd - m - bloc.largeur - 6;
            const lines = doc.splitTextToSize(e.nom, width);
            doc.text(lines, xd, y + 4, { align: 'right' });
            doc.setFont(POLICE, 'normal'); doc.setFontSize(8.5);
            doc.setTextColor(...couleurs.gris);
            const info = [e.academie, e.rne ? 'RNE ' + e.rne : ''].filter(Boolean).join(' · ');
            if (info) doc.text(fit(info, width), xd, y + 9 + (lines.length - 1) * 4.5, { align: 'right' });
            bloc.hauteur = Math.max(bloc.hauteur, 10 + lines.length * 4.5);
        } else {
        doc.text(e.nom + (e.ville && !e.nom.includes(e.ville) ? ` – ${e.ville}` : ''), xd, y + 4, { align: 'right' });
        doc.setFont(POLICE, 'normal'); doc.setFontSize(compact ? 7.5 : 8.5);
        doc.setTextColor(...couleurs.gris);
        const lignes = [e.academie + (e.rne ? ` · RNE ${e.rne}` : ''), options.session === false ? '' : e.session || libelleSession()].filter(Boolean);
        lignes.forEach((l, i) => doc.text(l, xd, y + 8.5 + i * 4, { align: 'right' }));

        }
        let yy = y + Math.max(bloc.hauteur, 18) + (compact ? 3 : 6);
        if (options.titre) {
            doc.setTextColor(...couleurs.bleu);
            doc.setFont(POLICE, 'bold'); doc.setFontSize(options.tailleTitre || (compact ? 13 : 16));
            const lignesT = doc.splitTextToSize(String(options.titre), W - 2 * m);
            doc.text(lignesT, W / 2, yy, { align: 'center' });
            yy += (lignesT.length - 1) * 6.5 + (compact ? 5 : 6);
        }
        if (options.sousTitre) {
            doc.setTextColor(...couleurs.texte);
            doc.setFont(POLICE, 'normal'); doc.setFontSize(compact ? 9 : 10);
            const lignesS = doc.splitTextToSize(String(options.sousTitre), W - 2 * m);
            doc.text(lignesS, W / 2, yy, { align: 'center' });
            yy += lignesS.length * 4.6 + 1.5;
        }
        doc.setTextColor(0, 0, 0);
        doc.setFont(POLICE, 'normal');
        return yy + 2;
    }

    // ---------- Pied de page ----------
    // Documents sans pied : planches d'étiquettes, coupons, pochettes et affichages à découper ou plier.
    const SANS_PIED = [/^Etiquettes/i, /^Étiquettes/i, /Pochettes?_/i, /Couvertures?_/i, /Affichages?_/i, /Signal[ée]tique/i, /Coupons?_/i, /Local_86/i, /listes_affichage/i];

    function finaliser(doc, nom) {
        if (doc.__charteFinalise) return;
        doc.__charteFinalise = true;
        const e = doc.__oralMeta || etablissement();
        doc.setProperties({ title: nom.replace(/\.pdf$/i, '').replace(/_/g, ' '), subject: e.session || libelleSession(), author: e.nom, creator: 'Orga Exam' });
        if (doc.__sansPied === true || (doc.__sansPied !== false && SANS_PIED.some(r => r.test(nom)))) return;
        const n = doc.getNumberOfPages();
        const gauche = `${e.index === '1' ? e.footerName || e.nom : e.nom} · ${e.session || libelleSession()}`;
        const milieu = `Document généré le ${dateFR()}`;
        for (let i = 1; i <= n; i++) {
            doc.setPage(i);
            const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
            const m = 10, yb = H - 6;
            doc.__couleursLibres = true;
            doc.setDrawColor(...couleurs.filet); doc.setLineWidth(0.2);
            doc.setFont(POLICE, 'normal'); doc.setFontSize(7);
            const ruleY = yb - ((doc.__oralMeta || capture) && doc.getTextWidth(gauche) > W / 2 - doc.getTextWidth(milieu) / 2 - m - 4 ? 7 : 3.6);
            doc.line(m, ruleY, W - m, ruleY);
            doc.setTextColor(...couleurs.gris);
            if (doc.__oralMeta || capture) {
                const width = W / 2 - doc.getTextWidth(milieu) / 2 - m - 4;
                const lines = doc.splitTextToSize(gauche, width);
                if (lines.length > 2) { lines.length = 2; lines[1] = lines[1].slice(0, -2) + "…"; }
                doc.text(lines, m, yb - 3 * (lines.length - 1));
            } else doc.text(gauche, m, yb);
            if (W > 180) doc.text(milieu, W / 2, yb, { align: 'center' });
            doc.text(`Page ${i} / ${n}`, W - m, yb, { align: 'right' });
            doc.__couleursLibres = false;
        }
    }

    // Style commun des tableaux autoTable (à passer en premier dans les options).
    const tableau = Object.freeze({
        theme: 'grid',
        styles: { font: POLICE, fontSize: 9, textColor: couleurs.texte, lineColor: couleurs.filet, lineWidth: 0.2, cellPadding: 2 },
        headStyles: { fillColor: couleurs.bleu, textColor: couleurs.blanc, fontStyle: 'bold' },
        alternateRowStyles: { fillColor: couleurs.bleuFond },
        margin: { bottom: 14 }
    });

    // Les générateurs historiques terminent tous par save() de façon synchrone.
    let capture = null, recordWord = null;
    function produire(generer, word = false) {
        if (capture) throw Error('Une édition est déjà en cours.');
        let sortie;
        try {
            if (word) recordWord = doc => { sortie = OralWordLayout.capture(doc); };
            capture = (doc, nom) => {
                if (!word) sortie = {nom, bytes:new Uint8Array(doc.output('arraybuffer'))};
            };
            generer();
            if (!sortie) throw Error('Aucun document pour cette sélection.');
            return sortie;
        } finally { capture = null; recordWord = null; }
    }
    const PDF_CHARTE = { produire, couleurs, echelle, convertir, anneeSession, dateFR, libelleSession, etablissement, nomFichier, salle, blocMarque, logoEtablissement, marque, enTete, finaliser, tableau, POLICE, policeDisponible, assainir, installer };
    if (typeof window !== 'undefined') {
        window.PDF_CHARTE = PDF_CHARTE;
        installer();
    }
    if (typeof module !== 'undefined' && module.exports) module.exports = PDF_CHARTE;
})();
