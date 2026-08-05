import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import MobileNav from './MobileNav';
import { ToastProvider } from './Toast';

export default function Layout() {
  return (
    <ToastProvider>
      <div className="flex min-h-screen bg-gray-950">
        <Sidebar />
        <main className="flex-1 min-w-0 pb-20 lg:pb-0">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
            <Outlet />
          </div>
        </main>
        <MobileNav />
      </div>
    </ToastProvider>
  );
}
