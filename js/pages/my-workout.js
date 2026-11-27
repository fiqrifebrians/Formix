(function () {
    let currentUser = null;
    let workoutDB = [];
    let tempExercises = [];
    let selectedExercise = null;
    let editModeId = null;
    let editingSeqIdx = null;
    let dragStartIndex = null;

    function init() {
        currentUser = window.FormixStorage.getCurrentUser();
        if (!currentUser) {
            window.location.href = "login.html";
            return;
        }
        if (!Array.isArray(currentUser.customWorkouts)) {
            currentUser.customWorkouts = [];
        }
        workoutDB = window.FormixStorage.getWorkoutDB();
        populateFilterSelects();
        renderRoutines();
    }

    function populateFilterSelects() {
        const mSel = document.getElementById("filter-muscle");
        const eSel = document.getElementById("filter-equip");
        if (!mSel || !eSel) return;
        const lang = window.FormixStorage.getLang();

        mSel.innerHTML = `<option value="all">${window.t("opt_all_muscles")}</option>`;
        if (typeof muscles !== "undefined") {
            muscles.forEach(m => {
                const label = lang === "id" && m.name_id ? m.name_id : m.name;
                mSel.innerHTML += `<option value="${m.id}">${label}</option>`;
            });
        }
        mSel.innerHTML += `<option value="cardio">${window.t("nav_cardio")}</option>`;

        eSel.innerHTML = `<option value="all">${window.t("opt_all_equip")}</option>`;
        if (typeof equipments !== "undefined") {
            equipments.forEach(e => {
                const label = lang === "id" && e.name_id ? e.name_id : e.name;
                eSel.innerHTML += `<option value="${e.id}">${label}</option>`;
            });
        }
    }

    function renderRoutines() {
        const container = document.getElementById("my-workout-list");
        if (!container) return;

        if (!currentUser.customWorkouts.length) {
            container.innerHTML = `
                <div class="empty-state">
                    <h3>${window.t("empty_routines_title")}</h3>
                    <p>${window.t("empty_routines_desc")}</p>
                    <button type="button" class="btn btn-lime" onclick="window.FormixBuilder.openCreate()">${window.t("btn_create")}</button>
                </div>
            `;
            return;
        }

        container.innerHTML = currentUser.customWorkouts.map(cw => {
            const mins = window.FormixStorage.estimateRoutineMinutes(cw.exercises);
            return `
                <article class="routine-card">
                    <div class="routine-info">
                        <h3>${cw.name}</h3>
                        <div class="routine-meta">
                            <span class="badge badge-lime">${cw.exercises.length} Exercises</span>
                            <span class="badge badge-light mono">Est. ${mins} min</span>
                        </div>
                    </div>
                    <div class="routine-actions">
                        <a href="active-workout.html?id=${encodeURIComponent(cw.id)}" class="btn btn-lime btn-sm">${window.t("btn_start")}</a>
                        <button type="button" class="btn btn-outline btn-sm" onclick="window.FormixBuilder.openEdit('${cw.id}')">${window.t("btn_edit")}</button>
                        <button type="button" class="btn btn-outline btn-sm" onclick="window.FormixBuilder.duplicate('${cw.id}')">${window.t("btn_duplicate")}</button>
                        <button type="button" class="btn btn-ghost-danger btn-sm" onclick="window.FormixBuilder.remove('${cw.id}')" aria-label="Delete routine">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                        </button>
                    </div>
                </article>
            `;
        }).join("");
    }

    function getSelectedMetricType() {
        const checked = document.querySelector('input[name="builder-ex-type"]:checked');
        return checked ? checked.value : "reps";
    }

    function resetMetricSelector() {
        const repsRadio = document.querySelector('input[name="builder-ex-type"][value="reps"]');
        if (repsRadio) repsRadio.checked = true;
        toggleExType();
    }

    function openCreate() {
        editModeId = null;
        editingSeqIdx = null;
        document.getElementById("modal-title").textContent = window.t("modal_create_title");
        document.getElementById("cw-name").value = "";
        tempExercises = [];
        selectedExercise = null;
        document.getElementById("ex-config").classList.remove("visible");
        resetMetricSelector();
        renderSequence();
        filterPicker();
        openModal();
    }

    function openEdit(id) {
        const cw = currentUser.customWorkouts.find(w => w.id === id);
        if (!cw) return;
        editModeId = id;
        editingSeqIdx = null;
        document.getElementById("modal-title").textContent = window.t("modal_edit_title");
        document.getElementById("cw-name").value = cw.name;
        tempExercises = JSON.parse(JSON.stringify(cw.exercises));
        selectedExercise = null;
        document.getElementById("ex-config").classList.remove("visible");
        resetMetricSelector();
        renderSequence();
        filterPicker();
        openModal();
    }

    function openModal() {
        const m = document.getElementById("createModal");
        if (!m) return;
        m.classList.add("open");
        document.body.classList.add("modal-open");
    }

    function closeModal() {
        const m = document.getElementById("createModal");
        if (!m) return;
        m.classList.remove("open");
        document.body.classList.remove("modal-open");
        editingSeqIdx = null;
    }

    function filterPicker() {
        const nameQ = (document.getElementById("filter-name").value || "").toLowerCase();
        const muscleQ = document.getElementById("filter-muscle").value;
        const equipQ = document.getElementById("filter-equip").value;
        const listEl = document.getElementById("modal-ex-list");

        const filtered = workoutDB.filter(w => {
            const passName = w.name.toLowerCase().includes(nameQ);
            const mVal = w.muscle || w.category;
            const passMuscle = muscleQ === "all" || mVal === muscleQ;
            const passEquip = equipQ === "all" || w.equipment === equipQ;
            return passName && passMuscle && passEquip;
        });

        listEl.innerHTML = filtered.map(w => `
            <div class="picker-item ${selectedExercise && selectedExercise.id === w.id ? "selected" : ""}" onclick="window.FormixBuilder.selectExercise(${w.id})">
                <span>${w.name}</span>
                <span class="mono" style="font-size:0.72rem; opacity:0.75;">${w.muscle || w.category}</span>
            </div>
        `).join("") || `<div style="padding:1rem; text-align:center; font-size:0.84rem; color:var(--ink-muted);">No matching exercises.</div>`;
    }

    function selectExercise(id) {
        selectedExercise = workoutDB.find(w => w.id === id);
        if (!selectedExercise) return;
        document.getElementById("selected-ex-name").textContent = selectedExercise.name;
        document.getElementById("ex-config").classList.add("visible");
        filterPicker();
    }

    function toggleExType() {
        const t = getSelectedMetricType();
        const repsEl = document.getElementById("reps-config");
        const timerEl = document.getElementById("timer-config");
        if (repsEl) repsEl.style.display = t === "reps" ? "grid" : "none";
        if (timerEl) timerEl.style.display = t === "timer" ? "grid" : "none";
    }

    function buildInfoString(type, reps, rounds, timer, laps) {
        return type === "reps" ? `${reps} Reps x ${rounds} Rounds` : `${timer}s x ${laps} Laps`;
    }

    function addExercise() {
        if (!selectedExercise) {
            window.FormixStorage.showToast("Select an exercise first.");
            return;
        }
        const type = getSelectedMetricType();
        const reps = Math.max(1, parseInt(document.getElementById("ex-reps").value, 10) || 12);
        const rounds = Math.max(1, parseInt(document.getElementById("ex-rounds").value, 10) || 3);
        const timer = Math.max(5, parseInt(document.getElementById("ex-timer").value, 10) || 45);
        const laps = Math.max(1, parseInt(document.getElementById("ex-laps").value, 10) || 3);

        tempExercises.push({
            baseId: selectedExercise.id,
            name: selectedExercise.name,
            type,
            reps: String(reps),
            rounds: String(rounds),
            timer: String(timer),
            laps: String(laps),
            info: buildInfoString(type, reps, rounds, timer, laps)
        });

        selectedExercise = null;
        document.getElementById("ex-config").classList.remove("visible");
        renderSequence();
        filterPicker();
    }

    function moveItem(index, dir) {
        const target = index + dir;
        if (target < 0 || target >= tempExercises.length) return;
        const item = tempExercises.splice(index, 1)[0];
        tempExercises.splice(target, 0, item);
        editingSeqIdx = null;
        renderSequence();
    }

    function removeItem(index) {
        tempExercises.splice(index, 1);
        editingSeqIdx = null;
        renderSequence();
    }

    function toggleInlineEdit(index) {
        editingSeqIdx = editingSeqIdx === index ? null : index;
        renderSequence();
    }

    function saveInlineEdit(index) {
        const ex = tempExercises[index];
        if (!ex) return;
        const aInput = document.getElementById(`seq-edit-a-${index}`);
        const bInput = document.getElementById(`seq-edit-b-${index}`);
        if (!aInput || !bInput) return;

        if (ex.type === "reps") {
            const reps = Math.max(1, parseInt(aInput.value, 10) || 12);
            const rounds = Math.max(1, parseInt(bInput.value, 10) || 3);
            ex.reps = String(reps);
            ex.rounds = String(rounds);
            ex.info = buildInfoString("reps", reps, rounds, ex.timer, ex.laps);
        } else {
            const timer = Math.max(5, parseInt(aInput.value, 10) || 45);
            const laps = Math.max(1, parseInt(bInput.value, 10) || 3);
            ex.timer = String(timer);
            ex.laps = String(laps);
            ex.info = buildInfoString("timer", ex.reps, ex.rounds, timer, laps);
        }

        editingSeqIdx = null;
        renderSequence();
    }

    function onDragStart(e, idx) {
        dragStartIndex = idx;
        e.dataTransfer.effectAllowed = "move";
        const li = e.target.closest(".sequence-item");
        if (li) li.classList.add("dragging");
    }

    function onDragOver(e) {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
    }

    function onDrop(e, idx) {
        e.preventDefault();
        if (dragStartIndex === null || dragStartIndex === idx) return;
        const item = tempExercises.splice(dragStartIndex, 1)[0];
        tempExercises.splice(idx, 0, item);
        dragStartIndex = null;
        editingSeqIdx = null;
        renderSequence();
    }

    function onDragEnd(e) {
        const li = e.target.closest(".sequence-item");
        if (li) li.classList.remove("dragging");
        dragStartIndex = null;
    }

    function renderSequence() {
        const listEl = document.getElementById("temp-exercises");
        const durEl = document.getElementById("builder-est-duration");
        const countEl = document.getElementById("builder-ex-count");
        if (!listEl) return;

        const mins = window.FormixStorage.estimateRoutineMinutes(tempExercises);
        if (countEl) countEl.textContent = `${tempExercises.length}`;
        if (durEl) durEl.textContent = tempExercises.length ? `Est. ${mins} min` : "";

        if (!tempExercises.length) {
            listEl.innerHTML = `
                <li class="sequence-empty">
                    <strong>${window.t("seq_empty_title")}</strong>
                    <span>${window.t("seq_empty_desc")}</span>
                </li>
            `;
            return;
        }

        listEl.innerHTML = tempExercises.map((ex, idx) => {
            const stepNum = String(idx + 1).padStart(2, "0");
            const isEditing = editingSeqIdx === idx;
            const isFirst = idx === 0;
            const isLast = idx === tempExercises.length - 1;

            const inlineEditor = isEditing ? `
                <div class="sequence-inline-editor">
                    <div class="metric-inputs-grid" style="margin-top:0; padding:0.65rem;">
                        <div class="metric-field">
                            <label for="seq-edit-a-${idx}">${ex.type === "reps" ? window.t("label_reps") : window.t("label_seconds")}</label>
                            <input type="number" id="seq-edit-a-${idx}" class="form-input" min="1" value="${ex.type === "reps" ? ex.reps : ex.timer}">
                        </div>
                        <span class="metric-multiplier">&times;</span>
                        <div class="metric-field">
                            <label for="seq-edit-b-${idx}">${ex.type === "reps" ? window.t("label_rounds") : window.t("label_laps")}</label>
                            <input type="number" id="seq-edit-b-${idx}" class="form-input" min="1" value="${ex.type === "reps" ? ex.rounds : ex.laps}">
                        </div>
                    </div>
                    <div class="sequence-inline-actions">
                        <button type="button" class="btn btn-outline btn-sm" onclick="window.FormixBuilder.toggleInlineEdit(${idx})">${window.t("btn_cancel")}</button>
                        <button type="button" class="btn btn-lime btn-sm" onclick="window.FormixBuilder.saveInlineEdit(${idx})">Apply</button>
                    </div>
                </div>
            ` : "";

            return `
                <li class="sequence-item sequence-card" draggable="${!isEditing}"
                    ondragstart="window.FormixBuilder.onDragStart(event, ${idx})"
                    ondragover="window.FormixBuilder.onDragOver(event)"
                    ondrop="window.FormixBuilder.onDrop(event, ${idx})"
                    ondragend="window.FormixBuilder.onDragEnd(event)">
                    <div class="sequence-row-main">
                        <div class="sequence-left">
                            <span class="drag-grip" title="Drag to reorder" aria-hidden="true">&#8801;</span>
                            <span class="seq-step-badge mono">${stepNum}</span>
                            <div class="sequence-text">
                                <div class="sequence-name">${ex.name}</div>
                                <span class="badge badge-light mono sequence-metric-pill">${ex.info}</span>
                            </div>
                        </div>
                        <div class="sequence-controls">
                            <button type="button" class="seq-btn" onclick="window.FormixBuilder.moveItem(${idx}, -1)" ${isFirst ? "disabled" : ""} aria-label="Move up" title="Move up">&#9650;</button>
                            <button type="button" class="seq-btn" onclick="window.FormixBuilder.moveItem(${idx}, 1)" ${isLast ? "disabled" : ""} aria-label="Move down" title="Move down">&#9660;</button>
                            <button type="button" class="seq-btn ${isEditing ? "active" : ""}" onclick="window.FormixBuilder.toggleInlineEdit(${idx})" aria-label="Quick edit" title="Quick edit">&#9998;</button>
                            <button type="button" class="seq-btn remove" onclick="window.FormixBuilder.removeItem(${idx})" aria-label="Remove" title="Remove">&times;</button>
                        </div>
                    </div>
                    ${inlineEditor}
                </li>
            `;
        }).join("");
    }

    function save() {
        const name = document.getElementById("cw-name").value.trim();
        if (!name || tempExercises.length === 0) {
            window.FormixStorage.showToast("Provide a routine name and at least 1 exercise.");
            return;
        }

        if (editModeId) {
            const target = currentUser.customWorkouts.find(w => w.id === editModeId);
            if (target) {
                target.name = name;
                target.exercises = JSON.parse(JSON.stringify(tempExercises));
            }
        } else {
            currentUser.customWorkouts.push({
                id: "cw_" + Date.now(),
                name,
                exercises: JSON.parse(JSON.stringify(tempExercises))
            });
        }

        window.FormixStorage.saveCurrentUser(currentUser);
        closeModal();
        renderRoutines();
        window.FormixStorage.showToast("Routine saved.");
    }

    function duplicate(id) {
        const src = currentUser.customWorkouts.find(w => w.id === id);
        if (!src) return;
        const copy = JSON.parse(JSON.stringify(src));
        copy.id = "cw_" + Date.now();
        copy.name = `${src.name} (Copy)`;
        currentUser.customWorkouts.push(copy);
        window.FormixStorage.saveCurrentUser(currentUser);
        renderRoutines();
        window.FormixStorage.showToast("Routine duplicated.");
    }

    function remove(id) {
        if (!confirm("Delete this routine permanently?")) return;
        currentUser.customWorkouts = currentUser.customWorkouts.filter(w => w.id !== id);
        window.FormixStorage.saveCurrentUser(currentUser);
        renderRoutines();
        window.FormixStorage.showToast("Routine deleted.");
    }

    document.addEventListener("DOMContentLoaded", init);
    document.addEventListener("formix:langchange", () => {
        populateFilterSelects();
        renderRoutines();
        renderSequence();
    });

    window.FormixBuilder = {
        openCreate,
        openEdit,
        closeModal,
        filterPicker,
        selectExercise,
        toggleExType,
        addExercise,
        moveItem,
        removeItem,
        toggleInlineEdit,
        saveInlineEdit,
        onDragStart,
        onDragOver,
        onDrop,
        onDragEnd,
        save,
        duplicate,
        remove
    };
})();
