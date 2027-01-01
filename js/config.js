// --- CONFIGURATION DE BASE ---
window.onload = function () {
    if(typeof renderExamTable === 'function') renderExamTable();
    if(typeof checkLogo === 'function') checkLogo();
    if(typeof checkSignature === 'function') checkSignature();
    if(typeof updateLockUI === 'function') {
        updateLockUI('students');
        updateLockUI('rooms');
        updateLockUI('teachers');
        if(typeof updateDistribLock === 'function') updateDistribLock();
        updateLockUI('grades');
        updateLockUI('simul');
    }
    syncProjectFields();
    if(typeof renderAmenagements === 'function') renderAmenagements();
    syncDnbRulesUI();
    optimiserImagesExistantes();
};

// Écraser aussi les champs vides pour ne pas mélanger deux établissements.
function syncProjectFields() {
    for (const [key, id] of [['maintained','edtStatus_Maintained'], ['cancelled','edtStatus_Cancelled']]) {
        const status = document.getElementById(id);
        const count = DB.edt?.[key]?.length || 0;
        if (status) status.textContent = count ? count + (count === 1 ? ' cours chargé' : ' cours chargés') : '';
    }
    if (!DB.config.labels) DB.config.labels = JSON.parse(JSON.stringify(DEFAULT_LABELS));
    if (document.getElementById('nbSurveillantsToggle')) document.getElementById('nbSurveillantsToggle').checked = (DB.config.nbSurv === 2);

    if (DB.config.director) {
        if(document.getElementById('dirName')) document.getElementById('dirName').value = DB.config.director.name || "";
        if(typeof setDirectorCiv === 'function') setDirectorCiv(DB.config.director.civ || "M. le Principal");
    }

    if (document.getElementById('schoolCity')) document.getElementById('schoolCity').value = DB.config.city ?? '';
    if (document.getElementById('schoolAcademie')) document.getElementById('schoolAcademie').value = DB.config.academie || "Académie de Poitiers";
    if (document.getElementById('schoolName')) document.getElementById('schoolName').value = DB.config.schoolName ?? '';
    if (document.getElementById('sessionYear')) document.getElementById('sessionYear').value = DB.config.year ?? '';
    if(typeof syncExamTypeUI === 'function') syncExamTypeUI();

    if (document.getElementById('txtConvocInfo')) {
        if (typeof getInstructionTemplate === 'function') {
            document.getElementById('txtConvocInfo').value = getInstructionTemplate('candidates');
        } else if (DB.config.convocText) {
            document.getElementById('txtConvocInfo').value = DB.config.convocText;
        } else {
            DB.config.convocText = document.getElementById('txtConvocInfo').value;
        }
    }

    if (DB.config.scienceSubjects) {
        if(document.getElementById('chkSVT')) document.getElementById('chkSVT').checked = DB.config.scienceSubjects.includes('SVT');
        if(document.getElementById('chkPC')) document.getElementById('chkPC').checked = DB.config.scienceSubjects.includes('PC');
        if(document.getElementById('chkTech')) document.getElementById('chkTech').checked = DB.config.scienceSubjects.includes('TECH');
    } else {
        if(document.getElementById('chkSVT')) document.getElementById('chkSVT').checked = true;
        if(document.getElementById('chkPC')) document.getElementById('chkPC').checked = true;
        if(document.getElementById('chkTech')) document.getElementById('chkTech').checked = true;
    }
    if (typeof loadTeacherConvocInstructions === 'function') loadTeacherConvocInstructions();
}

// --- RÈGLES DE CALCUL DU DNB (barème des sciences, contrôle continu) ---
function syncDnbRulesUI() {
    const b = document.getElementById('cfgSciencesBareme');
    const n = document.getElementById('cfgNbDisciplinesCC');
    if (b) b.value = DB.config.sciencesBareme === 'sur10' ? 'sur10' : 'sur20';
    if (n) n.value = Number(DB.config.nbDisciplinesCC) || 11;
}
function updateDnbRules() {
    const b = document.getElementById('cfgSciencesBareme');
    const n = document.getElementById('cfgNbDisciplinesCC');
    if (b) DB.config.sciencesBareme = b.value === 'sur10' ? 'sur10' : 'sur20';
    if (n) DB.config.nbDisciplinesCC = Math.max(1, Math.min(20, parseInt(n.value, 10) || 11));
    if (typeof renderGrades === 'function') renderGrades();
    if (typeof renderSimulation === 'function') renderSimulation();
    if (typeof autoSave === 'function') autoSave();
}

