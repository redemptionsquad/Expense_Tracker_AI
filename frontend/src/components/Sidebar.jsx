import React, { useContext } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Receipt, LogOut, X, Sparkles, ShieldCheck, PieChart } from 'lucide-react';
import { AuthContext } from '../context/AuthContext';

const Sidebar = ({ isOpen, onClose }) => {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {isOpen && (
        <div 
          className="md:hidden fixed inset-0 bg-black/75 backdrop-blur-md z-40 transition-opacity"
          onClick={onClose}
        />
      )}

      {/* Sidebar Drawer */}
      <aside className={`
        fixed inset-y-0 left-0 z-50 w-[260px] bg-[var(--bg-surface)] border-r border-[var(--border-subtle)] p-5
        flex flex-col justify-between transform transition-transform duration-300 ease-in-out
        md:relative md:translate-x-0
        ${isOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        <div className="flex flex-col gap-6">
          {/* Brand Logo Header */}
          <div className="flex items-center justify-between pb-2 border-b border-[var(--border-subtle)]">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-teal-600 to-emerald-400 flex items-center justify-center text-white shadow-lg shadow-emerald-500/20 border border-white/20">
                <Sparkles size={22} />
              </div>
              <div>
                <span className="font-extrabold text-lg text-white tracking-tight flex items-center gap-1">
                  Expense<span className="text-emerald-400">AI</span>
                </span>
                <span className="text-[10px] block text-[var(--text-subtle)] font-medium uppercase tracking-wider">
                  Smart Intelligence
                </span>
              </div>
            </div>

            {/* Mobile Close Button */}
            <button 
              onClick={onClose} 
              className="md:hidden p-1.5 rounded-lg text-[var(--text-muted)] hover:text-white hover:bg-slate-800 transition-colors"
            >
              <X size={20} />
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="flex flex-col gap-1.5 mt-2">
            <p className="text-[11px] font-bold text-[var(--text-subtle)] uppercase tracking-wider px-3 mb-1">
              Core Workspace
            </p>
            <NavLink 
              to="/" 
              onClick={onClose}
              className={({ isActive }) => `
                flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-semibold text-sm transition-all duration-200
                ${isActive 
                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 shadow-sm' 
                  : 'text-[var(--text-muted)] hover:text-white hover:bg-slate-800/50'}
              `}
            >
              <LayoutDashboard size={18} />
              <span>Dashboard</span>
            </NavLink>

            <NavLink 
              to="/transactions" 
              onClick={onClose}
              className={({ isActive }) => `
                flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-semibold text-sm transition-all duration-200
                ${isActive 
                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 shadow-sm' 
                  : 'text-[var(--text-muted)] hover:text-white hover:bg-slate-800/50'}
              `}
            >
              <Receipt size={18} />
              <span>Transactions</span>
            </NavLink>
          </nav>

          {/* AI Parser Engine Info Card */}
          <div className="mt-4 p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 relative overflow-hidden">
            <div className="flex items-center gap-2 text-teal-400 font-bold text-xs mb-1">
              <ShieldCheck size={16} />
              <span>Bank Statement Parser</span>
            </div>
            <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
              Automated CSV & PDF bank statement extraction with rule-based learning.
            </p>
          </div>
        </div>
        
        {/* User Account Footer */}
        {user && (
          <div className="pt-4 border-t border-[var(--border-subtle)]">
            <div className="flex items-center gap-3 mb-3 p-2 rounded-xl bg-slate-900/60 border border-slate-800/80">
              <div className="w-9 h-9 rounded-lg bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center text-white font-bold text-xs shadow-sm">
                {user.name ? user.name.charAt(0).toUpperCase() : 'U'}
              </div>
              <div className="overflow-hidden flex-1">
                <p className="font-semibold text-xs text-white truncate">{user.name}</p>
                <p className="text-[11px] text-[var(--text-subtle)] truncate">{user.email}</p>
              </div>
            </div>

            <button 
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 p-2.5 rounded-xl bg-rose-500/10 text-rose-400 border border-rose-500/20 text-xs font-semibold hover:bg-rose-500/20 transition-all cursor-pointer"
            >
              <LogOut size={16} />
              <span>Sign Out</span>
            </button>
          </div>
        )}
      </aside>
    </>
  );
};

export default Sidebar;
