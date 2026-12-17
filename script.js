(() => {
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const hoverPointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');

  function initSkyCanvas() {
    const canvas = document.getElementById('sky-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let stars = [];
    let shootingStar = null;
    let rafId = null;
    let lastShoot = performance.now();

    function createStars() {
      const density = Math.min(320, Math.max(100, Math.floor((width * height) / 8500)));
      stars = Array.from({ length: density }, () => ({
        x: Math.random() * width,
        y: Math.random() * height * 0.85,
        r: Math.random() * 1.55 + 0.35,
        baseAlpha: Math.random() * 0.65 + 0.35,
        twinkleSpeed: Math.random() * 0.018 + 0.006,
        phase: Math.random() * Math.PI * 2,
        driftX: (Math.random() - 0.5) * 0.06,
        driftY: (Math.random() - 0.5) * 0.03,
      }));
    }

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      createStars();
      drawFrame(performance.now(), false);
    }

    function drawFrame(now, animate) {
      ctx.clearRect(0, 0, width, height);
      const isLight = document.documentElement.dataset.theme === 'light';

      for (const s of stars) {
        if (animate) {
          s.phase += s.twinkleSpeed;
          s.x += s.driftX;
          s.y += s.driftY;
          if (s.x < 0) s.x = width;
          if (s.x > width) s.x = 0;
          if (s.y < 0) s.y = height * 0.85;
          if (s.y > height * 0.85) s.y = 0;
        }

        const alpha = animate
          ? s.baseAlpha * (0.6 + 0.4 * Math.sin(s.phase))
          : s.baseAlpha;

        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fillStyle = isLight
          ? `rgba(255, 255, 255, ${alpha * 0.55})`
          : `rgba(219, 234, 254, ${alpha})`;
        ctx.fill();
      }

      if (!animate || isLight) return;

      if (!shootingStar && now - lastShoot > 6500 && Math.random() < 0.025) {
        shootingStar = {
          x: Math.random() * width * 0.7 + width * 0.15,
          y: Math.random() * height * 0.3 + 24,
          vx: 7.5,
          vy: 3.1,
          life: 0,
          maxLife: 34,
        };
        lastShoot = now;
      }

      if (shootingStar) {
        const progress = shootingStar.life / shootingStar.maxLife;
        const opacity = Math.sin(progress * Math.PI);
        const tailX = shootingStar.x - shootingStar.vx * 8;
        const tailY = shootingStar.y - shootingStar.vy * 8;

        const grad = ctx.createLinearGradient(shootingStar.x, shootingStar.y, tailX, tailY);
        grad.addColorStop(0, `rgba(186, 230, 253, ${opacity})`);
        grad.addColorStop(1, 'rgba(186, 230, 253, 0)');

        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(shootingStar.x, shootingStar.y);
        ctx.lineTo(tailX, tailY);
        ctx.stroke();

        shootingStar.x += shootingStar.vx;
        shootingStar.y += shootingStar.vy;
        shootingStar.life += 1;
        if (shootingStar.life >= shootingStar.maxLife) {
          shootingStar = null;
        }
      }
    }

    function loop(now) {
      if (reducedMotionQuery.matches || document.hidden) {
        rafId = null;
        return;
      }
      drawFrame(now, true);
      rafId = requestAnimationFrame(loop);
    }

    function syncAnimation() {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (reducedMotionQuery.matches) {
        drawFrame(performance.now(), false);
      } else if (!document.hidden) {
        rafId = requestAnimationFrame(loop);
      }
    }

    window.addEventListener('resize', resize, { passive: true });
    document.addEventListener('visibilitychange', syncAnimation);
    reducedMotionQuery.addEventListener('change', syncAnimation);

    resize();
    syncAnimation();
  }

  function initThemeToggle() {
    const toggle = document.getElementById('theme-toggle');
    const meta = document.querySelector('meta[name="color-scheme"]');
    const themeColor = document.querySelector('meta[name="theme-color"]');
    const label = document.querySelector('[data-theme-label]');
    if (!toggle || !meta) return;

    function applyTheme(theme, persist) {
      const normalized = theme === 'light' ? 'light' : 'dark';
      document.documentElement.dataset.theme = normalized;
      meta.content = normalized;
      if (themeColor) themeColor.content = normalized === 'light' ? '#8fc4e7' : '#020304';
      toggle.setAttribute('aria-pressed', String(normalized === 'light'));
      toggle.setAttribute(
        'aria-label',
        normalized === 'light' ? 'Switch to night sky theme' : 'Switch to day sky theme'
      );
      if (label) label.textContent = normalized === 'light' ? 'Day' : 'Night';
      if (persist) {
        try {
          localStorage.setItem('sky-theme', normalized);
        } catch (_) {}
      }
    }

    applyTheme(document.documentElement.dataset.theme || 'dark', false);

    toggle.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
      applyTheme(next, true);
    });

    window.addEventListener('storage', (event) => {
      if (event.key === 'sky-theme' && (event.newValue === 'light' || event.newValue === 'dark')) {
        applyTheme(event.newValue, false);
      }
    });
  }

  function initSoundToggle() {
    const toggle = document.getElementById('sound-toggle');
    const label = document.querySelector('[data-sound-label]');
    if (!toggle) return;

    let audioCtx = null;
    let masterGain = null;
    let isPlaying = false;

    function startPad() {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return false;

      if (!audioCtx) {
        audioCtx = new AudioContextClass();
        masterGain = audioCtx.createGain();
        masterGain.gain.setValueAtTime(0.0001, audioCtx.currentTime);

        const filter = audioCtx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(420, audioCtx.currentTime);

        // Soft D-minor 9th ambient pad frequencies for a calm night-sky tone
        const freqs = [146.83, 220.0, 261.63, 329.63];
        freqs.forEach((freq, idx) => {
          const osc = audioCtx.createOscillator();
          const oscGain = audioCtx.createGain();
          osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
          oscGain.gain.setValueAtTime(0.14 / freqs.length, audioCtx.currentTime);
          osc.connect(oscGain);
          oscGain.connect(filter);
          osc.start();
        });

        filter.connect(masterGain);
        masterGain.connect(audioCtx.destination);
      }

      if (audioCtx.state === 'suspended') {
        audioCtx.resume();
      }

      masterGain.gain.cancelScheduledValues(audioCtx.currentTime);
      masterGain.gain.setTargetAtTime(0.09, audioCtx.currentTime, 0.35);
      return true;
    }

    function stopPad() {
      if (!audioCtx || !masterGain) return;
      masterGain.gain.cancelScheduledValues(audioCtx.currentTime);
      masterGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.25);
    }

    toggle.addEventListener('click', () => {
      if (!isPlaying) {
        const started = startPad();
        if (!started) return;
        isPlaying = true;
      } else {
        stopPad();
        isPlaying = false;
      }

      toggle.setAttribute('aria-pressed', String(isPlaying));
      toggle.setAttribute(
        'aria-label',
        isPlaying ? 'Mute ambient sky sound' : 'Play ambient sky sound'
      );
      if (label) label.textContent = isPlaying ? 'Sound On' : 'Sound Off';
    });
  }

  function initNavigation() {
    const menuBtn = document.querySelector('.nav-menu-btn');
    const popover = document.getElementById('mobile-nav-popover');
    const desktopLinks = Array.from(document.querySelectorAll('.nav-pill-list a'));
    const mobileLinks = Array.from(document.querySelectorAll('.mobile-nav-list a'));
    const allNavLinks = [...desktopLinks, ...mobileLinks];
    const sections = Array.from(document.querySelectorAll('main section[id]'));

    if (menuBtn && popover) {
      const hasPopover = Object.hasOwn(HTMLElement.prototype, 'popover');
      if (hasPopover) {
        popover.addEventListener('toggle', (event) => {
          menuBtn.setAttribute('aria-expanded', String(event.newState === 'open'));
        });
      } else {
        popover.removeAttribute('popover');
        popover.hidden = true;
        menuBtn.addEventListener('click', () => {
          const open = popover.hidden;
          popover.hidden = !open;
          popover.classList.toggle(':popover-open', open);
          menuBtn.setAttribute('aria-expanded', String(open));
        });
      }

      mobileLinks.forEach((link) => {
        link.addEventListener('click', () => {
          if (hasPopover && popover.matches(':popover-open')) {
            popover.hidePopover();
          } else if (!hasPopover) {
            popover.hidden = true;
            popover.classList.remove(':popover-open');
            menuBtn.setAttribute('aria-expanded', 'false');
          }
        });
      });
    }

    function setActiveSection(id) {
      allNavLinks.forEach((link) => {
        const isCurrent = link.getAttribute('href') === `#${id}`;
        link.classList.toggle('target-current', isCurrent);
        link.setAttribute('aria-current', isCurrent ? 'true' : 'false');
      });
    }

    function pickActiveSection() {
      if (!sections.length) return;
      const anchorY = window.innerHeight * 0.42;
      let chosen = sections[0];
      for (const section of sections) {
        const rect = section.getBoundingClientRect();
        if (rect.top <= anchorY) {
          chosen = section;
        }
      }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 24) {
        chosen = sections[sections.length - 1];
      }
      setActiveSection(chosen.id === 'intro' ? 'home' : chosen.id);
    }

    let spyRaf = null;
    window.addEventListener(
      'scroll',
      () => {
        if (spyRaf) return;
        spyRaf = requestAnimationFrame(() => {
          spyRaf = null;
          pickActiveSection();
        });
      },
      { passive: true }
    );
    window.addEventListener('resize', pickActiveSection, { passive: true });
    pickActiveSection();
  }

  function initParallaxAndReveals() {
    const aura = document.querySelector('.cursor-aura');
    const parallaxNodes = Array.from(document.querySelectorAll('[data-parallax]'));
    const farLayer = document.querySelector('.layer-far');
    const midLayer = document.querySelector('.layer-mid');
    const revealTargets = Array.from(
      document.querySelectorAll('.glass-card, .glass-stat')
    );

    if (!reducedMotionQuery.matches && hoverPointerQuery.matches) {
      let pointerRaf = null;
      let targetX = window.innerWidth / 2;
      let targetY = window.innerHeight / 3;

      window.addEventListener(
        'pointermove',
        (event) => {
          targetX = event.clientX;
          targetY = event.clientY;
          if (pointerRaf) return;
          pointerRaf = requestAnimationFrame(() => {
            pointerRaf = null;
            if (reducedMotionQuery.matches) return;
            if (aura) {
              aura.style.setProperty('--mx', `${targetX}px`);
              aura.style.setProperty('--my', `${targetY}px`);
            }
            const nx = targetX / window.innerWidth - 0.5;
            const ny = targetY / window.innerHeight - 0.5;
            parallaxNodes.forEach((node) => {
              const factor = Number(node.dataset.parallax || 0);
              const tx = (nx * factor * 90).toFixed(1);
              const ty = (ny * factor * 60).toFixed(1);
              node.style.transform = node.classList.contains('hero-watermark')
                ? `translate(calc(-50% + ${tx}px), ${ty}px)`
                : `translate3d(${tx}px, ${ty}px, 0)`;
            });
          });
        },
        { passive: true }
      );
    }

    if (!reducedMotionQuery.matches) {
      let scrollRaf = null;
      const updateLayers = () => {
        scrollRaf = null;
        if (reducedMotionQuery.matches) return;
        const y = window.scrollY;
        if (farLayer && !CSS.supports('(animation-timeline: view()) and (animation-range: entry)')) {
          farLayer.style.transform = `translate3d(0, ${Math.min(28, y * 0.03)}px, 0)`;
        }
        if (midLayer) {
          midLayer.style.transform = `translate3d(0, ${Math.min(18, y * 0.018)}px, 0)`;
        }
      };

      window.addEventListener(
        'scroll',
        () => {
          if (!scrollRaf) scrollRaf = requestAnimationFrame(updateLayers);
        },
        { passive: true }
      );
    }

    const portraitWrap = document.querySelector('.hero-portrait-wrap');
    if (portraitWrap) {
      portraitWrap.addEventListener('click', (event) => {
        if (!hoverPointerQuery.matches) {
          event.stopPropagation();
          portraitWrap.classList.toggle('is-orbit-open');
        }
      });
      document.addEventListener('click', (event) => {
        if (!portraitWrap.contains(event.target)) {
          portraitWrap.classList.remove('is-orbit-open');
        }
      });
    }

    if (!reducedMotionQuery.matches && hoverPointerQuery.matches) {
      document.querySelectorAll('.glass-card').forEach((card) => {
        card.addEventListener(
          'pointermove',
          (event) => {
            const rect = card.getBoundingClientRect();
            card.style.setProperty('--card-x', `${event.clientX - rect.left}px`);
            card.style.setProperty('--card-y', `${event.clientY - rect.top}px`);
          },
          { passive: true }
        );
      });
    }

    if (!reducedMotionQuery.matches && 'IntersectionObserver' in window) {
      revealTargets.forEach((el) => el.classList.add('reveal-target'));
      const revealObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-visible');
              revealObserver.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.12, rootMargin: '0px 0px -30px 0px' }
      );
      revealTargets.forEach((el) => revealObserver.observe(el));
    }
  }

  function initHeroRoutes() {
    const stage = document.querySelector('.hero-stage');
    const portrait = document.querySelector('.hero-portrait-wrap');
    if (!stage || !portrait) return;

    portrait.addEventListener('pointerenter', () => {
      stage.classList.add('routes-open');
    });
    stage.addEventListener('pointerleave', () => {
      stage.classList.remove('routes-open');
    });
    stage.addEventListener('focusin', () => {
      stage.classList.add('routes-open');
    });
    stage.addEventListener('focusout', (event) => {
      if (!stage.contains(event.relatedTarget)) {
        stage.classList.remove('routes-open');
      }
    });
  }

  function initUtilities() {
    const yearEl = document.getElementById('current-year');
    if (yearEl) {
      yearEl.textContent = String(new Date().getFullYear());
    }

    const copyBtn = document.getElementById('copy-site-btn');
    const feedback = document.getElementById('copy-feedback');
    if (copyBtn && feedback) {
      copyBtn.addEventListener('click', async () => {
        const url = 'https://prashantpaudel.info.np/';
        try {
          await navigator.clipboard.writeText(url);
          feedback.textContent = 'Copied https://prashantpaudel.info.np/ to clipboard.';
        } catch (_) {
          feedback.textContent = 'Portfolio URL: https://prashantpaudel.info.np/';
        }
      });
    }
  }

  function initContactForm() {
    const form = document.getElementById('contact-form');
    const feedback = document.getElementById('contact-feedback');
    if (!form || !feedback) return;

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const submitButton = form.querySelector('button[type="submit"]');
      const submitLabel = submitButton?.querySelector('span');
      const originalLabel = submitLabel?.textContent || 'Send message';
      const payload = Object.fromEntries(new FormData(form).entries());

      feedback.textContent = 'Sending your message…';
      if (submitButton) {
        submitButton.disabled = true;
        if (submitLabel) submitLabel.textContent = 'Sending…';
      }

      try {
        const response = await fetch('/api/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Could not send your message.');
        feedback.textContent = result.message || 'Thanks — your message has been received.';
        form.reset();
      } catch (error) {
        feedback.textContent = error.message || 'Could not send your message. Please try again.';
      } finally {
        if (submitButton) submitButton.disabled = false;
        if (submitLabel) submitLabel.textContent = originalLabel;
      }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initThemeToggle();
    initSoundToggle();
    initSkyCanvas();
    initNavigation();
    initParallaxAndReveals();
    initHeroRoutes();
    initUtilities();
    initContactForm();
  });
})();
