import { setOffset, reset, getOffset, onChange } from '../core/time.js';

/**
 * The time scrubber. A thin, near-invisible slider that rewinds/advances the
 * central clock by ±12 h; the terminator, twilight and city lights follow live.
 * Shows a "teraz" reset only while time is offset.
 */
export class TimeSlider {
  constructor() {
    this.root = document.getElementById('tscrub');
    this.range = document.getElementById('tscrub-range');
    this.readout = document.getElementById('tscrub-readout');
    this.nowBtn = document.getElementById('tscrub-now');

    this.range.addEventListener('input', () => {
      setOffset(parseInt(this.range.value, 10) * 60000);
    });
    this.nowBtn.addEventListener('click', () => reset());

    onChange(() => this._sync());
    this._sync();
  }

  _sync() {
    const mins = Math.round(getOffset() / 60000);
    if (parseInt(this.range.value, 10) !== mins) this.range.value = String(mins);
    const live = mins === 0;
    this.nowBtn.hidden = live;
    this.readout.textContent = live ? '' : formatOffset(mins);
    this.root.classList.toggle('is-active', !live);
  }
}

function formatOffset(mins) {
  const sign = mins > 0 ? '+' : '−';
  const a = Math.abs(mins);
  const h = Math.floor(a / 60);
  const m = a % 60;
  const body = h > 0 ? `${h} h ${m} min` : `${m} min`;
  return `${sign}${body}`;
}
