import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bookmark,
  Clock,
  CheckCircle,
  XCircle,
  Loader2,
  CalendarDays,
  Users,
  AlertCircle,
  Hourglass,
  BookOpen,
  AlertTriangle,
  CalendarCheck,
  MapPin,
} from 'lucide-react';
import { cancelReservation } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import { cn } from '@/lib/utils';
import type { Reservation } from '@shared/types';

interface ReservationWithBook extends Reservation {
  title?: string;
  isbn?: string;
  author?: string;
  coverUrl?: string;
  readerName?: string;
  readerUsername?: string;
}

const statusConfig: Record<Reservation['status'], {
  label: string;
  className: string;
  icon: React.ElementType;
  desc: string;
}> = {
  waiting: {
    label: '等待中',
    className: 'bg-library-soft-gold/30 text-amber-700 border-amber-300/50',
    icon: Hourglass,
    desc: '正在排队等待图书归还',
  },
  available: {
    label: '已到馆可取',
    className: 'bg-library-pale-green text-library-deep-green border-library-forest-green/30',
    icon: CheckCircle,
    desc: '图书已到馆，请尽快前往借阅',
  },
  expired: {
    label: '已过期',
    className: 'bg-gray-100 text-gray-600 border-gray-200',
    icon: XCircle,
    desc: '取书期限已过，预约已自动取消',
  },
  cancelled: {
    label: '已取消',
    className: 'bg-red-50 text-library-danger-red border-red-200',
    icon: XCircle,
    desc: '您已取消该预约',
  },
  borrowed: {
    label: '已借阅',
    className: 'bg-blue-50 text-blue-700 border-blue-200',
    icon: CalendarCheck,
    desc: '您已成功借阅该图书',
  },
};

