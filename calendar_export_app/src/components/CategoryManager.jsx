import { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';

const PALETTE = [
  '#6366f1', '#f59e0b', '#10b981', '#ef4444',
  '#3b82f6', '#8b5cf6', '#ec4899', '#f97316',
  '#14b8a6', '#eab308', '#06b6d4', '#84cc16',
];

function nextPaletteColor(existingCategories) {
  const used = new Set(existingCategories.map((c) => c.color.toLowerCase()));
  return PALETTE.find((c) => !used.has(c)) ?? PALETTE[existingCategories.length % PALETTE.length];
}

function PencilIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536M9 13l6.586-6.586a2 2 0 112.828 2.828L11.828 15.828a2 2 0 01-1.414.586H8v-2.414a2 2 0 01.586-1.414z" />
    </svg>
  );
}

export default function CategoryManager() {
  const { categories, events, addCategory, updateCategory, deleteCategory } = useApp();

  // ── Add form state ───────────────────────────────────────────────────
  const [name,  setName]  = useState('');
  const [color, setColor] = useState(() => nextPaletteColor(categories));
  const [error, setError] = useState('');

  // ── Inline edit state ────────────────────────────────────────────────
  const [editingId,    setEditingId]    = useState(null);
  const [editName,     setEditName]     = useState('');
  const [editColor,    setEditColor]    = useState('#6366f1');
  const [editError,    setEditError]    = useState('');
  const editInputRef = useRef(null);

  // Focus the edit input when edit mode opens
  useEffect(() => {
    if (editingId) editInputRef.current?.focus();
  }, [editingId]);

  // Close edit mode on Escape
  useEffect(() => {
    if (!editingId) return;
    const handler = (e) => { if (e.key === 'Escape') cancelEdit(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [editingId]);

  function startEdit(cat) {
    setEditingId(cat.id);
    setEditName(cat.name);
    setEditColor(cat.color);
    setEditError('');
  }

  function cancelEdit() {
    setEditingId(null);
    setEditError('');
  }

  function saveEdit(cat) {
    const trimmed = editName.trim();
    if (!trimmed) { setEditError('Name is required.'); return; }
    if (categories.some((c) => c.id !== cat.id && c.name.toLowerCase() === trimmed.toLowerCase())) {
      setEditError('A category with that name already exists.');
      return;
    }
    updateCategory({ ...cat, name: trimmed, color: editColor });
    setEditingId(null);
    setEditError('');
  }

  // ── Add new category ─────────────────────────────────────────────────
  function handleAdd(e) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) { setError('Category name is required.'); return; }
    if (categories.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())) {
      setError('A category with that name already exists.');
      return;
    }
    addCategory({ name: trimmed, color });
    setName('');
    setColor(nextPaletteColor([...categories, { color }]));
    setError('');
  }

  function handleDelete(cat) {
    const count = events.filter((e) => e.categoryId === cat.id).length;
    const msg = count > 0
      ? `"${cat.name}" is used by ${count} event${count > 1 ? 's' : ''}. Those events will become uncategorized. Delete anyway?`
      : `Delete category "${cat.name}"?`;
    if (window.confirm(msg)) {
      if (editingId === cat.id) setEditingId(null);
      deleteCategory(cat.id);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-xs font-semibold uppercase tracking-widest text-gray-400">
        Categories
      </h2>

      {/* Category list */}
      <ul className="flex flex-col gap-1">
        {categories.map((cat) =>
          editingId === cat.id ? (
            /* ── Inline edit row ── */
            <li key={cat.id} className="flex flex-col gap-1.5 px-2 py-2 rounded-lg bg-gray-800 border border-indigo-500/40">
              {editError && <p className="text-xs text-red-400">{editError}</p>}
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={editColor}
                  onChange={(e) => setEditColor(e.target.value)}
                  className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent flex-shrink-0"
                  title="Pick color"
                />
                <input
                  ref={editInputRef}
                  type="text"
                  value={editName}
                  onChange={(e) => { setEditName(e.target.value); setEditError(''); }}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); saveEdit(cat); } }}
                  className="flex-1 bg-gray-900 text-gray-100 text-sm rounded-lg px-2 py-1 border border-gray-700 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div className="flex gap-1.5 justify-end">
                <button
                  type="button"
                  onClick={cancelEdit}
                  className="text-xs px-2.5 py-1 rounded-lg text-gray-400 hover:text-white bg-gray-700 hover:bg-gray-600 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => saveEdit(cat)}
                  className="text-xs px-2.5 py-1 rounded-lg text-white bg-indigo-600 hover:bg-indigo-500 transition-colors font-medium"
                >
                  Save
                </button>
              </div>
            </li>
          ) : (
            /* ── Normal row ── */
            <li
              key={cat.id}
              className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-gray-800 group"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-3 h-3 rounded-full flex-shrink-0"
                  style={{ backgroundColor: cat.color }}
                />
                <span className="text-sm text-gray-200 truncate">{cat.name}</span>
              </div>
              <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  onClick={() => startEdit(cat)}
                  className="text-gray-500 hover:text-indigo-400 transition-colors p-1 rounded"
                  title="Edit category"
                >
                  <PencilIcon />
                </button>
                <button
                  onClick={() => handleDelete(cat)}
                  className="text-gray-500 hover:text-red-400 transition-colors text-xs px-1 rounded"
                  title="Delete category"
                >
                  ✕
                </button>
              </div>
            </li>
          )
        )}
        {categories.length === 0 && (
          <li className="text-xs text-gray-500 px-2">No categories yet.</li>
        )}
      </ul>

      {/* Add category form */}
      <form onSubmit={handleAdd} className="flex flex-col gap-2 pt-1 border-t border-gray-700">
        <p className="text-xs text-gray-400 font-medium">Add category</p>
        {error && <p className="text-xs text-red-400">{error}</p>}
        <div className="flex gap-2 items-center">
          <input
            type="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent"
            title="Pick color"
          />
          <input
            type="text"
            value={name}
            onChange={(e) => { setName(e.target.value); setError(''); }}
            placeholder="Category name"
            className="flex-1 bg-gray-800 text-gray-100 text-sm rounded-lg px-2 py-1.5 border border-gray-700 focus:border-indigo-500 focus:outline-none placeholder-gray-500"
          />
        </div>
        <button
          type="submit"
          className="text-xs bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg py-1.5 font-medium transition-colors"
        >
          + Add
        </button>
      </form>
    </div>
  );
}
