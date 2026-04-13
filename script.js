const SVG_NS = "http://www.w3.org/2000/svg";

// --- Game State ---
const state = {
    score: 0,
    lives: 3,
    level: 1,
    selectedRegions: new Set(),
    // Telemetry fields for Educator Dashboard
    levelStartTime: null,
    currentFails: 0,
    metrics: [],
    // Tap interaction tracking
    logoClicks: 0,
    lastLogoClick: 0
};

// --- DOM Elements ---
const DOM = {
    score: document.getElementById('scoreDisplay'),
    lives: document.getElementById('livesDisplay'),
    level: document.getElementById('levelDisplay'),
    question: document.getElementById('questionDisplay'),
    missionPrompt: document.getElementById('missionPromptDisplay'),
    svgGroup: document.getElementById('vennPathsGroup'),
    btnClear: document.getElementById('clearBtn'),
    btnSubmit: document.getElementById('submitBtn'),
    feedback: document.getElementById('feedbackContainer'),
    levelUp: document.getElementById('levelUpOverlay'),
    overlayTitle: document.getElementById('overlayTitle'),
    overlaySubtitle: document.getElementById('overlaySubtitle'),
    restartBtn: document.getElementById('restartBtn'),
    maxSecurityOverlay: document.getElementById('maxSecurityOverlay'),
    logo: document.getElementById('vennquestLogo'),
    
    // New DOM elements
    notesVennGroup: document.getElementById('notes-venn-group'),
    notesExplanation: document.getElementById('notes-explanation'),
    agentGrid: document.getElementById('agent-grid'),
    dbResultCount: document.getElementById('db-results-count'),
    rewardScore: document.getElementById('reward-score'),
    rewardProgress: document.getElementById('reward-progress-bar'),
    nextRankText: document.getElementById('next-rank-text'),
    badgesGrid: document.getElementById('badges-grid')
};

// --- SVG Path Definitions ---
// To make regions perfectly clickable, we don't draw overlapping circles.
// We draw perfectly cut distinct SVG paths.
const PATHS_2C = {
    // left crescent (A only)
    'A': "M 300 100 A 100 100 0 1 0 300 300 A 100 100 0 0 1 300 100 Z",
    // intersection (A and B)
    'AB': "M 300 100 A 100 100 0 0 0 300 300 A 100 100 0 0 0 300 100 Z",
    // right crescent (B only)
    'B': "M 300 100 A 100 100 0 0 1 300 300 A 100 100 0 1 0 300 100 Z",
    // outside (Universe) - drawing a box and cutting out the two circles
    'U': "M 0 0 L 600 0 L 600 400 L 0 400 Z M 200 200 m -100 0 a 100 100 0 1 1 200 0 a 100 100 0 1 1 -200 0 M 400 200 m -100 0 a 100 100 0 1 1 200 0 a 100 100 0 1 1 -200 0",
};

// Note: For 3 circles, precise manual path generation is very complex without a geometry library.
// For the scope of this project, we'll use exact approximations using overlapping paths but with `pointer-events: fill` 
// on carefully ordered SVG segments, OR simplified perfectly aligned arc paths. 
// Given the complexity of perfect 3-circle boolean bounds in raw SVG strings, we'll use a pragmatic approach:
// We'll draw 7 distinct pieces using exact Arc commands (A/a).
// Center offsets: A=(250, 150), B=(350, 150), C=(300, 236.6)
// Radius = 100
const R = 100;
// Perfect 3-circle regions using exactly overlapping geometry (d=R=100)
// Centers: A=(250, 150), B=(350, 150), C=(300, 236.6)
// Perfect 3-circle regions using exactly overlapping geometry (d=R=100)
// Centers: A=(250, 150), B=(350, 150), C=(300, 236.6)
const svg3C = {
    // A only (excluding B/C)
    'A': "M 300 63.4 A 100 100 0 0 0 200 236.6 A 100 100 0 0 1 250 150 A 100 100 0 0 0 300 63.4 Z",
    // B only (excluding A/C)
    'B': "M 300 63.4 A 100 100 0 0 1 400 236.6 A 100 100 0 0 0 350 150 A 100 100 0 0 1 300 63.4 Z",
    // C only (excluding A/B)
    'C': "M 400 236.6 A 100 100 0 0 1 200 236.6 A 100 100 0 0 0 300 236.6 A 100 100 0 0 0 400 236.6 Z",
    // Intersect AB (excluding C)
    'AB': "M 250 150 A 100 100 0 0 1 300 63.4 A 100 100 0 0 1 350 150 A 100 100 0 0 0 250 150 Z",
    // Intersect AC (excluding B)
    'AC': "M 300 236.6 A 100 100 0 0 1 200 236.6 A 100 100 0 0 1 250 150 A 100 100 0 0 0 300 236.6 Z",
    // Intersect BC (excluding A)
    'BC': "M 350 150 A 100 100 0 0 1 400 236.6 A 100 100 0 0 1 300 236.6 A 100 100 0 0 0 350 150 Z",
    // Center ABC
    'ABC': "M 250 150 A 100 100 0 0 0 300 236.6 A 100 100 0 0 0 350 150 A 100 100 0 0 0 250 150 Z",
    // Universe (Box cut by the 3-circle silhouette)
    'U': "M 0 0 L 600 0 L 600 400 L 0 400 Z M 300 63.4 A 100 100 0 0 0 400 236.6 A 100 100 0 0 0 200 236.6 A 100 100 0 0 0 300 63.4 Z"
};

