import './tailwind.css';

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

function makeParticles() {
  if (!headline || reducedMotion.matches) return;

  const spans = [...headline.querySelectorAll(':scope > span')];
  const canvas = document.createElement('canvas');
  canvas.className = 'particle-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  headline.append(canvas);
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) {
    canvas.remove();
    return;
  }

  let particles = [];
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
    particles = [];
    for (let y = 0; y < mask.height; y += step) {
      for (let x = 0; x < mask.width; x += step) {
        if (image[(y * mask.width + x) * 4 + 3] < 80) continue;
        const angle = Math.atan2(y - mask.height / 2, x - mask.width / 2);
        const spread = 22 + ((x * 17 + y * 31) % 46);
        particles.push({
          x: x / dpr,
          y: y / dpr,
          dx: Math.cos(angle) * spread + Math.sin(x * 0.17) * 18,
          dy: Math.sin(angle) * spread + Math.cos(y * 0.13) * 18,
          radius: 0.8 + ((x + y) % 3) * 0.2,
        });
      }
    }
    if (!particles.length) return;
    headline.classList.add('particle-ready');
    paint(0);
    if (!finished) {
      const started = performance.now();
      const duration = 1750;
      const animate = (now) => {
        const t = Math.min(1, (now - started) / duration);
        const scatter = Math.sin(Math.PI * t) ** 1.15;
        paint(scatter);
        if (t < 1) frame = requestAnimationFrame(animate);
        else {
          finished = true;
          headline.classList.remove('particle-ready');
          ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
      };
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(animate);
    } else {
      headline.classList.remove('particle-ready');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  function paint(scatter) {
    const bounds = headline.getBoundingClientRect();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.scale(dpr, dpr);
    particles.forEach((particle) => {
      const middle = bounds.width / 2;
      const isAdam = particle.x > middle;
      const accent = getComputedStyle(root).getPropertyValue('--green').trim() || '#f06d0c';
      ctx.fillStyle = isAdam ? accent : getComputedStyle(root).getPropertyValue('--ink').trim();
      ctx.globalAlpha = 0.76 + (1 - scatter) * 0.24;
      ctx.beginPath();
      ctx.arc(particle.x + particle.dx * scatter, particle.y + particle.dy * scatter, particle.radius, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  document.fonts.ready.then(buildParticles);
  window.addEventListener('resize', () => {
    cancelAnimationFrame(frame);
    finished = true;
    buildParticles();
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
