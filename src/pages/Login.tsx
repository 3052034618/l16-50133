import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  BookOpen,
  BookMarked,
  GraduationCap,
  User,
  Lock,
  Eye,
  EyeOff,
  Library,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { cn } from '@/lib/utils';

type Role = 'librarian' | 'reader';

export default function Login() {
  const { login, isAuthenticated, user } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: Location })?.from?.pathname;

  const [role, setRole] = useState<Role>('reader');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isAuthenticated && user) {
      const redirectPath = from || (user.role === 'librarian' ? '/librarian/dashboard' : '/reader/search');
      navigate(redirectPath, { replace: true });
    }
  }, [isAuthenticated, user, navigate, from]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login(username, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : '登录失败，请重试');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-library-ivory">
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden bg-gradient-to-br from-library-ink-green via-library-deep-green to-library-forest-green">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-20 left-10 w-72 h-72 bg-library-pale-green rounded-full blur-3xl" />
          <div className="absolute bottom-20 right-10 w-96 h-96 bg-library-mint-green rounded-full blur-3xl" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-library-light-green rounded-full blur-3xl opacity-30" />
        </div>

        <div className="absolute top-0 left-0 w-full h-full opacity-5">
          <div
            className="w-full h-full"
            style={{
              backgroundImage:
                'repeating-linear-gradient(0deg, transparent, transparent 50px, rgba(255,255,255,0.1) 50px, rgba(255,255,255,0.1) 51px), repeating-linear-gradient(90deg, transparent, transparent 50px, rgba(255,255,255,0.1) 50px, rgba(255,255,255,0.1) 51px)',
            }}
          />
        </div>

        <div className="relative z-10 flex flex-col justify-between p-12 xl:p-16 w-full">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/10 backdrop-blur-sm flex items-center justify-center border border-white/20">
              <Library className="w-8 h-8 text-library-pale-green" />
            </div>
            <div>
              <h1 className="font-song text-2xl font-bold text-white">智慧图书馆</h1>
              <p className="text-library-pale-green/70 text-sm">Smart Library System</p>
            </div>
          </div>

          <div className="space-y-8 max-w-lg">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 backdrop-blur-sm border border-white/20">
                <Sparkles className="w-4 h-4 text-library-soft-gold" />
                <span className="text-sm text-library-pale-green">开启您的阅读之旅</span>
              </div>
              <h2 className="font-song text-4xl xl:text-5xl font-bold text-white leading-tight">
                知识的海洋
                <br />
                <span className="text-library-mint-green">从此启航</span>
              </h2>
              <p className="text-library-pale-green/80 text-lg leading-relaxed">
                海量藏书，智能检索，便捷借阅。让每一本书都能找到它的读者，让每一位读者都能发现心仪的书籍。
              </p>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="p-5 rounded-2xl bg-white/5 backdrop-blur-sm border border-white/10 hover:bg-white/10 transition-colors">
                <BookOpen className="w-8 h-8 text-library-light-green mb-3" />
                <div className="text-3xl font-bold text-white">10万+</div>
                <div className="text-xs text-library-pale-green/60 mt-1">馆藏图书</div>
              </div>
              <div className="p-5 rounded-2xl bg-white/5 backdrop-blur-sm border border-white/10 hover:bg-white/10 transition-colors">
                <BookMarked className="w-8 h-8 text-library-soft-gold mb-3" />
                <div className="text-3xl font-bold text-white">5000+</div>
                <div className="text-xs text-library-pale-green/60 mt-1">注册读者</div>
              </div>
              <div className="p-5 rounded-2xl bg-white/5 backdrop-blur-sm border border-white/10 hover:bg-white/10 transition-colors">
                <GraduationCap className="w-8 h-8 text-library-pale-green mb-3" />
                <div className="text-3xl font-bold text-white">98%</div>
                <div className="text-xs text-library-pale-green/60 mt-1">借阅满意度</div>
              </div>
            </div>

            <div className="flex items-center gap-4 text-sm text-library-pale-green/60">
              <div className="flex -space-x-2">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="w-8 h-8 rounded-full border-2 border-library-deep-green bg-gradient-to-br from-library-forest-green to-library-mint-green flex items-center justify-center text-xs font-medium text-white"
                  >
                    {String.fromCharCode(64 + i)}
                  </div>
                ))}
              </div>
              <span>已有 5,000+ 读者加入我们</span>
            </div>
          </div>

          <div className="text-library-pale-green/50 text-sm">
            © 2024 智慧图书馆管理系统. All rights reserved.
          </div>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-6 sm:p-8 lg:p-12">
        <div className="w-full max-w-md space-y-8">
          <div className="lg:hidden flex items-center justify-center gap-3 mb-8">
            <div className="w-12 h-12 rounded-xl bg-library-ink-green flex items-center justify-center">
              <Library className="w-7 h-7 text-library-pale-green" />
            </div>
            <div>
              <h1 className="font-song text-xl font-bold text-library-ink-green">智慧图书馆</h1>
              <p className="text-library-slate-light text-xs">Smart Library System</p>
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="font-song text-3xl font-bold text-library-ink-green">欢迎回来</h2>
            <p className="text-library-slate-light">请登录您的账户以继续</p>
          </div>

          <div className="p-1.5 bg-library-cream rounded-xl flex">
            <button
              onClick={() => setRole('reader')}
              className={cn(
                'flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all duration-200',
                role === 'reader'
                  ? 'bg-white text-library-ink-green shadow-sm'
                  : 'text-library-slate-light hover:text-library-slate'
              )}
            >
              <User className="w-4 h-4" />
              读者登录
            </button>
            <button
              onClick={() => setRole('librarian')}
              className={cn(
                'flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all duration-200',
                role === 'librarian'
                  ? 'bg-white text-library-ink-green shadow-sm'
                  : 'text-library-slate-light hover:text-library-slate'
              )}
            >
              <GraduationCap className="w-4 h-4" />
              馆员登录
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <label className="block text-sm font-medium text-library-slate">
                {role === 'librarian' ? '工号 / 用户名' : '学号 / 用户名'}
              </label>
              <div className="relative">
                <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-library-slate-light" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={role === 'librarian' ? '请输入工号或用户名' : '请输入学号或用户名'}
                  className="w-full pl-12 pr-4 py-3 bg-white border border-library-cream rounded-xl text-library-slate placeholder:text-library-slate-light/60 focus:outline-none focus:ring-2 focus:ring-library-forest-green/30 focus:border-library-forest-green transition-all"
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-medium text-library-slate">密码</label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-library-slate-light" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="请输入密码"
                  className="w-full pl-12 pr-12 py-3 bg-white border border-library-cream rounded-xl text-library-slate placeholder:text-library-slate-light/60 focus:outline-none focus:ring-2 focus:ring-library-forest-green/30 focus:border-library-forest-green transition-all"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-library-slate-light hover:text-library-slate transition-colors"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-library-danger-red flex items-center gap-2 animate-fade-in">
                <span className="w-1.5 h-1.5 rounded-full bg-library-danger-red shrink-0" />
                {error}
              </div>
            )}

            <div className="flex items-center justify-between text-sm">
              <label className="flex items-center gap-2 text-library-slate cursor-pointer">
                <input
                  type="checkbox"
                  className="w-4 h-4 rounded border-library-cream text-library-forest-green focus:ring-library-forest-green/30"
                />
                记住我
              </label>
              <a href="#" className="text-library-forest-green hover:text-library-deep-green transition-colors">
                忘记密码？
              </a>
            </div>

            <button
              type="submit"
              disabled={loading}
              className={cn(
                'w-full py-3.5 rounded-xl font-medium text-white transition-all duration-200 flex items-center justify-center gap-2',
                'bg-gradient-to-r from-library-ink-green to-library-deep-green hover:from-library-deep-green hover:to-library-forest-green shadow-lg shadow-library-ink-green/20 hover:shadow-xl hover:shadow-library-ink-green/30',
                loading && 'opacity-70 cursor-not-allowed'
              )}
            >
              {loading ? (
                <>
                  <svg className="w-5 h-5 animate-spin" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                  登录中...
                </>
              ) : (
                <>
                  登 录
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          </form>

          {role === 'reader' && (
            <div className="text-center text-sm text-library-slate-light">
              还没有账号？
              <Link
                to="/register"
                className="text-library-forest-green hover:text-library-deep-green font-medium transition-colors ml-1"
              >
                立即注册
              </Link>
            </div>
          )}

          <div className="pt-4 border-t border-library-cream/80">
            <p className="text-xs text-center text-library-slate-light/70">
              登录即表示您同意我们的
              <a href="#" className="text-library-forest-green hover:underline mx-1">
                服务条款
              </a>
              和
              <a href="#" className="text-library-forest-green hover:underline mx-1">
                隐私政策
              </a>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
