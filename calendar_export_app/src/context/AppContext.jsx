import { createContext, useContext, useCallback } from 'react';
import { useLocalStorage } from '../hooks/useLocalStorage';

const DEFAULT_CATEGORIES = [
  { id: 'cat-video', name: 'Video Export', color: '#6366f1' },
  { id: 'cat-image', name: 'Image Export', color: '#f59e0b' },
  { id: 'cat-audio', name: 'Audio Export', color: '#10b981' },
];

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [events, setEvents] = useLocalStorage('mex_events', []);
  const [categories, setCategories] = useLocalStorage('mex_categories', DEFAULT_CATEGORIES);

  const addEvent = useCallback((event) => {
    setEvents((prev) => [...prev, { ...event, id: crypto.randomUUID() }]);
  }, [setEvents]);

  const updateEvent = useCallback((updated) => {
    setEvents((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
  }, [setEvents]);

  const deleteEvent = useCallback((id) => {
    setEvents((prev) => prev.filter((e) => e.id !== id));
  }, [setEvents]);

  const addCategory = useCallback((category) => {
    setCategories((prev) => [...prev, { ...category, id: crypto.randomUUID() }]);
  }, [setCategories]);

  const updateCategory = useCallback((updated) => {
    setCategories((prev) => prev.map((c) => (c.id === updated.id ? { ...c, ...updated } : c)));
  }, [setCategories]);

  const deleteCategory = useCallback((id) => {
    setCategories((prev) => prev.filter((c) => c.id !== id));
    // Orphan events get no category — they'll fall back to a default color
    setEvents((prev) =>
      prev.map((e) => (e.categoryId === id ? { ...e, categoryId: null } : e))
    );
  }, [setCategories, setEvents]);

  // Bulk import: accepts pre-built category and event objects (IDs already assigned)
  const bulkImport = useCallback(({ categories: newCats, events: newEvs }) => {
    setCategories((prev) => [...prev, ...newCats]);
    setEvents((prev) => [...prev, ...newEvs]);
  }, [setCategories, setEvents]);

  return (
    <AppContext.Provider
      value={{ events, categories, addEvent, updateEvent, deleteEvent, addCategory, updateCategory, deleteCategory, bulkImport }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
