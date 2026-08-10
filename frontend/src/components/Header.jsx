import React, { useContext } from 'react';
import { useLocation } from 'react-router-dom';
import { Menu, Search, Sparkles, Upload, Bell } from 'lucide-react';
import { AuthContext } from '../context/AuthContext';

const Header = ({ onOpenMobileMenu, onOpenUpload }) => {
  const { user } = useContext(AuthContext);
  const location = useLocation();

  const getPageDetails = () => {
    switch (location.pathname) {
      case '/':
        return { title: 'Dashboard Overview', subtitle: 'Real-time financial intelligence & analytics' };
      case '/transactions':
        return { title: 'Transaction History', subtitle: 'Categorized bank activity & AI confidence logs' };
      default:
        return { title: 'ExpenseAI Workspace', subtitle: 'Manage your finances' };
    }
  };

  const page = getPageDetails();
  const currentDate = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });

  return (
    <header className="bg-[var(--bg-surface)]/80 backdrop-blur-md border-b border-[var(--border-subtle)] sticky top-0 z-30 px-4 md:px-8 py-3.5 flex items-center justify-between transition-all">
      {/* Left side: Mobile menu toggle + Page title info */}
      <div className="flex items-center gap-4">
        <button
          onClick={onOpenMobileMenu}
          className="md:hidden text-[var(--text-muted)] hover:text-white p-2 rounded-lg bg-[var(--bg-card)] border border-[var(--border-card)]"
          aria-label="Open navigation menu"
        >
          <Menu size={20} />
        </button>

        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg md:text-xl font-bold text-white tracking-tight leading-none mb-0">
              {page.title}
            </h1>
            <span className="hidden sm:inline-flex text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              Live
            </span>
          </div>
          <p className="text-xs text-[var(--text-muted)] mt-0.5 hidden sm:block">
            {page.subtitle} • <span className="text-[var(--text-subtle)]">{currentDate}</span>
          </p>
        </div>
      </div>

      {/* Right side: AI Status Pill, Action Button, Profile */}
      <div className="flex items-center gap-3">
        {/* AI System Badge */}
        <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-full bg-teal-950/40 border border-teal-500/30 text-teal-300 text-xs font-medium">
          <Sparkles size={14} className="text-teal-400 animate-pulse" />
          <span>AI Categorizer Ready</span>
        </div>

        {/* Quick Action Button */}
        {onOpenUpload && (
          <button
            onClick={onOpenUpload}
            className="btn-emerald text-xs md:text-sm py-2 px-3.5 rounded-lg font-semibold flex items-center gap-2"
          >
            <Upload size={16} />
            <span className="hidden xs:inline">Upload Statement</span>
          </button>
        )}

        {/* Profile Avatar Chip */}
        {user && (
          <div className="flex items-center gap-2 pl-2 border-l border-[var(--border-subtle)]">
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white font-bold text-xs shadow-md border border-white/20">
              {user.name ? user.name.charAt(0).toUpperCase() : 'U'}
            </div>
            <span className="hidden md:inline font-semibold text-xs text-[var(--text-main)] max-w-[100px] truncate">
              {user.name}
            </span>
          </div>
        )}
      </div>
    </header>
  );
};

export default Header;
