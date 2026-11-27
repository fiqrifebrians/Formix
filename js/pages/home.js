(function () {
    function renderHomeCounts() {
        const db = window.FormixStorage.getWorkoutDB();
        const muscleCountEl = document.getElementById("count-muscle");
        const equipCountEl = document.getElementById("count-equipment");
        const cardioCountEl = document.getElementById("count-cardio");

        const cardioCount = db.filter(w => w.category === "cardio" || w.muscle === "cardio").length;
        const mCount = typeof muscles !== "undefined" ? muscles.length : 9;
        const eCount = typeof equipments !== "undefined" ? equipments.length : 9;

        if (muscleCountEl) muscleCountEl.textContent = `${mCount} Groups`;
        if (equipCountEl) equipCountEl.textContent = `${eCount} Tools`;
        if (cardioCountEl) cardioCountEl.textContent = `${cardioCount} Drills`;
    }

    function renderResumeBanner() {
        const banner = document.getElementById("resume-banner");
        const textEl = document.getElementById("resume-banner-text");
        const btnEl = document.getElementById("resume-banner-btn");
        if (!banner || !textEl || !btnEl) return;

        const user = window.FormixStorage.getCurrentUser();
        if (!user) {
            banner.classList.remove("visible");
            return;
        }

        const todayStr = window.FormixStorage.getTodayStr();
        const logs = window.FormixStorage.getUserLogs(user.username);
        const todayLogs = logs[todayStr] || [];
        const latestIncomplete = [...todayLogs].reverse().find(l => l.status === "incomplete");

        if (latestIncomplete) {
            textEl.textContent = `${latestIncomplete.workoutName} (${latestIncomplete.progress}%)`;
            btnEl.href = `active-workout.html?id=${encodeURIComponent(latestIncomplete.workoutId)}&logId=${encodeURIComponent(latestIncomplete.logId)}&resume=true`;
            banner.classList.add("visible");
        } else {
            banner.classList.remove("visible");
        }
    }

    document.addEventListener("DOMContentLoaded", () => {
        renderHomeCounts();
        renderResumeBanner();
    });
})();
