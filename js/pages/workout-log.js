(function () {
    let currentUser = null;
    let displayDate = new Date();
    let selectedDateStr = "";

    const MONTH_NAMES = [
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December"
    ];

    function init() {
        currentUser = window.FormixStorage.getCurrentUser();
        if (!currentUser) {
            window.location.href = "login.html";
            return;
        }

        const today = new Date();
        selectedDateStr = window.FormixStorage.formatDateStr(today);
        renderStreaks();
        renderCalendar();
        selectDate(today.getFullYear(), today.getMonth(), today.getDate());
    }

    function computeStreak(userLogs) {
        let streak = 0;
        const cursor = new Date();
        // If today has no completed session yet, check if yesterday keeps streak alive
        const todayKey = window.FormixStorage.formatDateStr(cursor);
        const hasCompleted = (key) => Array.isArray(userLogs[key]) && userLogs[key].some(l => l.status === "completed");

        if (!hasCompleted(todayKey)) {
            cursor.setDate(cursor.getDate() - 1);
        }

        while (true) {
            const key = window.FormixStorage.formatDateStr(cursor);
            if (hasCompleted(key)) {
                streak++;
                cursor.setDate(cursor.getDate() - 1);
            } else {
                break;
            }
        }
        return streak;
    }

    function renderStreaks() {
        const userLogs = window.FormixStorage.getUserLogs(currentUser.username);
        const streak = computeStreak(userLogs);

        const now = new Date();
        const ymPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
        let monthCompleted = 0;
        let totalCompleted = 0;

        Object.entries(userLogs).forEach(([dateKey, entries]) => {
            if (!Array.isArray(entries)) return;
            entries.forEach(l => {
                if (l.status === "completed") {
                    totalCompleted++;
                    if (dateKey.startsWith(ymPrefix)) monthCompleted++;
                }
            });
        });

        const streakEl = document.getElementById("stat-streak-val");
        const monthEl = document.getElementById("stat-month-val");
        const totalEl = document.getElementById("stat-total-val");
        if (streakEl) streakEl.textContent = String(streak);
        if (monthEl) monthEl.textContent = String(monthCompleted);
        if (totalEl) totalEl.textContent = String(totalCompleted);
    }

    function changeMonth(dir) {
        displayDate.setMonth(displayDate.getMonth() + dir);
        renderCalendar();
    }

    function renderCalendar() {
        const year = displayDate.getFullYear();
        const month = displayDate.getMonth();
        document.getElementById("month-year-display").textContent = `${MONTH_NAMES[month]} ${year}`;

        const firstDay = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const grid = document.getElementById("calendar-grid");
        const userLogs = window.FormixStorage.getUserLogs(currentUser.username);
        const todayStr = window.FormixStorage.getTodayStr();

        let html = "";
        for (let i = 0; i < firstDay; i++) {
            html += `<div class="cal-day empty"></div>`;
        }

        for (let d = 1; d <= daysInMonth; d++) {
            const loopStr = window.FormixStorage.formatDateStr(new Date(year, month, d));
            const dayLogs = userLogs[loopStr] || [];
            const classes = ["cal-day"];
            if (loopStr === todayStr) classes.push("today");
            if (dayLogs.length > 0) {
                classes.push("has-log");
                const hasComplete = dayLogs.some(l => l.status === "completed");
                if (!hasComplete) classes.push("only-incomplete");
            }
            if (loopStr === selectedDateStr) classes.push("selected");

            html += `<button type="button" class="${classes.join(" ")}" onclick="window.FormixLog.selectDate(${year}, ${month}, ${d})">${d}</button>`;
        }

        grid.innerHTML = html;
    }

    function selectDate(y, m, d) {
        selectedDateStr = window.FormixStorage.formatDateStr(new Date(y, m, d));
        renderCalendar();

        const userLogs = window.FormixStorage.getUserLogs(currentUser.username);
        const dayLogs = userLogs[selectedDateStr] || [];
        const todayStr = window.FormixStorage.getTodayStr();
        const isToday = selectedDateStr === todayStr;

        const historyWrap = document.getElementById("history-log-wrap");
        const historyList = document.getElementById("history-log-status");
        const launchWrap = document.getElementById("today-workout-list");
        const programsEl = document.getElementById("programs-container");

        if (dayLogs.length > 0) {
            historyWrap.style.display = "block";
            historyList.innerHTML = dayLogs.map(log => {
                const isComp = log.status === "completed";
                const statusClass = isComp ? "completed" : "incomplete";
                const statusText = isComp ? "Completed" : `Incomplete - ${log.progress}%`;

                let actionBtn = "";
                if (isComp) {
                    actionBtn = `<button type="button" class="btn btn-dark btn-sm" onclick="window.FormixLog.viewSnapshot('${log.logId}', '${selectedDateStr}')">${window.t("btn_view_details")}</button>`;
                } else if (isToday) {
                    actionBtn = `<a href="active-workout.html?id=${encodeURIComponent(log.workoutId)}&logId=${encodeURIComponent(log.logId)}&resume=true" class="btn btn-lime btn-sm">${window.t("btn_continue")}</a>`;
                }

                return `
                    <div class="log-entry">
                        <div class="log-entry-status ${statusClass}">
                            <span class="log-entry-name">${log.workoutName}</span>
                            <span class="log-entry-badge">${statusText}</span>
                        </div>
                        <div class="log-entry-actions">
                            ${actionBtn}
                            <button type="button" class="btn btn-ghost-danger btn-sm" onclick="window.FormixLog.deleteLog('${selectedDateStr}', '${log.logId}')" aria-label="Delete log">
                                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                            </button>
                        </div>
                    </div>
                `;
            }).join("");
        } else if (!isToday) {
            historyWrap.style.display = "block";
            historyList.innerHTML = `<div class="empty-state" style="padding:1.75rem 1rem;"><p style="margin:0;">${window.t("log_rest_day")}</p></div>`;
        } else {
            historyWrap.style.display = "none";
            historyList.innerHTML = "";
        }

        // Launch Routine ONLY on today
        if (isToday) {
            launchWrap.style.display = "block";
            const routines = currentUser.customWorkouts || [];
            if (!routines.length) {
                programsEl.innerHTML = `
                    <div class="empty-state" style="padding:1.5rem 1rem;">
                        <p style="margin-bottom:0.85rem;">${window.t("empty_routines_desc")}</p>
                        <a href="my-workout.html" class="btn btn-lime btn-sm">${window.t("btn_create")}</a>
                    </div>
                `;
            } else {
                programsEl.innerHTML = routines.map(cw => {
                    const incomplete = [...dayLogs].reverse().find(l => l.workoutId === cw.id && l.status === "incomplete");
                    const label = incomplete ? window.t("btn_continue_workout") : window.t("btn_start_session");
                    const cls = incomplete ? "btn-outline" : "btn-lime";
                    const href = incomplete
                        ? `active-workout.html?id=${encodeURIComponent(cw.id)}&logId=${encodeURIComponent(incomplete.logId)}&resume=true`
                        : `active-workout.html?id=${encodeURIComponent(cw.id)}`;
                    return `
                        <div class="launch-item">
                            <span class="launch-item-title">${cw.name}</span>
                            <a href="${href}" class="btn ${cls} btn-sm">${label}</a>
                        </div>
                    `;
                }).join("");
            }
        } else {
            launchWrap.style.display = "none";
        }
    }

    function viewSnapshot(logId, dateStr) {
        const userLogs = window.FormixStorage.getUserLogs(currentUser.username);
        const log = (userLogs[dateStr] || []).find(l => String(l.logId) === String(logId));
        if (!log) return;

        document.getElementById("snapshot-title").textContent = log.workoutName;
        const list = document.getElementById("snapshot-list");
        list.innerHTML = (log.snapshot || []).map((ex, i) => `
            <li class="sequence-item" style="cursor:default;">
                <div class="sequence-left">
                    <span class="badge badge-lime mono">${String(i + 1).padStart(2, "0")}</span>
                    <div>
                        <div class="sequence-name">${ex.name}</div>
                        <div class="sequence-meta">${ex.info}</div>
                    </div>
                </div>
            </li>
        `).join("");

        const modal = document.getElementById("snapshotModal");
        if (modal) {
            modal.classList.add("open");
            document.body.classList.add("modal-open");
            if (window.FormixMotion) window.FormixMotion.pauseScroll();
        }
    }

    function closeSnapshot() {
        const modal = document.getElementById("snapshotModal");
        if (modal) {
            modal.classList.remove("open");
            document.body.classList.remove("modal-open");
            if (window.FormixMotion) window.FormixMotion.resumeScroll();
        }
    }

    function deleteLog(dateStr, logId) {
        if (!confirm("Permanently delete this workout session from your history?")) return;
        const allLogs = window.FormixStorage.getAllLogs();
        if (allLogs[currentUser.username] && Array.isArray(allLogs[currentUser.username][dateStr])) {
            allLogs[currentUser.username][dateStr] = allLogs[currentUser.username][dateStr].filter(
                l => String(l.logId) !== String(logId)
            );
            if (allLogs[currentUser.username][dateStr].length === 0) {
                delete allLogs[currentUser.username][dateStr];
            }
            window.FormixStorage.saveAllLogs(allLogs);
            renderStreaks();
            renderCalendar();
            const [yy, mm, dd] = dateStr.split("-").map(Number);
            selectDate(yy, mm - 1, dd);
            window.FormixStorage.showToast("Session deleted.");
        }
    }

    document.addEventListener("DOMContentLoaded", init);
    document.addEventListener("formix:langchange", () => {
        if (currentUser && selectedDateStr) {
            const [yy, mm, dd] = selectedDateStr.split("-").map(Number);
            selectDate(yy, mm - 1, dd);
        }
    });

    window.FormixLog = { changeMonth, selectDate, viewSnapshot, closeSnapshot, deleteLog };
})();
