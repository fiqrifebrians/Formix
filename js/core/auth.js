window.FormixAuth = (function () {
    const EYE_OPEN = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>`;
    const EYE_CLOSED = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>`;

    function togglePassword(inputId, btnId) {
        const input = document.getElementById(inputId);
        const btn = document.getElementById(btnId);
        if (!input || !btn) return;
        if (input.type === "password") {
            input.type = "text";
            btn.innerHTML = EYE_OPEN;
        } else {
            input.type = "password";
            btn.innerHTML = EYE_CLOSED;
        }
    }

    function scorePassword(pwd) {
        let score = 0;
        if (pwd.length >= 9) score++;
        if (/[a-z]/.test(pwd)) score++;
        if (/[A-Z]/.test(pwd)) score++;
        if (/\d/.test(pwd)) score++;
        return score;
    }

    function updateStrengthMeter(pwd) {
        const bars = document.querySelectorAll("#pwd-strength-bars .pwd-bar");
        const label = document.getElementById("pwd-strength-text");
        if (!bars.length) return;
        const score = scorePassword(pwd);
        const classes = ["", "weak", "fair", "good", "strong"];
        const labels = ["", "Weak", "Fair", "Almost", "Strong"];

        bars.forEach((bar, idx) => {
            bar.className = "pwd-bar";
            if (idx < score) {
                bar.classList.add(classes[score]);
            }
        });
        if (label) {
            label.textContent = pwd.length ? labels[score] : "";
        }
    }

    function validatePasswordStrength(pwd, errorElementId) {
        const regex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{9,}$/;
        const err = document.getElementById(errorElementId);
        if (!regex.test(pwd)) {
            if (err) err.classList.add("visible");
            return false;
        }
        if (err) err.classList.remove("visible");
        return true;
    }

    function handleLogin(e) {
        e.preventDefault();
        const u = document.getElementById("log-user").value.trim();
        const p = document.getElementById("log-pass").value;
        const users = window.FormixStorage.getUsers();
        const errEl = document.getElementById("login-error");

        if (users[u] && users[u].password === p) {
            window.FormixStorage.saveCurrentUser(users[u]);
            window.location.href = "index.html";
        } else {
            if (errEl) {
                errEl.textContent = "Invalid username or password.";
                errEl.classList.add("visible");
            }
        }
    }

    function handleSignup(e) {
        e.preventDefault();
        const u = document.getElementById("sign-user").value.trim();
        const p = document.getElementById("sign-pass").value;
        const pConf = document.getElementById("sign-pass-confirm").value;
        const errEl = document.getElementById("signup-error");

        if (errEl) errEl.classList.remove("visible");

        if (!validatePasswordStrength(p, "sign-pwd-hint")) return;

        if (p !== pConf) {
            if (errEl) {
                errEl.textContent = "Passwords do not match.";
                errEl.classList.add("visible");
            }
            return;
        }

        const users = window.FormixStorage.getUsers();
        if (users[u]) {
            if (errEl) {
                errEl.textContent = "Username already exists.";
                errEl.classList.add("visible");
            }
            return;
        }

        const newUser = {
            username: u,
            password: p,
            profilePic: "",
            customWorkouts: []
        };
        window.FormixStorage.saveCurrentUser(newUser);
        window.location.href = "index.html";
    }

    function logout() {
        window.FormixStorage.saveCurrentUser(null);
        window.location.href = "index.html";
    }

    function initAccountPage() {
        const user = window.FormixStorage.getCurrentUser();
        if (!user) {
            window.location.href = "login.html";
            return;
        }

        let uploadedPicBase64 = user.profilePic || "";
        const userInput = document.getElementById("prof-user");
        const preview = document.getElementById("prof-pic-preview");
        const fallbackAvatar = `https://ui-avatars.com/api/?background=09090B&color=B8FF01&bold=true&name=${encodeURIComponent(user.username)}`;

        if (userInput) userInput.value = user.username;
        if (preview) preview.src = uploadedPicBase64 || fallbackAvatar;

        const fileInput = document.getElementById("prof-pic-file");
        if (fileInput) {
            fileInput.addEventListener("change", (ev) => {
                const file = ev.target.files[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = (re) => {
                    uploadedPicBase64 = re.target.result;
                    if (preview) preview.src = uploadedPicBase64;
                };
                reader.readAsDataURL(file);
            });
        }

        const profileForm = document.getElementById("profile-form");
        if (profileForm) {
            profileForm.addEventListener("submit", (ev) => {
                ev.preventDefault();
                const current = window.FormixStorage.getCurrentUser();
                const users = window.FormixStorage.getUsers();
                const newUsername = userInput.value.trim();
                if (!newUsername) return;
                if (newUsername !== current.username && users[newUsername]) {
                    window.FormixStorage.showToast("Username already exists.");
                    return;
                }

                // Migrate workout logs if username changed
                if (newUsername !== current.username) {
                    const allLogs = window.FormixStorage.getAllLogs();
                    if (allLogs[current.username]) {
                        allLogs[newUsername] = allLogs[current.username];
                        delete allLogs[current.username];
                        window.FormixStorage.saveAllLogs(allLogs);
                    }
                    delete users[current.username];
                }

                current.username = newUsername;
                current.profilePic = uploadedPicBase64;
                users[newUsername] = current;
                window.FormixStorage.saveUsers(users);
                localStorage.setItem(window.FormixStorage.KEYS.CURRENT_USER, JSON.stringify(current));
                window.FormixStorage.showToast("Profile updated.");
                setTimeout(() => location.reload(), 600);
            });
        }

        const togglePwdBtn = document.getElementById("toggle-pwd-btn");
        const cancelPwdBtn = document.getElementById("cancel-pwd-btn");
        const pwdFormWrap = document.getElementById("pwd-form-container");
        if (togglePwdBtn && pwdFormWrap) {
            togglePwdBtn.addEventListener("click", () => {
                pwdFormWrap.style.display = "block";
                togglePwdBtn.style.display = "none";
            });
        }
        if (cancelPwdBtn && togglePwdBtn && pwdFormWrap) {
            cancelPwdBtn.addEventListener("click", () => {
                const pf = document.getElementById("password-form");
                if (pf) pf.reset();
                const hint = document.getElementById("acc-pwd-hint");
                const err = document.getElementById("acc-pwd-error");
                if (hint) hint.classList.remove("visible");
                if (err) err.classList.remove("visible");
                pwdFormWrap.style.display = "none";
                togglePwdBtn.style.display = "inline-flex";
            });
        }

        const pwdForm = document.getElementById("password-form");
        if (pwdForm) {
            pwdForm.addEventListener("submit", (ev) => {
                ev.preventDefault();
                const current = window.FormixStorage.getCurrentUser();
                const oldP = document.getElementById("old-pass").value;
                const newP = document.getElementById("new-pass").value;
                const confP = document.getElementById("conf-pass").value;
                const errEl = document.getElementById("acc-pwd-error");
                if (errEl) errEl.classList.remove("visible");

                if (oldP !== current.password) {
                    if (errEl) {
                        errEl.textContent = "Current password is incorrect.";
                        errEl.classList.add("visible");
                    }
                    return;
                }
                if (!validatePasswordStrength(newP, "acc-pwd-hint")) return;
                if (newP !== confP) {
                    if (errEl) {
                        errEl.textContent = "New passwords do not match.";
                        errEl.classList.add("visible");
                    }
                    return;
                }

                current.password = newP;
                window.FormixStorage.saveCurrentUser(current);
                pwdForm.reset();
                pwdFormWrap.style.display = "none";
                togglePwdBtn.style.display = "inline-flex";
                window.FormixStorage.showToast("Password updated.");
            });
        }

        const exportBtn = document.getElementById("btn-export-json");
        if (exportBtn) {
            exportBtn.addEventListener("click", () => {
                const data = window.FormixStorage.exportUserBackup();
                if (!data) return;
                const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `formix-backup-${data.user.username}-${window.FormixStorage.getTodayStr()}.json`;
                a.click();
                URL.revokeObjectURL(url);
                window.FormixStorage.showToast("Backup exported.");
            });
        }

        const importInput = document.getElementById("import-json-file");
        const importBtn = document.getElementById("btn-import-json");
        if (importBtn && importInput) {
            importBtn.addEventListener("click", () => importInput.click());
            importInput.addEventListener("change", (ev) => {
                const file = ev.target.files[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = (re) => {
                    try {
                        const parsed = JSON.parse(re.target.result);
                        if (!parsed || !parsed.user) throw new Error("Invalid backup");
                        const current = window.FormixStorage.getCurrentUser();
                        if (Array.isArray(parsed.user.customWorkouts)) {
                            current.customWorkouts = parsed.user.customWorkouts;
                        }
                        if (parsed.user.profilePic) {
                            current.profilePic = parsed.user.profilePic;
                        }
                        window.FormixStorage.saveCurrentUser(current);
                        if (parsed.workoutLogs && typeof parsed.workoutLogs === "object") {
                            const allLogs = window.FormixStorage.getAllLogs();
                            allLogs[current.username] = parsed.workoutLogs;
                            window.FormixStorage.saveAllLogs(allLogs);
                        }
                        window.FormixStorage.showToast("Backup restored.");
                        setTimeout(() => location.reload(), 700);
                    } catch (err) {
                        window.FormixStorage.showToast("Invalid JSON backup file.");
                    }
                };
                reader.readAsText(file);
            });
        }

        const deleteBtn = document.getElementById("btn-delete-account");
        if (deleteBtn) {
            deleteBtn.addEventListener("click", () => {
                if (!confirm("Delete your account and local data? This cannot be undone.")) return;
                const current = window.FormixStorage.getCurrentUser();
                const users = window.FormixStorage.getUsers();
                const allLogs = window.FormixStorage.getAllLogs();
                delete users[current.username];
                delete allLogs[current.username];
                window.FormixStorage.saveUsers(users);
                window.FormixStorage.saveAllLogs(allLogs);
                logout();
            });
        }
    }

    return {
        togglePassword,
        updateStrengthMeter,
        validatePasswordStrength,
        handleLogin,
        handleSignup,
        logout,
        initAccountPage
    };
})();

window.togglePassword = window.FormixAuth.togglePassword;
window.handleLogin = window.FormixAuth.handleLogin;
window.handleSignup = window.FormixAuth.handleSignup;
window.logout = window.FormixAuth.logout;