const labels3C = [
    { text: 'Tekno (A)', x: 150, y: 50 },
    { text: 'Inviso (B)', x: 450, y: 50 },
    { text: 'Neuro (C)', x: 300, y: 370 },
    { text: 'U', x: 30, y: 30 }
];

const LEVELS = [
    { mode: 2, notation: "A", expected: ['A', 'AB'], prompt: "Set A (Tekno): Semua ejen beraliran Tekno." },
    { mode: 2, notation: "A ∪ B", expected: ['A', 'B', 'AB'], prompt: "A ∪ B (Kesatuan): Semua ejen dalam aliran Tekno ATAU Inviso (atau kedua-duanya)." },
    { mode: 2, notation: "A ∩ B", expected: ['AB'], prompt: "A ∩ B (Persilangan): Ejen yang menguasai kedua-dua aliran Tekno DAN Inviso." },
    { mode: 3, notation: "A ∪ B", expected: ['A', 'AB', 'AC', 'ABC', 'B', 'BC'], prompt: "A ∪ B (Kesatuan): Semua ejen dalam aliran Tekno ATAU Inviso (atau kedua-duanya)." },
    { mode: 3, notation: "A ∩ B", expected: ['AB', 'ABC'], prompt: "A ∩ B (Persilangan): Ejen yang menguasai kedua-dua aliran Tekno DAN Inviso." },
    { mode: 2, notation: "(A ∪ B)'", expected: ['U'], prompt: "(A ∪ B)': Ejen biasa atau Neuro sahaja, tidak mempunyai sebarang kemahiran Tekno/Inviso." },
    { mode: 3, notation: "C'", expected: ['A', 'B', 'AB', 'U'], prompt: "C': Semua ejen yang tidak memiliki latihan Neuro." },
    { mode: 3, notation: "(A ∪ B) ∩ C", expected: ['AC', 'BC', 'ABC'], prompt: "(A ∪ B) ∩ C: Ejen Neuro yang JUGA menguasai sama ada Tekno atau Inviso." },
    { mode: 3, notation: "A' ∩ B' ∩ C", expected: ['C'], prompt: "A' ∩ B' ∩ C: Cari ejen tulen yang dilatih khusus dalam aliran Neuro sahaja." },
    { mode: 3, notation: "(A ∩ B)'", expected: ['U', 'A', 'B', 'C', 'AC', 'BC'], prompt: "(A ∩ B)': Semua ejen KECUALI mereka yang menguasai kedua-dua Tekno dan Inviso." }
];

// Let's refine the 2-circle paths to match the 600x400 viewBox
const svg2C = {
    'A': 'M 300 113.4 A 100 100 0 1 0 300 286.6 A 100 100 0 0 1 300 113.4 Z',
    'B': 'M 300 113.4 A 100 100 0 0 1 300 286.6 A 100 100 0 1 0 300 113.4 Z',
    'AB': 'M 300 113.4 A 100 100 0 0 0 300 286.6 A 100 100 0 0 0 300 113.4 Z',
    'U': 'M 0 0 L 600 0 L 600 400 L 0 400 Z M 350 200 a 100 100 0 1 0 -200 0 a 100 100 0 1 0 200 0 M 450 200 a 100 100 0 1 0 -200 0 a 100 100 0 1 0 200 0'
};

const labels2C = [
    { text: 'Tekno (A)', x: 150, y: 80 },
    { text: 'Inviso (B)', x: 450, y: 80 },
    { text: 'U', x: 30, y: 30 }
];

