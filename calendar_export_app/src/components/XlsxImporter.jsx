import { useState, useRef } from 'react';
import * as XLSX from 'xlsx';
import { useApp } from '../context/AppContext';
import { parseXlsxRows } from '../utils/xlsxImport';

function UploadIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
    </svg>
  );
}

export default function XlsxImporter() {
  const { categories, bulkImport } = useApp();
  const inputRef  = useRef();
  const [dragging, setDragging]   = useState(false);
  const [preview,  setPreview]    = useState(null); // { fileName, events, newCategories }
  const [error,    setError]      = useState('');

  function processFile(file) {
    if (!file) return;
    if (!file.name.match(/\.(xlsx|xls|csv)$/i)) {
      setError('Please upload an .xlsx, .xls, or .csv file.');
      return;
    }
    setError('');

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data     = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheet    = workbook.Sheets[workbook.SheetNames[0]];
        const rows     = XLSX.utils.sheet_to_json(sheet, { raw: false, defval: '' });

        if (rows.length === 0) { setError('The file appears to be empty.'); return; }

        const { events, newCategories } = parseXlsxRows(rows, categories);

        if (events.length === 0) {
          setError('No schedulable events found. Make sure the file matches the expected format.');
          return;
        }

        setPreview({ fileName: file.name, events, newCategories });
      } catch (err) {
        setError('Failed to parse file: ' + err.message);
      }
    };
    reader.readAsArrayBuffer(file);
  }

  function handleInputChange(e) { processFile(e.target.files[0]); }

  function handleDrop(e) {
    e.preventDefault();
    setDragging(false);
    processFile(e.dataTransfer.files[0]);
  }

  function handleImport() {
    bulkImport({ categories: preview.newCategories, events: preview.events });
    setPreview(null);
  }

  function handleCancel() {
    setPreview(null);
    setError('');
    if (inputRef.current) inputRef.current.value = '';
  }

  // ── Unique channels in the preview ───────────────────────────────────
  const uniqueChannels = preview
    ? [...new Set(preview.events.map(e => e.categoryId).filter(Boolean))].length
      + preview.newCategories.length
    : 0;

  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-xs font-semibold uppercase tracking-widest text-gray-400">
        Import Schedule
      </h2>

      {!preview ? (
        <>
          {/* Drop zone */}
          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onClick={() => inputRef.current?.click()}
            className={`flex flex-col items-center justify-center gap-2 px-3 py-5 rounded-xl border-2 border-dashed cursor-pointer transition-colors ${
              dragging
                ? 'border-indigo-500 bg-indigo-950/30'
                : 'border-gray-700 hover:border-gray-600 hover:bg-gray-800/40'
            }`}
          >
            <span className={`${dragging ? 'text-indigo-400' : 'text-gray-500'} transition-colors`}>
              <UploadIcon />
            </span>
            <p className="text-xs text-gray-400 text-center leading-relaxed">
              Drop <span className="text-gray-200 font-medium">.xlsx</span> here<br />
              or <span className="text-indigo-400 font-medium">click to browse</span>
            </p>
          </div>

          {error && <p className="text-xs text-red-400">{error}</p>}

          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleInputChange}
            className="hidden"
          />
        </>
      ) : (
        /* ── Preview panel ── */
        <div className="flex flex-col gap-3 bg-gray-800/50 border border-gray-700 rounded-xl px-3 py-3">
          {/* File name */}
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-green-400 text-sm flex-shrink-0">✓</span>
            <p className="text-xs text-gray-300 truncate font-medium" title={preview.fileName}>
              {preview.fileName}
            </p>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 gap-2">
            <div className="bg-gray-900/60 rounded-lg px-3 py-2 text-center">
              <p className="text-lg font-bold text-white">{preview.events.length}</p>
              <p className="text-xs text-gray-500">events</p>
            </div>
            <div className="bg-gray-900/60 rounded-lg px-3 py-2 text-center">
              <p className="text-lg font-bold text-white">{preview.newCategories.length}</p>
              <p className="text-xs text-gray-500">new channels</p>
            </div>
          </div>

          {/* New categories preview */}
          {preview.newCategories.length > 0 && (
            <div className="flex flex-col gap-1">
              <p className="text-xs text-gray-500">Channels to add:</p>
              <ul className="flex flex-col gap-1">
                {preview.newCategories.map((c) => (
                  <li key={c.id} className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: c.color }} />
                    <span className="text-xs text-gray-300 truncate">{c.name}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={handleCancel}
              className="flex-1 py-1.5 text-xs text-gray-400 hover:text-white bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleImport}
              className="flex-1 py-1.5 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg transition-colors"
            >
              Import
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
