/**
 * Parses rows from an export-rules xlsx file and converts them into
 * calendar event objects + any new category objects needed.
 *
 * Expected xlsx columns:
 *   Title, Channel, Start Time, End Time,
 *   Monday, Tuesday, Wednesday, Thursday, Friday, Saturday, Sunday,
 *   Output Directory, Filename Template, Output Format, Container, ...
 */

const DAY_FIELDS   = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
// Maps day name → JS Date.getDay() value (0 = Sunday)
const DAY_JS_INDEX = { Monday:1, Tuesday:2, Wednesday:3, Thursday:4, Friday:5, Saturday:6, Sunday:0 };

const PALETTE = [
  '#6366f1','#f59e0b','#10b981','#ef4444',
  '#3b82f6','#8b5cf6','#ec4899','#f97316',
  '#14b8a6','#eab308','#06b6d4','#84cc16',
];

// ── Helpers ────────────────────────────────────────────────────────────

function isTruthy(val) {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string')  return val.trim().toUpperCase() === 'TRUE';
  return false;
}

/**
 * Parse a time value that may be:
 *   - a string like "9:55 AM" or "11:05 AM"
 *   - an Excel fractional day number (e.g. 0.416... = 10:00 AM)
 * Returns "HH:mm".
 */
function parseTime(val) {
  if (val == null || val === '') return '00:00';

  if (typeof val === 'number') {
    const totalMins = Math.round(val * 24 * 60);
    const h = Math.floor(totalMins / 60) % 24;
    const m = totalMins % 60;
    return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`;
  }

  const str = String(val).trim();
  const match = str.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?$/i);
  if (!match) return '00:00';

  let h = parseInt(match[1], 10);
  const m = match[2];
  const ap = (match[4] || '').toUpperCase();
  if (ap === 'PM' && h !== 12) h += 12;
  if (ap === 'AM' && h === 12) h = 0;
  return `${String(h).padStart(2,'0')}:${m}`;
}

/** Returns the Date of the next occurrence of jsDay (0=Sun … 6=Sat) from today. */
function nextWeekday(jsDay) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let diff = jsDay - today.getDay();
  if (diff <= 0) diff += 7;
  const d = new Date(today);
  d.setDate(today.getDate() + diff);
  return d;
}

function toDateStr(d) {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

// ── Main export ────────────────────────────────────────────────────────

/**
 * @param {object[]} rows   Raw row objects from XLSX.utils.sheet_to_json
 * @param {object[]} existingCategories  Current categories array from AppContext
 * @returns {{ events: object[], newCategories: object[] }}
 */
export function parseXlsxRows(rows, existingCategories) {
  // Build existing channel → id map
  const channelMap = {};
  for (const c of existingCategories) channelMap[c.name] = c.id;

  // Find channels in the file that don't exist yet
  const allChannels = [...new Set(rows.map(r => r['Channel']).filter(Boolean))];
  const newChannelNames = allChannels.filter(ch => !channelMap[ch]);

  // Assign palette colors to new channels, avoiding colours already in use
  const usedColors = new Set(existingCategories.map(c => c.color?.toLowerCase()));
  const newCategories = newChannelNames.map((ch) => {
    const color = PALETTE.find(c => !usedColors.has(c)) ?? PALETTE[newChannelNames.indexOf(ch) % PALETTE.length];
    usedColors.add(color);
    return { id: crypto.randomUUID(), name: ch, color };
  });

  // Merge into full channel → id map
  for (const c of newCategories) channelMap[c.name] = c.id;

  // Convert each row → one calendar event per active weekday
  const events = [];

  for (const row of rows) {
    const title   = (row['Title']   || 'Untitled').trim();
    const channel = (row['Channel'] || '').trim();

    const startHHmm = parseTime(row['Start Time']);
    const endHHmm   = parseTime(row['End Time']);

    const activeDays = DAY_FIELDS.filter(d => isTruthy(row[d]));
    if (activeDays.length === 0) continue;

    const noteParts = [
      row['Output Directory']  && `Dir: ${row['Output Directory']}`,
      row['Filename Template'] && `Template: ${row['Filename Template']}`,
      row['Output Format']     && `Format: ${row['Output Format']}`,
      row['Container']         && `Container: ${row['Container']}`,
    ].filter(Boolean);
    const notes = noteParts.join('\n');

    for (const dayName of activeDays) {
      const base    = nextWeekday(DAY_JS_INDEX[dayName]);
      const dateStr = toDateStr(base);

      let start = new Date(`${dateStr}T${startHHmm}:00`);
      let end   = new Date(`${dateStr}T${endHHmm}:00`);
      if (end <= start) end.setDate(end.getDate() + 1); // overnight span

      events.push({
        id:         crypto.randomUUID(),
        title:      channel ? `${title} — ${channel}` : title,
        mediaType:  'video',
        categoryId: channelMap[channel] || null,
        start:      start.toISOString(),
        end:        end.toISOString(),
        recurrence: 'weekly',
        notes,
      });
    }
  }

  return { events, newCategories };
}
