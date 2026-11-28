window.FormixNavbar = (function () {
    function renderAuthSlot() {
        const slot = document.getElementById("auth-container");
        if (!slot || !window.FormixStorage) return;

        const user = window.FormixStorage.getCurrentUser();
        if (user) {
            const pic = user.profilePic || `https://ui-avatars.com/api/?background=09090B&color=B8FF01&bold=true&name=${encodeURIComponent(user.username)}`;
            slot.innerHTML = `
                <div class="dropdown" data-dropdown="profile">
                    <button type="button" class="dropdown-trigger avatar-trigger" aria-haspopup="true" aria-expanded="false" aria-label="Account menu">
                        <img src="${pic}" alt="${user.username}" class="nav-avatar">
                    </button>
                    <div class="dropdown-menu" role="menu">
                        <div class="dropdown-user-header">
                            <span class="dropdown-user-name">${user.username}</span>
                            <span class="dropdown-user-sub">Member</span>
                        </div>
                        <a href="my-workout.html" class="dropdown-item" data-i18n="nav_my_workout">My Workouts</a>
                        <a href="workout-log.html" class="dropdown-item" data-i18n="nav_workout_log">Workout Log</a>
                        <a href="account.html" class="dropdown-item" data-i18n="nav_account">My Account</a>
                    </div>
                </div>
            `;
        } else {
            slot.innerHTML = `<a href="login.html" class="btn btn-lime btn-sm" data-i18n="nav_login">Login</a>`;
        }

        if (window.setLanguage) {
            window.setLanguage(window.FormixStorage.getLang());
        }
    }

    function bindDropdowns() {
        document.addEventListener("click", (e) => {
            const trigger = e.target.closest(".dropdown-trigger");
            if (trigger) {
                e.preventDefault();
                e.stopPropagation();
                const parent = trigger.closest(".dropdown");
                const wasOpen = parent.classList.contains("open");
                closeAllDropdowns();
                if (!wasOpen) {
                    parent.classList.add("open");
                    trigger.setAttribute("aria-expanded", "true");
                }
                return;
            }
            if (!e.target.closest(".dropdown-menu")) {
                closeAllDropdowns();
            }
        });

        document.addEventListener("keydown", (e) => {
            if (e.key === "Escape") {
                closeAllDropdowns();
                closeDrawer();
            }
        });
    }

    function closeAllDropdowns() {
        document.querySelectorAll(".dropdown.open").forEach(d => {
            d.classList.remove("open");
            const trig = d.querySelector(".dropdown-trigger");
            if (trig) trig.setAttribute("aria-expanded", "false");
        });
    }

    function highlightActiveRoute() {
        const path = window.location.pathname.split("/").pop() || "index.html";
        const currentParams = new URLSearchParams(window.location.search);

        document.querySelectorAll(".nav-link, .mobile-drawer-links a").forEach(a => {
            a.classList.remove("active");
            const rawHref = a.getAttribute("href") || "";
            const [hrefPath, hrefQuery] = rawHref.split("?");

            if (hrefQuery) {
                if (hrefPath !== path) return;
                const targetParams = new URLSearchParams(hrefQuery);
                let allMatch = true;
                for (const [k, v] of targetParams.entries()) {
                    if (currentParams.get(k) !== v) {
                        allMatch = false;
                        break;
                    }
                }
                if (allMatch) {
                    a.classList.add("active");
                }
                return;
            }

            if (path === "workouts.html") {
                if (currentParams.get("category") === "cardio") return;
                if (currentParams.get("muscle") && hrefPath === "muscle.html") {
                    a.classList.add("active");
                    return;
                }
                if (currentParams.get("equipment") && hrefPath === "equipment.html") {
                    a.classList.add("active");
                    return;
                }
            }

            if (hrefPath === path) {
                a.classList.add("active");
            }
        });
    }

    function openDrawer() {
        const drawer = document.getElementById("mobile-drawer");
        if (!drawer) return;
        drawer.classList.add("open");
        document.body.classList.add("modal-open");
        if (window.FormixMotion) window.FormixMotion.pauseScroll();
    }

    function closeDrawer() {
        const drawer = document.getElementById("mobile-drawer");
        if (!drawer || !drawer.classList.contains("open")) return;
        drawer.classList.remove("open");
        document.body.classList.remove("modal-open");
        if (window.FormixMotion) window.FormixMotion.resumeScroll();
    }

    function bindDrawer() {
        const openBtn = document.getElementById("mobile-menu-btn");
        const closeBtn = document.getElementById("mobile-drawer-close");
        const backdrop = document.getElementById("mobile-drawer-backdrop");
        if (openBtn) openBtn.addEventListener("click", openDrawer);
        if (closeBtn) closeBtn.addEventListener("click", closeDrawer);
        if (backdrop) backdrop.addEventListener("click", closeDrawer);
    }

    document.addEventListener("DOMContentLoaded", () => {
        renderAuthSlot();
        bindDropdowns();
        bindDrawer();
        highlightActiveRoute();
    });

    return { renderAuthSlot, closeAllDropdowns, highlightActiveRoute, openDrawer, closeDrawer };
})();
