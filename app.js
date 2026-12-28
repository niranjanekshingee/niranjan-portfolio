(() => {
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];

  document.documentElement.classList.add('js');

  // Live Pune IST clock in the top-left header
  const clockEl = $('#pune-clock');
  if (clockEl) {
    const updateClock = () => {
      try {
        const now = new Date();
        const t = now.toLocaleTimeString('en-US', {
          timeZone: 'Asia/Kolkata',
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
        });
        clockEl.textContent = `${t}, PUNE`;
      } catch {
        clockEl.textContent = 'PUNE, IN';
      }
    };
    updateClock();
    setInterval(updateClock, 20000);
  }

  // Theme toggle (default dark zine cinema; toggleable to warm paper light mode)
  const themeBtn = $('.theme-toggle');
  if (themeBtn) {
    const syncLabel = () => {
      const dark = document.documentElement.dataset.theme === 'dark';
      themeBtn.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
      themeBtn.title = dark ? 'Switch to light theme' : 'Switch to dark theme';
    };
    syncLabel();
    themeBtn.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      try {
        localStorage.setItem('theme', next);
      } catch {}
      syncLabel();
    });
  }

  // Inline expandable [ MENU ]
  const menuWrap = $('#inline-menu');
  const menuBtn = $('.menu-trigger');
  const navPanel = $('#nav-panel');
  if (menuWrap && menuBtn && navPanel) {
    const closeMenu = () => {
      menuWrap.classList.remove('open');
      menuBtn.setAttribute('aria-expanded', 'false');
    };
    menuBtn.addEventListener('click', () => {
      const isOpen = menuWrap.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', String(isOpen));
    });
    navPanel.querySelectorAll('a').forEach(a => a.addEventListener('click', closeMenu));
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && menuWrap.classList.contains('open')) {
        closeMenu();
        menuBtn.focus();
      }
    });
    document.addEventListener('click', e => {
      if (menuWrap.classList.contains('open') && !menuWrap.contains(e.target)) closeMenu();
    });
  }

  // Reveal on scroll with guaranteed fallback
  const reveals = $$('.reveal');
  if (reveals.length) {
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(
        entries => {
          entries.forEach(entry => {
            if (entry.isIntersecting) {
              entry.target.classList.add('in');
              io.unobserve(entry.target);
            }
          });
        },
        { rootMargin: '0px 0px -36px 0px', threshold: 0.04 }
      );
      reveals.forEach(el => io.observe(el));
      setTimeout(() => reveals.forEach(el => el.classList.add('in')), 950);
    } else {
      reveals.forEach(el => el.classList.add('in'));
    }
  }

  // Poster hero scroll parallax + header state transition
  const posterHero = $('.poster-hero');
  if (posterHero) {
    const root = document.documentElement;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let ticking = false;

    const updatePoster = () => {
      const y = window.scrollY;
      const heroH = posterHero.offsetHeight || window.innerHeight;
      document.body.classList.toggle('scrolled', y > Math.max(80, heroH - 72));
      if (!reducedMotion) {
        const progress = Math.min(1, Math.max(0, y / heroH));
        root.style.setProperty('--cover-progress', progress.toFixed(3));
      }
      ticking = false;
    };

    window.addEventListener('scroll', () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(updatePoster);
      }
    }, { passive: true });
    window.addEventListener('resize', updatePoster, { passive: true });
    updatePoster();

    if (!reducedMotion && window.matchMedia('(pointer: fine)').matches) {
      let mx = 0;
      let curX = 0;
      let active = false;
      const drift = () => {
        curX += (mx - curX) * 0.07;
        root.style.setProperty('--cover-mx', curX.toFixed(3));
        if (Math.abs(mx - curX) > 0.002) requestAnimationFrame(drift);
        else active = false;
      };
      window.addEventListener('pointermove', e => {
        if (window.scrollY > window.innerHeight) return;
        mx = (e.clientX / window.innerWidth - 0.5) * 2;
        if (!active) {
          active = true;
          requestAnimationFrame(drift);
        }
      }, { passive: true });
    }
  }

  // Reading progress bar on articles
  const progressBar = $('.reading-progress span');
  if (progressBar) {
    const updateProgress = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const pct = max > 0 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : 0;
      progressBar.style.width = `${pct.toFixed(1)}%`;
    };
    window.addEventListener('scroll', updateProgress, { passive: true });
    updateProgress();
  }

  // Copy helper
  const copyText = async text => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    }
  };

  $$('.copy-email').forEach(btn => {
    const orig = btn.textContent;
    btn.addEventListener('click', async () => {
      if (await copyText(btn.dataset.email || '')) {
        btn.textContent = '[ COPIED! ]';
        setTimeout(() => { btn.textContent = orig; }, 1800);
      }
    });
  });

  $$('.copy-code').forEach(btn => {
    btn.addEventListener('click', async () => {
      const code = btn.parentElement?.querySelector('code')?.textContent || '';
      if (await copyText(code)) {
        btn.textContent = '[ COPIED ]';
        setTimeout(() => { btn.textContent = '[ COPY ]'; }, 1600);
      }
    });
  });

  // Journal search + filters
  const searchInput = $('input[type="search"]');
  const clearBtn = $('.search-clear');
  const countEl = $('.result-count');
  const emptyEl = $('.empty-state');
  const filterBtns = $$('[data-filter]');
  const filterItems = $$('[data-cat]');
  let activeCat = 'All';

  if (filterItems.length && (filterBtns.length || searchInput)) {
    const applyFilters = () => {
      const q = (searchInput?.value || '').toLowerCase().trim();
      if (clearBtn) clearBtn.hidden = !q;

      let shown = 0;
      filterItems.forEach(el => {
        const matchCat = activeCat === 'All' || el.dataset.cat === activeCat;
        const matchText = !q || (el.dataset.text || '').includes(q);
        el.hidden = !(matchCat && matchText);
        if (!el.hidden) {
          el.classList.add('in');
          shown++;
        }
      });

      if (countEl) countEl.textContent = `SHOWING ${shown} OF ${filterItems.length}`;
      if (emptyEl) emptyEl.hidden = shown > 0;
    };

    filterBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        activeCat = btn.dataset.filter || 'All';
        filterBtns.forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
        applyFilters();
      });
    });

    if (searchInput) searchInput.addEventListener('input', applyFilters);
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        searchInput.value = '';
        applyFilters();
        searchInput.focus();
      });
    }
    const resetBtn = $('.reset-filters');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        activeCat = 'All';
        if (searchInput) searchInput.value = '';
        filterBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(i === 0)));
        applyFilters();
      });
    }
  }

  // Photography lightbox
  const lightbox = $('dialog.lightbox');
  if (lightbox) {
    let list = [];
    let index = 0;
    const lbImg = lightbox.querySelector('img');
    const lbCap = lightbox.querySelector('.lb-caption');
    const lbCounter = lightbox.querySelector('.lb-counter');

    const show = n => {
      if (!list.length) return;
      index = (n + list.length) % list.length;
      const anchor = list[index];
      const thumb = anchor.querySelector('img');
      lbImg.style.opacity = '0.35';
      lbImg.src = anchor.href;
      lbImg.alt = thumb?.alt || '';
      lbCap.textContent = lbImg.alt;
      if (lbCounter) lbCounter.textContent = `${String(index + 1).padStart(2, '0')} / ${String(list.length).padStart(2, '0')}`;
      requestAnimationFrame(() => { lbImg.style.opacity = '1'; });
    };

    $$('.gallery-item a').forEach(a => {
      a.addEventListener('click', e => {
        e.preventDefault();
        list = $$('.gallery-item:not([hidden]) a');
        show(list.indexOf(a));
        lightbox.showModal();
      });
    });

    lightbox.addEventListener('click', e => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'close' || e.target === lightbox) lightbox.close();
      else if (act === 'prev') show(index - 1);
      else if (act === 'next') show(index + 1);
    });

    lightbox.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft') show(index - 1);
      else if (e.key === 'ArrowRight') show(index + 1);
    });
  }
})();
