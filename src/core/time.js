/**
 * Central simulated clock. Everything time-dependent (terminator, twilight, city
 * lights, every clock readout) reads `now()` instead of `new Date()`, so the
 * time-scrubber can rewind/advance the whole scene by setting a single offset.
 */
let offsetMs = 0;
const listeners = new Set();

/** Current simulated time. */
export function now() {
  return new Date(Date.now() + offsetMs);
}

export function getOffset() {
  return offsetMs;
}

/** Set the offset from real time, in milliseconds. */
export function setOffset(ms) {
  offsetMs = ms;
  emit();
}

/** Back to real "now". */
export function reset() {
  offsetMs = 0;
  emit();
}

/** True when we're within a second of real time. */
export function isLive() {
  return Math.abs(offsetMs) < 1000;
}

/** Subscribe to offset changes (e.g. to re-render clocks immediately). */
export function onChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit() {
  for (const fn of listeners) fn();
}
