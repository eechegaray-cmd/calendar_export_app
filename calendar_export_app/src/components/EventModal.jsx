import { useState, useEffect, useCallback } from 'react';
import { format } from 'date-fns';
import { useApp } from '../context/AppContext';

const RECURRENCE_OPTIONS = [
  { value: 'none',    label: 'Does not repeat' },
  { value: 'daily',   label: 'Daily' },
  { value: 'weekly',  label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly',  label: 'Yearly' },
];

const MEDIA_TYPES = [
  { value: 'video', label: 'Video / Audio' },
  { value: 'image', label: 'Image / Graphics' },
];

function toDateInputValue(date) { return format(new Date(date), 'yyyy-MM-dd'); }
function toTimeInputValue(date)  { return format(new Date(date), 'HH:mm'); }

export default function EventModal({ isOpen, onClose, initialStart, editEvent }) {
  const { events, categories, addEvent, updateEvent, deleteEvent } = useApp();

  const isEdit = Boolean(editEvent);
  const defaultStart = initialStart ? new Date(initialStart) : new Date();
  const defaultEnd   = new Date(defaultStart.getTime() + 60 * 60 * 1000);

  const [title,             setTitle]             = useState('');
  const [mediaType,         setMediaType]         = useState('video');
  const [categoryId,        setCategoryId]        = useState('');
  const [startDate,         setStartDate]         = useState(toDateInputValue(defaultStart));
  const [startTime,         setStartTime]         = useState(toTimeInputValue(defaultStart));
  const [endDate,           setEndDate]           = useState(toDateInputValue(defaultEnd));
  const [endTime,           setEndTime]           = useState(toTimeInputValue(defaultEnd));
  const [recurrence,        setRecurrence]        = useState('none');
  const [dailyTimes,        setDailyTimes]        = useState([]);
  const [notes,             setNotes]             = useState('');
  const [errors,            setErrors]            = useState({});
  const [showDeleteOptions, setShowDeleteOptions] = useState(false);

  // Populate / reset form whenever editEvent or initialStart changes
  useEffect(() => {
    setShowDeleteOptions(false);
    if (editEvent) {
      setTitle(editEvent.title || '');
      setMediaType(editEvent.mediaType || 'video');
      setCategoryId(editEvent.categoryId || '');
      setStartDate(toDateInputValue(editEvent.start));
      setStartTime(toTimeInputValue(editEvent.start));
      setEndDate(toDateInputValue(editEvent.end));
      setEndTime(toTimeInputValue(editEvent.end));
      setRecurrence(editEvent.recurrence || 'none');
      setDailyTimes(editEvent.dailyTimes ?? [toTimeInputValue(editEvent.start)]);
      setNotes(editEvent.notes || '');
      setErrors({});
    } else {
      const s = initialStart ? new Date(initialStart) : new Date();
      const e = new Date(s.getTime() + 60 * 60 * 1000);
      const sTime = toTimeInputValue(s);
      setTitle('');
      setMediaType('video');
      setCategoryId(categories[0]?.id || '');
      setStartDate(toDateInputValue(s));
      setStartTime(sTime);
      setEndDate(toDateInputValue(e));
      setEndTime(toTimeInputValue(e));
      setRecurrence('none');
      setDailyTimes([sTime]);
      setNotes('');
      setErrors({});
    }
  }, [editEvent, initialStart, categories]);

  useEffect(() => {
    if (!categoryId && categories.length > 0) setCategoryId(categories[0].id);
  }, [categories, categoryId]);

  function handleRecurrenceChange(val) {
    setRecurrence(val);
    if (val === 'daily' && dailyTimes.length === 0) setDailyTimes([startTime || '09:00']);
  }

  const close = useCallback(() => { setErrors({}); setShowDeleteOptions(false); onClose(); }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const h = (e) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [isOpen, close]);

  function buildDate(dateStr, timeStr) { return new Date(`${dateStr}T${timeStr}:00`); }

  function validate() {
    const errs = {};
    if (!title.trim()) errs.title = 'Event name is required.';
    const s = buildDate(startDate, startTime);
    const e = buildDate(endDate, endTime);
    if (isNaN(s)) errs.start = 'Invalid start date/time.';
    if (isNaN(e)) errs.end   = 'Invalid end date/time.';
    if (!isNaN(s) && !isNaN(e) && e <= s) errs.end = 'End must be after start.';
    return errs;
  }

  function handleSave(e) {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }

    const payload = {
      title: title.trim(),
      mediaType,
      categoryId: categoryId || null,
      start: buildDate(startDate, startTime).toISOString(),
      end:   buildDate(endDate,   endTime).toISOString(),
      recurrence,
      dailyTimes: recurrence === 'daily' ? [...dailyTimes].sort() : undefined,
      notes: notes.trim(),
    };

    if (isEdit) { updateEvent({ ...editEvent, ...payload }); }
    else        { addEvent(payload); }
    close();
  }

  // ── Delete handlers ──────────────────────────────────────────────────
  const isRecurring = isEdit && editEvent?.recurrence && editEvent.recurrence !== 'none';

  function handleDeleteClick() {
    if (isRecurring) {
      setShowDeleteOptions(true);
    } else {
      if (window.confirm(`Delete "${editEvent.title}"?`)) { deleteEvent(editEvent.id); close(); }
    }
  }

  // Remove only this one occurrence by adding its date to excludedDates
  function handleDeleteThis() {
    const original = events.find((e) => e.id === editEvent.id);
    const dateStr  = format(new Date(editEvent.start), 'yyyy-MM-dd');
    updateEvent({ ...original, excludedDates: [...(original.excludedDates || []), dateStr] });
    close();
  }

  // Remove this occurrence and everything after it
  function handleDeleteFollowing() {
    const original = events.find((e) => e.id === editEvent.id);
    const occurrenceDate = format(new Date(editEvent.start),  'yyyy-MM-dd');
    const originalDate   = format(new Date(original.start),   'yyyy-MM-dd');

    if (occurrenceDate === originalDate) {
      // This IS the first occurrence — wipe the whole event
      deleteEvent(editEvent.id);
    } else {
      // Trim the series: stop 1 ms before this occurrence starts
      const repeatUntil = new Date(new Date(editEvent.start).getTime() - 1).toISOString();
      updateEvent({ ...original, repeatUntil });
    }
    close();
  }

  // Delete the entire series
  function handleDeleteAll() {
    deleteEvent(editEvent.id);
    close();
  }

  // ── Daily times helpers ──────────────────────────────────────────────
  const addDailyTime    = () => setDailyTimes((p) => [...p, '12:00']);
  const updateDailyTime = (i, v) => setDailyTimes((p) => p.map((t, j) => j === i ? v : t));
  const removeDailyTime = (i) => setDailyTimes((p) => p.filter((_, j) => j !== i));

  if (!isOpen) return null;

  const inp = 'bg-gray-800 text-gray-100 rounded-lg px-3 py-2 text-sm border border-gray-700 focus:border-indigo-500 focus:outline-none placeholder-gray-500';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={(e) => { if (e.target === e.currentTarget) close(); }}
    >
      <div className="bg-gray-900 border border-gray-700 rounded-2xl shadow-2xl w-full max-w-md mx-4 flex flex-col max-h-[92vh]">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-800 flex-shrink-0">
          <h2 className="text-base font-semibold text-white">
            {isEdit ? 'Edit Export Event' : 'New Export Event'}
          </h2>
          <button onClick={close} className="text-gray-400 hover:text-white text-xl leading-none">×</button>
        </div>

        {/* Scrollable form */}
        <form onSubmit={handleSave} className="flex flex-col gap-4 px-6 py-5 overflow-y-auto">

          {/* Event name */}
          <div>
            <label className="block text-xs text-gray-400 mb-1 font-medium">Event Name *</label>
            <input
              autoFocus type="text" value={title}
              onChange={(e) => { setTitle(e.target.value); setErrors((p) => ({ ...p, title: '' })); }}
              placeholder="e.g. Weekly Promo Video Export"
              className={`w-full ${inp}${errors.title ? ' border-red-500' : ''}`}
            />
            {errors.title && <p className="text-xs text-red-400 mt-1">{errors.title}</p>}
          </div>

          {/* Media type + Category */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-gray-400 mb-1 font-medium">Media Export Profile</label>
              <select value={mediaType} onChange={(e) => setMediaType(e.target.value)} className={`w-full ${inp}`}>
                {MEDIA_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1 font-medium">Category</label>
              <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={`w-full ${inp}`}>
                <option value="">None</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          </div>

          {/* Export Start */}
          <div>
            <label className="block text-xs text-gray-400 mb-1 font-medium">Export Start *</label>
            <div className="grid grid-cols-2 gap-2">
              <input type="date" value={startDate}
                onChange={(e) => { setStartDate(e.target.value); setErrors((p) => ({ ...p, start: '' })); }}
                className={inp} />
              <input type="time" value={startTime}
                onChange={(e) => { setStartTime(e.target.value); setErrors((p) => ({ ...p, start: '' })); }}
                className={inp} />
            </div>
            {errors.start && <p className="text-xs text-red-400 mt-1">{errors.start}</p>}
          </div>

          {/* Export End */}
          <div>
            <label className="block text-xs text-gray-400 mb-1 font-medium">Export End *</label>
            <div className="grid grid-cols-2 gap-2">
              <input type="date" value={endDate}
                onChange={(e) => { setEndDate(e.target.value); setErrors((p) => ({ ...p, end: '' })); }}
                className={inp} />
              <input type="time" value={endTime}
                onChange={(e) => { setEndTime(e.target.value); setErrors((p) => ({ ...p, end: '' })); }}
                className={inp} />
            </div>
            {errors.end && <p className="text-xs text-red-400 mt-1">{errors.end}</p>}
          </div>

          {/* Repeat */}
          <div>
            <label className="block text-xs text-gray-400 mb-1 font-medium">Repeat</label>
            <select value={recurrence} onChange={(e) => handleRecurrenceChange(e.target.value)} className={`w-full ${inp}`}>
              {RECURRENCE_OPTIONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
            </select>
          </div>

          {/* Daily times panel */}
          {recurrence === 'daily' && (
            <div className="bg-gray-800/60 border border-gray-700 rounded-xl px-4 py-3 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-gray-200">Times each day</p>
                  <p className="text-xs text-gray-500 mt-0.5">The export will run at each time below, every day.</p>
                </div>
                <button type="button" onClick={addDailyTime}
                  className="text-xs px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium transition-colors flex-shrink-0">
                  + Add time
                </button>
              </div>
              {dailyTimes.length === 0 && (
                <p className="text-xs text-gray-500 italic">No times added — uses start time once per day.</p>
              )}
              <ul className="flex flex-col gap-2">
                {dailyTimes.map((t, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-indigo-600/30 text-indigo-300 text-xs flex items-center justify-center font-semibold flex-shrink-0">
                      {i + 1}
                    </span>
                    <input type="time" value={t} onChange={(e) => updateDailyTime(i, e.target.value)}
                      className="flex-1 bg-gray-900 text-gray-100 rounded-lg px-3 py-1.5 text-sm border border-gray-700 focus:border-indigo-500 focus:outline-none" />
                    <button type="button" onClick={() => removeDailyTime(i)} disabled={dailyTimes.length === 1}
                      className="text-gray-500 hover:text-red-400 disabled:opacity-30 disabled:cursor-not-allowed transition-colors text-sm px-1"
                      title="Remove this time">✕</button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Notes */}
          <div>
            <label className="block text-xs text-gray-400 mb-1 font-medium">Notes / File Path</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Optional notes or source file path..."
              className={`w-full ${inp} resize-none`}
            />
          </div>

          {/* ── Delete options panel (recurring events only) ─────────── */}
          {showDeleteOptions ? (
            <div className="border-t border-gray-800 pt-4 flex flex-col gap-3">
              <div className="flex items-start gap-2">
                <span className="text-amber-400 text-base mt-px">↻</span>
                <div>
                  <p className="text-sm font-semibold text-white leading-tight">This is a repeating event</p>
                  <p className="text-xs text-gray-400 mt-0.5">Choose how much to delete:</p>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={handleDeleteThis}
                  className="w-full text-left px-4 py-3 rounded-xl border border-gray-700 hover:border-red-500/50 hover:bg-red-950/30 transition-colors group"
                >
                  <p className="text-sm font-medium text-gray-200 group-hover:text-red-300">Just this event</p>
                  <p className="text-xs text-gray-500 mt-0.5">Only removes this occurrence. Future events continue as scheduled.</p>
                </button>

                <button
                  type="button"
                  onClick={handleDeleteFollowing}
                  className="w-full text-left px-4 py-3 rounded-xl border border-gray-700 hover:border-red-500/50 hover:bg-red-950/30 transition-colors group"
                >
                  <p className="text-sm font-medium text-gray-200 group-hover:text-red-300">This and following events</p>
                  <p className="text-xs text-gray-500 mt-0.5">Removes this occurrence and all future ones. Past events are kept.</p>
                </button>

                <button
                  type="button"
                  onClick={handleDeleteAll}
                  className="w-full text-left px-4 py-3 rounded-xl border border-gray-700 hover:border-red-500/50 hover:bg-red-950/30 transition-colors group"
                >
                  <p className="text-sm font-medium text-gray-200 group-hover:text-red-300">All events in this series</p>
                  <p className="text-xs text-gray-500 mt-0.5">Permanently deletes every occurrence of this repeating event.</p>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowDeleteOptions(false)}
                className="text-xs text-gray-500 hover:text-gray-300 text-center transition-colors"
              >
                ← Back
              </button>
            </div>
          ) : (
            /* ── Normal actions footer ── */
            <div className="flex items-center justify-between pt-1">
              {isEdit ? (
                <button type="button" onClick={handleDeleteClick}
                  className="text-sm text-red-400 hover:text-red-300 font-medium">
                  Delete Event
                </button>
              ) : <span />}
              <div className="flex gap-2">
                <button type="button" onClick={close}
                  className="px-4 py-2 text-sm text-gray-300 hover:text-white bg-gray-800 hover:bg-gray-700 rounded-lg transition-colors">
                  Cancel
                </button>
                <button type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg transition-colors">
                  {isEdit ? 'Save Changes' : 'Schedule Export'}
                </button>
              </div>
            </div>
          )}

        </form>
      </div>
    </div>
  );
}
