// ── SLIDES ──
// Each section is a slide, addressed by its #hash so links and the back button work.
const slides   = [...document.querySelectorAll('.slide')];
const menu     = document.getElementById('menu');
const menuBtn  = document.getElementById('menu-btn');
const prev     = document.getElementById('prev');
const next     = document.getElementById('next');
const counter  = document.getElementById('counter');
const progress = document.getElementById('progress');
let current = 0;

function closeMenu() {
  menu.classList.remove('open');
  menuBtn.setAttribute('aria-expanded', 'false');
}

function setStep(link, slide) {
  if (slide) {
    link.href = '#' + slide.id;
    link.removeAttribute('aria-disabled');
    link.removeAttribute('tabindex');
  } else {
    link.setAttribute('aria-disabled', 'true');
    link.tabIndex = -1;
  }
}

function showSlide(moveFocus) {
  const target = location.hash && document.getElementById(location.hash.slice(1));
  const slide = (target && target.closest('.slide')) || slides[0];
  const step = slides.indexOf(slide) - current;
  current += step;

  // Come in from the side you're heading towards
  if (step) {
    document.body.style.setProperty('--from-x', step > 0 ? '70px' : '-70px');
    document.body.style.setProperty('--from-y', '0px');
  }

  slides.forEach(s => s.classList.toggle('active', s === slide));
  menu.querySelectorAll('a').forEach(a => {
    if (a.hash === '#' + slide.id) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  });

  setStep(prev, slides[current - 1]);
  setStep(next, slides[current + 1]);
  counter.textContent = `${current + 1} / ${slides.length}`;
  menuBtn.textContent = slide.dataset.label + ' ▴';
  progress.style.width = `${(current + 1) / slides.length * 100}%`;
  closeMenu();

  if (target && target.tagName === 'DETAILS') target.open = true;
  window.scrollTo(0, 0);
  if (moveFocus) {
    const heading = slide.querySelector('h1, h2');
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }
}

function go(step) {
  const slide = slides[current + step];
  if (slide) location.hash = slide.id;
}

window.addEventListener('hashchange', () => showSlide(true));
showSlide(false);

menuBtn.addEventListener('click', () => {
  const open = menu.classList.toggle('open');
  menuBtn.setAttribute('aria-expanded', open);
});
menu.addEventListener('click', closeMenu);
document.addEventListener('click', e => {
  if (!e.target.closest('.dock')) closeMenu();
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeMenu();
  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  if (e.key === 'ArrowRight') go(1);
  if (e.key === 'ArrowLeft') go(-1);
});

// ── SWIPING ──
// Touch: the slide follows the finger, then changes or springs back on release.
const deck = document.getElementById('deck');
let touch = null;

const zoomedIn = () => window.visualViewport && window.visualViewport.scale > 1.05;

function releaseSlide(slide) {
  slide.style.transition = 'transform 0.25s ease';
  slide.style.transform = '';
  setTimeout(() => { slide.style.transition = ''; }, 250);
}

deck.addEventListener('touchstart', e => {
  if (touch && touch.swiping) releaseSlide(touch.slide);
  touch = null;
  const t = e.touches[0];
  // Leave pinching, panning around a zoomed image and the browser's own edge swipe alone
  if (e.touches.length > 1 || zoomedIn() || t.clientX < 24 || t.clientX > innerWidth - 24) return;
  touch = { x: t.clientX, y: t.clientY, time: e.timeStamp, slide: slides[current], swiping: false };
}, { passive: true });

deck.addEventListener('touchmove', e => {
  if (!touch) return;
  const dx = e.touches[0].clientX - touch.x;
  const dy = e.touches[0].clientY - touch.y;
  if (!touch.swiping) {
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
    if (Math.abs(dx) <= Math.abs(dy)) { touch = null; return; } // scrolling up or down
    touch.swiping = true;
  }
  if (e.cancelable) e.preventDefault();
  const hasNext = slides[current + (dx < 0 ? 1 : -1)];
  touch.slide.style.transform = `translateX(${dx * (hasNext ? 0.8 : 0.15)}px)`;
}, { passive: false });

deck.addEventListener('touchend', e => {
  if (!touch || !touch.swiping) { touch = null; return; }
  const dx = e.changedTouches[0].clientX - touch.x;
  const speed = Math.abs(dx) / (e.timeStamp - touch.time); // px per ms
  const step = dx < 0 ? 1 : -1;
  if (slides[current + step] && (Math.abs(dx) > 80 || (Math.abs(dx) > 30 && speed > 0.4))) {
    const slide = touch.slide;
    go(step);
    window.addEventListener('hashchange', () => { slide.style.transform = ''; }, { once: true });
  } else {
    releaseSlide(touch.slide);
  }
  touch = null;
});

deck.addEventListener('touchcancel', () => {
  if (touch && touch.swiping) releaseSlide(touch.slide);
  touch = null;
});

