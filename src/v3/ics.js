/** v3 · Bosque: an .ics calendar file made in the browser for a featured event. */

/** The UTC instant of a wall-clock time in a time zone ("2026-11-09", "08:30", "Europe/Madrid"). */
export function zonedToUtc(date, time, timeZone) {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).formatToParts(new Date(guess));
    const get = (type) => Number(parts.find((p) => p.type === type).value);
    const shown = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'));
    return new Date(guess - (shown - guess));
  } catch {
    return new Date(guess);
  }
}

const stamp = (date) => date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
const text = (value) => String(value).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** RFC 5545: lines of at most 75 octets, continued with a leading space. */
function fold(line) {
  const encoder = new TextEncoder();
  const out = [];
  let current = '';
  let bytes = 0;
  for (const ch of line) {
    const size = encoder.encode(ch).length;
    if (bytes + size > (out.length ? 74 : 75)) {
      out.push(current);
      current = '';
      bytes = 0;
    }
    current += ch;
    bytes += size;
  }
  out.push(current);
  return out.join('\r\n ');
}

/**
 * @param {object} event an entry of events.featured
 * @param {{url: string, programmeLabel: string}} extra
 * @returns {string} the calendar file's text
 */
export function eventICS(event, { url, programmeLabel }) {
  const start = zonedToUtc(event.date, event.start, event.timezone);
  const end = zonedToUtc(event.date, event.end, event.timezone);
  const programme = event.programme.map((p) => `${p.start}-${p.end} ${p.title}`).join('\n');
  const description = `${event.subtitle}\n\n${event.summary}\n\n${programmeLabel}\n${programme}\n\n${url}`;
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//RI3 Biomimicry Network//Bosque//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${event.id}@redinternacionalbiomimesis.org`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${text(event.title)}`,
    `LOCATION:${text(`${event.place.venue}, ${event.place.city}, ${event.place.country}`)}`,
    `GEO:${event.place.lat};${event.place.lng}`,
    `DESCRIPTION:${text(description)}`,
    `URL:${url}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return `${lines.map(fold).join('\r\n')}\r\n`;
}

/** Hand a text file to the browser as a download. */
export function downloadText(filename, content, type = 'text/calendar;charset=utf-8') {
  const blob = new Blob([content], { type });
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(href), 2000);
}
