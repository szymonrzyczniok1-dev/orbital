import { loadCities, searchCities } from '../utils/cities.js';

/**
 * Discrete search overlay. Hidden until opened (magnifier button or "/"). Matches
 * countries (in-memory) and cities (lazy offline index). Selecting a result flies
 * the globe there and opens the info panel.
 */
export class Search {
  constructor({ countries, featured, iso2ToName, onSelect, onOpenChange }) {
    this.countries = countries; // [{ name, lat, lon }]
    this.featured = featured || []; // major cities with Polish names
    this.iso2ToName = iso2ToName;
    this.onSelect = onSelect;
    this.onOpenChange = onOpenChange;

    this.el = document.getElementById('search');
    this.input = document.getElementById('search-input');
    this.results = document.getElementById('search-results');
    this.cities = null;
    this.items = [];
    this.active = -1;

    this.input.addEventListener('input', () => this._update());
    this.input.addEventListener('keydown', (e) => this._onKey(e));
    // Close when clicking outside the field.
    document.addEventListener('pointerdown', (e) => {
      if (this.isOpen() && !this.el.contains(e.target) && !e.target.closest('#btn-search')) {
        this.close();
      }
    });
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
    this.input.value = '';
    this._render([]);
    requestAnimationFrame(() => this.input.focus());
    loadCities().then((c) => {
      this.cities = c;
      if (this.isOpen() && this.input.value) this._update();
    });
    this.onOpenChange?.(true);
  }

  close() {
    this.el.classList.remove('is-open');
    this.el.setAttribute('aria-hidden', 'true');
    this.el.classList.remove('has-results');
    this.input.blur();
    this.onOpenChange?.(false);
  }

  _update() {
    const q = this.input.value.trim();
    if (q.length < 2) {
      this._render([]);
      return;
    }
    const ql = q.toLowerCase();

    // Countries (Polish names) and curated major cities (Polish names) first,
    // then the broad offline GeoNames index (mostly local/English names).
    const countryHits = this.countries
      .filter((c) => c.name.toLowerCase().startsWith(ql))
      .slice(0, 3)
      .map((c) => ({ name: c.name, secondary: 'Kraj', lat: c.lat, lon: c.lon }));

    const featuredHits = this.featured
      .filter((c) => c.name.toLowerCase().startsWith(ql))
      .slice(0, 3)
      .map((c) => ({ name: c.name, secondary: 'Miasto', lat: c.lat, lon: c.lon }));

    const cityHits = this.cities
      ? searchCities(this.cities, q, 7).map((c) => ({
          name: c[0],
          secondary: this.iso2ToName(c[1]),
          lat: c[2],
          lon: c[3],
        }))
      : [];

    // Merge and de-duplicate by display name, capped at 7.
    const seen = new Set();
    const merged = [];
    for (const it of [...countryHits, ...featuredHits, ...cityHits]) {
      const key = it.name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(it);
      if (merged.length >= 7) break;
    }
    this._render(merged);
  }

  _render(items) {
    this.items = items;
    this.active = items.length ? 0 : -1;
    this.results.innerHTML = '';
    this.el.classList.toggle('has-results', items.length > 0);

    items.forEach((it, i) => {
      const li = document.createElement('li');
      li.className = 'search__item' + (i === this.active ? ' is-active' : '');
      const name = document.createElement('span');
      name.className = 'search__name';
      name.textContent = it.name;
      const meta = document.createElement('span');
      meta.className = 'search__meta';
      meta.textContent = it.secondary || '';
      li.append(name, meta);
      li.addEventListener('pointerenter', () => this._setActive(i));
      li.addEventListener('click', () => this._choose(i));
      this.results.appendChild(li);
    });
  }

  _setActive(i) {
    this.active = i;
    [...this.results.children].forEach((li, idx) =>
      li.classList.toggle('is-active', idx === i)
    );
  }

  _onKey(e) {
    if (e.key === 'Escape') {
      this.close();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (this.items.length) this._setActive((this.active + 1) % this.items.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (this.items.length)
        this._setActive((this.active - 1 + this.items.length) % this.items.length);
    } else if (e.key === 'Enter') {
      if (this.active >= 0) this._choose(this.active);
    }
  }

  _choose(i) {
    const it = this.items[i];
    if (!it) return;
    this.close();
    this.onSelect(it);
  }
}
