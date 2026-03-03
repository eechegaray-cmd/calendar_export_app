import { AppProvider } from './context/AppContext';
import Sidebar from './components/Sidebar';
import CalendarView from './components/CalendarView';

export default function App() {
  return (
    <AppProvider>
      <div className="flex h-screen bg-gray-950 text-gray-100 font-sans overflow-hidden">
        <Sidebar />
        <CalendarView />
      </div>
    </AppProvider>
  );
}
