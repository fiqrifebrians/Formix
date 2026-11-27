(function () {
    let allExercises = [];
    let baseFiltered = [];
    let activeFilterVal = "all";
    let filterDimension = "";
    let searchTerm = "";
    let quickAddTarget = null;
    let initialCardsAnimated = false;

    function getParam(key) {
        return new URLSearchParams(window.location.search).get(key);
    }

    function getLocalizedName(list, id) {
        const lang = window.FormixStorage.getLang();
        const found = list.find(item => item.id === id);
        if (!found) return id || "";
        return lang === "id" && found.name_id ? found.name_id : found.name;
    }

    /* ---------- MUSCLE.HTML ---------- */
    function renderMuscleCatalog() {
        const container = document.getElementById("muscle-list");
        if (!container || typeof muscles === "undefined") return;
        const lang = window.FormixStorage.getLang();
        const db = window.FormixStorage.getWorkoutDB();

        container.innerHTML = muscles
            .filter(m => m.id !== "cardio")
            .map(item => {
                const label = lang === "id" && item.name_id ? item.name_id : item.name;
                const count = db.filter(w => w.muscle === item.id).length;
                const unit = lang === "id" ? "gerakan" : "exercises";
                return `
                    <a href="workouts.html?muscle=${encodeURIComponent(item.id)}" class="category-card" data-stagger-item>
                        <div class="category-card-head">
                            <h2>${label}</h2>
                            <span class="badge badge-lime">${count}</span>
                        </div>
                        <div class="category-card-meta">
                            <span>${count} ${unit}</span>
                            <span>&rarr;</span>
                        </div>
                    </a>
                `;
            })
            .join("");
    }

    /* ---------- EQUIPMENT.HTML ---------- */
    function renderEquipmentCatalog() {
        const container = document.getElementById("equipment-list");
        if (!container || typeof equipments === "undefined") return;
        const lang = window.FormixStorage.getLang();
        const db = window.FormixStorage.getWorkoutDB();

        container.innerHTML = equipments
            .map(item => {
                const label = lang === "id" && item.name_id ? item.name_id : item.name;
                const count = db.filter(w => w.equipment === item.id).length;
                const unit = lang === "id" ? "gerakan" : "exercises";
                return `
                    <a href="workouts.html?equipment=${encodeURIComponent(item.id)}" class="category-card" data-stagger-item>
                        <div class="category-card-head">
                            <h2>${label}</h2>
                            <span class="badge badge-lime">${count}</span>
                        </div>
                        <div class="category-card-meta">
                            <span>${count} ${unit}</span>
                            <span>&rarr;</span>
                        </div>
                    </a>
                `;
            })
            .join("");
    }

    /* ---------- WORKOUTS.HTML ---------- */
    function initWorkoutsPage() {
        const listEl = document.getElementById("workout-list");
        if (!listEl) return;

        allExercises = window.FormixStorage.getWorkoutDB();
        const muscleQ = getParam("muscle");
        const equipQ = getParam("equipment");
        const categoryQ = getParam("category");
        const titleEl = document.getElementById("workout-title");
        const eyebrowEl = document.getElementById("workout-eyebrow");

        if (categoryQ === "cardio") {
            baseFiltered = allExercises.filter(w => w.category === "cardio" || w.muscle === "cardio");
            filterDimension = "equipment";
            if (titleEl) titleEl.textContent = `${window.t("nav_cardio")} Workouts`;
            if (eyebrowEl) eyebrowEl.textContent = "Cardio Conditioning";
        } else if (muscleQ) {
            baseFiltered = allExercises.filter(w => w.muscle === muscleQ);
            filterDimension = "equipment";
            const mLabel = getLocalizedName(muscles, muscleQ);
            if (titleEl) titleEl.textContent = `${mLabel} Workouts`;
            if (eyebrowEl) eyebrowEl.textContent = window.t("page_muscle_eyebrow");
        } else if (equipQ) {
            baseFiltered = allExercises.filter(w => w.equipment === equipQ);
            filterDimension = "muscle";
            const eLabel = getLocalizedName(equipments, equipQ);
            if (titleEl) titleEl.textContent = `${eLabel} Workouts`;
            if (eyebrowEl) eyebrowEl.textContent = window.t("page_equip_eyebrow");
        } else {
            baseFiltered = allExercises;
            filterDimension = "muscle";
            if (titleEl) titleEl.textContent = "All Workouts";
        }

        renderFilterPills();
        renderExerciseGrid();

        const searchInput = document.getElementById("workout-search");
        if (searchInput && !searchInput.dataset.bound) {
            searchInput.dataset.bound = "true";
            searchInput.addEventListener("input", (e) => {
                searchTerm = e.target.value.trim().toLowerCase();
                renderExerciseGrid();
            });
        }
    }

    function renderFilterPills() {
        const pillWrap = document.getElementById("filter-pills");
        if (!pillWrap || !filterDimension) return;

        const uniqueVals = [...new Set(baseFiltered.map(w => w[filterDimension]).filter(Boolean))];
        let html = `<button type="button" class="filter-pill ${activeFilterVal === "all" ? "active" : ""}" data-val="all">${window.t("filter_all")}</button>`;

        uniqueVals.forEach(val => {
            const label = filterDimension === "muscle"
                ? (val === "cardio" ? window.t("nav_cardio") : getLocalizedName(muscles, val))
                : getLocalizedName(equipments, val);
            html += `<button type="button" class="filter-pill ${activeFilterVal === val ? "active" : ""}" data-val="${val}">${label}</button>`;
        });

        pillWrap.innerHTML = html;
        pillWrap.querySelectorAll(".filter-pill").forEach(btn => {
            btn.addEventListener("click", () => {
                activeFilterVal = btn.getAttribute("data-val");
                pillWrap.querySelectorAll(".filter-pill").forEach(b => b.classList.remove("active"));
                btn.classList.add("active");
                renderExerciseGrid();
            });
        });
    }

    function renderExerciseGrid() {
        const container = document.getElementById("workout-list");
        const countBadge = document.getElementById("results-count");
        if (!container) return;

        const filtered = baseFiltered.filter(w => {
            const passDim = activeFilterVal === "all" || w[filterDimension] === activeFilterVal;
            const passSearch = !searchTerm || w.name.toLowerCase().includes(searchTerm);
            return passDim && passSearch;
        });

        if (countBadge) {
            countBadge.textContent = `${filtered.length}`;
        }

        if (filtered.length === 0) {
            container.innerHTML = `
                <div class="empty-state" style="grid-column: 1 / -1;">
                    <h3>${window.t("no_workout")}</h3>
                    <p>${window.t("no_workout_desc")}</p>
                </div>
            `;
            return;
        }

        container.innerHTML = filtered.map(w => {
            const mLabel = w.muscle === "cardio" ? window.t("nav_cardio") : getLocalizedName(muscles, w.muscle);
            const eLabel = getLocalizedName(equipments, w.equipment);
            return `
                <article class="exercise-card" data-stagger-item>
                    <div class="exercise-media">
                        <img src="${w.media_url}" alt="${w.name}" loading="lazy" onerror="this.src='assets/mini-logo.png';">
                    </div>
                    <div class="exercise-body">
                        <h3>${w.name}</h3>
                        <div class="exercise-tags">
                            <span class="badge badge-lime">${mLabel}</span>
                            <span class="badge badge-light">${eLabel}</span>
                        </div>
                        <div class="exercise-actions">
                            <button type="button" class="btn btn-outline btn-sm" onclick="window.FormixCatalog.openDetail(${w.id})">${window.t("btn_details")}</button>
                            <button type="button" class="btn btn-dark btn-sm" onclick="window.FormixCatalog.openQuickAdd(${w.id})">${window.t("btn_quick_add")}</button>
                        </div>
                    </div>
                </article>
            `;
        }).join("");
    }

    function openDetail(id) {
        const w = allExercises.find(x => x.id === id);
        if (!w) return;
        const lang = window.FormixStorage.getLang();
        const steps = (lang === "id" && w.steps_id) ? w.steps_id : w.steps;
        const mLabel = w.muscle === "cardio" ? window.t("nav_cardio") : getLocalizedName(muscles, w.muscle);
        const eLabel = getLocalizedName(equipments, w.equipment);

        document.getElementById("detail-title").textContent = w.name;
        document.getElementById("detail-img").src = w.media_url;
        document.getElementById("detail-tags").innerHTML = `
            <span class="badge badge-lime">${mLabel}</span>
            <span class="badge badge-light">${eLabel}</span>
        `;
        document.getElementById("detail-steps").innerHTML = steps.map(s => `<li>${s}</li>`).join("");

        const quickBtn = document.getElementById("detail-quick-add-btn");
        if (quickBtn) {
            quickBtn.onclick = () => {
                closeModal("exerciseDetailModal");
                openQuickAdd(w.id);
            };
        }

        openModal("exerciseDetailModal");
    }

    function openQuickAdd(id) {
        const user = window.FormixStorage.getCurrentUser();
        if (!user) {
            window.FormixStorage.showToast(window.t("quick_add_login_msg"));
            setTimeout(() => { window.location.href = "login.html"; }, 900);
            return;
        }

        const w = allExercises.find(x => x.id === id);
        if (!w) return;
        quickAddTarget = w;

        document.getElementById("qa-exercise-name").textContent = w.name;
        const select = document.getElementById("qa-routine-select");
        const routines = user.customWorkouts || [];
        select.innerHTML = routines.map(r => `<option value="${r.id}">${r.name}</option>`).join("")
            + `<option value="__new__">${window.t("quick_add_new_option")}</option>`;

        const newNameWrap = document.getElementById("qa-new-name-wrap");
        const toggleNewWrap = () => {
            newNameWrap.style.display = select.value === "__new__" ? "block" : "none";
        };
        select.onchange = toggleNewWrap;
        toggleNewWrap();

        openModal("quickAddModal");
    }

    function confirmQuickAdd(e) {
        e.preventDefault();
        if (!quickAddTarget) return;
        const user = window.FormixStorage.getCurrentUser();
        if (!user) return;

        const select = document.getElementById("qa-routine-select");
        const checkedRadio = document.querySelector('input[name="qa-type"]:checked');
        const type = checkedRadio ? checkedRadio.value : "reps";
        const reps = parseInt(document.getElementById("qa-reps").value, 10) || 12;
        const rounds = parseInt(document.getElementById("qa-rounds").value, 10) || 3;
        const timer = parseInt(document.getElementById("qa-timer").value, 10) || 45;
        const laps = parseInt(document.getElementById("qa-laps").value, 10) || 3;

        const info = type === "reps" ? `${reps} Reps x ${rounds} Rounds` : `${timer}s x ${laps} Laps`;
        const entry = {
            baseId: quickAddTarget.id,
            name: quickAddTarget.name,
            type,
            reps: String(reps),
            rounds: String(rounds),
            timer: String(timer),
            laps: String(laps),
            info
        };

        if (!Array.isArray(user.customWorkouts)) user.customWorkouts = [];

        if (select.value === "__new__") {
            const nameInput = document.getElementById("qa-new-name").value.trim();
            if (!nameInput) {
                window.FormixStorage.showToast("Enter a routine name.");
                return;
            }
            user.customWorkouts.push({
                id: "cw_" + Date.now(),
                name: nameInput,
                exercises: [entry]
            });
            document.getElementById("qa-new-name").value = "";
        } else {
            const targetRoutine = user.customWorkouts.find(r => r.id === select.value);
            if (targetRoutine) {
                targetRoutine.exercises.push(entry);
            }
        }

        window.FormixStorage.saveCurrentUser(user);
        closeModal("quickAddModal");
        window.FormixStorage.showToast(window.t("quick_add_success"));
    }

    function openModal(id) {
        const m = document.getElementById(id);
        if (!m) return;
        m.classList.add("open");
        document.body.classList.add("modal-open");
        if (window.FormixMotion) window.FormixMotion.pauseScroll();
    }

    function closeModal(id) {
        const m = document.getElementById(id);
        if (!m) return;
        m.classList.remove("open");
        document.body.classList.remove("modal-open");
        if (window.FormixMotion) window.FormixMotion.resumeScroll();
    }

    document.addEventListener("DOMContentLoaded", () => {
        renderMuscleCatalog();
        renderEquipmentCatalog();
        initWorkoutsPage();

        document.querySelectorAll('input[name="qa-type"]').forEach(radio => {
            radio.addEventListener("change", () => {
                document.getElementById("qa-reps-row").style.display = radio.value === "reps" ? "grid" : "none";
                document.getElementById("qa-timer-row").style.display = radio.value === "timer" ? "grid" : "none";
            });
        });

        const qaForm = document.getElementById("quick-add-form");
        if (qaForm) qaForm.addEventListener("submit", confirmQuickAdd);
    });

    document.addEventListener("formix:langchange", () => {
        renderMuscleCatalog();
        renderEquipmentCatalog();
        if (document.getElementById("workout-list")) {
            renderFilterPills();
            renderExerciseGrid();
        }
    });

    window.FormixCatalog = { openDetail, openQuickAdd, openModal, closeModal };
})();