// Audio Context setup
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playTone(freq, type, duration, vol=0.1) {
    if(audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
}

function playSuccessSound() {
    // Access Granted Chime (C6 - E6 - G6 fast arpeggio)
    playTone(1046.50, 'triangle', 0.1, 0.05); 
    setTimeout(() => playTone(1318.51, 'triangle', 0.2, 0.05), 100); 
    setTimeout(() => playTone(1567.98, 'triangle', 0.3, 0.05), 200); 
}

function playErrorSound() {
    // Harsh Negative Buzzer
    playTone(150, 'sawtooth', 0.2, 0.15);
    setTimeout(() => playTone(100, 'sawtooth', 0.4, 0.15), 150);
}

function playGlitchSound() {
    if(audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    
    // Quick random frequency jump for a cyber-glitch feel
    osc.type = 'square';
    osc.frequency.setValueAtTime(500 + Math.random() * 400, audioCtx.currentTime);
    osc.frequency.setValueAtTime(200 + Math.random() * 200, audioCtx.currentTime + 0.02);
    
    gain.gain.setValueAtTime(0.015, audioCtx.currentTime); // very subtle
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.05);
    
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    
    osc.start();
    osc.stop(audioCtx.currentTime + 0.05);
}

function playUITick() {
    playTone(800, 'sine', 0.05, 0.01);
}

// --- Core Functions ---

function init() {
    state.score = 0;
    state.lives = 3;
    state.level = 1;
    state.metrics = [];
    state.currentFails = 0;
    state.logoClicks = 0;
    updateLivesDisplay();
    DOM.score.textContent = state.score;
    DOM.level.textContent = state.level;
    loadLevel();
}

function renderVenn(mode) {
    DOM.svgGroup.innerHTML = ''; // clear existing
    
    // Draw Universe bounds
    const rect = document.createElementNS(SVG_NS, 'rect');
    rect.setAttribute('x', '0');
    rect.setAttribute('y', '0');
    rect.setAttribute('width', '600');
    rect.setAttribute('height', '400');
    rect.setAttribute('class', 'venn-universe');
    DOM.svgGroup.appendChild(rect);

    if (mode === 2) {
        // Draw regions (ensure 'U' is drawn first so it sits at the back)
        const entries2C = Object.entries(svg2C);
        entries2C.sort(([idA], [idB]) => idA === 'U' ? -1 : (idB === 'U' ? 1 : 0));

        entries2C.forEach(([id, pathData]) => {
            const path = document.createElementNS(SVG_NS, 'path');
            path.setAttribute('d', pathData);
            path.setAttribute('data-region', id);
            path.classList.add('venn-region');
            
            // Interaction
            path.addEventListener('click', () => toggleRegion(id, path));
            DOM.svgGroup.appendChild(path);
        });

        // Draw Labels
        labels2C.forEach(lbl => {
            const text = document.createElementNS(SVG_NS, 'text');
            text.setAttribute('x', lbl.x);
            text.setAttribute('y', lbl.y);
            text.textContent = lbl.text;
            text.classList.add('venn-label');
            DOM.svgGroup.appendChild(text);
        });

        // Draw overlay circle frames for a clean visual
        const frames2C = [
            {cx: 250, cy: 200, r: 100},
            {cx: 350, cy: 200, r: 100}
        ];
        frames2C.forEach(c => {
            const circ = document.createElementNS(SVG_NS, 'circle');
            circ.setAttribute('cx', c.cx);
            circ.setAttribute('cy', c.cy);
            circ.setAttribute('r', c.r);
            circ.setAttribute('class', 'venn-circle-frame');
            DOM.svgGroup.appendChild(circ);
        });
    } else {
        // Draw 3-circle regions (ensure 'U' is drawn first)
        const entries3C = Object.entries(svg3C);
        entries3C.sort(([idA], [idB]) => idA === 'U' ? -1 : (idB === 'U' ? 1 : 0));

        entries3C.forEach(([id, pathData]) => {
            const path = document.createElementNS(SVG_NS, 'path');
            path.setAttribute('d', pathData);
            path.setAttribute('data-region', id);
            path.classList.add('venn-region');
            
            path.addEventListener('click', () => toggleRegion(id, path));
            DOM.svgGroup.appendChild(path);
        });

        labels3C.forEach(lbl => {
            const text = document.createElementNS(SVG_NS, 'text');
            text.setAttribute('x', lbl.x);
            text.setAttribute('y', lbl.y);
            text.textContent = lbl.text;
            text.classList.add('venn-label');
            DOM.svgGroup.appendChild(text);
        });
        
        // Draw overlay circle frames for a clean visual
        const frames3C = [
            {cx: 250, cy: 150, r: 100},
            {cx: 350, cy: 150, r: 100},
            {cx: 300, cy: 236.6, r: 100}
        ];
        frames3C.forEach(c => {
            const circ = document.createElementNS(SVG_NS, 'circle');
            circ.setAttribute('cx', c.cx);
            circ.setAttribute('cy', c.cy);
            circ.setAttribute('r', c.r);
            circ.setAttribute('class', 'venn-circle-frame');
            DOM.svgGroup.appendChild(circ);
        });
    }
}

function toggleRegion(id, pathEl) {
    playUITick(); // Soft tick on region select
    if (state.selectedRegions.has(id)) {
        state.selectedRegions.delete(id);
        pathEl.classList.remove('shaded');
    } else {
        state.selectedRegions.add(id);
        pathEl.classList.add('shaded');
    }
}

function clearRegions() {
    state.selectedRegions.clear();
    document.querySelectorAll('.venn-region').forEach(el => {
        el.classList.remove('shaded');
    });
}

function loadLevel() {
    if (state.level > LEVELS.length) {
        triggerGameWin();
        return;
    }
    
    state.levelStartTime = Date.now();
    state.currentFails = 0;
    
    clearRegions();
    const lvlData = LEVELS[state.level - 1];
    
    if (lvlData.notation === "(A ∩ B)'") {
        DOM.svgGroup.classList.add('inverted-shading');
    } else {
        DOM.svgGroup.classList.remove('inverted-shading');
    }
    
    renderVenn(lvlData.mode);
    
    DOM.question.classList.add('opacity-0');
    if (DOM.missionPrompt) DOM.missionPrompt.classList.add('opacity-0');
    setTimeout(() => {
        DOM.question.textContent = lvlData.notation;
        if (DOM.missionPrompt) {
            DOM.missionPrompt.textContent = lvlData.prompt || "";
            DOM.missionPrompt.classList.remove('opacity-0');
        }
        DOM.question.classList.remove('opacity-0');
    }, 200);
}

function checkAnswer() {
    if (state.level > LEVELS.length || state.lives <= 0) return;
    const lvlData = LEVELS[state.level - 1];

    // Compare sets
    const expected = new Set(lvlData.expected);
    const selected = state.selectedRegions;

    let isCorrect = true;
    if (expected.size !== selected.size) isCorrect = false;
    for (let item of expected) {
        if (!selected.has(item)) isCorrect = false;
    }

    if (isCorrect) {
        handleCorrect();
    } else {
        handleIncorrect();
    }
}

function handleCorrect() {
    // Record telemetry for this level successfully passed
    const timeSpentMs = Date.now() - state.levelStartTime;
    const lvlData = LEVELS[state.level - 1]; 
    state.metrics.push({
        level: state.level,
        mode: lvlData.mode,
        notation: lvlData.notation,
        timeSpentMs: timeSpentMs,
        failedAttempts: state.currentFails,
        passed: true
    });

    playSuccessSound();
    showFeedback('Tepat! Kerja bagus.', 'success');
    
    // Update Score
    state.score += 100;
    state.level += 1;
    
    // Update DOM
    DOM.score.textContent = state.score;
    checkRewards(); // Integrate reward progression
    
    if (state.level <= LEVELS.length) {
        DOM.level.textContent = state.level;
        setTimeout(loadLevel, 1500);
    } else {
        setTimeout(triggerGameWin, 1500);
    }
}

function triggerMaxSecurityOverlay() {
    DOM.maxSecurityOverlay.classList.remove('hidden');
    setTimeout(() => {
        DOM.maxSecurityOverlay.classList.remove('opacity-0');
    }, 10);
    
    // Play intense pulse sound
    playTone(150, 'sawtooth', 0.5, 0.2);
    setTimeout(() => playTone(150, 'sawtooth', 0.5, 0.2), 600);
    setTimeout(() => playTone(150, 'sawtooth', 0.8, 0.3), 1200);
    
    setTimeout(() => {
        DOM.maxSecurityOverlay.classList.add('opacity-0');
        setTimeout(() => {
            DOM.maxSecurityOverlay.classList.add('hidden');
            loadLevel();
        }, 1000);
    }, 4000);
}

function handleIncorrect() {
    state.currentFails++;
    playErrorSound();
    showFeedback('Incorrect. Try again!', 'error');
    
    state.lives -= 1;
    updateLivesDisplay();
    
    // Shake effect
    DOM.btnSubmit.classList.add('animate-shake');
    setTimeout(() => {
        DOM.btnSubmit.classList.remove('animate-shake');
    }, 400);

    if (state.lives <= 0) {
        setTimeout(triggerGameOver, 1000);
    }
}

function updateLivesDisplay() {
    DOM.lives.textContent = '♥'.repeat(Math.max(0, state.lives));
}

function showFeedback(msg, type) {
    DOM.feedback.textContent = msg;
    DOM.feedback.className = `h-12 flex items-center justify-center text-xl font-bold rounded-full px-8 transition-all duration-300 transform feedback-show ${type === 'success' ? 'feedback-success' : 'feedback-error'}`;
    
    setTimeout(() => {
        DOM.feedback.classList.remove('feedback-show');
        DOM.feedback.classList.add('opacity-0', 'translate-y-4');
    }, 2000);
}

function triggerGameWin() {
    DOM.overlayTitle.textContent = "YOU WIN!";
    DOM.overlaySubtitle.textContent = `Final Score: ${state.score}`;
    DOM.restartBtn.classList.remove('hidden');
    DOM.overlayTitle.className = "text-6xl font-black text-transparent bg-clip-text bg-gradient-to-b from-green-300 to-green-600 mb-4 drop-shadow-[0_0_25px_rgba(34,197,94,0.5)]";
    showOverlay();
}

function triggerGameOver() {
    // Save failing data for the final attempted level
    const timeSpentMs = Date.now() - state.levelStartTime;
    const lvlData = LEVELS[state.level - 1];
    state.metrics.push({
        level: state.level,
        mode: lvlData.mode,
        notation: lvlData.notation,
        timeSpentMs: timeSpentMs,
        failedAttempts: state.currentFails,
        passed: false
    });

    DOM.overlayTitle.textContent = "GAME OVER";
    DOM.overlaySubtitle.textContent = `You reached Level ${state.level}`;
    DOM.restartBtn.classList.remove('hidden');
    DOM.overlayTitle.className = "text-6xl font-black text-transparent bg-clip-text bg-gradient-to-b from-red-400 to-red-600 mb-4 drop-shadow-[0_0_25px_rgba(239,68,68,0.5)]";
    showOverlay();
}

function showOverlay() {
    DOM.levelUp.classList.remove('hidden');
    setTimeout(() => {
        DOM.levelUp.classList.remove('opacity-0');
        document.getElementById('levelUpContent').classList.remove('scale-50');
        document.getElementById('levelUpContent').classList.add('scale-100');
    }, 10);
}

function hideOverlay() {
    DOM.levelUp.classList.add('opacity-0');
    document.getElementById('levelUpContent').classList.add('scale-50');
    document.getElementById('levelUpContent').classList.remove('scale-100');
    setTimeout(() => DOM.levelUp.classList.add('hidden'), 500);
}

function attachEventListeners() {
    DOM.btnClear.addEventListener('click', clearRegions);
    DOM.btnSubmit.addEventListener('click', checkAnswer);
    DOM.restartBtn.addEventListener('click', () => {
        hideOverlay();
        init();
    });

    // Hidden tap interaction logic for Exporting Telemetry
    if (DOM.logo) {
        DOM.logo.addEventListener('click', () => {
            const now = Date.now();
            if (now - state.lastLogoClick < 600) {
                state.logoClicks++;
            } else {
                state.logoClicks = 1;
            }
            state.lastLogoClick = now;

            if (state.logoClicks >= 5) {
                state.logoClicks = 0;
                exportTelemetryCSV();
            }
        });
    }

    // Add generic cyber-tick to all UI buttons for gamified feel
    document.querySelectorAll('.glass-btn').forEach(btn => {
        btn.addEventListener('click', playUITick);
    });
}

function exportTelemetryCSV() {
    if (state.metrics.length === 0) {
        showFeedback("No Data Available Yet.", "error");
        return;
    }
    
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "Level,Sets,Notation,Time_Seconds,Attempts,Passed,IsComplement,IsIntersection,IsUnion\n";

    state.metrics.forEach(row => {
        const timeSec = (row.timeSpentMs / 1000).toFixed(2);
        const isComp = row.notation.includes("'");
        const isInt = row.notation.includes("∩");
        const isUni = row.notation.includes("∪");
        
        let rowLine = `${row.level},${row.mode},"${row.notation}",${timeSec},${row.failedAttempts},${row.passed},${isComp},${isInt},${isUni}`;
        csvContent += rowLine + "\n";
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    const d = new Date();
    const dateStr = `${d.getFullYear()}${String(d.getMonth()+1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    link.setAttribute("download", `VennQuest_Telemetry_${dateStr}.csv`);
    document.body.appendChild(link);
    
    link.click();
    document.body.removeChild(link);
    
    playSuccessSound();
    showFeedback("Telemetry Data Exported", "success");
}

// ==================== TABS LOGIC ====================
function switchTab(tabId) {
    document.querySelectorAll('.tab-content').forEach(tab => {
        tab.classList.add('hidden');
        tab.classList.remove('active');
    });
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active', 'bg-opacity-20');
        if(btn.dataset.tab === tabId) {
            btn.classList.add('active', 'bg-opacity-20');
        }
    });
    
    const activeTab = document.getElementById(`tab-${tabId}`);
    if(activeTab) {
        activeTab.classList.remove('hidden');
        activeTab.classList.add('active');
    }
}

// ==================== NOTA INTERAKTIF (NOTES) ====================
function switchNotesMode(mode) {
    document.querySelectorAll('.notes-mode-btn').forEach(btn => {
        btn.classList.remove('active', 'bg-purple-500/20', 'bg-red-500/20');
        if (mode === 2 && btn.id === 'btn-notes-2c') {
            btn.classList.add('active', 'bg-purple-500/20');
        } else if (mode === 3 && btn.id === 'btn-notes-3c') {
            btn.classList.add('active', 'bg-red-500/20');
        }
    });

    const btn2c = document.getElementById('notes-buttons-2c');
    const btn3c = document.getElementById('notes-buttons-3c');
    if (mode === 2) {
        btn2c.classList.remove('hidden');
        btn3c.classList.add('hidden');
    } else {
        btn2c.classList.add('hidden');
        btn3c.classList.remove('hidden');
    }

    renderNotesVenn(mode);
    clearNoteHighlights();
}

function renderNotesVenn(mode) {
    DOM.notesVennGroup.innerHTML = '';
    
    const rect = document.createElementNS(SVG_NS, 'rect');
    rect.setAttribute('x', '0'); rect.setAttribute('y', '0');
    rect.setAttribute('width', '600'); rect.setAttribute('height', '400');
    rect.setAttribute('class', 'venn-universe');
    DOM.notesVennGroup.appendChild(rect);

    if (mode === 2) {
        const entries = Object.entries(svg2C);
        entries.sort(([idA], [idB]) => idA === 'U' ? -1 : (idB === 'U' ? 1 : 0));
        entries.forEach(([id, pathData]) => {
            const path = document.createElementNS(SVG_NS, 'path');
            path.setAttribute('d', pathData); path.setAttribute('data-notes-region', id);
            path.classList.add('venn-region'); DOM.notesVennGroup.appendChild(path);
        });

        labels2C.forEach(lbl => {
            const text = document.createElementNS(SVG_NS, 'text');
            text.setAttribute('x', lbl.x); text.setAttribute('y', lbl.y);
            text.textContent = lbl.text; text.classList.add('venn-label');
            DOM.notesVennGroup.appendChild(text);
        });

        const frames = [{cx: 250, cy: 200, r: 100}, {cx: 350, cy: 200, r: 100}];
        frames.forEach(c => {
            const circ = document.createElementNS(SVG_NS, 'circle');
            circ.setAttribute('cx', c.cx); circ.setAttribute('cy', c.cy);
            circ.setAttribute('r', c.r); circ.setAttribute('class', 'venn-circle-frame');
            DOM.notesVennGroup.appendChild(circ);
        });
    } else {
        const entries = Object.entries(svg3C);
        entries.sort(([idA], [idB]) => idA === 'U' ? -1 : (idB === 'U' ? 1 : 0));
        entries.forEach(([id, pathData]) => {
            const path = document.createElementNS(SVG_NS, 'path');
            path.setAttribute('d', pathData); path.setAttribute('data-notes-region', id);
            path.classList.add('venn-region'); DOM.notesVennGroup.appendChild(path);
        });

        labels3C.forEach(lbl => {
            const text = document.createElementNS(SVG_NS, 'text');
            text.setAttribute('x', lbl.x); text.setAttribute('y', lbl.y);
            text.textContent = lbl.text; text.classList.add('venn-label');
            DOM.notesVennGroup.appendChild(text);
        });

        const frames = [{cx: 250, cy: 150, r: 100}, {cx: 350, cy: 150, r: 100}, {cx: 300, cy: 236.6, r: 100}];
        frames.forEach(c => {
            const circ = document.createElementNS(SVG_NS, 'circle');
            circ.setAttribute('cx', c.cx); circ.setAttribute('cy', c.cy);
            circ.setAttribute('r', c.r); circ.setAttribute('class', 'venn-circle-frame');
            DOM.notesVennGroup.appendChild(circ);
        });
    }
}

function initNotes() {
    switchNotesMode(2); // Set default mode
    
    // Attach Hover events to OP buttons for BOTH 2C and 3C
    document.querySelector('#tab-notes').addEventListener('mouseover', (e) => {
        if (e.target.classList.contains('op-btn')) {
            playGlitchSound(); // Appends the cyber-glitch audio here
            showNoteHighlight(e.target.dataset.op);
        }
    });
    document.querySelector('#tab-notes').addEventListener('mouseout', (e) => {
        if (e.target.classList.contains('op-btn')) {
            clearNoteHighlights();
        }
    });
}

function clearNoteHighlights() {
    DOM.notesVennGroup.querySelectorAll('.venn-region').forEach(p => p.classList.remove('shaded'));
    DOM.notesExplanation.textContent = "";
}

function showNoteHighlight(op) {
    clearNoteHighlights();
    let regions = [];
    let text = "";
    
    if (op === 'A_int_B_comp') {
        DOM.notesVennGroup.classList.add('inverted-shading');
    } else {
        DOM.notesVennGroup.classList.remove('inverted-shading');
    }
    
    switch(op) {
        case 'A':         regions = ['A', 'AB', 'AC', 'ABC']; text = "Set A (Tekno): Semua ejen beraliran Tekno."; break;
        case 'B':         regions = ['B', 'AB', 'BC', 'ABC']; text = "Set B (Inviso): Semua ejen beraliran Inviso."; break;
        case 'C':         regions = ['C', 'AC', 'BC', 'ABC']; text = "Set C (Neuro): Semua ejen beraliran Neuro."; break;
        case 'A_int_B':   regions = ['AB', 'ABC']; text = "A ∩ B (Persilangan): Ejen yang menguasai kedua-dua aliran Tekno DAN Inviso."; break;
        case 'A_uni_B':   regions = ['A', 'B', 'AB', 'AC', 'BC', 'ABC']; text = "A ∪ B (Kesatuan): Semua ejen dalam aliran Tekno ATAU Inviso (atau kedua-duanya)."; break;
        case 'A_comp':    regions = ['B', 'C', 'BC', 'U']; text = "A' (Pelengkap A): Ejen yang TIDAK mempunyai kemahiran Tekno."; break;
        case 'A_uni_B_comp': regions = ['C', 'U']; text = "(A ∪ B)': Ejen biasa atau Neuro sahaja, tidak mempunyai sebarang kemahiran Tekno/Inviso."; break;
        case 'A_int_B_int_C': regions = ['ABC']; text = "A ∩ B ∩ C: Ejen terhebat yang menguasai Ketiga-tiga aliran sekaligus."; break;
        case 'A_uni_B_int_C': regions = ['AC', 'BC', 'ABC']; text = "(A ∪ B) ∩ C: Ejen Neuro yang JUGA menguasai sama ada Tekno atau Inviso."; break;
        case 'C_comp':    regions = ['A', 'B', 'AB', 'U']; text = "C': Semua ejen yang tidak memiliki latihan Neuro."; break;
        case 'A_int_B_comp': regions = ['U', 'A', 'B', 'C', 'AC', 'BC']; text = "(A ∩ B)': Semua ejen KECUALI mereka yang menguasai kedua-dua Tekno dan Inviso."; break;
    }
    
    DOM.notesExplanation.textContent = text;
    regions.forEach(id => {
        const path = DOM.notesVennGroup.querySelector(`[data-notes-region="${id}"]`);
        if(path) path.classList.add('shaded');
    });
}

// ==================== APLIKASI DB (DATABASE FILTER) ====================
const AGENTS = [
    { id: 1, name: "Ali", tekno: true, inviso: false, neuro: true },
    { id: 2, name: "Alicia", tekno: false, inviso: true, neuro: true },
    { id: 3, name: "Rudy", tekno: true, inviso: true, neuro: false },
    { id: 4, name: "Khai", tekno: true, inviso: false, neuro: false },
    { id: 5, name: "Roza", tekno: true, inviso: false, neuro: true },
    { id: 6, name: "Mika", tekno: false, inviso: true, neuro: false },
    { id: 7, name: "Iman", tekno: true, inviso: true, neuro: false },
    { id: 8, name: "Moon", tekno: false, inviso: false, neuro: false },
    { id: 9, name: "Zass", tekno: false, inviso: true, neuro: true },
    { id: 10, name: "Bulat", tekno: false, inviso: true, neuro: false },
    { id: 11, name: "Jet", tekno: true, inviso: true, neuro: true },
    { id: 12, name: "Chris", tekno: false, inviso: false, neuro: true },
    { id: 13, name: "Zain", tekno: true, inviso: false, neuro: false },
    { id: 14, name: "Ghazali", tekno: false, inviso: true, neuro: false },
    { id: 15, name: "Bakar", tekno: true, inviso: true, neuro: true },
    { id: 16, name: "Karya", tekno: false, inviso: false, neuro: true },
    { id: 17, name: "Leon", tekno: true, inviso: false, neuro: false },
    { id: 18, name: "Geetha", tekno: false, inviso: true, neuro: false },
    { id: 19, name: "Fit", tekno: true, inviso: true, neuro: false },
    { id: 20, name: "Bobby", tekno: false, inviso: false, neuro: false }
];

function initDB() {
    renderAgents(AGENTS);
}

function applyFilter(op) {
    // Update active button state
    document.querySelectorAll('.db-filter-btn').forEach(btn => {
        btn.classList.remove('active', 'bg-blue-500/20', 'text-white');
        btn.classList.add('text-gray-300');
    });
    const clickedBtn = document.querySelector(`.db-filter-btn[onclick="applyFilter('${op}')"]`);
    if(clickedBtn) {
        clickedBtn.classList.add('active', 'bg-blue-500/20', 'text-white');
        clickedBtn.classList.remove('text-gray-300');
    }

    let filtered = [];
    switch(op) {
        case 'ALL': filtered = AGENTS; break;
        case 'A':   filtered = AGENTS.filter(a => a.tekno); break; // Tekno
        case 'B':   filtered = AGENTS.filter(a => a.inviso); break; // Inviso
        case 'C':   filtered = AGENTS.filter(a => a.neuro); break; // Neuro
        case 'A_int_B': filtered = AGENTS.filter(a => a.tekno && a.inviso); break; // A int B
        case 'A_uni_B_comp': filtered = AGENTS.filter(a => !a.tekno && !a.inviso); break; // (A u B)'
        case 'A_int_B_int_C': filtered = AGENTS.filter(a => a.tekno && a.inviso && a.neuro); break; // A int B int C
    }
    renderAgents(filtered);
}

function renderAgents(agentsArray) {
    DOM.dbResultCount.textContent = agentsArray.length;
    DOM.agentGrid.innerHTML = '';
    
    agentsArray.forEach(agent => {
        const badgeTekno = agent.tekno ? `<span class="trait-badge trait-stealth !bg-purple-600/30 !text-purple-300">Tekno</span>` : '';
        const badgeInviso = agent.inviso ? `<span class="trait-badge trait-hacking !bg-blue-600/30 !text-blue-300">Inviso</span>` : '';
        const badgeNeuro = agent.neuro ? `<span class="trait-badge trait-neuro border-green-500/40 text-green-300">Neuro</span>` : '';
        const badgeNone = (!agent.tekno && !agent.inviso && !agent.neuro) ? `<span class="trait-badge trait-none">No Skills</span>` : '';
        
        const card = document.createElement('div');
        card.className = "agent-card rounded-xl p-4 flex flex-col items-center justify-center gap-2";
        card.innerHTML = `
            <div class="text-3xl mb-1">👤</div>
            <div class="font-bold text-white tracking-wide">${agent.name}</div>
            <div class="flex gap-1 flex-wrap justify-center mt-1">
                ${badgeTekno}
                ${badgeInviso}
                ${badgeNeuro}
                ${badgeNone}
            </div>
        `;
        DOM.agentGrid.appendChild(card);
    });
}

// ==================== SISTEM GANJARAN (REWARDS) ====================
const RANKS = [
    { title: "Grandmaster", threshold: 0, icon: "🛡️", unlocked: true },
    { title: "Epic", threshold: 500, icon: "⚔️", unlocked: false },
    { title: "Legend", threshold: 1000, icon: "🌟", unlocked: false },
    { title: "Mythic", threshold: 1500, icon: "👑", unlocked: false }
];

function initRewards() {
    renderBadges();
    updateRewardUI();
}

function updateRewardUI() {
    DOM.rewardScore.textContent = state.score;
    
    let nextRank = RANKS.find(r => state.score < r.threshold);
    if(nextRank) {
        let currentRank = [...RANKS].reverse().find(r => state.score >= r.threshold);
        let range = nextRank.threshold - currentRank.threshold;
        let progress = state.score - currentRank.threshold;
        let percent = Math.min(100, Math.max(0, (progress / range) * 100));
        DOM.rewardProgress.style.width = `${percent}%`;
        DOM.nextRankText.textContent = `Points to ${nextRank.title}: ${nextRank.threshold - state.score}`;
    } else {
        DOM.rewardProgress.style.width = `100%`;
        DOM.nextRankText.textContent = `Max Rank Achieved!`;
    }
}

function renderBadges() {
    DOM.badgesGrid.innerHTML = '';
    RANKS.forEach(rank => {
        const isUnlocked = state.score >= rank.threshold;
        const stateClass = isUnlocked ? 'unlocked' : 'locked';
        const colorClass = isUnlocked ? 'text-yellow-400' : 'text-gray-500';
        
        DOM.badgesGrid.innerHTML += `
            <div class="rank-badge ${stateClass} rounded-2xl p-6 flex flex-col items-center justify-center text-center gap-3">
                <div class="text-5xl drop-shadow-md">${rank.icon}</div>
                <div class="font-bold uppercase tracking-wider ${colorClass}">${rank.title}</div>
                <div class="text-xs text-gray-400">${rank.threshold} pts</div>
            </div>
        `;
    });
}

function checkRewards() {
    let unlockedNew = false;
    RANKS.forEach(rank => {
        if (!rank.unlocked && state.score >= rank.threshold) {
            rank.unlocked = true;
            unlockedNew = true;
        }
    });

    updateRewardUI();
    
    if(unlockedNew) {
        renderBadges();
        triggerConfetti();
    }
}

function triggerConfetti() {
    const colors = ['#fca5a5', '#fef08a', '#86efac', '#93c5fd', '#d8b4fe'];
    for(let i=0; i<50; i++) {
        const confetti = document.createElement('div');
        confetti.className = 'confetti';
        confetti.style.left = Math.random() * 100 + 'vw';
        confetti.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
        confetti.style.animationDuration = (Math.random() * 2 + 2) + 's';
        confetti.style.animationDelay = (Math.random() * 0.5) + 's';
        document.body.appendChild(confetti);
        
        setTimeout(() => confetti.remove(), 5000);
    }
}

// Boot
window.addEventListener('DOMContentLoaded', () => {
    attachEventListeners();
    initNotes();
    initDB();
    initRewards();
    init(); // Init game level
});
