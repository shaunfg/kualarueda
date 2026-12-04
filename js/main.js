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
  current = slides.indexOf(slide);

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

// Swipe left / right on touch screens
let touch = null;
const deck = document.getElementById('deck');
deck.addEventListener('touchstart', e => {
  touch = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
}, { passive: true });
deck.addEventListener('touchend', e => {
  if (!touch) return;
  const dx = e.changedTouches[0].clientX - touch.x;
  const dy = e.changedTouches[0].clientY - touch.y;
  if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 2) go(dx < 0 ? 1 : -1);
  touch = null;
}, { passive: true });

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
