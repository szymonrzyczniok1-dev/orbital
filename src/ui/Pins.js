import tzlookup from 'tz-lookup';
import { DateTime } from 'luxon';
import { now, onChange } from '../core/time.js';

/**
 * Pinned locations: a slide-out list of live clocks, plus a meeting planner that
 * highlights the hours that are "reasonable" (08–20 local) for every pinned zone
 * at once. Times follow the central simulated clock.
 */
const DAY_MIN = 1440;
const WORK_START = 8 * 60;
const WORK_LEN = 12 * 60; // 08:00–20:00
const SAMPLES = 96; // 15-minute resolution

export class Pins {
  constructor({ onFly } = {}) {
    this.onFly = onFly;
    this.el = document.getElementById('pins');
    this.list = document.getElementById('pins-list');
    this.empty = document.getElementById('pins-empty');
    this.planBtn = document.getElementById('pins-plan');
    this.planner = document.getElementById('planner');
    this.plannerRows = document.getElementById('planner-rows');
    this.plannerResult = document.getElementById('planner-result');

    this.pins = [];
    this.planning = false;

    this.planBtn.addEventListener('click', () => this._togglePlanner());

    setInterval(() => this._tick(), 1000);
    onChange(() => this._tick());
    this._render();
  }

  isOpen() {
    return this.el.classList.contains('is-open');
  }
  toggle() {
    this.isOpen() ? this.close() : this.open();
  }
  open() {
    this.el.classList.add('is-open');
    this.el.setAttribute('aria-hidden', 'false');
  }
  close() {
    this.el.classList.remove('is-open');
    this.el.setAttribute('aria-hidden', 'true');
  }

  add(loc) {
    const id = `${loc.lat.toFixed(3)},${loc.lon.toFixed(3)}`;
    if (this.pins.some((p) => p.id === id)) {
      this.open();
      return;
    }
    let tz;
    try {
      tz = tzlookup(loc.lat, loc.lon);
    } catch {
      tz = 'UTC';
    }
    this.pins.push({ id, name: loc.name, lat: loc.lat, lon: loc.lon, tz });
    this._render();
    this.open();
  }

  remove(id) {
    this.pins = this.pins.filter((p) => p.id !== id);
    this._render();
  }

  _render() {
    this.list.innerHTML = '';
    this.empty.classList.toggle('is-hidden', this.pins.length > 0);
    this.planBtn.style.visibility = this.pins.length >= 2 ? 'visible' : 'hidden';

    for (const p of this.pins) {
      const li = document.createElement('li');
      li.className = 'pin';

      const info = document.createElement('div');
      info.className = 'pin__info';
      const name = document.createElement('span');
      name.className = 'pin__name';
      name.textContent = p.name;
      name.addEventListener('click', () => this.onFly?.(p));
      const tz = document.createElement('span');
      tz.className = 'pin__tz';
      tz.textContent = p.tz.replace(/_/g, ' ');
      info.append(name, tz);

      const right = document.createElement('div');
      right.className = 'pin__right';
      const clock = document.createElement('span');
      clock.className = 'pin__clock';
      p._clockEl = clock;
      const remove = document.createElement('button');
      remove.className = 'pin__remove';
      remove.textContent = '×';
      remove.setAttribute('aria-label', 'Usuń');
      remove.addEventListener('click', () => this.remove(p.id));
      right.append(clock, remove);

      li.append(info, right);
      this.list.appendChild(li);
    }

    if (this.planning && this.pins.length < 2) this._togglePlanner(false);
    this._tick();
    if (this.planning) this._renderPlanner();
  }

