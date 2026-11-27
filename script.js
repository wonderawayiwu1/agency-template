// ============================================
// WonderTech Solutions — Interactions v3.0
// ============================================

document.addEventListener('DOMContentLoaded', () => {
    Navigation.init();
    ScrollAnimations.init();
    ParallaxEffects.init();
    FormHandler.init();
    SmoothAnchors.init();
    ConversionTriggers.init();
    MagneticButtons.init();
    updateFooterYear();
});

const prefersReducedMotion = () =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const isCoarsePointer = () =>
    window.matchMedia('(hover: none), (pointer: coarse)').matches ||
    ('ontouchstart' in window && navigator.maxTouchPoints > 0);

// ============================================
// Navigation Module
// ============================================
const Navigation = {
    init() {
        this.header = document.querySelector('.header');
        this.navToggle = document.querySelector('#navToggle');
        this.navMenu = document.querySelector('.nav-menu') || document.querySelector('#primaryNav');
        this.navLinks = document.querySelectorAll('.nav-link');
        this.sections = document.querySelectorAll('main > section[id]');
        this.prefersReducedMotion = prefersReducedMotion();
        this.scrollTicking = false;
        this.lastFocusedBeforeMenu = null;

        this.bindEvents();
        this.handleScroll();
    },

    bindEvents() {
        window.addEventListener('scroll', () => {
            if (this.scrollTicking) return;
            this.scrollTicking = true;
            requestAnimationFrame(() => {
                this.handleScroll();
                this.scrollTicking = false;
            });
        }, { passive: true });

        if (this.navToggle) {
            this.navToggle.addEventListener('click', (e) => {
                e.stopPropagation();
                this.toggleMenu();
            });
        }

        this.navLinks.forEach((link) => {
            link.addEventListener('click', (e) => this.handleNavClick(e));
        });

        document.addEventListener('click', (e) => {
            if (!this.navMenu?.classList.contains('active')) return;
            if (!e.target.closest('.navbar')) {
                this.closeMenu();
            }
        });

        document.addEventListener('keydown', (e) => this.handleGlobalKeyDown(e));

        window.addEventListener('resize', () => {
            if (window.innerWidth > 768 && this.navMenu?.classList.contains('active')) {
                this.closeMenu();
            }
        }, { passive: true });
    },

    handleScroll() {
        if (!this.header) return;

        if (window.scrollY > 36) {
            this.header.classList.add('scrolled');
        } else {
            this.header.classList.remove('scrolled');
        }

        this.updateActiveLink();
    },

    updateActiveLink() {
        if (!this.sections.length || !this.navLinks.length) return;

        const scrollPos = window.scrollY + 180;
        let currentId = null;

        this.sections.forEach((section) => {
            const top = section.offsetTop;
            const height = section.offsetHeight;
            if (scrollPos >= top && scrollPos < top + height) {
                currentId = section.id;
            }
        });

        if (!currentId) return;

        this.navLinks.forEach((link) => {
            link.classList.remove('active');
            if (link.getAttribute('href') === `#${currentId}`) {
                link.classList.add('active');
            }
        });
    },

    setMenuState(isOpen) {
        if (!this.navToggle || !this.navMenu) return;

        this.navToggle.classList.toggle('active', isOpen);
        this.navMenu.classList.toggle('active', isOpen);
        this.header?.classList.toggle('menu-open', isOpen);
        document.body.classList.toggle('nav-open', isOpen);

        this.navToggle.setAttribute('aria-expanded', String(isOpen));
        this.navToggle.setAttribute(
            'aria-label',
            isOpen ? 'Close navigation menu' : 'Open navigation menu'
        );

        if (isOpen) {
            this.lastFocusedBeforeMenu = document.activeElement;
            const firstLink = this.navMenu.querySelector('a, button');
            firstLink?.focus({ preventScroll: true });
        } else if (this.lastFocusedBeforeMenu instanceof HTMLElement) {
            this.lastFocusedBeforeMenu.focus({ preventScroll: true });
            this.lastFocusedBeforeMenu = null;
        }
    },

    toggleMenu() {
        if (!this.navMenu) return;
        this.setMenuState(!this.navMenu.classList.contains('active'));
    },

    closeMenu() {
        this.setMenuState(false);
    },

    handleNavClick(e) {
        const link = e.currentTarget;
        const targetId = link.getAttribute('href');

        if (!targetId || !targetId.startsWith('#')) return;

        e.preventDefault();
        const targetSection = document.querySelector(targetId);

        if (targetSection) {
            targetSection.scrollIntoView({
                behavior: this.prefersReducedMotion ? 'auto' : 'smooth',
                block: 'start'
            });
        }

        this.closeMenu();
    },

    handleGlobalKeyDown(e) {
        if (!this.navMenu?.classList.contains('active')) return;

        if (e.key === 'Escape') {
            this.closeMenu();
            this.navToggle?.focus();
            return;
        }

        if (e.key !== 'Tab') return;

        const focusable = [...this.navMenu.querySelectorAll(
            'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )].filter((el) => !el.hasAttribute('disabled') && el.offsetParent !== null);

        if (!focusable.length) return;

        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
        }
    }
};

// ============================================
// Scroll Animations Module
// ============================================
const ScrollAnimations = {
    init() {
        this.animatedElements = document.querySelectorAll('[data-animate]');
        if (!this.animatedElements.length) return;

        if (prefersReducedMotion() || !('IntersectionObserver' in window)) {
            this.animatedElements.forEach((el) => el.classList.add('animated'));
            return;
        }

        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                const delay = Number(entry.target.dataset.delay) || 0;
                setTimeout(() => {
                    entry.target.classList.add('animated');
                }, delay);
                observer.unobserve(entry.target);
            });
        }, {
            root: null,
            rootMargin: '0px 0px -30px 0px',
            threshold: 0.08
        });

        this.animatedElements.forEach((el, index) => {
            el.dataset.delay = String((index % 5) * 70);
            observer.observe(el);
        });
    }
};

