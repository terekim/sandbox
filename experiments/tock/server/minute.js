// A toy's key is a wall clock minute plus how far that clock is from UTC: 202612221111w0800 is 11:11 on
// Dec 22, 2026 on a clock 8 hours behind. Every real clock offset gets its own 11:11.
const OFFSETS = new Set(['w1200', 'w1100', 'w1000', 'w0930', 'w0900', 'w0800', 'w0700', 'w0600', 'w0500', 'w0400', 'w0330', 'w0300', 'w0230', 'w0200', 'w0100',
  'e0000', 'e0100', 'e0200', 'e0300', 'e0330', 'e0400', 'e0430', 'e0500', 'e0530', 'e0545', 'e0600', 'e0630', 'e0700', 'e0800', 'e0845', 'e0900', 'e0930', 'e1000',
  'e1030', 'e1100', 'e1200', 'e1245', 'e1300', 'e1345', 'e1400']);
export const LATE = 3000;   // a tap in the last second may land a little after the minute

export function minuteOf(key) {     // when that minute started, or null if there is no such minute
  const m = /^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)([ew]\d{4})$/.exec(key || '');
  if (!m || !OFFSETS.has(m[6])) return null;
  const wall = Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5]);
  if (new Date(wall).toISOString().replace(/\D/g, '').slice(0, 12) !== key.slice(0, 12)) return null;
  const off = (+m[6].slice(1, 3) * 60 + +m[6].slice(3)) * (m[6][0] === 'e' ? 1 : -1);
  return wall - off * 60000;
}
export const isOpen = (start, t) => t >= start && t < start + 60000 + LATE;
