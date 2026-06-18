import { useState, useEffect } from 'react';
import {
  UserCircle,
  User,
  Mail,
  Phone,
  CalendarDays,
  User as UserIcon,
  Lock,
  KeyRound,
  Eye,
  EyeOff,
  DollarSign,
  Bell,
  CheckCircle,
  XCircle,
  Loader2,
  CreditCard,
  Settings,
  BookOpen,
  Clock,
  AlertTriangle,
  Info,
  AlertCircle,
  Check,
  Edit3,
  Save,
  X,
} from 'lucide-react';
import { getFines, payFine, updateProfile, changePassword, getNotifications, markNotificationRead } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import { cn } from '@/lib/utils';
import type { Fine, Notification } from '@shared/types';

type TabType = 'profile' | 'password' | 'fines' | 'notifications';

interface FineWithDetails extends Fine {
  readerName?: string;
  readerUsername?: string;
  borrowDate?: string;
  dueDate?: string;
  returnDate?: string;
  barcode?: string;
  bookId?: number;
  title?: string;
  isbn?: string;
}

interface NotificationWithDetails extends Notification {
  read: boolean;
}

const typeLabelMap: Record<Fine['type'], { label: string; className: string; icon: React.ElementType }> = {
  overdue: { label: '逾期罚款', className: 'bg-orange-100 text-orange-700', icon: Clock },
  damage: { label: '损坏赔偿', className: 'bg-amber-100 text-amber-700', icon: AlertTriangle },
  lost: { label: '遗失赔偿', className: 'bg-red-100 text-red-700', icon: XCircle },
};

const notificationTypeMap: Record<Notification['type'], { className: string; icon: React.ElementType }> = {
  info: { className: 'bg-blue-100 text-blue-700', icon: Info },
  warning: { className: 'bg-amber-100 text-amber-700', icon: AlertTriangle },
  urgent: { className: 'bg-red-100 text-red-700', icon: AlertCircle },
};