// ============================================
// Hero Mouse Parallax Module
// ============================================
const ParallaxEffects = {
    init() {
        const hero = document.querySelector('.hero');
        const visual = document.querySelector('.hero-visual');
        const floatCards = document.querySelectorAll('.float-card');

        if (!hero || !visual) return;
        if (prefersReducedMotion() || isCoarsePointer()) return;

        let ticking = false;
        let latestEvent = null;

        hero.addEventListener('mousemove', (e) => {
            latestEvent = e;
            if (ticking) return;
            ticking = true;
            requestAnimationFrame(() => {
                if (!latestEvent) {
                    ticking = false;
                    return;
                }
                const rect = hero.getBoundingClientRect();
                const x = (latestEvent.clientX - rect.left) / rect.width - 0.5;
                const y = (latestEvent.clientY - rect.top) / rect.height - 0.5;

                visual.style.setProperty('--parallax-x', `${x * 8}px`);
                visual.style.setProperty('--parallax-y', `${y * 6}px`);

                floatCards.forEach((card, index) => {
                    const speed = (index + 1) * 7;
                    card.style.setProperty('--parallax-x', `${x * speed}px`);
                    card.style.setProperty('--parallax-y', `${y * speed}px`);
                });

                ticking = false;
            });
        }, { passive: true });

        hero.addEventListener('mouseleave', () => {
            visual.style.setProperty('--parallax-x', '0px');
            visual.style.setProperty('--parallax-y', '0px');
            floatCards.forEach((card) => {
                card.style.setProperty('--parallax-x', '0px');
                card.style.setProperty('--parallax-y', '0px');
            });
        });
    }
};

// ============================================
// Smart Conversion Triggers (Service Pre-fill & Live AI Demo)
// ============================================
const ConversionTriggers = {
    init() {
        const serviceSelect = document.querySelector('#service');

        document.querySelectorAll('[data-select-service]').forEach((trigger) => {
            trigger.addEventListener('click', () => {
                const targetValue = trigger.getAttribute('data-select-service');
                if (serviceSelect && targetValue) {
                    serviceSelect.value = targetValue;
                    serviceSelect.classList.add('is-highlighted');
                    setTimeout(() => serviceSelect.classList.remove('is-highlighted'), 1400);
                }
            });
        });

        document.querySelectorAll('[data-open-chat]').forEach((btn) => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                if (window.WonderTechChatbot && typeof window.WonderTechChatbot.open === 'function') {
                    window.WonderTechChatbot.open();
                }
            });
        });
    }
};