  _tick() {
    const t = now();
    for (const p of this.pins) {
      if (!p._clockEl) continue;
      p._clockEl.textContent = new Intl.DateTimeFormat('pl-PL', {
        timeZone: p.tz,
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(t);
    }
  }

  _togglePlanner(force) {
    this.planning = force === undefined ? !this.planning : force;
    this.planner.hidden = !this.planning || this.pins.length < 2;
    this.planBtn.setAttribute('aria-pressed', String(this.planning));
    if (this.planning) this._renderPlanner();
  }

  _renderPlanner() {
    const t = now();
    // Each zone's reasonable window expressed on the UTC axis.
    const starts = this.pins.map((p) => {
      const off = DateTime.fromJSDate(t, { zone: p.tz }).offset; // minutes east of UTC
      return ((WORK_START - off) % DAY_MIN + DAY_MIN) % DAY_MIN;
    });

    this.plannerRows.innerHTML = '';
    this.pins.forEach((p, i) => {
      const row = document.createElement('div');
      row.className = 'plan-row';
      const name = document.createElement('span');
      name.className = 'plan-row__name';
      name.textContent = p.name;
      const bar = document.createElement('div');
      bar.className = 'plan-row__bar';
      for (const span of windowSpans(starts[i], WORK_LEN)) {
        const s = document.createElement('span');
        s.className = 'plan-row__ok';
        s.style.left = span.left + '%';
        s.style.width = span.width + '%';
        bar.appendChild(s);
      }
      row.append(name, bar);
      this.plannerRows.appendChild(row);
    });

    // Overlap: sample the day, keep slots reasonable for everyone.
    const bool = new Array(SAMPLES);
    for (let s = 0; s < SAMPLES; s++) {
      const utcMin = (s * DAY_MIN) / SAMPLES;
      bool[s] = starts.every((st) => inWindow(utcMin, st));
    }
    const runs = circularRuns(bool);

    // Overlap bar.
    const overlap = document.createElement('div');
    overlap.className = 'planner__overlap';
    for (const r of runs) {
      for (const span of runSpans(r, SAMPLES)) {
        const s = document.createElement('span');
        s.style.left = span.left + '%';
        s.style.width = span.width + '%';
        overlap.appendChild(s);
      }
    }
    this.plannerRows.appendChild(overlap);

    if (!runs.length) {
      this.plannerResult.textContent = 'Brak wspólnych rozsądnych godzin.';
    } else {
      const best = runs.reduce((a, b) => (b.len > a.len ? b : a));
      const startMin = (best.start * DAY_MIN) / SAMPLES;
      const endMin = ((best.start + best.len) * DAY_MIN) / SAMPLES;
      this.plannerResult.textContent = `Wspólnie: ${hhmm(startMin)}–${hhmm(endMin % DAY_MIN)} UTC`;
    }
  }
}

function inWindow(utcMin, start) {
  const d = ((utcMin - start) % DAY_MIN + DAY_MIN) % DAY_MIN;
  return d < WORK_LEN;
}

/** A [start, start+len) window on the 1440-min axis as 1–2 percentage spans. */
function windowSpans(start, len) {
  const spans = [];
  const end = start + len;
  if (end <= DAY_MIN) {
    spans.push({ left: (start / DAY_MIN) * 100, width: (len / DAY_MIN) * 100 });
  } else {
    spans.push({ left: (start / DAY_MIN) * 100, width: ((DAY_MIN - start) / DAY_MIN) * 100 });
    spans.push({ left: 0, width: ((end - DAY_MIN) / DAY_MIN) * 100 });
  }
  return spans;
}

/** A run {start,len} in sample units → 1–2 percentage spans (handles wrap). */
function runSpans(run, n) {
  const spans = [];
  const end = run.start + run.len;
  if (end <= n) {
    spans.push({ left: (run.start / n) * 100, width: (run.len / n) * 100 });
  } else {
    spans.push({ left: (run.start / n) * 100, width: ((n - run.start) / n) * 100 });
    spans.push({ left: 0, width: ((end - n) / n) * 100 });
  }
  return spans;
}

function circularRuns(bool) {
  const n = bool.length;
  if (bool.every((b) => b)) return [{ start: 0, len: n }];
  if (bool.every((b) => !b)) return [];
  let s = 0;
  while (bool[s]) s++; // a false index → runs won't wrap mid-array
  const runs = [];
  let cur = null;
  for (let k = 0; k < n; k++) {
    const idx = (s + k) % n;
    if (bool[idx]) {
      if (!cur) cur = { start: idx, len: 0 };
      cur.len++;
    } else if (cur) {
      runs.push(cur);
      cur = null;
    }
  }
  if (cur) runs.push(cur);
  return runs;
}

function hhmm(min) {
  const h = Math.floor(min / 60) % 24;
  const m = Math.round(min % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