// Trackpad: one two-finger sideways swipe moves one slide. The glide that follows a
// swipe is ignored until it stops.
let wheelSum = 0, wheelDone = false, wheelTimer;
window.addEventListener('wheel', e => {
  if (e.ctrlKey || zoomedIn()) return; // pinch zoom
  const sideways = Math.abs(e.deltaX) > Math.abs(e.deltaY);
  if (!sideways && !wheelDone) { wheelSum = 0; return; }
  if (sideways) e.preventDefault(); // otherwise the browser goes back a page
  clearTimeout(wheelTimer);
  wheelTimer = setTimeout(() => { wheelSum = 0; wheelDone = false; }, 120);
  if (wheelDone) return;
  wheelSum += e.deltaX;
  if (Math.abs(wheelSum) > 60) {
    wheelDone = true;
    go(wheelSum > 0 ? 1 : -1);
  }
}, { passive: false });

// ── WELCOME VIDEO ──
// Plays silently on a loop while the welcome slide is showing, unless the visitor
// pauses it or their device asks for reduced motion.
const clip    = document.getElementById('clip');
const clipBtn = document.getElementById('clip-btn');
let clipWanted = !matchMedia('(prefers-reduced-motion: reduce)').matches;

function updateClip() {
  if (clipWanted && slides[current].contains(clip)) clip.play().catch(() => {}); // e.g. low power mode
  else clip.pause();
}
clip.addEventListener('play',  () => { clipBtn.textContent = 'Pause'; });
clip.addEventListener('pause', () => { clipBtn.textContent = 'Play'; });
clipBtn.addEventListener('click', () => {
  clipWanted = clip.paused;
  updateClip();
});
window.addEventListener('hashchange', updateClip);
clipBtn.textContent = clip.paused ? 'Play' : 'Pause';
clipBtn.hidden = false;
updateClip();

// ── TABS ──
document.querySelectorAll('[data-tabs]').forEach(group => {
  const buttons = [...group.querySelectorAll('[data-tab]')];
  const select = id => {
    buttons.forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === id));
    group.querySelectorAll('.panel').forEach(p => p.classList.toggle('on', p.dataset.panel === id));
  };
  buttons.forEach(b => b.addEventListener('click', () => select(b.dataset.tab)));
  select(buttons[0].dataset.tab);
});

// ── NEXT CLASS ──
// Reads assets/schedule.txt (pasted from the Google Doc) for the line on the welcome slide.
// If nothing is coming up, or the file can't be read, the line stays hidden.
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DAYS   = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DATE_LINE = /^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(\s.+)?$/i; // may carry a title: 'Nov 21 End of Year Party'
const TIME_LINE = /^(\d{1,2}(?::\d\d)?(?:\s*[ap]m)?(?:\s*[-–]\s*\d{1,2}(?::\d\d)?)?\s*[ap]m)\s*(?:[-–]\s*(.+))?$/i;
const DAY_MS = 24 * 60 * 60 * 1000;

function parseSchedule(text) {
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const title = lines[0].match(/^([a-z]+)\s+(\d{4})/i);
  if (!title) return [];
  const titleMonth = MONTHS.indexOf(title[1].slice(0, 3).toLowerCase());

  const dates = [];
  let inTable = false, day = null;

  lines.slice(1).forEach(line => {
    if (/^week$/i.test(line)) { inTable = true; return; }
    if (!inTable) return; // notes above the table

    const date = line.match(DATE_LINE);
    if (date) {
      const month = MONTHS.indexOf(date[1].toLowerCase());
      // A December schedule can run into January, and a January one can start in December
      const gap = month - titleMonth;
      const year = Number(title[2]) + (gap < -6 ? 1 : gap > 6 ? -1 : 0);
      day = { time: Date.UTC(year, month, Number(date[2])), label: `${date[1]} ${date[2]}`, slots: [] };
      dates.push(day);
      return;
    }
    if (!day || /^\d$/.test(line)) return; // column headings, week numbers

    const slot = line.match(TIME_LINE);
    if (slot) day.slots.push({ time: slot[1], items: slot[2] ? [slot[2]] : [] });
    else if (day.slots.length) day.slots[day.slots.length - 1].items.push(line);
  });

  return dates;
}

// Class names only: no socials, venues or teachers
const classNames = slot => slot.items
  .filter(i => !/^(@|with |\(|dj )|latin social|no class/i.test(i))
  .map(i => i.replace(/\s+(w\/|with\s).*$/i, ''));

fetch('assets/schedule.txt', { cache: 'no-cache' })
  .then(r => r.ok ? r.text() : Promise.reject(r.status))
  .then(text => {
    // "Today" in Kuala Lumpur (UTC+8), wherever the visitor is
    const today = Math.floor((Date.now() + 8 * 60 * 60 * 1000) / DAY_MS) * DAY_MS;
    const upcoming = parseSchedule(text)
      .filter(d => d.time >= today && d.slots.some(s => classNames(s).length))
      .sort((a, b) => a.time - b.time)[0];
    if (!upcoming) return;

    const heading = document.createElement('strong');
    heading.textContent = `Next class: ${DAYS[new Date(upcoming.time).getUTCDay()]}, ${upcoming.label}`;
    const classes = upcoming.slots
      .filter(s => classNames(s).length)
      .map(s => `${s.time} ${classNames(s).join(' & ')}`);
    const box = document.getElementById('next-class');
    box.append(heading, classes.join(', '));
    box.hidden = false;
  })
  .catch(err => console.warn('Could not read schedule.txt:', err));
