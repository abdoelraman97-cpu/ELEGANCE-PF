/* ===== ÉLÉGANCE PARFUM ===== */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const desktop = window.matchMedia('(min-width: 821px)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const rupiah = (n) => 'Rp ' + n.toLocaleString('id-ID');

  /* ---------- Loader ---------- */
  const finishLoading = () => {
    $('#loader').classList.add('is-done');
    document.body.classList.add('is-loaded');
  };
  window.addEventListener('load', () => setTimeout(finishLoading, 600));
  setTimeout(finishLoading, 3500); // never block on a slow image

  /* ---------- Header & mobile menu ---------- */
  const header = $('#header');
  const burger = $('#burger');
  const menu = $('#menu');

  const setMenu = (open) => {
    menu.classList.toggle('is-open', open);
    header.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('no-scroll', open);
  };
  burger.addEventListener('click', () => setMenu(!menu.classList.contains('is-open')));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  desktop.addEventListener('change', (e) => { if (e.matches) setMenu(false); });

  /* ---------- Scroll: navbar, active link, hero parallax ---------- */
  const heroBg = $('#heroBg');
  const navLinks = $$('a', menu);
  const sections = navLinks.map((a) => $(a.getAttribute('href')));
  let ticking = false;

  const onScroll = () => {
    const y = window.scrollY;
    header.classList.toggle('is-scrolled', y > 40);

    const atBottom = y + window.innerHeight >= document.documentElement.scrollHeight - 5;
    let current = sections[0];
    // Compare by on-screen position, so menu order may differ from page order
    sections.forEach((s) => {
      const top = s.getBoundingClientRect().top;
      if (top <= window.innerHeight * 0.4 && top > current.getBoundingClientRect().top) current = s;
    });
    if (atBottom) current = $('#contact');
    navLinks.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === '#' + current.id));

    if (!reducedMotion && desktop.matches && y < window.innerHeight) {
      heroBg.style.transform = `translate3d(0, ${y * 0.12}px, 0)`;
    }
    ticking = false;
  };
  window.addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  onScroll();

  /* ---------- Scroll reveal & image parallax ---------- */
  const reveals = $$('.reveal');
  if (window.gsap && window.ScrollTrigger && !reducedMotion) {
    gsap.registerPlugin(ScrollTrigger);
    // GSAP takes over from the CSS transition
    reveals.forEach((el) => {
      el.classList.remove('reveal');
      el.style.transition = 'none'; // restored by clearProps
      gsap.from(el, {
        autoAlpha: 0, y: 50, duration: 1, ease: 'power3.out',
        delay: parseFloat(el.style.getPropertyValue('--delay')) || 0,
        clearProps: 'all',
        scrollTrigger: { trigger: el, start: 'top 90%', once: true }
      });
    });
    gsap.matchMedia().add('(min-width: 821px)', () => {
      $$('.parallax').forEach((img) => {
        gsap.fromTo(img, { yPercent: -5 }, {
          yPercent: 5, ease: 'none',
          scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true }
        });
      });
    });
    window.addEventListener('load', () => ScrollTrigger.refresh());
  } else if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.1 });
    reveals.forEach((el) => observer.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('is-visible'));
  }

  /* ---------- Cursor glow ---------- */
  if (finePointer && !reducedMotion) {
    const glow = $('#cursorGlow');
    let tx = 0, ty = 0, x = 0, y = 0, frame = null;
    const follow = () => {
      x += (tx - x) * 0.12;
      y += (ty - y) * 0.12;
      glow.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      frame = Math.abs(tx - x) + Math.abs(ty - y) > 0.5 ? requestAnimationFrame(follow) : null;
    };
    window.addEventListener('pointermove', (e) => {
      tx = e.clientX; ty = e.clientY;
      glow.classList.add('is-on');
      if (!frame) frame = requestAnimationFrame(follow);
    }, { passive: true });
    document.documentElement.addEventListener('mouseleave', () => glow.classList.remove('is-on'));
  }

  /* ---------- Product filters ---------- */
  const filters = $$('.filter');
  filters.forEach((btn) => btn.addEventListener('click', () => {
    filters.forEach((b) => {
      b.classList.toggle('is-active', b === btn);
      b.setAttribute('aria-pressed', String(b === btn));
    });
    $$('.card').forEach((card) => {
      card.hidden = btn.dataset.filter !== 'all' && card.dataset.family !== btn.dataset.filter;
      // A card revealed by filtering must be visible immediately
      if (!card.hidden) {
        card.classList.add('is-visible');
        if (window.gsap) { gsap.killTweensOf(card); gsap.set(card, { clearProps: 'opacity,visibility,transform,transition' }); }
      }
    });
    if (window.ScrollTrigger) ScrollTrigger.refresh();
  }));

  /* ---------- Cart (saved in localStorage) ---------- */
  const STORAGE_KEY = 'elegance_cart';
  // Catalogue comes from the HTML buttons, so prices are defined in one place
  const catalogue = Object.fromEntries($$('.add-to-cart').map((b) => [b.dataset.id, {
    name: b.dataset.name, price: Number(b.dataset.price), image: b.dataset.image
  }]));

  const loadCart = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
      // Keep only known products with sensible quantities
      return Object.fromEntries(Object.entries(saved).filter(
        ([id, qty]) => Object.hasOwn(catalogue, id) && Number.isInteger(qty) && qty > 0
      ));
    } catch {
      return {};
    }
  };
  let cart = loadCart(); // { productId: quantity }

  const els = {
    cart: $('#cart'), overlay: $('#overlay'), open: $('#cartOpen'), close: $('#cartClose'),
    items: $('#cartItems'), total: $('#cartTotal'), count: $('#cartCount'),
    checkout: $('#checkout'), note: $('#cartNote'), toast: $('#toast')
  };

  const saveCart = () => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(cart)); } catch { /* storage blocked */ }
  };

  const renderCart = () => {
    const entries = Object.entries(cart);
    els.items.innerHTML = entries.length ? entries.map(([id, qty]) => {
      const p = catalogue[id];
      return `
        <li class="item" data-id="${id}">
          <img src="${p.image}" alt="" width="72" height="90" loading="lazy">
          <div>
            <h3>${p.name}</h3>
            <p>${rupiah(p.price)}</p>
            <div class="qty">
              <button type="button" data-action="dec" aria-label="Decrease ${p.name} quantity">−</button>
              <span>${qty}</span>
              <button type="button" data-action="inc" aria-label="Increase ${p.name} quantity">+</button>
            </div>
          </div>
          <button type="button" class="item__remove" data-action="remove" aria-label="Remove ${p.name}">Remove</button>
        </li>`;
    }).join('') : '<li class="cart__empty">Your cart is empty.</li>';

    const count = entries.reduce((sum, [, q]) => sum + q, 0);
    els.count.textContent = count;
    els.open.setAttribute('aria-label', `Open cart, ${count} items`);
    els.total.textContent = rupiah(entries.reduce((sum, [id, q]) => sum + catalogue[id].price * q, 0));
    els.checkout.disabled = !count;
    els.note.textContent = '';
  };

  const background = [header, $('main'), $('.footer')];
  const setCart = (open) => {
    if (open) setMenu(false);
    els.cart.classList.toggle('is-open', open);
    els.cart.inert = !open;
    background.forEach((el) => { el.inert = open; });
    els.overlay.hidden = !open;
    els.open.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('no-scroll', open);
    // Wait one frame so the drawer is visible before it receives focus
    if (open) setTimeout(() => els.close.focus(), 50);
    else els.open.focus({ preventScroll: true });
  };

  let toastTimer;
  const showToast = (message) => {
    els.toast.textContent = message;
    els.toast.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove('is-show'), 2400);
  };

  $$('.add-to-cart').forEach((btn) => btn.addEventListener('click', () => {
    const { id, name } = btn.dataset;
    cart[id] = (cart[id] || 0) + 1;
    saveCart();
    renderCart();
    showToast(`${name} added to your cart`);
    els.open.classList.remove('bump');
    void els.open.offsetWidth; // restart animation
    els.open.classList.add('bump');
    btn.textContent = 'Added ✓';
    clearTimeout(btn.resetTimer);
    btn.resetTimer = setTimeout(() => { btn.textContent = 'Add to Cart'; }, 1400);
  }));

  els.items.addEventListener('click', (e) => {
    const button = e.target.closest('[data-action]');
    if (!button) return;
    const id = button.closest('.item').dataset.id;
    const { action } = button.dataset;
    if (action === 'inc') cart[id] += 1;
    if (action === 'dec') cart[id] -= 1;
    if (action === 'remove' || cart[id] <= 0) delete cart[id];
    saveCart();
    renderCart();
    // Keep keyboard focus inside the drawer after re-rendering
    ($(`.item[data-id="${id}"] [data-action="${action}"]`, els.items) || els.close).focus();
  });

  els.open.addEventListener('click', () => setCart(true));
  els.close.addEventListener('click', () => setCart(false));
  els.overlay.addEventListener('click', () => setCart(false));
  els.checkout.addEventListener('click', () => {
    // Connect your payment gateway or order endpoint here
    els.note.textContent = 'Demo store: online payment is not connected yet.';
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (els.cart.classList.contains('is-open')) setCart(false);
    else if (menu.classList.contains('is-open')) { setMenu(false); burger.focus(); }
  });
  // Sync between browser tabs
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) { cart = loadCart(); renderCart(); }
  });
  renderCart();

  /* ---------- Testimonial carousel ---------- */
  const slider = $('#slider');
  const track = $('#track');
  const slides = $$('.slide', track);
  const dotsWrap = $('#dots');
  let index = 0, autoplay, paused = false;

  const dots = slides.map((_, i) => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'dot';
    dot.setAttribute('aria-label', `Show testimonial ${i + 1}`);
    dot.addEventListener('click', () => goTo(i));
    dotsWrap.append(dot);
    return dot;
  });

  function goTo(i) {
    index = (i + slides.length) % slides.length;
    track.style.transform = `translateX(-${index * 100}%)`;
    slides.forEach((s, n) => {
      s.classList.toggle('is-active', n === index);
      s.setAttribute('aria-hidden', String(n !== index));
    });
    dots.forEach((d, n) => d.setAttribute('aria-current', String(n === index)));
    restart();
  }
  function restart() {
    clearInterval(autoplay);
    if (!paused && !reducedMotion) autoplay = setInterval(() => goTo(index + 1), 6000);
  }

  $('#prev').addEventListener('click', () => goTo(index - 1));
  $('#next').addEventListener('click', () => goTo(index + 1));
  slider.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') goTo(index - 1);
    if (e.key === 'ArrowRight') goTo(index + 1);
  });
  const testimonials = slider.closest('section');
  const setPaused = (value) => { paused = value; restart(); };
  testimonials.addEventListener('mouseenter', () => setPaused(true));
  testimonials.addEventListener('mouseleave', () => setPaused(false));
  testimonials.addEventListener('focusin', () => setPaused(true));
  testimonials.addEventListener('focusout', () => setPaused(false));

  let startX = null;
  slider.addEventListener('pointerdown', (e) => { startX = e.clientX; });
  slider.addEventListener('pointerup', (e) => {
    if (startX !== null && Math.abs(e.clientX - startX) > 50) goTo(index + (e.clientX < startX ? 1 : -1));
    startX = null;
  });
  slider.addEventListener('pointercancel', () => { startX = null; });
  goTo(0);

  /* ---------- Newsletter ---------- */
  const form = $('#newsletterForm');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = $('#email');
    const msg = $('#formMsg');
    const valid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(input.value.trim());
    input.setAttribute('aria-invalid', String(!valid));
    if (!valid) {
      msg.textContent = 'Please enter a valid email address.';
      input.focus();
      return;
    }
    // Connect your email service here
    msg.textContent = 'Thank you. This is a demo, so your email has not been sent anywhere yet.';
    form.reset();
  });

  $('#year').textContent = new Date().getFullYear();
})();
