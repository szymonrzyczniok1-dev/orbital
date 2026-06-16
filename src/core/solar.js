import SunCalc from 'suncalc';
import { DateTime } from 'luxon';

/**
 * Sunrise / sunset / golden hour and remaining day/night for a location and
 * instant, formatted in that location's timezone. Pure SunCalc + Luxon — no
 * hand-rolled astronomy. Degrades gracefully in polar day/night (no events).
 */
export function sunInfo(date, lat, lon, tz) {
  const times = SunCalc.getTimes(date, lat, lon);
  const pos = SunCalc.getPosition(date, lat, lon);
  const isDay = pos.altitude > 0;

  const fmt = (d) =>
    d && !isNaN(d) ? DateTime.fromJSDate(d, { zone: tz }).toFormat('HH:mm') : null;

  // Evening golden hour: goldenHour (start) → sunset.
  let golden = null;
  if (isValid(times.goldenHour) && isValid(times.sunset)) {
    const mins = Math.round((times.sunset - times.goldenHour) / 60000);
    golden = `${fmt(times.goldenHour)}–${fmt(times.sunset)} · ${mins} min`;
  } else if (isValid(times.sunrise) && isValid(times.goldenHourEnd)) {
    const mins = Math.round((times.goldenHourEnd - times.sunrise) / 60000);
    golden = `${fmt(times.sunrise)}–${fmt(times.goldenHourEnd)} · ${mins} min`;
  }

  let remainLabel;
  let remain;
  if (isDay) {
    remainLabel = 'Do zachodu';
    remain = isValid(times.sunset) ? human(times.sunset - date) : '—';
  } else {
    remainLabel = 'Do wschodu';
    let next = times.sunrise;
    if (!isValid(next) || next <= date) {
      const tomorrow = SunCalc.getTimes(new Date(date.getTime() + 86400000), lat, lon);
      next = tomorrow.sunrise;
    }
    remain = isValid(next) ? human(next - date) : '—';
  }

  return {
    rise: fmt(times.sunrise) ?? '—',
    set: fmt(times.sunset) ?? '—',
    golden: golden ?? '—',
    remainLabel,
    remain,
  };
}

function isValid(d) {
  return d && !isNaN(d.getTime ? d.getTime() : d);
}

function human(ms) {
  const min = Math.max(0, Math.round(ms / 60000));
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
}
