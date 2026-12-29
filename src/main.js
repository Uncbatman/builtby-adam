import './tailwind.css';
import { inject } from '@vercel/analytics';

inject();

const root = document.documentElement;
const themeButton = document.querySelector('#theme-toggle');
const headline = document.querySelector('[data-particle-headline]');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const storageKey = 'built-by-adam-theme';

function readTheme() {
  try {
    return localStorage.getItem(storageKey) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

function applyTheme(theme) {
  root.dataset.theme = theme;
  if (themeButton) {
    const next = theme === 'dark' ? 'light' : 'dark';
    themeButton.setAttribute('aria-label', `Switch to ${next} theme`);
    themeButton.setAttribute('aria-pressed', String(theme === 'light'));
    themeButton.title = `Switch to ${next} theme`;
  }
  try {
    localStorage.setItem(storageKey, theme);
  } catch {
    // Theme changes still work when storage is disabled.
  }
}

applyTheme(readTheme());

if (navigator.connection?.saveData) document.querySelector('.bg-media video')?.remove();

const bgVideos = {
  dark: document.querySelector('.bg-media video.dark'),
  light: document.querySelector('.bg-media video.light'),
};
const lowData = Boolean(navigator.connection?.saveData) || reducedMotion.matches;

function syncVideos(theme) {
  if (lowData) return;
  Object.entries(bgVideos).forEach(([name, video]) => {
    if (!video) return;
    if (name !== theme) {
      video.pause();
      return;
    }
    if (!video.src) {
      video.src = video.dataset.src;
      video.load();
    }
    video.defaultPlaybackRate = 0.7;
    video.playbackRate = 0.7;
    video.play().then(() => video.classList.add('is-playing')).catch(() => {});
  });
}

syncVideos(root.dataset.theme);
const warmOther = () => {
  const other = root.dataset.theme === 'light' ? bgVideos.dark : bgVideos.light;
  if (other && !other.src && !lowData) {
    other.src = other.dataset.src;
    other.preload = 'auto';
    other.load();
  }
};
if ('requestIdleCallback' in window) requestIdleCallback(() => setTimeout(warmOther, 3000), { timeout: 8000 });
else setTimeout(warmOther, 4000);
new MutationObserver(() => syncVideos(root.dataset.theme)).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

function makeParticles() {
  if (!headline || reducedMotion.matches) {
    root.classList.remove('js-particles');
    return;
  }

  const spans = [...headline.querySelectorAll(':scope > span')];
  const canvas = document.createElement('canvas');
  canvas.className = 'particle-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  headline.append(canvas);
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) {
    canvas.remove();
    root.classList.remove('js-particles');
    return;
  }

  let particles = [];
  let startTime = null;
  let lastWidth = window.innerWidth;
  let colors = { accent: '#f06d0c', ink: '#fff' };
  let frame = 0;
  let finished = false;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  function buildParticles() {
    const bounds = headline.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    canvas.width = Math.ceil(bounds.width * dpr);
    canvas.height = Math.ceil(bounds.height * dpr);
    const mask = document.createElement('canvas');
    mask.width = canvas.width;
    mask.height = canvas.height;
    const maskCtx = mask.getContext('2d', { willReadFrequently: true });
    if (!maskCtx) return;

    maskCtx.scale(dpr, dpr);
    maskCtx.textBaseline = 'top';
    spans.forEach((span) => {
      const style = getComputedStyle(span);
      const rect = span.getBoundingClientRect();
      maskCtx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      if ('letterSpacing' in maskCtx) maskCtx.letterSpacing = style.letterSpacing;
      maskCtx.fillStyle = '#fff';
      maskCtx.fillText(span.textContent ?? '', rect.left - bounds.left, rect.top - bounds.top);
    });

    const image = maskCtx.getImageData(0, 0, mask.width, mask.height).data;
    const step = Math.max(2, Math.round(2 * dpr));
    const accent = getComputedStyle(root).getPropertyValue('--green').trim() || '#f06d0c';
    const ink = getComputedStyle(root).getPropertyValue('--ink').trim() || '#fff';
    const middle = bounds.width / 2;
    particles = [];
    for (let y = 0; y < mask.height; y += step) {
      for (let x = 0; x < mask.width; x += step) {
        if (image[(y * mask.width + x) * 4 + 3] < 80) continue;
        const px = x / dpr;
        const py = y / dpr;
        const seedA = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
        const seedB = Math.sin(x * 39.346 + y * 11.135) * 24634.6345;
        const ra = seedA - Math.floor(seedA);
        const rb = seedB - Math.floor(seedB);
        const angle = ra * Math.PI * 2;
        const spread = 40 + rb * 90;
        particles.push({
          x: px,
          y: py,
          dx: Math.cos(angle) * spread,
          dy: Math.sin(angle) * spread - 20,
          radius: 0.7 + rb * 0.7,
          delay: Math.min(0.4, (px / bounds.width) * 0.3 + ra * 0.1),
          accent: px > middle,
        });
      }
    }
    colors = { accent, ink };
    if (!particles.length) {
      root.classList.remove('js-particles');
      return;
    }
    canvas.style.opacity = '1';
    headline.classList.add('particle-ready');
    if (finished) {
      showText();
      return;
    }
    const started = startTime ?? (startTime = performance.now());
    const duration = 2200;
    paint(1, Math.min(1, (performance.now() - started) / duration));
    const animate = (now) => {
      const t = Math.min(1, (now - started) / duration);
      paint(1 - t, t);
      if (t < 1) frame = requestAnimationFrame(animate);
      else {
        finished = true;
        showText();
      }
    };
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(animate);
  }

  function showText() {
    // Fade the real text in while the particle layer fades out, so there is no pop.
    headline.classList.remove('particle-ready');
    canvas.style.opacity = '0';
    window.setTimeout(() => ctx.clearRect(0, 0, canvas.width, canvas.height), 450);
  }

  const easeOutCubic = (v) => 1 - (1 - v) ** 3;

  function paint(_unused, t) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
    [false, true].forEach((isAccent) => {
      ctx.fillStyle = isAccent ? colors.accent : colors.ink;
      ctx.beginPath();
      for (const p of particles) {
        if (p.accent !== isAccent) continue;
        const local = Math.min(1, Math.max(0, (t - p.delay) / (1 - 0.4)));
        const scatter = 1 - easeOutCubic(local);
        const r = p.radius;
        const cx = p.x + p.dx * scatter;
        const cy = p.y + p.dy * scatter;
        ctx.moveTo(cx + r, cy);
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
      }
      ctx.globalAlpha = 0.9;
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  document.fonts.ready.then(buildParticles);
  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    if (window.innerWidth === lastWidth) return;
    lastWidth = window.innerWidth;
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      cancelAnimationFrame(frame);
      buildParticles();
    }, 150);
  }, { passive: true });
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) {
      cancelAnimationFrame(frame);
      canvas.remove();
      headline.classList.remove('particle-ready');
    }
  });
}

