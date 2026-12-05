import { useLocation } from 'react-router-dom';
import { Menu, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface HeaderProps {
  onOpenMobileMenu: () => void;
  onOpenUpload?: () => void;
}

const Header = ({ onOpenMobileMenu, onOpenUpload }: HeaderProps) => {
  const { user } = useAuth();
  const location = useLocation();

  const getPageDetails = () => {
    switch (location.pathname) {
      case '/':
        return {
          title: 'Statement overview',
          subtitle: 'What came in and what went out.',
        };
      case '/transactions':
        return {
          title: 'The ledger',
          subtitle: 'Every entry, open to correction.',
        };
      default:
        return { title: 'ExpenseAI', subtitle: 'Statement intelligence' };
    }
  };

  const page = getPageDetails();

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-rule bg-paper-raised px-4 py-3 md:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          onClick={onOpenMobileMenu}
          className="shrink-0 rounded-[5px] border border-rule bg-paper-sunken p-2 text-ink-soft transition-colors hover:border-rule-strong hover:text-ink md:hidden"
          aria-label="Open navigation menu"
        >
          <Menu size={18} />
        </button>

        <div className="min-w-0">
          <h1 className="truncate font-display text-lg font-bold leading-tight tracking-tight text-ink md:text-xl">
            {page.title}
          </h1>
          <p className="mt-0.5 hidden truncate text-xs text-ink-soft sm:block">{page.subtitle}</p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-3">
        {onOpenUpload && (
          <button onClick={onOpenUpload} className="btn-emerald px-3.5 py-2 text-xs md:text-sm">
            <Upload size={15} />
            <span className="hidden sm:inline">Import statement</span>
          </button>
        )}

        {user && (
          <div className="flex items-center gap-2 border-l border-rule pl-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-[5px] bg-ink font-display text-xs font-bold text-paper-raised">
              {user.name ? user.name.charAt(0).toUpperCase() : 'U'}
            </div>
            <span className="hidden max-w-[120px] truncate text-xs font-semibold text-ink lg:inline">
              {user.name}
            </span>
          </div>
        )}
      </div>
    </header>
  );
};

export default Header;
