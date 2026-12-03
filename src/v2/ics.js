/** RI³ v2 · an .ics calendar file made in the browser (RFC 5545), for the featured event. */

const fold = (line) => {
  // lines longer than 75 octets are folded with CRLF + space
  const out = [];
  let rest = line;
  while (new TextEncoder().encode(rest).length > 73) {
    let cut = 60;
    while (new TextEncoder().encode(rest.slice(0, cut + 1)).length <= 73 && cut < rest.length) cut += 1;
    out.push(rest.slice(0, cut));
    rest = ` ${rest.slice(cut)}`;
  }
  out.push(rest);
  return out.join('\r\n');
};
const text = (value) => String(value).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');

/** Minutes a time zone is ahead of UTC at a given instant. */
function offsetMinutes(timeZone, date) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(date);
  const get = (type) => Number(parts.find((p) => p.type === type).value);
  const asUTC = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour') % 24, get('minute'), get('second'));
  return Math.round((asUTC - date.getTime()) / 60000);
}

/** The instant of a wall-clock time in a zone: "2026-11-09", "08:30", "Europe/Madrid". */
export function zonedInstant(date, time, timeZone) {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  const guess = new Date(Date.UTC(y, m - 1, d, hh, mm));
  return new Date(guess.getTime() - offsetMinutes(timeZone, guess) * 60000);
}

const stamp = (date) => date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

/**
 * @param {{id: string, title: string, description: string, location: string, date: string, start: string, end: string, timezone: string, url?: string}} event
 * @returns {string} the file's text
 */
export function buildICS(event) {
  const start = zonedInstant(event.date, event.start, event.timezone);
  const end = zonedInstant(event.date, event.end, event.timezone);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//RI3 Biomimicry Network//v2 Micelio//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${event.id}@redinternacionalbiomimesis.org`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${text(event.title)}`,
    `DESCRIPTION:${text(event.description)}`,
    `LOCATION:${text(event.location)}`,
    event.url ? `URL:${event.url}` : '',
    'END:VEVENT',
    'END:VCALENDAR',
  ].filter(Boolean);
  return `${lines.map(fold).join('\r\n')}\r\n`;
}

/** Hand the file to the visitor. */
export function downloadICS(event, filename = 'evento.ics') {
  const blob = new Blob([buildICS(event)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
