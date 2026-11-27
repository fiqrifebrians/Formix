window.FormixMotion = (function () {
    let lenisInstance = null;
    const prefersReduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function initLenis() {
        if (prefersReduced || typeof Lenis === "undefined") return;
        lenisInstance = new Lenis({
            duration: 1.05,
            easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
            smoothWheel: true,
            wheelMultiplier: 0.95
        });

        function raf(time) {
            if (lenisInstance) lenisInstance.raf(time);
            requestAnimationFrame(raf);
        }
        requestAnimationFrame(raf);

        if (typeof gsap !== "undefined" && typeof ScrollTrigger !== "undefined") {
            lenisInstance.on("scroll", ScrollTrigger.update);
        }
    }

    function pauseScroll() {
        if (lenisInstance) lenisInstance.stop();
    }

    function resumeScroll() {
        if (lenisInstance) lenisInstance.start();
    }

    function animateHeadline(selector) {
        if (prefersReduced || typeof gsap === "undefined") return;
        const els = document.querySelectorAll(selector);
        els.forEach(el => {
            if (el.dataset.animated === "true") return;
            el.dataset.animated = "true";

            const text = el.textContent.trim();
            if (!text) return;
            const words = text.split(/\s+/);
            el.innerHTML = words
                .map(w => `<span class="reveal-word"><span class="reveal-word-inner">${w}</span></span>`)
                .join(" ");

            const inners = el.querySelectorAll(".reveal-word-inner");
            gsap.fromTo(
                inners,
                { yPercent: 105, opacity: 0 },
                {
                    yPercent: 0,
                    opacity: 1,
                    duration: 0.65,
                    stagger: 0.055,
                    ease: "power3.out",
                    clearProps: "transform"
                }
            );
        });
    }

    function animateStagger(containerSelector, itemSelector) {
        if (prefersReduced || typeof gsap === "undefined") return;
        const containers = document.querySelectorAll(containerSelector);
        containers.forEach(container => {
            if (container.dataset.animated === "true") return;
            const items = container.querySelectorAll(itemSelector);
            if (!items.length) return;
            container.dataset.animated = "true";

            const animConfig = {
                y: 0,
                opacity: 1,
                duration: 0.55,
                stagger: 0.065,
                ease: "power3.out",
                clearProps: "transform,opacity"
            };

            if (typeof ScrollTrigger !== "undefined" && container.dataset.scrollReveal === "true") {
                animConfig.scrollTrigger = {
                    trigger: container,
                    start: "top 86%",
                    once: true
                };
            }

            gsap.fromTo(items, { y: 22, opacity: 0 }, animConfig);
        });
    }

    function runPageEntrances() {
        if (typeof gsap !== "undefined" && typeof ScrollTrigger !== "undefined") {
            gsap.registerPlugin(ScrollTrigger);
        }
        animateHeadline("[data-reveal-headline]");
        animateStagger("[data-stagger-group]", "[data-stagger-item]");
    }

    document.addEventListener("DOMContentLoaded", () => {
        initLenis();
        requestAnimationFrame(() => runPageEntrances());
    });

    return {
        pauseScroll,
        resumeScroll,
        animateHeadline,
        animateStagger,
        runPageEntrances
    };
})();