// ============================================
// Form Handler — Netlify Forms (project enquiry)
// ============================================
const FormHandler = {
    init() {
        this.form = document.querySelector('#contactForm');
        if (!this.form) return;

        this.submitBtn = this.form.querySelector('#contactSubmit');
        this.btnText = this.submitBtn?.querySelector('.btn-text');
        this.defaultBtnText = this.btnText?.textContent || 'Send Project Enquiry';
        this.statusEl = document.querySelector('#formStatus');
        this.successEl = document.querySelector('#formSuccess');
        this.resetBtn = document.querySelector('#formResetBtn');
        this.isSubmitting = false;

        this.form.addEventListener('submit', (e) => this.handleSubmit(e));
        this.resetBtn?.addEventListener('click', () => this.showFormAgain());
    },

    setStatus(message, type = 'info') {
        if (!this.statusEl) return;

        if (!message) {
            this.statusEl.hidden = true;
            this.statusEl.textContent = '';
            this.statusEl.className = 'form-status';
            return;
        }

        this.statusEl.hidden = false;
        this.statusEl.textContent = message;
        this.statusEl.className = `form-status form-status--${type}`;
    },

    setSubmitting(isSubmitting) {
        this.isSubmitting = isSubmitting;
        if (!this.submitBtn || !this.btnText) return;

        this.submitBtn.disabled = isSubmitting;
        this.btnText.textContent = isSubmitting ? 'Sending…' : this.defaultBtnText;
    },

    showSuccess() {
        this.form.hidden = true;
        this.setStatus('');
        if (this.successEl) {
            this.successEl.hidden = false;
            this.successEl.focus({ preventScroll: true });
        }
    },

    showFormAgain() {
        if (this.successEl) this.successEl.hidden = true;
        this.form.hidden = false;
        this.form.reset();
        this.setStatus('');
        this.setSubmitting(false);
        this.form.querySelector('#fullName')?.focus();
    },

    encodeFormData(formData) {
        const params = new URLSearchParams();
        for (const [key, value] of formData.entries()) {
            params.append(key, value);
        }
        return params.toString();
    },

    async handleSubmit(e) {
        e.preventDefault();
        if (this.isSubmitting) return;

        this.setStatus('');

        if (!this.form.checkValidity()) {
            this.form.reportValidity();
            this.setStatus('Please complete the required fields before submitting.', 'error');
            return;
        }

        const isLocalPreview =
            window.location.protocol === 'file:' ||
            ['localhost', '127.0.0.1'].includes(window.location.hostname);

        if (isLocalPreview) {
            this.setStatus(
                'Local preview detected — Netlify Forms activates automatically on wondertechgh.netlify.app. For live enquiries now, email wonderawayiwu@gmail.com or message WhatsApp +233 54 600 4395.',
                'info'
            );
            return;
        }

        this.setSubmitting(true);

        try {
            const formData = new FormData(this.form);
            if (!formData.get('form-name')) {
                formData.set('form-name', 'project-enquiry');
            }

            const endpoint = `${window.location.pathname}${window.location.search}` || '/';
            const response = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: this.encodeFormData(formData)
            });

            if (!response.ok) {
                throw new Error(`Submission failed (${response.status})`);
            }

            this.form.reset();
            this.showSuccess();
        } catch (error) {
            console.error('Project enquiry submission error:', error);
            this.setStatus(
                'We could not send your enquiry right now. Please try again, or email wonderawayiwu@gmail.com / WhatsApp +233 54 600 4395.',
                'error'
            );
            this.setSubmitting(false);
        }
    }
};

// ============================================
// Smooth scroll for non-nav in-page anchors
// ============================================
const SmoothAnchors = {
    init() {
        const reduced = prefersReducedMotion();

        document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
            if (anchor.classList.contains('nav-link')) return;

            anchor.addEventListener('click', (e) => {
                const href = anchor.getAttribute('href');
                if (!href || href === '#') return;

                let target = null;
                try {
                    target = document.querySelector(href);
                } catch {
                    return;
                }
                if (!target) return;

                e.preventDefault();
                target.scrollIntoView({
                    behavior: reduced ? 'auto' : 'smooth',
                    block: 'start'
                });

                Navigation.closeMenu();
            });
        });
    }
};

// ============================================
// Subtle Magnetic Button Effect
// ============================================
const MagneticButtons = {
    init() {
        if (prefersReducedMotion() || isCoarsePointer()) return;

        const buttons = document.querySelectorAll('.cta-button, .submit-btn');
        if (!buttons.length) return;

        buttons.forEach((btn) => {
            let ticking = false;
            let latestEvent = null;

            btn.addEventListener('mousemove', (e) => {
                latestEvent = e;
                if (ticking) return;
                ticking = true;
                requestAnimationFrame(() => {
                    if (!latestEvent) {
                        ticking = false;
                        return;
                    }
                    const rect = btn.getBoundingClientRect();
                    const x = latestEvent.clientX - rect.left - rect.width / 2;
                    const y = latestEvent.clientY - rect.top - rect.height / 2;
                    btn.style.transform = `translate(${x * 0.12}px, ${y * 0.12}px)`;
                    ticking = false;
                });
            }, { passive: true });

            btn.addEventListener('mouseleave', () => {
                btn.style.transform = '';
            });
        });
    }
};

const updateFooterYear = () => {
    const footerYear = document.querySelector('#footerYear');
    if (footerYear) {
        footerYear.textContent = String(new Date().getFullYear());
    }
};
