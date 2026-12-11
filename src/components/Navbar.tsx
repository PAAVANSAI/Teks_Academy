import { Link, useLocation } from 'react-router-dom';
import { ShieldCheck, LayoutDashboard, BookOpenCheck, Radio } from 'lucide-react';
import { isFirebaseConfigured } from '../firebase/config';

export function Navbar() {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white shadow-sm transition-transform group-hover:scale-105">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <span className="text-base font-semibold tracking-tight text-slate-900">
              Teks Academy
            </span>
            <span className="hidden sm:inline-block ml-2 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
              Proctored Exam Portal
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-3">
          <span
            title={
              isFirebaseConfigured
                ? 'Connected to live Firebase Firestore & Auth'
                : 'Running in Local Demo Mode (no Firebase .env configured)'
            }
            className={`hidden md:inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium border ${
              isFirebaseConfigured
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-amber-200 bg-amber-50 text-amber-800'
            }`}
          >
            <Radio className="h-3 w-3 animate-pulse" />
            {isFirebaseConfigured ? 'Firebase Live' : 'Local Demo Mode'}
          </span>

          <nav className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 p-1">
            <Link
              to="/"
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                !isAdminRoute
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookOpenCheck className="h-3.5 w-3.5" />
              Assessments
            </Link>
            <Link
              to="/admin"
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                isAdminRoute
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              Faculty / Admin
            </Link>
          </nav>
        </div>
      </div>
    </header>
  );
}