makeParticles();
// Safety net: never leave the headline hidden if the particle layer could not start.
window.setTimeout(() => {
  if (!headline?.classList.contains('particle-ready')) root.classList.remove('js-particles');
}, 3500);

function inkPolygon(x, y, radius, phase) {
  const points = [];
  for (let i = 0; i < 96; i += 1) {
    const angle = (i / 96) * Math.PI * 2;
    const wave = 1
      + Math.sin(angle * 5 + phase * 1.7) * 0.07
      + Math.sin(angle * 11 - phase * 1.15) * 0.035
      + Math.sin(angle * 23 + phase * 0.8) * 0.015;
    const r = radius * wave;
    points.push(`${(x + Math.cos(angle) * r).toFixed(1)}px ${(y + Math.sin(angle) * r).toFixed(1)}px`);
  }
  return `polygon(${points.join(',')})`;
}

async function transitionTheme(event) {
  if (!themeButton || themeButton.disabled) return;
  const nextTheme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  if (reducedMotion.matches || typeof document.startViewTransition !== 'function') {
    applyTheme(nextTheme);
    return;
  }

  const rect = themeButton.getBoundingClientRect();
  const x = event.detail === 0 ? rect.left + rect.width / 2 : event.clientX;
  const y = event.detail === 0 ? rect.top + rect.height / 2 : event.clientY;
  const farthest = Math.max(
    Math.hypot(x, y),
    Math.hypot(window.innerWidth - x, y),
    Math.hypot(x, window.innerHeight - y),
    Math.hypot(window.innerWidth - x, window.innerHeight - y),
  ) * 1.1;

  themeButton.disabled = true;
  const transition = document.startViewTransition(() => applyTheme(nextTheme));
  try {
    await transition.ready;
    const frames = Array.from({ length: 28 }, (_, i) => {
      const t = i / 27;
      return { clipPath: inkPolygon(x, y, (1 - (1 - t) ** 3) * farthest, t * 7) };
    });
    await document.documentElement.animate(frames, {
      duration: 1100,
      easing: 'linear',
      fill: 'forwards',
      pseudoElement: '::view-transition-new(root)',
    }).finished;
  } catch {
    // The theme has already been applied by the transition callback.
  } finally {
    themeButton.disabled = false;
  }
}

themeButton?.addEventListener('click', (event) => void transitionTheme(event));
