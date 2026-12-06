import { NavLink, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Receipt, LogOut, X, ShieldCheck, Settings } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

const Sidebar = ({ isOpen, onClose }: SidebarProps) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    void logout();
    navigate('/login');
  };

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-ink/40 md:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`
        fixed inset-y-0 left-0 z-50 flex w-[248px] flex-col justify-between border-r border-rule bg-paper-raised p-4
        transform transition-transform duration-200 ease-out
        md:relative md:translate-x-0
        ${isOpen ? 'translate-x-0' : '-translate-x-full'}
      `}
      >
        <div className="flex flex-col gap-5">
          <div className="flex items-center justify-between border-b border-rule pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-[5px] border border-stamp-deep bg-stamp font-display text-base font-extrabold text-paper-raised">
                ₹
              </div>
              <div>
                <span className="block font-display text-lg font-extrabold leading-none tracking-tight text-ink">
                  ExpenseAI
                </span>
                <span className="mt-1 block text-[10px] font-medium text-ink-faint">
                  Statement intelligence
                </span>
              </div>
            </div>

            <button
              onClick={onClose}
              className="rounded-[5px] p-1.5 text-ink-faint transition-colors hover:bg-paper-sunken hover:text-ink md:hidden"
              aria-label="Close navigation"
            >
              <X size={18} />
            </button>
          </div>

          <nav className="flex flex-col gap-1">
            <p className="mb-1 px-1 text-[11px] font-semibold text-ink-faint">Workspace</p>
            <NavLink
              to="/"
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-[5px] px-3 py-2 text-sm font-semibold transition-colors ${
                  isActive
                    ? 'border-l-2 border-stamp bg-paper-sunken text-ink'
                    : 'border-l-2 border-transparent text-ink-soft hover:bg-paper-sunken hover:text-ink'
                }`
              }
            >
              <LayoutDashboard size={17} />
              <span>Overview</span>
            </NavLink>

            <NavLink
              to="/transactions"
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-[5px] px-3 py-2 text-sm font-semibold transition-colors ${
                  isActive
                    ? 'border-l-2 border-stamp bg-paper-sunken text-ink'
                    : 'border-l-2 border-transparent text-ink-soft hover:bg-paper-sunken hover:text-ink'
                }`
              }
            >
              <Receipt size={17} />
              <span>Ledger</span>
            </NavLink>

            <NavLink
              to="/settings"
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-[5px] px-3 py-2 text-sm font-semibold transition-colors ${
                  isActive
                    ? 'border-l-2 border-stamp bg-paper-sunken text-ink'
                    : 'border-l-2 border-transparent text-ink-soft hover:bg-paper-sunken hover:text-ink'
                }`
              }
            >
              <Settings size={17} />
              <span>Settings</span>
            </NavLink>
          </nav>

          <div className="rounded-[5px] border border-rule bg-paper p-3">
            <div className="mb-1 flex items-center gap-1.5 font-display text-xs font-bold text-ink">
              <ShieldCheck size={14} className="text-credit" />
              <span>Privacy first</span>
            </div>
            <p className="text-[11px] leading-relaxed text-ink-soft">
              Uploads merge forever. AI is off unless you enable it in Settings.
            </p>
          </div>
        </div>

        {user && (
          <div className="border-t border-rule pt-3">
            <div className="mb-3 flex items-center gap-2.5 rounded-[5px] border border-rule bg-paper p-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-[4px] bg-ink font-display text-xs font-bold text-paper-raised">
                {user.name ? user.name.charAt(0).toUpperCase() : 'U'}
              </div>
              <div className="flex-1 overflow-hidden">
                <p className="truncate text-xs font-semibold text-ink">{user.name}</p>
                <p className="truncate text-[11px] text-ink-faint">{user.email}</p>
              </div>
            </div>

            <button
              onClick={handleLogout}
              className="flex w-full items-center justify-center gap-2 rounded-[5px] border border-debit/30 bg-debit/10 px-3 py-2 text-xs font-semibold text-debit transition-colors hover:bg-debit/20"
            >
              <LogOut size={15} />
              <span>Sign out</span>
            </button>
          </div>
        )}
      </aside>
    </>
  );
};

export default Sidebar;
