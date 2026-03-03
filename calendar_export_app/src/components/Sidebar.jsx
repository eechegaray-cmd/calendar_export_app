import CategoryManager from './CategoryManager';
import XlsxImporter from './XlsxImporter';

export default function Sidebar() {
  return (
    <aside className="w-64 flex-shrink-0 bg-gray-900 border-r border-gray-800 flex flex-col p-4 gap-6 overflow-y-auto">
      {/* Brand */}
      <div className="flex items-center gap-2 pb-2 border-b border-gray-800">
        <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold text-sm">
          M
        </div>
        <div>
          <p className="text-sm font-semibold text-white leading-tight">Media Export</p>
          <p className="text-xs text-gray-400">Scheduler</p>
        </div>
      </div>

      {/* Category manager */}
      <CategoryManager />

      {/* XLSX import */}
      <div className="border-t border-gray-800 pt-4">
        <XlsxImporter />
      </div>

      {/* Footer hint */}
      <div className="mt-auto pt-4 border-t border-gray-800">
        <p className="text-xs text-gray-500 leading-relaxed">
          Click any calendar slot to schedule a new export event.
        </p>
      </div>
    </aside>
  );
}
