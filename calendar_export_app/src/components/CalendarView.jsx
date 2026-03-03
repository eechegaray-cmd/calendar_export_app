import { useState, useMemo, useCallback } from 'react';
import { Calendar, dateFnsLocalizer } from 'react-big-calendar';
import {
  format,
  parse,
  startOfWeek,
  getDay,
  startOfDay,
  endOfDay,
  addMonths,
  subMonths,
} from 'date-fns';
import { enUS } from 'date-fns/locale';
import { useApp } from '../context/AppContext';
import { expandEvents } from '../utils/recurrence';
import EventModal from './EventModal';

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek: () => startOfWeek(new Date(), { weekStartsOn: 0 }),
  getDay,
  locales: { 'en-US': enUS },
});

const FALLBACK_COLOR = '#64748b';
const VIEWS = ['month', 'week', 'day', 'agenda'];
const VIEW_LABELS = { month: 'Month', week: 'Week', day: 'Day', agenda: 'Agenda' };

function eventStyleGetter(event, categories) {
  const cat = categories.find((c) => c.id === event.categoryId);
  const color = cat?.color ?? FALLBACK_COLOR;
  return {
    style: {
      backgroundColor: color,
      borderColor: color,
      borderRadius: '6px',
      color: '#fff',
      fontSize: '12px',
      padding: '2px 6px',
    },
  };
}

export default function CalendarView() {
  const { events, categories } = useApp();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [view, setView] = useState('month');
  const [modalOpen, setModalOpen] = useState(false);
  const [modalInitialStart, setModalInitialStart] = useState(null);
  const [editEvent, setEditEvent] = useState(null);

  // Compute an expanded visible range for recurrence expansion
  const visibleRange = useMemo(() => {
    if (view === 'day') {
      return { start: startOfDay(currentDate), end: endOfDay(currentDate) };
    }
    // month / week / agenda — give a wide window so all occurrences render
    return { start: subMonths(currentDate, 1), end: addMonths(currentDate, 3) };
  }, [currentDate, view]);

  const calendarEvents = useMemo(
    () => expandEvents(events, visibleRange.start, visibleRange.end),
    [events, visibleRange]
  );

  const openCreate = useCallback((start) => {
    setEditEvent(null);
    setModalInitialStart(start ?? new Date());
    setModalOpen(true);
  }, []);

  const openEdit = useCallback((calEvent) => {
    // The expanded event carries all original fields; use sourceId for the real id
    setEditEvent({
      id: calEvent.sourceId ?? calEvent.id,
      title: calEvent.title,
      mediaType: calEvent.mediaType,
      categoryId: calEvent.categoryId,
      start: calEvent.start,
      end: calEvent.end,
      recurrence: calEvent.recurrence,
      notes: calEvent.notes,
    });
    setModalInitialStart(null);
    setModalOpen(true);
  }, []);

  const closeModal = useCallback(() => {
    setModalOpen(false);
    setEditEvent(null);
  }, []);

  function stepBack() {
    if (view === 'month') setCurrentDate((d) => subMonths(d, 1));
    else if (view === 'week') setCurrentDate((d) => new Date(d - 7 * 86400000));
    else setCurrentDate((d) => new Date(d - 86400000));
  }

  function stepForward() {
    if (view === 'month') setCurrentDate((d) => addMonths(d, 1));
    else if (view === 'week') setCurrentDate((d) => new Date(+d + 7 * 86400000));
    else setCurrentDate((d) => new Date(+d + 86400000));
  }

  function headerLabel() {
    if (view === 'month') return format(currentDate, 'MMMM yyyy');
    if (view === 'week') {
      const ws = startOfWeek(currentDate, { weekStartsOn: 0 });
      return `Week of ${format(ws, 'MMM d, yyyy')}`;
    }
    return format(currentDate, 'EEEE, MMM d, yyyy');
  }

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-6 py-3 border-b border-gray-800 bg-gray-900 flex-shrink-0">
        <div className="flex items-center gap-2">
          <button
            onClick={stepBack}
            className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition-colors text-lg"
          >
            ‹
          </button>
          <button
            onClick={() => setCurrentDate(new Date())}
            className="px-3 py-1 text-xs font-medium text-gray-300 hover:text-white bg-gray-800 hover:bg-gray-700 rounded-lg transition-colors"
          >
            Today
          </button>
          <button
            onClick={stepForward}
            className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition-colors text-lg"
          >
            ›
          </button>
          <h1 className="text-sm font-semibold text-white ml-1">{headerLabel()}</h1>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-gray-700 overflow-hidden">
            {VIEWS.map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className={`px-3 py-1 text-xs font-medium transition-colors ${
                  view === v
                    ? 'bg-indigo-600 text-white'
                    : 'text-gray-400 hover:text-white hover:bg-gray-800'
                }`}
              >
                {VIEW_LABELS[v]}
              </button>
            ))}
          </div>
          <button
            onClick={() => openCreate(new Date())}
            className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg transition-colors"
          >
            + New Export
          </button>
        </div>
      </div>

      {/* Calendar body */}
      <div className="flex-1 overflow-hidden p-4">
        <Calendar
          localizer={localizer}
          events={calendarEvents}
          date={currentDate}
          view={view}
          onNavigate={setCurrentDate}
          onView={setView}
          onSelectSlot={({ start }) => openCreate(start)}
          onSelectEvent={openEdit}
          selectable
          eventPropGetter={(e) => eventStyleGetter(e, categories)}
          toolbar={false}
          style={{ height: '100%' }}
          popup
        />
      </div>

      <EventModal
        isOpen={modalOpen}
        onClose={closeModal}
        initialStart={modalInitialStart}
        editEvent={editEvent}
      />
    </div>
  );
}
