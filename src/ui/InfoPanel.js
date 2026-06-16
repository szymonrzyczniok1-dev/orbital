import tzlookup from 'tz-lookup';
import { now, onChange } from '../core/time.js';
import { sunInfo } from '../core/solar.js';

/**
 * The location info panel. Resolves a timezone from the coordinates and shows the
 * live local time, date, sun events and a pin button. Reads the central
 * simulated clock so the time-scrubber rewinds the readouts too.
 */
export class InfoPanel {
  constructor({ onPin } = {}) {
    this.el = document.getElementById('panel');
    this.country = document.getElementById('panel-country');
    this.region = document.getElementById('panel-region');
    this.clock = document.getElementById('panel-clock');
    this.date = document.getElementById('panel-date');
    this.tzEl = document.getElementById('panel-tz');
    this.coords = document.getElementById('panel-coords');
    this.sunRise = document.getElementById('sun-rise');
    this.sunSet = document.getElementById('sun-set');
    this.sunGolden = document.getElementById('sun-golden');
    this.sunRemain = document.getElementById('sun-remain');
    this.sunRemainLabel = document.getElementById('sun-remain-label');
    this.pinBtn = document.getElementById('panel-pin');

    this.timer = null;
    this.loc = null;
    this.onPin = onPin;

    document.getElementById('panel-close').addEventListener('click', () => this.close());
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.close();
    });

    this.pinBtn.addEventListener('click', () => {
      if (this.loc && this.onPin) {
        this.onPin({ ...this.loc });
        this.pinBtn.classList.add('is-pinned');
        this.pinBtn.textContent = 'Przypięto';
      }
    });

    // Re-render immediately when the scrubber moves time.
    onChange(() => {
      if (this.el.classList.contains('is-open')) this._render();
    });
  }

  open({ name, region, lat, lon }) {
    let tz;
    try {
      tz = tzlookup(lat, lon);
    } catch {
      tz = 'UTC';
    }
    this.loc = { name, region, lat, lon, tz };

    this.country.textContent = name;
    this.region.textContent = region || 'Czas lokalny';
    this.coords.textContent = formatCoords(lat, lon);

    this.pinBtn.classList.remove('is-pinned');
    this.pinBtn.textContent = 'Przypnij lokalizację';

    this._render();
    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(() => this._render(), 1000);

    this.el.classList.add('is-open');
    this.el.setAttribute('aria-hidden', 'false');
  }

  close() {
    this.el.classList.remove('is-open');
    this.el.setAttribute('aria-hidden', 'true');
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  _render() {
    if (!this.loc) return;
    const t = now();
    const { tz, lat, lon } = this.loc;

    this.clock.textContent = new Intl.DateTimeFormat('pl-PL', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(t);

    const dateStr = new Intl.DateTimeFormat('pl-PL', {
      timeZone: tz,
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).format(t);
    this.date.textContent = dateStr.charAt(0).toUpperCase() + dateStr.slice(1);

    const offset = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      timeZoneName: 'shortOffset',
    })
      .formatToParts(t)
      .find((p) => p.type === 'timeZoneName')?.value;
    this.tzEl.textContent = offset ? `${tz.replace(/_/g, ' ')} · ${offset}` : tz.replace(/_/g, ' ');

    const s = sunInfo(t, lat, lon, tz);
    this.sunRise.textContent = s.rise;
    this.sunSet.textContent = s.set;
    this.sunGolden.textContent = s.golden;
    this.sunRemainLabel.textContent = s.remainLabel;
    this.sunRemain.textContent = s.remain;
  }
}

function formatCoords(lat, lon) {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(2)}° ${ns}, ${Math.abs(lon).toFixed(2)}° ${ew}`;
}