function updateScienceConfig() {
    DB.config.scienceSubjects = [];
    if (document.getElementById('chkSVT') && document.getElementById('chkSVT').checked) DB.config.scienceSubjects.push('SVT');
    if (document.getElementById('chkPC') && document.getElementById('chkPC').checked) DB.config.scienceSubjects.push('PC');
    if (document.getElementById('chkTech') && document.getElementById('chkTech').checked) DB.config.scienceSubjects.push('TECH');
    if(typeof renderGrades === 'function') renderGrades();
    if(typeof renderSimulation === 'function') renderSimulation();
}

// --- IMAGES : réduites à l'import (plus d'alerte de quota de stockage) ---
// Plus grand côté ramené à maxPx, PNG conservé (transparence). Un logo de
// plusieurs Mo devient quelques dizaines de Ko, toujours net à l'impression.
function reduireImage(fichier, maxPx, quandPret) {
    const lecteur = new FileReader();
    lecteur.onload = e => {
        const img = new Image();
        img.onload = () => {
            const ratio = Math.min(1, maxPx / Math.max(img.width, img.height));
            const w = Math.max(1, Math.round(img.width * ratio)), h = Math.max(1, Math.round(img.height * ratio));
            const canvas = document.createElement('canvas');
            canvas.width = w; canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(img, 0, 0, w, h);
            let url = canvas.toDataURL('image/png');
            // Image déjà légère et pas plus grande : on garde l'original
            if (ratio === 1 && e.target.result.length < url.length && /^data:image\/(png|jpeg)/.test(e.target.result)) url = e.target.result;
            quandPret(url, { avant: e.target.result.length, apres: url.length });
        };
        img.onerror = () => showToast("Image illisible.", 'error');
        img.src = e.target.result;
    };
    lecteur.readAsDataURL(fichier);
}

// Projets existants : logo ou signature de plus de 300 Ko réduits au chargement
function optimiserImagesExistantes() {
    ['logo', 'signature'].forEach(cle => {
        const src = DB.config && DB.config[cle];
        if (!src || !src.startsWith('data:image') || src.length < 300 * 1024) return;
        const img = new Image();
        img.onload = () => {
            const ratio = Math.min(1, 600 / Math.max(img.width, img.height));
            if (ratio === 1) return;
            const c = document.createElement('canvas');
            c.width = Math.round(img.width * ratio); c.height = Math.round(img.height * ratio);
            c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
            const url = c.toDataURL('image/png');
            if (url.length < src.length && DB.config[cle] === src) {
                DB.config[cle] = url;
                if (cle === 'logo') checkLogo(); else checkSignature();
                if (typeof autoSave === 'function') autoSave();
            }
        };
        img.src = src;
    });
}

function importLogo() {
    const input = document.getElementById('logoInput');
    if(!input) return;
    const f = input.files[0];
    if (!f) return;
    reduireImage(f, 600, (url, t) => {
        DB.config.logo = url;
        checkLogo();
        if (typeof autoSave === 'function') autoSave();
        if (t.apres < t.avant) showToast(`Logo optimisé : ${Math.round(t.avant / 1024)} Ko → ${Math.round(t.apres / 1024)} Ko.`, 'success');
    });
}

function checkLogo() {
    const i = document.getElementById('appLogoImg');
    if(!i) return;
    if (DB.config.logo) {
        i.src = DB.config.logo;
        i.style.display = 'block';
    } else {
        i.style.display = 'none';
    }
}

function importSignature() {
    const input = document.getElementById('sigInput');
    if(!input) return;
    const f = input.files[0];
    if (!f) return;
    reduireImage(f, 600, (url, t) => {
        DB.config.signature = url;
        checkSignature();
        if (typeof autoSave === 'function') autoSave();
        if (t.apres < t.avant) showToast(`Signature optimisée : ${Math.round(t.avant / 1024)} Ko → ${Math.round(t.apres / 1024)} Ko.`, 'success');
    });
}

function checkSignature() {
    const i = document.getElementById('imgSigPreview');
    if(!i) return;
    if (DB.config.signature) {
        i.src = DB.config.signature;
        i.style.display = 'block';
    } else {
        i.style.display = 'none';
    }
}

function updateExam(idx, field, value) {
    if (field === 'durStd' || field === 'durTT') value = parseInt(value);
    DB.exams[idx][field] = value;
    if (field === 'time' && !DB.exams[idx].timeTT) {
        DB.exams[idx].timeTT = value;
        if(typeof renderExamTable === 'function') renderExamTable();
    }
    if (typeof saveActiveExamProfile === 'function') saveActiveExamProfile();
    if (typeof renderDashboard === 'function') renderDashboard();
    if (typeof autoSave === 'function') autoSave();
}