export default function Reservations() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [reservations, setReservations] = useState<ReservationWithBook[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancelLoading, setCancelLoading] = useState<number | null>(null);
  const [showCancelModal, setShowCancelModal] = useState<ReservationWithBook | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const showToastMsg = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchData = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await fetch('/api/reservations?page=1&pageSize=50', {
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
      }).then((r) => r.json());

      if (res?.success && res?.data?.list) {
        setReservations(
          res.data.list.map((row: any): ReservationWithBook => ({
            id: row.id,
            bookId: row.book_id,
            readerId: row.reader_id,
            queuePosition: row.queue_position,
            status: row.status,
            createdAt: row.created_at,
            availableAt: row.available_at,
            expiresAt: row.expires_at,
            title: row.title,
            isbn: row.isbn,
            author: row.author,
            coverUrl: row.cover_url,
            readerName: row.reader_name,
            readerUsername: row.reader_username,
          }))
        );
      }
    } catch (err) {
      console.error('获取预约记录失败:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [user]);

  const calcExpireDays = (expiresAt: string): number => {
    const expires = new Date(expiresAt);
    const now = new Date();
    return Math.ceil((expires.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  };

  const handleCancel = async () => {
    if (!showCancelModal) return;
    setCancelLoading(showCancelModal.id);
    try {
      await fetch(`/api/reservations/${showCancelModal.id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
      });
      setShowCancelModal(null);
      showToastMsg('success', '预约已取消');
      await fetchData();
    } catch (err) {
      showToastMsg('error', err instanceof Error ? err.message : '取消失败');
    } finally {
      setCancelLoading(null);
    }
  };

  const waitingCount = reservations.filter((r) => r.status === 'waiting').length;
  const availableCount = reservations.filter((r) => r.status === 'available').length;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-10 h-10 text-library-forest-green animate-spin" />
          <p className="text-library-slate-light text-sm">正在加载预约记录...</p>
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

      <div>
        <h1 className="section-title mb-1">我的预约</h1>
        <p className="text-library-slate-light text-sm">管理您的图书预约记录和排队状态</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="card p-5">
          <div className="w-10 h-10 rounded-xl bg-library-cream flex items-center justify-center mb-3">
            <Bookmark className="w-5 h-5 text-library-forest-green" />
          </div>
          <div className="text-3xl font-bold text-library-ink-green">{reservations.length}</div>
          <div className="text-sm text-library-slate-light mt-1">预约总数</div>
        </div>
        <div className="card p-5">
          <div className="w-10 h-10 rounded-xl bg-library-soft-gold/30 flex items-center justify-center mb-3">
            <Hourglass className="w-5 h-5 text-amber-700" />
          </div>
          <div className="text-3xl font-bold text-library-warning-amber">{waitingCount}</div>
          <div className="text-sm text-library-slate-light mt-1">排队中</div>
        </div>
        <div className="card p-5">
          <div className="w-10 h-10 rounded-xl bg-library-pale-green flex items-center justify-center mb-3">
            <CheckCircle className="w-5 h-5 text-library-deep-green" />
          </div>
          <div className="text-3xl font-bold text-library-success-green">{availableCount}</div>
          <div className="text-sm text-library-slate-light mt-1">待取书</div>
        </div>
        <div className="card p-5">
          <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center mb-3">
            <XCircle className="w-5 h-5 text-gray-500" />
          </div>
          <div className="text-3xl font-bold text-library-slate">
            {reservations.length - waitingCount - availableCount}
          </div>
          <div className="text-sm text-library-slate-light mt-1">已结束</div>
        </div>
      </div>

      {reservations.length === 0 ? (
        <div className="card p-16 text-center">
          <div className="w-24 h-24 rounded-full bg-library-cream flex items-center justify-center mx-auto mb-4">
            <Bookmark className="w-12 h-12 text-library-slate-light" />
          </div>
          <h3 className="text-xl font-medium text-library-slate mb-2">暂无预约记录</h3>
          <p className="text-library-slate-light text-sm mb-6">
            发现心仪的图书但暂时没有库存？预约排队吧！
          </p>
          <button
            onClick={() => navigate('/reader/search')}
            className="btn-primary inline-flex items-center gap-2"
          >
            <BookOpen className="w-4 h-4" />
            去发现好书
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {reservations.map((res, idx) => {
            const config = statusConfig[res.status];
            const StatusIcon = config.icon;
            const canCancel = res.status === 'waiting' || res.status === 'available';
            const expireDays = res.status === 'available' && res.expiresAt
              ? calcExpireDays(res.expiresAt)
              : null;
            const isUrgent = expireDays !== null && expireDays <= 1 && expireDays > 0;
            const isExpiring = expireDays !== null && expireDays <= 3 && expireDays > 0;

            return (
              <div
                key={res.id}
                className={cn(
                  'card p-5 animate-slide-up',
                  res.status === 'available' && isUrgent && 'ring-2 ring-library-danger-red/50'
                )}
                style={{ animationDelay: `${idx * 50}ms` }}
              >
                <div className="flex gap-4">
                  <div className="w-24 h-32 shrink-0 rounded-xl bg-gradient-to-br from-library-pale-green/50 to-library-cream overflow-hidden relative">
                    {res.coverUrl ? (
                      <img
                        src={res.coverUrl}
                        alt={res.title}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-2">
                        <BookOpen className="w-8 h-8 text-library-forest-green/40 mb-1" />
                        <span className="text-xs text-library-slate-light/70 text-center line-clamp-3 font-song">
                          {res.title}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <h3
                          className="font-song font-semibold text-library-ink-green line-clamp-1 cursor-pointer hover:text-library-deep-green transition-colors"
                          onClick={() => navigate(`/reader/books/${res.bookId}`)}
                        >
                          {res.title || '未知图书'}
                        </h3>
                        <p className="text-xs text-library-slate-light mt-0.5">
                          {res.author || '未知作者'}
                        </p>
                      </div>
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium shrink-0 border',
                          config.className
                        )}
                      >
                        <StatusIcon className="w-3.5 h-3.5" />
                        {config.label}
                      </span>
                    </div>

                    <div className="space-y-1.5 text-sm">
                      <div className="flex items-center gap-2 text-library-slate-light">
                        <CalendarDays className="w-3.5 h-3.5 shrink-0" />
                        <span>预约时间：{new Date(res.createdAt).toLocaleDateString('zh-CN')}</span>
                      </div>

                      {res.status === 'waiting' && (
                        <div className="flex items-center gap-2">
                          <Users className="w-3.5 h-3.5 text-library-warning-amber shrink-0" />
                          <span className="text-library-slate">
                            您是第
                            <span className="font-bold text-library-warning-amber mx-1">
                              {res.queuePosition}
                            </span>
                            位
                          </span>
                        </div>
                      )}

                      {res.status === 'available' && res.expiresAt && (
                        <div className={cn(
                          'flex items-center gap-2',
                          isUrgent && 'text-library-danger-red',
                          isExpiring && !isUrgent && 'text-library-warning-amber'
                        )}>
                          <Clock className={cn('w-3.5 h-3.5 shrink-0', isExpiring && 'animate-pulse')} />
                          <span>
                            取书期限还剩
                            <span className={cn(
                              'font-bold mx-1',
                              isUrgent && 'text-library-danger-red',
                              isExpiring && !isUrgent && 'text-library-warning-amber'
                            )}>
                              {expireDays}
                            </span>
                            天
                          </span>
                          {isUrgent && (
                            <AlertTriangle className="w-3.5 h-3.5 text-library-danger-red" />
                          )}
                        </div>
                      )}

                      <p className="text-xs text-library-slate-light/80 pt-1 border-t border-library-cream/60">
                        {config.desc}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      {res.status === 'waiting' && (
                        <button
                          onClick={() => navigate(`/reader/books/${res.bookId}`)}
                          className="flex-1 py-2 rounded-lg border-2 border-library-cream text-sm font-medium text-library-slate hover:bg-library-ivory transition-colors"
                        >
                          查看详情
                        </button>
                      )}
                      {res.status === 'available' && (
                        <div className="flex-1 p-2.5 rounded-lg bg-library-pale-green/40 border border-library-pale-green">
                          <div className="flex items-center gap-2">
                            <MapPin className="w-4 h-4 text-library-deep-green shrink-0" />
                            <div className="text-xs text-library-deep-green">
                              <span className="font-medium">请到馆取书</span>
                              <div className="text-library-deep-green/70">
                                图书馆一楼服务台
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                      {canCancel && (
                        <button
                          onClick={() => setShowCancelModal(res)}
                          disabled={cancelLoading === res.id}
                          className="px-4 py-2 rounded-lg border-2 border-red-200 text-sm font-medium text-library-danger-red hover:bg-red-50 transition-colors disabled:opacity-50"
                        >
                          {cancelLoading === res.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            '取消预约'
                          )}
                        </button>
                      )}
                      {(res.status === 'expired' || res.status === 'cancelled' || res.status === 'borrowed') && (
                        <button
                          onClick={() => navigate('/reader/search')}
                          className="flex-1 py-2 rounded-lg text-sm font-medium text-library-slate-light hover:text-library-ink-green hover:bg-library-ivory transition-colors"
                        >
                          再找好书
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {res.status === 'available' && isExpiring && (
                  <div className={cn(
                    'mt-4 -mx-5 -mb-5 px-5 py-3 border-t rounded-b-xl flex items-center gap-2',
                    isUrgent
                      ? 'bg-red-50 border-red-100 text-library-danger-red'
                      : 'bg-amber-50 border-amber-100 text-library-warning-amber'
                  )}>
                    <AlertTriangle className="w-4 h-4 shrink-0 animate-pulse" />
                    <span className="text-sm">
                      {isUrgent
                        ? '⚠️ 取书期限仅剩最后1天，请尽快前往图书馆办理借阅！'
                        : '温馨提示：取书期限仅剩3天，请安排时间前往图书馆取书。'}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {showCancelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in">
          <div
            className="absolute inset-0 bg-library-ink-green/60 backdrop-blur-sm"
            onClick={() => setShowCancelModal(null)}
          />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 animate-slide-up">
            <div className="text-center mb-6">
              <div className="w-16 h-16 rounded-2xl bg-red-50 flex items-center justify-center mx-auto mb-4">
                <XCircle className="w-8 h-8 text-library-danger-red" />
              </div>
              <h3 className="font-song text-xl font-bold text-library-ink-green mb-2">
                确认取消预约
              </h3>
              <p className="text-library-slate-light text-sm">
                您确定要取消《{showCancelModal.title}》的预约吗？
              </p>
            </div>
            {showCancelModal.status === 'waiting' && (
              <div className="p-4 rounded-xl bg-library-ivory space-y-2 mb-6 text-sm">
                <div className="flex justify-between">
                  <span className="text-library-slate-light">当前排队位置</span>
                  <span className="font-medium text-library-warning-amber">
                    第 {showCancelModal.queuePosition} 位
                  </span>
                </div>
                <div className="pt-2 border-t border-library-cream/60 text-xs text-library-slate-light flex gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>取消后排队位置将让给其他读者，如需重新预约请再次操作。</span>
                </div>
              </div>
            )}
            {showCancelModal.status === 'available' && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-100 mb-6 text-sm">
                <div className="flex gap-2 text-library-warning-amber">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>该图书已到馆，取消预约后可能需要重新排队才能借阅。</span>
                </div>
              </div>
            )}
            <div className="flex gap-3">
              <button
                onClick={() => setShowCancelModal(null)}
                disabled={cancelLoading !== null}
                className="flex-1 py-3 rounded-xl border-2 border-library-cream font-medium text-library-slate hover:bg-library-ivory transition-colors"
              >
                继续等待
              </button>
              <button
                onClick={handleCancel}
                disabled={cancelLoading !== null}
                className="flex-1 py-3 rounded-xl font-medium text-white bg-library-danger-red hover:bg-red-600 transition-all disabled:opacity-70"
              >
                {cancelLoading !== null ? (
                  <span className="flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    取消中
                  </span>
                ) : (
                  <span>确认取消</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
