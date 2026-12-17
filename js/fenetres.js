// === MODULE: fenetres ===
// Fenêtres accessibles qui remplacent prompt() et les confirm() à plusieurs choix.
//   showChoice(message, choix, onChoix)    — plusieurs boutons (ex. Compléter / Tout écraser)
//   openFormModal({ titre, champs, valider }) — formulaire (édition d'élève, de professeur…)
// Rôle dialog, focus sur le premier champ, Échap pour fermer, focus rendu à l'appelant.

(function () {
    'use strict';

    function overlayDialog(titre) {
        const retour = document.activeElement;
        const overlay = document.createElement('div');
        overlay.className = 'fen-overlay';
        const box = document.createElement('div');
        box.className = 'fen-box';
        box.setAttribute('role', 'dialog');
        box.setAttribute('aria-modal', 'true');
        const id = 'fen-titre-' + Date.now();
        box.setAttribute('aria-labelledby', id);
        box.innerHTML = `<h2 class="fen-titre" id="${id}">${escapeHTML(titre)}</h2>`;
        overlay.appendChild(box);
        document.body.appendChild(overlay);
        const fermer = () => {
            overlay.remove();
            if (retour && typeof retour.focus === 'function') retour.focus();
        };
        overlay.addEventListener('keydown', e => {
            if (e.key === 'Escape') { e.preventDefault(); fermer(); }
            if (e.key === 'Tab') { // piège de focus simple
                const f = [...box.querySelectorAll('button, input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter(x => !x.disabled);
                if (!f.length) return;
                const first = f[0], last = f[f.length - 1];
                if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
                else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
            }
        });
        overlay.addEventListener('mousedown', e => { if (e.target === overlay) fermer(); });
        return { overlay, box, fermer };
    }

    /**
     * @param {string} message   1re ligne = titre, lignes suivantes = explication
     * @param {{label:string, value:string, style?:'primary'|'danger'|'secondary'}[]} choix
     * @param {(value:string)=>void} onChoix  non appelé si l'utilisateur annule
     */
    window.showChoice = function (message, choix, onChoix) {
        const lignes = String(message).split('\n').map(l => l.trim()).filter(Boolean);
        const { box, fermer } = overlayDialog(lignes[0] || 'Choisir');
        if (lignes.length > 1) {
            const p = document.createElement('div');
            p.className = 'fen-texte';
            p.innerHTML = lignes.slice(1).map(escapeHTML).join('<br>');
            box.appendChild(p);
        }
        const actions = document.createElement('div');
        actions.className = 'fen-actions';
        const annuler = document.createElement('button');
        annuler.type = 'button'; annuler.className = 'btn btn-secondary'; annuler.textContent = 'Annuler';
        annuler.addEventListener('click', fermer);
        actions.appendChild(annuler);
        choix.forEach(c => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'btn ' + (c.style === 'danger' ? 'btn-danger' : c.style === 'secondary' ? 'btn-secondary' : 'btn-primary');
            b.textContent = c.label;
            b.addEventListener('click', () => { fermer(); onChoix(c.value); });
            actions.appendChild(b);
        });
        box.appendChild(actions);
        (actions.querySelector('.btn-primary') || annuler).focus();
    };

    /**
     * champs : [{ id, label, type: 'text'|'number'|'color'|'checkbox'|'select'|'checkboxes', value, options, required, aide, min, max, step }]
     * valider(valeurs) : renvoie un message d'erreur (string) pour bloquer, sinon rien.
     */
    window.openFormModal = function ({ titre, intro, champs, libelleValider, valider }) {
        const { box, fermer } = overlayDialog(titre);
        const form = document.createElement('form');
        form.className = 'fen-form';
        form.noValidate = true;
        let html = intro ? `<p class="fen-texte">${escapeHTML(intro)}</p>` : '';
        champs.forEach(c => {
            const fid = 'fen-' + c.id;
            const aide = c.aide ? `<small class="fen-aide" id="${fid}-aide">${escapeHTML(c.aide)}</small>` : '';
            const describ = c.aide ? ` aria-describedby="${fid}-aide"` : '';
            if (c.type === 'checkbox') {
                html += `<label class="fen-case"><input type="checkbox" id="${fid}" name="${escapeHTML(c.id)}" ${c.value ? 'checked' : ''}${describ}> ${escapeHTML(c.label)}</label>${aide}`;
            } else if (c.type === 'checkboxes') {
                html += `<fieldset class="fen-groupe"><legend>${escapeHTML(c.label)}</legend>` +
                    (c.options || []).map(o => `<label class="fen-case"><input type="checkbox" name="${escapeHTML(c.id)}" value="${escapeHTML(o.value)}" ${(c.value || []).includes(o.value) ? 'checked' : ''}> ${escapeHTML(o.label)}</label>`).join('') +
                    (c.options && c.options.length ? '' : '<p class="fen-aide">Aucun aménagement défini.</p>') + `</fieldset>${aide}`;
            } else if (c.type === 'select') {
                html += `<label for="${fid}">${escapeHTML(c.label)}</label><select id="${fid}" name="${escapeHTML(c.id)}"${describ}>` +
                    (c.options || []).map(o => `<option value="${escapeHTML(o.value)}" ${String(o.value) === String(c.value ?? '') ? 'selected' : ''}>${escapeHTML(o.label)}</option>`).join('') +
                    `</select>${aide}`;
            } else {
                const extra = ['min', 'max', 'step'].filter(k => c[k] !== undefined).map(k => ` ${k}="${c[k]}"`).join('');
                html += `<label for="${fid}">${escapeHTML(c.label)}${c.required ? ' <span aria-hidden="true">*</span>' : ''}</label>` +
                    `<input id="${fid}" name="${escapeHTML(c.id)}" type="${c.type || 'text'}" value="${escapeHTML(c.value ?? '')}"${extra}${c.required ? ' required aria-required="true"' : ''}${describ}>${aide}`;
            }
        });
        html += `<p class="fen-erreur" role="alert" hidden></p>
            <div class="fen-actions">
                <button type="button" class="btn btn-secondary" data-fen="annuler">Annuler</button>
                <button type="submit" class="btn btn-primary">${escapeHTML(libelleValider || 'Enregistrer')}</button>
            </div>`;
        form.innerHTML = html;
        box.appendChild(form);
        form.querySelector('[data-fen=annuler]').addEventListener('click', fermer);
        form.addEventListener('submit', e => {
            e.preventDefault();
            const valeurs = {};
            champs.forEach(c => {
                if (c.type === 'checkbox') valeurs[c.id] = form.querySelector('#fen-' + c.id).checked;
                else if (c.type === 'checkboxes') valeurs[c.id] = [...form.querySelectorAll(`input[name="${CSS.escape(c.id)}"]:checked`)].map(i => i.value);
                else valeurs[c.id] = form.querySelector('#fen-' + c.id).value.trim();
            });
            const manquant = champs.find(c => c.required && !valeurs[c.id]);
            const erreur = manquant ? `« ${manquant.label} » est obligatoire.` : (valider ? valider(valeurs) : null);
            const zone = form.querySelector('.fen-erreur');
            if (erreur) { zone.textContent = erreur; zone.hidden = false; return; }
            fermer();
        });
        const premier = form.querySelector('input, select, textarea');
        if (premier) premier.focus();
        return { fermer };
    };
})();
