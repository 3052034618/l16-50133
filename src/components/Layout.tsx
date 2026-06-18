import { useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  BookOpen,
  BookPlus,
  Repeat,
  Clock,
  AlertTriangle,
  Users,
  BarChart3,
  Search,
  Bell,
  User,
  LogOut,
  Settings,
  ChevronDown,
  Menu,
  X,
  Search as SearchIcon,
  Calendar,
  Bookmark,
  UserCircle,
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { cn } from '@/lib/utils';

const librarianMenu = [
  { path: '/librarian/dashboard', label: '控制台', icon: LayoutDashboard },
  { path: '/librarian/books', label: '馆藏管理', icon: BookOpen },
  { path: '/librarian/books/new', label: '录入新书', icon: BookPlus },
  { path: '/librarian/borrow', label: '借还办理', icon: Repeat },
  { path: '/librarian/renewals', label: '续借审核', icon: Clock },
  { path: '/librarian/damages', label: '赔偿管理', icon: AlertTriangle },
  { path: '/librarian/readers', label: '读者管理', icon: Users },
  { path: '/librarian/reports', label: '统计报表', icon: BarChart3 },
];

const readerMenu = [
  { path: '/reader/search', label: '图书搜索', icon: Search },
  { path: '/reader/borrows', label: '我的借阅', icon: Calendar },
  { path: '/reader/reservations', label: '我的预约', icon: Bookmark },
  { path: '/reader/profile', label: '个人中心', icon: UserCircle },
];

export default function Layout() {
  const { user, logout, isAuthenticated } = useAuthStore();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const menu = user?.role === 'librarian' ? librarianMenu : readerMenu;
  const isLibrarian = user?.role === 'librarian';

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    const searchPath = isLibrarian
      ? `/librarian/books?q=${encodeURIComponent(searchQuery)}`
      : `/reader/search?q=${encodeURIComponent(searchQuery)}`;
    navigate(searchPath);
    setSearchQuery('');
  };

  if (!isAuthenticated || !user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-library-ivory flex">
      <aside
        className={cn(
          'fixed lg:static inset-y-0 left-0 z-40 bg-library-ink-green text-white transition-all duration-300 flex flex-col',
          sidebarOpen ? 'w-64' : 'w-0 lg:w-20 overflow-hidden'
        )}
      >
        <div className="h-16 flex items-center justify-between px-4 border-b border-library-deep-green/50">
          <div className={cn('flex items-center gap-3', !sidebarOpen && 'lg:justify-center')}>
            <BookOpen className="w-8 h-8 text-library-light-green shrink-0" />
            <span
              className={cn(
                'font-song text-xl font-bold text-library-pale-green whitespace-nowrap transition-opacity',
                !sidebarOpen && 'lg:hidden'
              )}
            >
              图书管理系统
            </span>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-2 hover:bg-library-deep-green rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className={cn('px-3 py-4 border-b border-library-deep-green/50', !sidebarOpen && 'lg:px-2')}>
          <div className={cn('flex items-center gap-3', !sidebarOpen && 'lg:justify-center')}>
            <div className="w-10 h-10 rounded-full bg-library-forest-green flex items-center justify-center shrink-0">
              <User className="w-5 h-5" />
            </div>
            <div className={cn('min-w-0', !sidebarOpen && 'lg:hidden')}>
              <p className="font-medium text-white truncate">{user.name}</p>
              <p className="text-xs text-library-pale-green/80">
                {isLibrarian ? '馆员' : '读者'}
              </p>
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {menu.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200',
                  !sidebarOpen && 'lg:justify-center lg:px-2',
                  isActive
                    ? 'bg-library-forest-green text-white shadow-lg shadow-library-forest-green/30'
                    : 'text-library-pale-green/80 hover:bg-library-deep-green/60 hover:text-white'
                )
              }
              title={item.label}
            >
              <item.icon className="w-5 h-5 shrink-0" />
              <span
                className={cn(
                  'text-sm font-medium whitespace-nowrap',
                  !sidebarOpen && 'lg:hidden'
                )}
              >
                {item.label}
              </span>
            </NavLink>
          ))}
        </nav>

        <div className={cn('px-3 py-4 border-t border-library-deep-green/50', !sidebarOpen && 'lg:px-2')}>
          <button
            onClick={handleLogout}
            className={cn(
              'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-library-pale-green/80 hover:bg-library-deep-green/60 hover:text-white transition-all duration-200',
              !sidebarOpen && 'lg:justify-center'
            )}
            title="退出登录"
          >
            <LogOut className="w-5 h-5 shrink-0" />
            <span className={cn('text-sm font-medium', !sidebarOpen && 'lg:hidden')}>
              退出登录
            </span>
          </button>
        </div>
      </aside>

      {!sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 lg:hidden"
          onClick={() => setSidebarOpen(true)}
        />
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-library-cream/80 flex items-center justify-between px-4 lg:px-6 sticky top-0 z-20 shadow-sm">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-2 hover:bg-library-cream rounded-lg transition-colors text-library-slate"
            >
              <Menu className="w-5 h-5" />
            </button>

            <form onSubmit={handleSearch} className="hidden md:block">
              <div className="relative">
                <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-library-slate-light" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="搜索图书、ISBN、作者..."
                  className="w-64 lg:w-80 pl-10 pr-4 py-2 bg-library-ivory border border-library-cream rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-library-forest-green/30 focus:border-library-forest-green transition-all"
                />
              </div>
            </form>
          </div>

          <div className="flex items-center gap-2">
            <button className="relative p-2 hover:bg-library-cream rounded-lg transition-colors text-library-slate">
              <Bell className="w-5 h-5" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-library-danger-red rounded-full" />
            </button>

            <div className="relative">
              <button
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                className="flex items-center gap-2 p-1.5 pr-3 hover:bg-library-cream rounded-lg transition-colors"
              >
                <div className="w-8 h-8 rounded-full bg-library-forest-green flex items-center justify-center">
                  <User className="w-4 h-4 text-white" />
                </div>
                <div className="hidden sm:block text-left">
                  <p className="text-sm font-medium text-library-slate">{user.name}</p>
                  <p className="text-xs text-library-slate-light">
                    {isLibrarian ? '馆员' : '读者'}
                  </p>
                </div>
                <ChevronDown
                  className={cn(
                    'w-4 h-4 text-library-slate-light transition-transform',
                    userMenuOpen && 'rotate-180'
                  )}
                />
              </button>

              {userMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setUserMenuOpen(false)}
                  />
                  <div className="absolute right-0 top-full mt-2 w-48 bg-white rounded-xl shadow-card-hover border border-library-cream/80 py-2 z-20 animate-fade-in">
                    <NavLink
                      to={isLibrarian ? '/librarian/profile' : '/reader/profile'}
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-3 px-4 py-2.5 text-sm text-library-slate hover:bg-library-ivory transition-colors"
                    >
                      <UserCircle className="w-4 h-4" />
                      个人中心
                    </NavLink>
                    <NavLink
                      to={isLibrarian ? '/librarian/settings' : '/reader/settings'}
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-3 px-4 py-2.5 text-sm text-library-slate hover:bg-library-ivory transition-colors"
                    >
                      <Settings className="w-4 h-4" />
                      账号设置
                    </NavLink>
                    <div className="my-1 border-t border-library-cream/80" />
                    <button
                      onClick={() => {
                        setUserMenuOpen(false);
                        handleLogout();
                      }}
                      className="flex items-center gap-3 px-4 py-2.5 text-sm text-library-danger-red hover:bg-red-50 w-full transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                      退出登录
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 overflow-auto">
          <div className="animate-fade-in">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
