window.FormixStorage = (function () {
    const KEYS = {
        USERS: "formix_users",
        CURRENT_USER: "formix_currentUser",
        LOGS: "formix_workout_logs",
        LANG: "formix_lang"
    };

    function safeParse(raw, fallback) {
        try {
            return raw ? JSON.parse(raw) : fallback;
        } catch (err) {
            return fallback;
        }
    }

    function getUsers() {
        return safeParse(localStorage.getItem(KEYS.USERS), {});
    }

    function saveUsers(users) {
        localStorage.setItem(KEYS.USERS, JSON.stringify(users));
    }

    function getCurrentUser() {
        const current = safeParse(localStorage.getItem(KEYS.CURRENT_USER), null);
        if (!current) return null;
        const users = getUsers();
        if (users[current.username]) {
            return users[current.username];
        }
        return current;
    }

    function saveCurrentUser(user) {
        if (!user) {
            localStorage.removeItem(KEYS.CURRENT_USER);
            return;
        }
        const users = getUsers();
        users[user.username] = user;
        saveUsers(users);
        localStorage.setItem(KEYS.CURRENT_USER, JSON.stringify(user));
    }

    function getAllLogs() {
        return safeParse(localStorage.getItem(KEYS.LOGS), {});
    }

    function saveAllLogs(logs) {
        localStorage.setItem(KEYS.LOGS, JSON.stringify(logs));
    }

    function getUserLogs(username) {
        const all = getAllLogs();
        return all[username] || {};
    }

    function getLang() {
        return localStorage.getItem(KEYS.LANG) || "en";
    }

    function setLang(lang) {
        localStorage.setItem(KEYS.LANG, lang);
    }

    function formatDateStr(dateObj) {
        const y = dateObj.getFullYear();
        const m = String(dateObj.getMonth() + 1).padStart(2, "0");
        const d = String(dateObj.getDate()).padStart(2, "0");
        return `${y}-${m}-${d}`;
    }

    function getTodayStr() {
        return formatDateStr(new Date());
    }

    function getWorkoutDB() {
        const list = [];
        if (typeof upperWorkouts !== "undefined") list.push(...upperWorkouts);
        if (typeof lowerWorkouts !== "undefined") list.push(...lowerWorkouts);
        if (typeof cardioWorkouts !== "undefined") list.push(...cardioWorkouts);
        return list;
    }

    function estimateRoutineMinutes(exercises) {
        if (!Array.isArray(exercises) || exercises.length === 0) return 0;
        let totalSec = 0;
        exercises.forEach(ex => {
            if (ex.type === "timer") {
                const sec = parseInt(ex.timer, 10) || 30;
                const laps = parseInt(ex.laps, 10) || 1;
                totalSec += (sec * laps) + (Math.max(0, laps - 1) * 20);
            } else {
                const reps = parseInt(ex.reps, 10) || 10;
                const rounds = parseInt(ex.rounds, 10) || 3;
                const setDuration = Math.max(25, reps * 3.5);
                totalSec += (setDuration * rounds) + (Math.max(0, rounds - 1) * 45);
            }
            totalSec += 30;
        });
        return Math.max(1, Math.round(totalSec / 60));
    }

    function showToast(message) {
        let stack = document.getElementById("toast-stack");
        if (!stack) {
            stack = document.createElement("div");
            stack.id = "toast-stack";
            stack.className = "toast-stack";
            document.body.appendChild(stack);
        }
        const el = document.createElement("div");
        el.className = "toast";
        el.innerHTML = `<span class="toast-dot"></span><span>${message}</span>`;
        stack.appendChild(el);
        setTimeout(() => {
            el.style.opacity = "0";
            el.style.transform = "translateY(8px)";
            el.style.transition = "opacity 0.2s ease, transform 0.2s ease";
            setTimeout(() => el.remove(), 220);
        }, 2800);
    }

    function exportUserBackup() {
        const user = getCurrentUser();
        if (!user) return null;
        const payload = {
            app: "Formix",
            exportedAt: new Date().toISOString(),
            user: {
                username: user.username,
                profilePic: user.profilePic || "",
                customWorkouts: user.customWorkouts || []
            },
            workoutLogs: getUserLogs(user.username)
        };
        return payload;
    }

    return {
        KEYS,
        getUsers,
        saveUsers,
        getCurrentUser,
        saveCurrentUser,
        getAllLogs,
        saveAllLogs,
        getUserLogs,
        getLang,
        setLang,
        formatDateStr,
        getTodayStr,
        getWorkoutDB,
        estimateRoutineMinutes,
        showToast,
        exportUserBackup
    };
})();
