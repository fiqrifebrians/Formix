(function () {
    let currentUser = null;
    let activeCW = null;
    let currentLogId = null;
    let currentIndex = 0;
    let totalExercises = 0;
    let totalTargetUnits = 0;
    let progress = {};
    let workoutFinished = false;
    let workoutDB = [];

    // Active exercise timer state
    let timerInterval = null;
    let timerRemaining = 0;
    let timerRunning = false;

    // Rest timer state
    let restInterval = null;
    let restRemaining = 0;

    // Audio state
    let audioMuted = false;
    let audioCtx = null;

    const RING_RADIUS = 76;
    const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

    function playBeep(freq = 880, duration = 0.14) {
        if (audioMuted) return;
        try {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (!Ctx) return;
            if (!audioCtx) audioCtx = new Ctx();
            if (audioCtx.state === "suspended") audioCtx.resume();

            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = "sine";
            osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
            gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);

            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.start();
            osc.stop(audioCtx.currentTime + duration);
        } catch (err) {
            // Audio unavailable
        }
    }

    function toggleAudio() {
        audioMuted = !audioMuted;
        const btn = document.getElementById("btn-audio-toggle");
        if (btn) {
            btn.textContent = audioMuted ? "Sound: Off" : "Sound: On";
            btn.style.borderColor = audioMuted ? "var(--border-dark)" : "var(--lime)";
            btn.style.color = audioMuted ? "var(--ink-light-muted)" : "var(--lime)";
        }
    }

    function init() {
        currentUser = window.FormixStorage.getCurrentUser();
        if (!currentUser) {
            window.location.href = "login.html";
            return;
        }

        workoutDB = window.FormixStorage.getWorkoutDB();
        const params = new URLSearchParams(window.location.search);
        const cwId = params.get("id");
        const paramLogId = params.get("logId");

        const baseCW = (currentUser.customWorkouts || []).find(w => w.id === cwId);
        if (!baseCW || !baseCW.exercises || baseCW.exercises.length === 0) {
            alert("Workout program is invalid or empty.");
            window.location.href = "workout-log.html";
            return;
        }

        activeCW = JSON.parse(JSON.stringify(baseCW));

        if (paramLogId) {
            currentLogId = Number(paramLogId) || paramLogId;
            const todayStr = window.FormixStorage.getTodayStr();
            const logs = window.FormixStorage.getUserLogs(currentUser.username);
            const savedLog = (logs[todayStr] || []).find(l => String(l.logId) === String(currentLogId));
            if (savedLog) {
                currentIndex = Math.min(savedLog.savedIndex || 0, activeCW.exercises.length - 1);
                if (savedLog.savedProgressObj) progress = savedLog.savedProgressObj;
                if (Array.isArray(savedLog.snapshot) && savedLog.snapshot.length) {
                    activeCW.exercises = JSON.parse(JSON.stringify(savedLog.snapshot));
                }
            }
        } else {
            currentLogId = Date.now();
            activeCW.exercises.forEach((_, idx) => { progress[idx] = 0; });
            // Check if URL was refreshed without logId, attach logId to URL for seamless recovery
            const newUrl = new URL(window.location.href);
            newUrl.searchParams.set("logId", String(currentLogId));
            history.replaceState(null, "", newUrl.toString());
        }

        totalExercises = activeCW.exercises.length;
        totalTargetUnits = activeCW.exercises.reduce((acc, ex) => {
            return acc + (ex.type === "timer" ? (parseInt(ex.laps, 10) || 1) : (parseInt(ex.rounds, 10) || 1));
        }, 0);

        const titleEl = document.getElementById("theater-routine-name");
        if (titleEl) titleEl.textContent = activeCW.name;

        // Intercept browser back
        history.pushState(null, null, location.href);
        window.addEventListener("popstate", () => attemptExit());

        // Keyboard shortcuts
        document.addEventListener("keydown", (e) => {
            if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
            if (e.code === "Space") {
                const ex = activeCW.exercises[currentIndex];
                if (ex && ex.type === "timer" && !isExerciseComplete(currentIndex)) {
                    e.preventDefault();
                    toggleTimer();
                }
            } else if (e.code === "ArrowRight") {
                if (isExerciseComplete(currentIndex) && currentIndex < totalExercises - 1) {
                    navExercise(1);
                }
            } else if (e.code === "ArrowLeft") {
                if (currentIndex > 0) navExercise(-1);
            }
        });

        renderExercise();
    }

    function calcProgressPercent() {
        let completed = 0;
        activeCW.exercises.forEach((ex, idx) => {
            const cap = ex.type === "timer" ? (parseInt(ex.laps, 10) || 1) : (parseInt(ex.rounds, 10) || 1);
            completed += Math.min(progress[idx] || 0, cap);
        });
        if (totalTargetUnits <= 0) return 0;
        return Math.min(100, Math.round((completed / totalTargetUnits) * 100));
    }

    function updateProgressBar() {
        const pct = calcProgressPercent();
        document.getElementById("progress-fill").style.width = `${pct}%`;
        document.getElementById("progress-text").textContent = `${pct}%`;
        return pct;
    }

    function isExerciseComplete(idx) {
        const ex = activeCW.exercises[idx];
        if (!ex) return false;
        if (ex.type === "timer") return (progress[idx] || 0) >= (parseInt(ex.laps, 10) || 1);
        return (progress[idx] || 0) >= (parseInt(ex.rounds, 10) || 1);
    }

    function stopActiveTimer() {
        if (timerInterval) {
            clearInterval(timerInterval);
            timerInterval = null;
        }
        timerRunning = false;
    }

    function renderUpNext() {
        const nameEl = document.getElementById("up-next-name");
        const metaEl = document.getElementById("up-next-meta");
        if (!nameEl || !metaEl) return;

        if (currentIndex < totalExercises - 1) {
            const nextEx = activeCW.exercises[currentIndex + 1];
            nameEl.textContent = nextEx.name;
            metaEl.textContent = nextEx.info;
        } else {
            nameEl.textContent = window.t("theater_final_ex");
            metaEl.textContent = "100%";
        }
    }

    function getLocalizedTag(list, id) {
        if (typeof list === "undefined" || !id) return id || "";
        const lang = window.FormixStorage.getLang();
        const found = list.find(item => item.id === id);
        if (!found) return id;
        return lang === "id" && found.name_id ? found.name_id : found.name;
    }

    function renderExercise() {
        stopActiveTimer();
        updateProgressBar();
        renderUpNext();

        const ex = activeCW.exercises[currentIndex];
        const fullEx = workoutDB.find(w => String(w.id) === String(ex.baseId));
        const isDone = isExerciseComplete(currentIndex);

        document.getElementById("stage-step").textContent = `Exercise ${currentIndex + 1} of ${totalExercises}`;
        document.getElementById("aw-name").textContent = ex.name;
        document.getElementById("aw-target").textContent = ex.info;
        document.getElementById("aw-img").src = fullEx ? fullEx.media_url : "assets/mini-logo.png";

        const tagsEl = document.getElementById("aw-tags");
        if (tagsEl && fullEx) {
            const mLabel = fullEx.muscle === "cardio" ? window.t("nav_cardio") : getLocalizedTag(muscles, fullEx.muscle);
            const eLabel = getLocalizedTag(equipments, fullEx.equipment);
            tagsEl.innerHTML = `<span class="badge badge-dark-pill">${mLabel}</span><span class="badge badge-dark-pill">${eLabel}</span>`;
        }

        // Form Cues / Execution Steps
        const lang = window.FormixStorage.getLang();
        const steps = fullEx ? (lang === "id" && fullEx.steps_id ? fullEx.steps_id : fullEx.steps) : [];
        document.getElementById("theater-steps-list").innerHTML = steps.map(s => `<li>${s}</li>`).join("");

        // Prev / Next / Finish buttons
        const btnPrev = document.getElementById("btn-prev");
        const btnNext = document.getElementById("btn-next");
        const btnFinish = document.getElementById("btn-finish");

        btnPrev.disabled = currentIndex === 0;
        if (currentIndex >= totalExercises - 1) {
            btnNext.style.display = "none";
            btnFinish.style.display = "inline-flex";
            btnFinish.disabled = !isDone;
        } else {
            btnNext.style.display = "inline-flex";
            btnFinish.style.display = "none";
            btnNext.disabled = !isDone;
        }

        renderControls(ex, isDone);
    }

    function renderUnitPills(prefix, completedCount, totalCount, clickable) {
        let html = '<div class="unit-pills">';
        for (let i = 1; i <= totalCount; i++) {
            const done = i <= completedCount;
            const current = i === completedCount + 1;
            const cls = done ? "unit-pill done" : (current ? "unit-pill current" : "unit-pill");
            if (clickable) {
                html += `<button type="button" class="${cls}" onclick="window.FormixTheater.setRound(${done && i === completedCount ? i - 1 : i})" title="${prefix}${i}">${prefix}${i}</button>`;
            } else {
                html += `<span class="${cls}">${prefix}${i}</span>`;
            }
        }
        html += "</div>";
        return html;
    }

    function renderControls(ex, isDone) {
        const panel = document.getElementById("active-controls");
        const idx = currentIndex;

        if (ex.type === "reps") {
            const totalRounds = parseInt(ex.rounds, 10) || 1;
            const targetReps = parseInt(ex.reps, 10) || 10;
            const currentVal = progress[idx] || 0;
            const pillsHtml = renderUnitPills("R", currentVal, totalRounds, true);

            panel.innerHTML = `
                <div class="rounds-box">
                    <div class="rounds-top-meta">
                        <span class="mono" style="color:var(--ink-light-muted); font-size:0.8rem;">${targetReps} Reps / Round</span>
                        <span class="mono" style="color:var(--lime); font-weight:800; font-size:0.85rem;">${currentVal} / ${totalRounds} Done</span>
                    </div>
                    ${pillsHtml}
                    <div class="rounds-control-row">
                        <button type="button" class="stepper-btn" onclick="window.FormixTheater.stepRound(-1)" ${currentVal <= 0 ? "disabled" : ""} aria-label="Decrease round">&minus;</button>
                        <input type="number" class="rounds-input" min="0" max="${totalRounds}" value="${currentVal}" onchange="window.FormixTheater.setRound(this.value)" aria-label="Completed rounds">
                        <button type="button" class="stepper-btn" onclick="window.FormixTheater.stepRound(1)" ${isDone ? "disabled" : ""} aria-label="Increase round">+</button>
                    </div>
                    ${isDone
                        ? `<div class="target-met-banner"><span class="badge badge-lime">All ${totalRounds} Rounds Completed</span></div>`
                        : `<button type="button" class="btn btn-lime btn-lg complete-round-cta" onclick="window.FormixTheater.stepRound(1)">${window.t("btn_complete_round")} (${currentVal + 1}/${totalRounds})</button>`
                    }
                </div>
            `;
        } else {
            const totalLaps = parseInt(ex.laps, 10) || 1;
            const totalSec = parseInt(ex.timer, 10) || 30;
            const completedLaps = progress[idx] || 0;
            timerRemaining = totalSec;
            const pillsHtml = renderUnitPills("L", completedLaps, totalLaps, false);

            if (isDone) {
                panel.innerHTML = `
                    <div class="timer-ring-wrap">
                        ${pillsHtml}
                        <span class="badge badge-lime" style="font-size:0.95rem; padding:0.6rem 1.3rem;">All ${totalLaps} Laps Completed</span>
                    </div>
                `;
            } else {
                const currentLap = completedLaps + 1;
                panel.innerHTML = `
                    <div class="timer-ring-wrap">
                        ${pillsHtml}
                        <div class="timer-ring-box">
                            <svg class="timer-ring-svg" viewBox="0 0 180 180">
                                <circle class="timer-ring-bg" cx="90" cy="90" r="${RING_RADIUS}"></circle>
                                <circle class="timer-ring-fg" id="timer-ring-fg" cx="90" cy="90" r="${RING_RADIUS}"
                                    stroke-dasharray="${RING_CIRCUMFERENCE}" stroke-dashoffset="0"></circle>
                            </svg>
                            <div class="timer-ring-center">
                                <span class="timer-seconds" id="timer-seconds">${totalSec}s</span>
                                <span class="timer-lap-text">Lap ${currentLap} of ${totalLaps}</span>
                            </div>
                        </div>
                        <div class="timer-action-row">
                            <button type="button" class="btn btn-lime btn-lg" id="btn-timer-toggle" onclick="window.FormixTheater.toggleTimer()" style="flex:1;">
                                ${window.t("btn_start_timer")}
                            </button>
                            <button type="button" class="btn btn-outline-light btn-lg" onclick="window.FormixTheater.resetLap()" data-i18n="btn_reset_lap">
                                ${window.t("btn_reset_lap")}
                            </button>
                        </div>
                    </div>
                `;
            }
        }
    }

    function stepRound(delta) {
        const ex = activeCW.exercises[currentIndex];
        const max = parseInt(ex.rounds, 10) || 1;
        const next = Math.max(0, Math.min(max, (progress[currentIndex] || 0) + delta));
        progress[currentIndex] = next;
        if (delta > 0) playBeep(next >= max ? 1046 : 740, 0.12);
        persistSession("incomplete");
        renderExercise();
    }

    function setRound(val) {
        const ex = activeCW.exercises[currentIndex];
        const max = parseInt(ex.rounds, 10) || 1;
        progress[currentIndex] = Math.max(0, Math.min(max, parseInt(val, 10) || 0));
        persistSession("incomplete");
        renderExercise();
    }

    function resetLap() {
        const ex = activeCW.exercises[currentIndex];
        if (!ex || ex.type !== "timer") return;
        stopActiveTimer();
        const totalSec = parseInt(ex.timer, 10) || 30;
        timerRemaining = totalSec;
        const disp = document.getElementById("timer-seconds");
        const ring = document.getElementById("timer-ring-fg");
        const btn = document.getElementById("btn-timer-toggle");
        if (disp) disp.textContent = `${totalSec}s`;
        if (ring) ring.style.strokeDashoffset = "0";
        if (btn) btn.textContent = window.t("btn_start_timer");
    }

    function toggleTimer() {
        const ex = activeCW.exercises[currentIndex];
        const totalSec = parseInt(ex.timer, 10) || 30;
        const btn = document.getElementById("btn-timer-toggle");

        if (timerRunning) {
            stopActiveTimer();
            if (btn) btn.textContent = window.t("btn_resume_timer");
            return;
        }

        timerRunning = true;
        if (btn) btn.textContent = window.t("btn_pause_timer");
        playBeep(660, 0.08);

        timerInterval = setInterval(() => {
            timerRemaining--;
            const disp = document.getElementById("timer-seconds");
            const ring = document.getElementById("timer-ring-fg");
            if (disp) disp.textContent = `${Math.max(0, timerRemaining)}s`;
            if (ring) {
                const ratio = Math.max(0, timerRemaining) / totalSec;
                ring.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - ratio));
            }

            if (timerRemaining <= 3 && timerRemaining > 0) {
                playBeep(520, 0.07);
            }

            if (timerRemaining <= 0) {
                stopActiveTimer();
                playBeep(1046, 0.24);
                progress[currentIndex] = (progress[currentIndex] || 0) + 1;
                persistSession("incomplete");
                renderExercise();
            }
        }, 1000);
    }

    /* Quick Rest Timer */
    function startRest(seconds) {
        skipRest();
        restRemaining = seconds;
        const disp = document.getElementById("rest-active-display");
        const secEl = document.getElementById("rest-seconds");
        if (disp) disp.style.display = "flex";
        if (secEl) secEl.textContent = `${restRemaining}s`;
        playBeep(587, 0.09);

        restInterval = setInterval(() => {
            restRemaining--;
            if (secEl) secEl.textContent = `${Math.max(0, restRemaining)}s`;
            if (restRemaining <= 0) {
                skipRest();
                playBeep(987, 0.22);
                window.FormixStorage.showToast("Rest complete. Ready for next set.");
            }
        }, 1000);
    }

    function skipRest() {
        if (restInterval) {
            clearInterval(restInterval);
            restInterval = null;
        }
        const disp = document.getElementById("rest-active-display");
        if (disp) disp.style.display = "none";
    }

    function toggleInstructions() {
        const box = document.getElementById("theater-inst-box");
        const btn = document.getElementById("btn-toggle-inst");
        const chev = document.getElementById("form-cues-chevron");
        if (!box || !btn) return;
        const open = box.classList.toggle("open");
        btn.setAttribute("aria-expanded", String(open));
        if (chev) chev.style.transform = open ? "rotate(180deg)" : "rotate(0deg)";
    }

    function navExercise(dir) {
        const nextIdx = currentIndex + dir;
        if (nextIdx < 0 || nextIdx >= totalExercises) return;
        currentIndex = nextIdx;
        persistSession("incomplete");
        renderExercise();
    }

    function persistSession(status) {
        const pct = status === "completed" ? 100 : calcProgressPercent();
        if (status === "incomplete" && pct <= 0) return;

        const todayStr = window.FormixStorage.getTodayStr();
        const logs = window.FormixStorage.getAllLogs();
        if (!logs[currentUser.username]) logs[currentUser.username] = {};
        if (!Array.isArray(logs[currentUser.username][todayStr])) logs[currentUser.username][todayStr] = [];

        const snapshotData = JSON.parse(JSON.stringify(activeCW.exercises));
        const dayArr = logs[currentUser.username][todayStr];
        const existingIdx = dayArr.findIndex(l => String(l.logId) === String(currentLogId));

        if (existingIdx !== -1) {
            if (dayArr[existingIdx].status === "completed" && status === "incomplete") return;
            dayArr[existingIdx] = {
                ...dayArr[existingIdx],
                status,
                progress: pct,
                savedIndex: status === "completed" ? totalExercises : currentIndex,
                savedProgressObj: JSON.parse(JSON.stringify(progress)),
                snapshot: snapshotData,
                timestamp: Date.now()
            };
        } else {
            dayArr.push({
                logId: currentLogId,
                workoutId: activeCW.id,
                workoutName: activeCW.name,
                status,
                progress: pct,
                savedIndex: status === "completed" ? totalExercises : currentIndex,
                savedProgressObj: JSON.parse(JSON.stringify(progress)),
                snapshot: snapshotData,
                timestamp: Date.now()
            });
        }

        window.FormixStorage.saveAllLogs(logs);
    }

    function attemptExit(e) {
        if (e) e.preventDefault();
        if (workoutFinished) {
            window.location.href = "workout-log.html";
            return;
        }
        const pct = calcProgressPercent();
        if (pct > 0 || timerRunning) {
            history.pushState(null, null, location.href);
            const modal = document.getElementById("exitModal");
            if (modal) modal.classList.add("open");
        } else {
            window.location.href = "workout-log.html";
        }
    }

    function closeExitModal() {
        const modal = document.getElementById("exitModal");
        if (modal) modal.classList.remove("open");
    }

    function confirmExit() {
        stopActiveTimer();
        skipRest();
        persistSession("incomplete");
        window.location.href = "workout-log.html";
    }

    function completeWorkout() {
        stopActiveTimer();
        skipRest();
        workoutFinished = true;
        playBeep(1174, 0.3);
        document.getElementById("progress-fill").style.width = "100%";
        document.getElementById("progress-text").textContent = "100%";
        persistSession("completed");
        const modal = document.getElementById("finishModal");
        if (modal) modal.classList.add("open");
    }

    document.addEventListener("DOMContentLoaded", init);
    document.addEventListener("formix:langchange", () => {
        if (activeCW) renderExercise();
    });

    window.FormixTheater = {
        toggleAudio,
        stepRound,
        setRound,
        resetLap,
        toggleTimer,
        startRest,
        skipRest,
        toggleInstructions,
        navExercise,
        attemptExit,
        closeExitModal,
        confirmExit,
        completeWorkout
    };
})();