export default function Profile() {
  const { user, fetchMe } = useAuthStore();
  const [activeTab, setActiveTab] = useState<TabType>('profile');
  const [fines, setFines] = useState<FineWithDetails[]>([]);
  const [summary, setSummary] = useState({ unpaidTotal: 0, paidTotal: 0, unpaidCount: 0, totalCount: 0 });
  const [notifications, setNotifications] = useState<NotificationWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [payLoading, setPayLoading] = useState<number | null>(null);
  const [showPayModal, setShowPayModal] = useState<FineWithDetails | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileEditMode, setProfileEditMode] = useState(false);

  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showOldPassword, setShowOldPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordErrors, setPasswordErrors] = useState<{ [key: string]: string }>({});

  const showToastMsg = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    if (user) {
      setName(user.name);
      setEmail(user.email);
      setPhone(user.phone || '');
    }
  }, [user]);

  const fetchData = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [finesRes, notificationsData] = await Promise.all([
        fetch(`/api/fines?page=1&pageSize=100`, {
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
        }).then((r) => r.json()),
        getNotifications().catch(() => []),
      ]);

      if (finesRes?.success && finesRes?.data) {
        setFines(
          finesRes.data.list.map((row: any): FineWithDetails => ({
            id: row.id,
            borrowId: row.borrow_id,
            readerId: row.reader_id,
            type: row.type,
            amount: row.amount,
            paid: row.paid ? true : false,
            paidAt: row.paid_at,
            createdAt: row.created_at,
            description: row.description,
            readerName: row.reader_name,
            readerUsername: row.reader_username,
            borrowDate: row.borrow_date,
            dueDate: row.due_date,
            returnDate: row.return_date,
            barcode: row.barcode,
            bookId: row.book_id,
            title: row.title,
            isbn: row.isbn,
          }))
        );
        setSummary(finesRes.data.summary || { unpaidTotal: 0, paidTotal: 0, unpaidCount: 0, totalCount: 0 });
      }
      setNotifications(Array.isArray(notificationsData) ? notificationsData as NotificationWithDetails[] : []);
    } catch (err) {
      console.error('获取数据失败:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [user]);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileLoading(true);
    try {
      await updateProfile({ name, email, phone: phone || undefined });
      await fetchMe();
      setProfileEditMode(false);
      showToastMsg('success', '个人资料已更新');
    } catch (err) {
      showToastMsg('error', err instanceof Error ? err.message : '更新失败');
    } finally {
      setProfileLoading(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: { [key: string]: string } = {};
    if (!oldPassword) errors.oldPassword = '请输入原密码';
    if (!newPassword) errors.newPassword = '请输入新密码';
    if (newPassword.length < 6) errors.newPassword = '新密码至少6位';
    if (newPassword !== confirmPassword) errors.confirmPassword = '两次密码不一致';
    setPasswordErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setPasswordLoading(true);
    try {
      await changePassword({ oldPassword, newPassword });
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToastMsg('success', '密码修改成功');
    } catch (err) {
      showToastMsg('error', err instanceof Error ? err.message : '修改失败');
    } finally {
      setPasswordLoading(false);
    }
  };

  const handlePay = async () => {
    if (!showPayModal) return;
    setPayLoading(showPayModal.id);
    try {
      await payFine(showPayModal.id);
      setShowPayModal(null);
      showToastMsg('success', '缴费成功');
      await fetchData();
    } catch (err) {
      showToastMsg('error', err instanceof Error ? err.message : '缴费失败');
    } finally {
      setPayLoading(null);
    }
  };

  const handleMarkRead = async (id: number) => {
    markNotificationRead(id).catch(() => {});
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  };

  const unpaidFines = fines.filter((f) => !f.paid);
  const unreadNotifications = notifications.filter((n) => !n.read).length;

  const tabs: { key: TabType; label: string; icon: React.ElementType; badge?: number }[] = [
    { key: 'profile', label: '资料修改', icon: Settings },
    { key: 'password', label: '密码修改', icon: Lock },
    { key: 'fines', label: '欠费记录', icon: DollarSign, badge: summary.unpaidCount || 0 },
    { key: 'notifications', label: '消息通知', icon: Bell, badge: unreadNotifications || 0 },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-10 h-10 text-library-forest-green animate-spin" />
          <p className="text-library-slate-light text-sm">正在加载个人中心...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {toast && (
        <div
          className={cn(
            'fixed top-20 right-6 z-50 p-4 rounded-xl shadow-lg animate-slide-in-right',
            toast.type === 'success'
              ? 'bg-library-pale-green text-library-deep-green border border-library-forest-green/30'
              : 'bg-red-50 text-library-danger-red border border-red-200'
          )}
        >
          <div className="flex items-center gap-2">
            {toast.type === 'success' ? (
              <CheckCircle className="w-5 h-5" />
            ) : (
              <AlertCircle className="w-5 h-5" />
            )}
            <span className="font-medium">{toast.message}</span>
          </div>
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-6">
        <div className="lg:w-80 shrink-0">
          <div className="card p-6 sticky top-4">
            <div className="text-center">
              <div className="relative inline-block">
                <div className="w-28 h-28 rounded-2xl bg-gradient-to-br from-library-ink-green via-library-deep-green to-library-forest-green flex items-center justify-center mx-auto shadow-lg">
                  <UserCircle className="w-16 h-16 text-white" />
                </div>
                <div className="absolute -bottom-2 -right-2 w-8 h-8 rounded-full bg-library-warm-gold border-4 border-white flex items-center justify-center shadow-md">
                  <BookOpen className="w-4 h-4 text-white" />
                </div>
              </div>
              <h2 className="font-song text-xl font-bold text-library-ink-green mt-4">
                {user?.name}
              </h2>
              <span className="inline-block mt-1 px-3 py-0.5 rounded-full text-xs font-medium bg-library-pale-green text-library-deep-green">
                注册读者
              </span>
            </div>

            <div className="mt-6 space-y-3.5 text-sm border-t border-library-cream/80 pt-5">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-library-ivory flex items-center justify-center shrink-0">
                  <UserIcon className="w-4 h-4 text-library-forest-green" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs text-library-slate-light">账号</div>
                  <div className="font-medium text-library-slate truncate">{user?.username}</div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-library-ivory flex items-center justify-center shrink-0">
                  <Mail className="w-4 h-4 text-library-forest-green" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs text-library-slate-light">邮箱</div>
                  <div className="font-medium text-library-slate truncate">{user?.email}</div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-library-ivory flex items-center justify-center shrink-0">
                  <Phone className="w-4 h-4 text-library-forest-green" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs text-library-slate-light">电话</div>
                  <div className="font-medium text-library-slate truncate">{user?.phone || '未填写'}</div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-library-ivory flex items-center justify-center shrink-0">
                  <CalendarDays className="w-4 h-4 text-library-forest-green" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs text-library-slate-light">注册日期</div>
                  <div className="font-medium text-library-slate">
                    {user?.createdAt ? new Date(user.createdAt).toLocaleDateString('zh-CN') : '-'}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2 pt-5 border-t border-library-cream/80">
              <div className="text-center p-3 rounded-xl bg-library-ivory">
                <div className="text-xl font-bold text-library-ink-green">{summary.totalCount || 0}</div>
                <div className="text-xs text-library-slate-light mt-0.5">欠费记录</div>
              </div>
              <div className="text-center p-3 rounded-xl bg-library-pale-green/40">
                <div className="text-xl font-bold text-library-deep-green">{summary.unpaidCount || 0}</div>
                <div className="text-xs text-library-slate-light mt-0.5">待缴费</div>
              </div>
              <div className="text-center p-3 rounded-xl bg-amber-50">
                <div className="text-xl font-bold text-library-warning-amber">
                  ¥{(summary.unpaidTotal || 0).toFixed(2)}
                </div>
                <div className="text-xs text-library-slate-light mt-0.5">待缴金额</div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex-1 min-w-0">
          <div className="card overflow-hidden">
            <div className="p-1.5 bg-library-ivory border-b border-library-cream/80 m-3 rounded-xl">
              <div className="flex flex-wrap gap-1">
                {tabs.map((tab) => {
                  const TabIcon = tab.icon;
                  return (
                    <button
                      key={tab.key}
                      onClick={() => setActiveTab(tab.key as TabType)}
                      className={cn(
                        'flex-1 min-w-[120px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 relative',
                        activeTab === tab.key
                          ? 'bg-white text-library-ink-green shadow-sm'
                          : 'text-library-slate-light hover:text-library-slate'
                      )}
                    >
                      <TabIcon className="w-4 h-4" />
                      {tab.label}
                      {tab.badge && tab.badge > 0 && (
                        <span className={cn(
                          'absolute top-1.5 -mr-1 inline-flex items-center justify-center min-w-[18px] h-[18px] rounded-full text-[10px] font-bold',
                          activeTab === tab.key
                            ? 'bg-library-danger-red text-white'
                            : 'bg-library-forest-green text-white'
                        )}>
                          {tab.badge > 99 ? '99+' : tab.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-6">
              {activeTab === 'profile' && (
                <form onSubmit={handleUpdateProfile} className="space-y-5 max-w-xl animate-fade-in">
                  <div className="flex items-center justify-between mb-2">
                    <div>
                      <h3 className="font-song text-lg font-bold text-library-ink-green">
                        个人资料
                      </h3>
                      <p className="text-sm text-library-slate-light">修改您的基本信息</p>
                    </div>
                    {!profileEditMode ? (
                      <button
                        type="button"
                        onClick={() => setProfileEditMode(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border-2 border-library-cream text-sm font-medium text-library-slate hover:bg-library-ivory transition-colors"
                      >
                        <Edit3 className="w-4 h-4" />
                        编辑资料
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setProfileEditMode(false);
                          setName(user?.name || '');
                          setEmail(user?.email || '');
                          setPhone(user?.phone || '');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium text-library-slate-light hover:text-library-slate hover:bg-library-ivory transition-colors"
                      >
                        <X className="w-4 h-4" />
                        取消
                      </button>
                    )}
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-library-slate mb-1.5">
                        姓名 <span className="text-library-danger-red">*</span>
                      </label>
                      <div className="relative">
                        <UserIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-library-slate-light" />
                        <input
                          type="text"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          disabled={!profileEditMode}
                          className={cn(
                            'w-full pl-11 pr-4 py-2.5 border-2 rounded-lg bg-white transition-colors',
                            profileEditMode
                              ? 'border-gray-200 focus:border-library-forest-green focus:ring-0 focus:outline-none'
                              : 'border-library-cream bg-library-ivory cursor-not-allowed'
                          )}
                          placeholder="请输入姓名"
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-library-slate mb-1.5">
                        邮箱 <span className="text-library-danger-red">*</span>
                      </label>
                      <div className="relative">
                        <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-library-slate-light" />
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          disabled={!profileEditMode}
                          className={cn(
                            'w-full pl-11 pr-4 py-2.5 border-2 rounded-lg bg-white transition-colors',
                            profileEditMode
                              ? 'border-gray-200 focus:border-library-forest-green focus:ring-0 focus:outline-none'
                              : 'border-library-cream bg-library-ivory cursor-not-allowed'
                          )}
                          placeholder="请输入邮箱"
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-library-slate mb-1.5">
                        联系电话
                      </label>
                      <div className="relative">
                        <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-library-slate-light" />
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          disabled={!profileEditMode}
                          className={cn(
                            'w-full pl-11 pr-4 py-2.5 border-2 rounded-lg bg-white transition-colors',
                            profileEditMode
                              ? 'border-gray-200 focus:border-library-forest-green focus:ring-0 focus:outline-none'
                              : 'border-library-cream bg-library-ivory cursor-not-allowed'
                          )}
                          placeholder="请输入联系电话（选填）"
                        />
                      </div>
                    </div>
                  </div>

                  {profileEditMode && (
                    <div className="pt-2">
                      <button
                        type="submit"
                        disabled={profileLoading}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-medium text-white bg-gradient-to-r from-library-ink-green to-library-deep-green hover:from-library-deep-green hover:to-library-forest-green transition-all disabled:opacity-70 shadow-md hover:shadow-lg"
                      >
                        {profileLoading ? (
                          <>
                            <Loader2 className="w-5 h-5 animate-spin" />
                            保存中
                          </>
                        ) : (
                          <>
                            <Save className="w-5 h-5" />
                            保存修改
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </form>
              )}

              {activeTab === 'password' && (
                <form onSubmit={handleChangePassword} className="space-y-5 max-w-xl animate-fade-in">
                  <div className="mb-2">
                    <h3 className="font-song text-lg font-bold text-library-ink-green">
                      修改密码
                    </h3>
                    <p className="text-sm text-library-slate-light">为了账号安全，建议定期修改密码</p>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-library-slate mb-1.5">
                        原密码 <span className="text-library-danger-red">*</span>
                      </label>
                      <div className="relative">
                        <KeyRound className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-library-slate-light" />
                        <input
                          type={showOldPassword ? 'text' : 'password'}
                          value={oldPassword}
                          onChange={(e) => setOldPassword(e.target.value)}
                          className={cn(
                            'w-full pl-11 pr-12 py-2.5 border-2 rounded-lg bg-white transition-colors',
                            'border-gray-200 focus:border-library-forest-green focus:ring-0 focus:outline-none',
                            passwordErrors.oldPassword && 'border-library-danger-red/60 focus:border-library-danger-red'
                          )}
                          placeholder="请输入原密码"
                        />
                        <button
                          type="button"
                          onClick={() => setShowOldPassword(!showOldPassword)}
                          className="absolute right-4 top-1/2 -translate-y-1/2 text-library-slate-light hover:text-library-slate"
                        >
                          {showOldPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                      {passwordErrors.oldPassword && (
                        <p className="mt-1 text-xs text-library-danger-red">{passwordErrors.oldPassword}</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-library-slate mb-1.5">
                        新密码 <span className="text-library-danger-red">*</span>
                      </label>
                      <div className="relative">
                        <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-library-slate-light" />
                        <input
                          type={showNewPassword ? 'text' : 'password'}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          className={cn(
                            'w-full pl-11 pr-12 py-2.5 border-2 rounded-lg bg-white transition-colors',
                            'border-gray-200 focus:border-library-forest-green focus:ring-0 focus:outline-none',
                            passwordErrors.newPassword && 'border-library-danger-red/60 focus:border-library-danger-red'
                          )}
                          placeholder="请输入新密码（至少6位）"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword(!showNewPassword)}
                          className="absolute right-4 top-1/2 -translate-y-1/2 text-library-slate-light hover:text-library-slate"
                        >
                          {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                      {passwordErrors.newPassword && (
                        <p className="mt-1 text-xs text-library-danger-red">{passwordErrors.newPassword}</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-library-slate mb-1.5">
                        确认新密码 <span className="text-library-danger-red">*</span>
                      </label>
                      <div className="relative">
                        <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-library-slate-light" />
                        <input
                          type={showConfirmPassword ? 'text' : 'password'}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          className={cn(
                            'w-full pl-11 pr-12 py-2.5 border-2 rounded-lg bg-white transition-colors',
                            'border-gray-200 focus:border-library-forest-green focus:ring-0 focus:outline-none',
                            passwordErrors.confirmPassword && 'border-library-danger-red/60 focus:border-library-danger-red'
                          )}
                          placeholder="请再次输入新密码"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          className="absolute right-4 top-1/2 -translate-y-1/2 text-library-slate-light hover:text-library-slate"
                        >
                          {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                      {passwordErrors.confirmPassword && (
                        <p className="mt-1 text-xs text-library-danger-red">{passwordErrors.confirmPassword}</p>
                      )}
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-library-pale-green/30 text-xs text-library-deep-green">
                    <div className="flex gap-2">
                      <Info className="w-4 h-4 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-medium mb-1">密码安全提示：</div>
                        <ul className="list-disc list-inside space-y-0.5 text-library-deep-green/80">
                          <li>密码长度至少6位</li>
                          <li>建议包含字母、数字和特殊字符的组合</li>
                          <li>请勿使用过于简单的密码如 123456</li>
                        </ul>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={passwordLoading}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-medium text-white bg-gradient-to-r from-library-ink-green to-library-deep-green hover:from-library-deep-green hover:to-library-forest-green transition-all disabled:opacity-70 shadow-md hover:shadow-lg"
                    >
                      {passwordLoading ? (
                        <>
                          <Loader2 className="w-5 h-5 animate-spin" />
                          修改中
                        </>
                      ) : (
                        <>
                          <KeyRound className="w-5 h-5" />
                          修改密码
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}

              {activeTab === 'fines' && (
                <div className="space-y-5 animate-fade-in">
                  <div className="flex items-center justify-between mb-2">
                    <div>
                      <h3 className="font-song text-lg font-bold text-library-ink-green">
                        欠费记录
                      </h3>
                      <p className="text-sm text-library-slate-light">查看您的欠费和缴费情况</p>
                    </div>
                    {summary.unpaidCount > 0 && (
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-library-slate-light">待缴总额：</span>
                        <span className="font-bold text-lg text-library-danger-red">
                          ¥{(summary.unpaidTotal || 0).toFixed(2)}
                        </span>
                      </div>
                    )}
                  </div>

                  {fines.length === 0 ? (
                    <div className="text-center py-16">
                      <div className="w-20 h-20 rounded-full bg-library-ivory flex items-center justify-center mx-auto mb-4">
                        <DollarSign className="w-10 h-10 text-library-slate-light" />
                      </div>
                      <h4 className="text-lg font-medium text-library-slate mb-2">
                        暂无欠费记录
                      </h4>
                      <p className="text-library-slate-light text-sm">
                        您的信用记录良好，请继续保持！</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto -mx-6">
                      <div className="min-w-full px-6">
                        <table className="w-full">
                          <thead>
                            <tr className="bg-library-cream/60">
                              <th className="table-header rounded-l-xl">类型</th>
                              <th className="table-header">关联借阅</th>
                              <th className="table-header">金额</th>
                              <th className="table-header">创建时间</th>
                              <th className="table-header rounded-r-xl text-right">状态 / 操作</th>
                            </tr>
                          </thead>
                          <tbody>
                            {fines.map((fine, idx) => {
                              const typeInfo = typeLabelMap[fine.type];
                              const TypeIcon = typeInfo.icon;
                              return (
                                <tr
                                  key={fine.id}
                                  className={cn(
                                    idx % 2 === 1 ? 'bg-library-ivory/30' : '',
                                    !fine.paid && 'bg-red-50/60'
                                  )}
                                >
                                  <td className="table-cell">
                                    <span className={cn('inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium', typeInfo.className)}>
                                      <TypeIcon className="w-3.5 h-3.5" />
                                      {typeInfo.label}
                                    </span>
                                  </td>
                                  <td className="table-cell">
                                    {fine.title ? (
                                      <div>
                                        <div className="font-medium text-library-ink-green text-sm line-clamp-1">
                                          {fine.title}
                                        </div>
                                        {fine.barcode && (
                                          <div className="text-xs text-library-slate-light font-mono mt-0.5">
                                            条码：{fine.barcode}
                                          </div>
                                        )}
                                      </div>
                                    ) : (
                                      <span className="text-library-slate-light text-sm">
                                        {fine.description || '-'}
                                      </span>
                                    )}
                                  </td>
                                  <td className="table-cell">
                                    <span className={cn(
                                      'text-lg font-bold',
                                      fine.paid ? 'text-library-slate' : 'text-library-danger-red'
                                    )}>
                                      ¥{fine.amount.toFixed(2)}
                                    </span>
                                  </td>
                                  <td className="table-cell">
                                    <div className="text-sm text-library-slate">
                                      {new Date(fine.createdAt).toLocaleDateString('zh-CN')}
                                    </div>
                                    {fine.paid && fine.paidAt && (
                                      <div className="text-xs text-library-success-green mt-0.5">
                                        缴纳时间：{new Date(fine.paidAt).toLocaleDateString('zh-CN')}
                                      </div>
                                    )}
                                  </td>
                                  <td className="table-cell text-right">
                                    {fine.paid ? (
                                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-library-pale-green text-library-deep-green">
                                        <Check className="w-3.5 h-3.5" />
                                        已缴纳
                                      </span>
                                    ) : (
                                      <button
                                        onClick={() => setShowPayModal(fine)}
                                        disabled={payLoading === fine.id}
                                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium text-white bg-gradient-to-r from-library-warm-gold to-library-soft-gold hover:from-amber-600 hover:to-amber-500 transition-all disabled:opacity-70 shadow-sm hover:shadow-md"
                                      >
                                        {payLoading === fine.id ? (
                                          <Loader2 className="w-4 h-4 animate-spin" />
                                        ) : (
                                          <CreditCard className="w-4 h-4" />
                                        )}
                                        在线缴纳
                                      </button>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {unpaidFines.length > 0 && (
                    <div className="p-5 rounded-2xl bg-red-50 border border-red-100">
                      <div className="flex gap-3">
                        <AlertTriangle className="w-6 h-6 text-library-danger-red shrink-0" />
                        <div className="flex-1">
                          <h4 className="font-semibold text-library-danger-red mb-1">
                            温馨提示
                          </h4>
                          <p className="text-sm text-library-slate">
                            请及时缴纳欠费，以免影响您的图书借阅服务。未缴纳欠费的读者将无法借阅、续借或预约图书。如有疑问，请咨询图书馆工作人员。
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'notifications' && (
                <div className="space-y-5 animate-fade-in">
                  <div className="flex items-center justify-between mb-2">
                    <div>
                      <h3 className="font-song text-lg font-bold text-library-ink-green">
                        消息通知
                      </h3>
                      <p className="text-sm text-library-slate-light">
                        共 {notifications.length} 条消息，{unreadNotifications} 条未读
                      </p>
                    </div>
                    {unreadNotifications > 0 && (
                      <button
                        onClick={() => {
                          notifications
                            .filter((n) => !n.read)
                            .forEach((n) => handleMarkRead(n.id));
                        }}
                        className="text-sm text-library-forest-green hover:text-library-deep-green font-medium hover:underline"
                      >
                        全部标为已读
                      </button>
                    )}
                  </div>

                  {notifications.length === 0 ? (
                    <div className="text-center py-16">
                      <div className="w-20 h-20 rounded-full bg-library-ivory flex items-center justify-center mx-auto mb-4">
                        <Bell className="w-10 h-10 text-library-slate-light" />
                      </div>
                      <h4 className="text-lg font-medium text-library-slate mb-2">
                        暂无消息
                      </h4>
                      <p className="text-library-slate-light text-sm">
                        暂无新的系统通知
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {notifications.map((notif) => {
                        const typeInfo = notificationTypeMap[notif.type];
                        const TypeIcon = typeInfo.icon;
                        return (
                          <div
                            key={notif.id}
                            className={cn(
                              'p-4 rounded-xl border transition-all duration-200',
                              notif.read
                                ? 'bg-white border-gray-100'
                                : 'bg-library-pale-green/20 border-library-pale-green/50 hover:bg-library-pale-green/30'
                            )}
                            onClick={() => !notif.read && handleMarkRead(notif.id)}
                          >
                            <div className="flex gap-3">
                              <div className={cn(
                                'w-10 h-10 rounded-xl flex items-center justify-center shrink-0',
                                typeInfo.className
                              )}>
                                <TypeIcon className="w-5 h-5" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-start justify-between gap-2">
                                  <h4 className={cn(
                                    'text-sm font-semibold line-clamp-1',
                                    notif.read ? 'text-library-slate' : 'text-library-ink-green'
                                  )}>
                                    {notif.title}
                                  </h4>
                                  {!notif.read && (
                                    <span className="w-2 h-2 rounded-full bg-library-danger-red shrink-0 mt-1.5" />
                                  )}
                                </div>
                                <p className={cn(
                                  'text-sm mt-1 leading-relaxed',
                                  notif.read ? 'text-library-slate-light' : 'text-library-slate'
                                )}>
                                  {notif.content}
                                </p>
                                <div className="flex items-center justify-between mt-2">
                                  <span className="text-xs text-library-slate-light">
                                    {new Date(notif.createdAt).toLocaleString('zh-CN')}
                                  </span>
                                  {!notif.read && (
                                    <span className="text-xs text-library-forest-green">
                                      点击标记已读
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {showPayModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in">
          <div
            className="absolute inset-0 bg-library-ink-green/60 backdrop-blur-sm"
            onClick={() => setShowPayModal(null)}
          />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 animate-slide-up">
            <div className="text-center mb-6">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-library-warm-gold to-library-soft-gold flex items-center justify-center mx-auto mb-4">
                <CreditCard className="w-8 h-8 text-white" />
              </div>
              <h3 className="font-song text-xl font-bold text-library-ink-green mb-2">
                在线缴费
              </h3>
              <p className="text-library-slate-light text-sm">确认缴费信息</p>
            </div>

            <div className="p-4 rounded-xl bg-library-ivory space-y-3 mb-6 text-sm">
              <div className="flex justify-between">
                <span className="text-library-slate-light">欠费类型</span>
                <span className="font-medium text-library-slate">
                  {typeLabelMap[showPayModal.type].label}
                </span>
              </div>
              {showPayModal.title && (
                <div className="flex justify-between">
                  <span className="text-library-slate-light">关联图书</span>
                  <span className="font-medium text-library-slate max-w-[60%] text-right">
                    {showPayModal.title}
                  </span>
                </div>
              )}
              <div className="pt-3 mt-2 border-t border-library-cream/80">
                <div className="flex justify-between items-baseline">
                  <span className="text-library-slate-light">应缴金额</span>
                  <span className="text-2xl font-bold text-library-danger-red">
                    ¥{showPayModal.amount.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-library-pale-green/30 text-xs text-library-deep-green mb-6">
              <div className="flex gap-2">
                <Info className="w-4 h-4 shrink-0 mt-0.5" />
                <span>点击确认缴费后，系统将自动完成缴费，您可以在欠费记录中查看缴费状态。</span>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setShowPayModal(null)}
                disabled={payLoading !== null}
                className="flex-1 py-3 rounded-xl border-2 border-library-cream font-medium text-library-slate hover:bg-library-ivory transition-colors"
              >
                取消
              </button>
              <button
                onClick={handlePay}
                disabled={payLoading !== null}
                className="flex-1 py-3 rounded-xl font-medium text-white bg-gradient-to-r from-library-warm-gold to-library-soft-gold hover:from-amber-600 hover:to-amber-500 transition-all disabled:opacity-70"
              >
                {payLoading !== null ? (
                  <span className="flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    缴费中
                  </span>
                ) : (
                  <span className="flex items-center justify-center gap-2">
                    <Check className="w-4 h-4" />
                    确认缴费
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
