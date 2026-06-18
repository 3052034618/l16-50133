import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  User,
  Building,
  Barcode,
  Hash,
  FileText,
  MapPin,
  CalendarDays,
  Clock,
  AlertCircle,
  Users,
  CheckCircle,
  XCircle,
  Loader2,
  UserCircle,
  CalendarCheck,
} from 'lucide-react';
import { getBookDetail, createReservation, getReservations } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import { cn } from '@/lib/utils';
import type { Book, Copy } from '@shared/types';

const statusMap: Record<Copy['status'], { label: string; className: string; icon: React.ElementType }> = {
  available: { label: '可借', className: 'bg-library-pale-green text-library-deep-green', icon: CheckCircle },
  borrowed: { label: '借出中', className: 'bg-blue-100 text-blue-700', icon: Clock },
  reserved: { label: '预约中', className: 'bg-amber-100 text-library-warning-amber', icon: Users },
  damaged: { label: '损坏', className: 'bg-red-100 text-library-danger-red', icon: AlertCircle },
  lost: { label: '遗失', className: 'bg-gray-100 text-gray-600', icon: XCircle },
};

export default function BookDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [book, setBook] = useState<(Book & { copies: Copy[] }) | null>(null);
  const [loading, setLoading] = useState(true);
  const [reserving, setReserving] = useState(false);
  const [queueCount, setQueueCount] = useState(0);
  const [showModal, setShowModal] = useState(false);
  const [reserveSuccess, setReserveSuccess] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const fetchData = async () => {
    if (!id) return;
    setLoading(true);
    try {
      const [bookData, reservations] = await Promise.all([
        getBookDetail(Number(id)),
        getReservations({ status: 'waiting' }),
      ]);
      setBook(bookData);
      const bookReservations = reservations.filter(
        (r) => r.bookId === Number(id) && r.status === 'waiting'
      );
      setQueueCount(bookReservations.length);
    } catch (err) {
      console.error('获取图书详情失败:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [id]);

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3000);
  };

  const handleReserve = async () => {
    if (!book || !user) return;
    setReserving(true);
    try {
      await createReservation({
        bookId: book.id,
        readerId: user.id,
      });
      setShowModal(false);
      setReserveSuccess(true);
      await fetchData();
      showToast('success', '预约成功！请留意取书通知');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : '预约失败');
    } finally {
      setReserving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-10 h-10 text-library-forest-green animate-spin" />
          <p className="text-library-slate-light text-sm">正在加载图书详情...</p>
        </div>
      </div>
    );
  }

  if (!book) {
    return (
      <div className="card p-16 text-center">
        <XCircle className="w-16 h-16 text-library-slate-light mx-auto mb-4" />
        <h3 className="text-xl font-medium text-library-slate mb-2">未找到该图书</h3>
        <button onClick={() => navigate('/reader/search')} className="btn-primary">
          返回搜索
        </button>
      </div>
    );
  }

  const hasAvailable = book.availableCopies > 0;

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

      <div className="flex items-center gap-4">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-library-slate hover:text-library-ink-green transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
          返回
        </button>
        <div className="text-library-slate-light">/</div>
        <Link
          to="/reader/search"
          className="text-library-slate-light hover:text-library-forest-green transition-colors"
        >
          图书搜索
        </Link>
        <div className="text-library-slate-light">/</div>
        <span className="text-library-ink-green font-medium line-clamp-1">{book.title}</span>
      </div>

      <div className="card p-6 md:p-8">
        <div className="flex flex-col md:flex-row gap-8">
          <div className="shrink-0 mx-auto md:mx-0">
            <div className="w-48 md:w-56 aspect-[3/4] rounded-2xl bg-gradient-to-br from-library-pale-green/50 to-library-cream shadow-lg overflow-hidden relative">
              {book.coverUrl ? (
                <img
                  src={book.coverUrl}
                  alt={book.title}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = 'none';
                  }}
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-4">
                  <BookOpen className="w-20 h-20 text-library-forest-green/30 mb-4" />
                  <span className="text-sm text-library-slate-light/70 text-center font-song line-clamp-4">
                    {book.title}
                  </span>
                </div>
              )}
            </div>
            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-library-slate-light">馆藏总数</span>
                <span className="font-medium text-library-slate">{book.totalCopies} 本</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-library-slate-light">可借数量</span>
                <span className={cn('font-medium', hasAvailable ? 'text-library-success-green' : 'text-library-danger-red')}>
                  {book.availableCopies} 本
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-library-slate-light">累计借阅</span>
                <span className="font-medium text-library-slate">{book.borrowCount} 次</span>
              </div>
            </div>
          </div>

          <div className="flex-1 min-w-0 space-y-5">
            <div>
              <div className="flex flex-wrap items-start gap-3 mb-3">
                <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-library-soft-gold/90 text-amber-900">
                  {book.category}
                </span>
                {hasAvailable ? (
                  <span className="badge-green">
                    <CheckCircle className="w-3.5 h-3.5 mr-1" />
                    有库存
                  </span>
                ) : (
                  <span className="badge-red">
                    <XCircle className="w-3.5 h-3.5 mr-1" />
                    全部借出
                  </span>
                )}
              </div>
              <h1 className="font-song text-2xl md:text-3xl font-bold text-library-ink-green mb-2">
                {book.title}
              </h1>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-library-pale-green/50 flex items-center justify-center shrink-0">
                  <User className="w-5 h-5 text-library-deep-green" />
                </div>
                <div>
                  <div className="text-xs text-library-slate-light">作者</div>
                  <div className="font-medium text-library-slate">{book.author}</div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-library-pale-green/50 flex items-center justify-center shrink-0">
                  <Building className="w-5 h-5 text-library-deep-green" />
                </div>
                <div>
                  <div className="text-xs text-library-slate-light">出版社</div>
                  <div className="font-medium text-library-slate">{book.publisher}</div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-library-pale-green/50 flex items-center justify-center shrink-0">
                  <Barcode className="w-5 h-5 text-library-deep-green" />
                </div>
                <div>
                  <div className="text-xs text-library-slate-light">ISBN</div>
                  <div className="font-medium text-library-slate font-mono text-sm">{book.isbn}</div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-library-pale-green/50 flex items-center justify-center shrink-0">
                  <Hash className="w-5 h-5 text-library-deep-green" />
                </div>
                <div>
                  <div className="text-xs text-library-slate-light">页数</div>
                  <div className="font-medium text-library-slate">{book.pages || '未知'} 页</div>
                </div>
              </div>
              {book.publishDate && (
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-library-pale-green/50 flex items-center justify-center shrink-0">
                    <CalendarDays className="w-5 h-5 text-library-deep-green" />
                  </div>
                  <div>
                    <div className="text-xs text-library-slate-light">出版日期</div>
                    <div className="font-medium text-library-slate">{book.publishDate}</div>
                  </div>
                </div>
              )}
            </div>

            <div>
              <div className="flex items-center gap-2 mb-2">
                <FileText className="w-5 h-5 text-library-deep-green" />
                <span className="font-medium text-library-slate">内容简介</span>
              </div>
              <div className="pl-7 text-library-slate-light leading-relaxed text-sm">
                {book.description || '暂无简介'}
              </div>
            </div>

            <div className="pt-4 border-t border-library-cream/80">
              {hasAvailable ? (
                <div className="p-5 rounded-2xl bg-gradient-to-r from-library-pale-green/30 to-library-ivory border border-library-pale-green/50 space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-library-forest-green flex items-center justify-center">
                      <MapPin className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <div className="font-semibold text-library-ink-green">
                        到馆借阅指引
                      </div>
                      <div className="text-sm text-library-slate-light">
                        该书目前有库存，您可以凭读者证到图书馆借阅台办理借阅手续
                      </div>
                    </div>
                  </div>
                  <div className="pl-15 space-y-1.5 text-sm text-library-slate">
                    <div className="flex items-start gap-2">
                      <span className="w-2 h-2 rounded-full bg-library-forest-green shrink-0 mt-1.5" />
                      <span>借阅地点：图书馆一楼服务台（周一至周日 8:00-21:00）</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <span className="w-2 h-2 rounded-full bg-library-forest-green shrink-0 mt-1.5" />
                      <span>请携带您的读者证或电子读者码办理借阅</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <span className="w-2 h-2 rounded-full bg-library-forest-green shrink-0 mt-1.5" />
                      <span>借阅期限：30天，可续借一次（最多续借次数以系统为准）</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-5 rounded-2xl bg-gradient-to-r from-amber-50 to-library-soft-gold/20 border border-library-soft-gold/30 space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-library-warm-gold flex items-center justify-center">
                      <Users className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <div className="font-semibold text-library-ink-green">
                        预约排队
                      </div>
                      <div className="text-sm text-library-slate-light">
                        当前排队人数：<span className="font-medium text-library-warning-amber">{queueCount}</span> 人
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <button
                      onClick={() => {
                        if (reserveSuccess) {
                          navigate('/reader/reservations');
                        } else {
                          setShowModal(true);
                        }
                      }}
                      className={cn(
                        'flex-1 sm:flex-none px-6 py-3 rounded-xl font-medium text-white transition-all duration-200',
                        reserveSuccess
                          ? 'bg-library-success-green hover:bg-green-600'
                          : 'bg-gradient-to-r from-library-warm-gold to-library-soft-gold hover:from-amber-600 hover:to-amber-500'
                      )}
                    >
                      {reserveSuccess ? (
                        <span className="flex items-center justify-center gap-2">
                          <CheckCircle className="w-5 h-5" />
                          查看我的预约
                        </span>
                      ) : (
                        <span className="flex items-center justify-center gap-2">
                          <CalendarCheck className="w-5 h-5" />
                          立即预约排队
                        </span>
                      )}
                    </button>
                    <p className="text-xs text-library-slate-light flex-1">
                      图书归还后将按预约顺序通知您取书
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="card p-6">
        <div className="flex items-center gap-2 mb-5">
          <MapPin className="w-6 h-6 text-library-forest-green" />
          <h2 className="font-song text-xl font-bold text-library-ink-green">
            馆藏位置
          </h2>
          <span className="ml-auto text-sm text-library-slate-light">
            共 {book.copies.length} 条馆藏记录
          </span>
        </div>
        <div className="overflow-x-auto -mx-6">
          <div className="min-w-full px-6">
            <table className="w-full">
              <thead>
                <tr className="bg-library-cream/60">
                  <th className="table-header rounded-l-xl">馆藏条码</th>
                  <th className="table-header">馆藏位置</th>
                  <th className="table-header">状态</th>
                  <th className="table-header">借出者</th>
                  <th className="table-header rounded-r-xl">到期日</th>
                </tr>
              </thead>
              <tbody>
                {book.copies.map((copy, idx) => {
                  const statusInfo = statusMap[copy.status];
                  const StatusIcon = statusInfo.icon;
                  return (
                    <tr key={copy.id} className={idx % 2 === 1 ? 'bg-library-ivory/50' : ''}>
                      <td className="table-cell">
                        <span className="font-mono text-sm text-library-ink-green font-medium">
                          {copy.barcode}
                        </span>
                      </td>
                      <td className="table-cell">
                        <div className="flex items-center gap-2">
                          <MapPin className="w-4 h-4 text-library-forest-green shrink-0" />
                          <span>{copy.location}</span>
                        </div>
                      </td>
                      <td className="table-cell">
                        <span className={cn('inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium', statusInfo.className)}>
                          <StatusIcon className="w-3.5 h-3.5" />
                          {statusInfo.label}
                        </span>
                      </td>
                      <td className="table-cell">
                        {copy.status === 'borrowed' ? (
                          <div className="flex items-center gap-2">
                            <UserCircle className="w-4 h-4 text-library-slate-light shrink-0" />
                            <span className="text-library-slate">借出中</span>
                          </div>
                        ) : (
                          <span className="text-library-slate-light/60">—</span>
                        )}
                      </td>
                      <td className="table-cell">
                        {copy.status === 'borrowed' ? (
                          <span className="text-library-slate">借阅中</span>
                        ) : (
                          <span className="text-library-slate-light/60">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        {book.copies.length === 0 && (
          <div className="text-center py-12 text-library-slate-light">
            暂无馆藏记录
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in">
          <div
            className="absolute inset-0 bg-library-ink-green/60 backdrop-blur-sm"
            onClick={() => setShowModal(false)}
          />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 animate-slide-up">
            <div className="text-center mb-6">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-library-warm-gold to-library-soft-gold flex items-center justify-center mx-auto mb-4">
                <Users className="w-8 h-8 text-white" />
              </div>
              <h3 className="font-song text-xl font-bold text-library-ink-green mb-2">
                确认预约
              </h3>
              <p className="text-library-slate-light text-sm">
                您即将预约《{book.title}》
              </p>
            </div>
            <div className="p-4 rounded-xl bg-library-ivory space-y-2 mb-6 text-sm">
              <div className="flex justify-between">
                <span className="text-library-slate-light">当前排队人数</span>
                <span className="font-medium text-library-warning-amber">
                  {queueCount} 人
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-library-slate-light">预计等待</span>
                <span className="font-medium text-library-slate">
                  约 {Math.ceil(queueCount * 7)} 天
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-library-slate-light">取书期限</span>
                <span className="font-medium text-library-slate">到馆后 3 天内</span>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-library-pale-green/30 text-xs text-library-deep-green mb-6">
              <div className="flex gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>预约成功后请留意通知，图书到馆后请在3天内前往图书馆取书，过期预约将自动取消。</span>
              </div>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setShowModal(false)}
                disabled={reserving}
                className="flex-1 py-3 rounded-xl border-2 border-library-cream font-medium text-library-slate hover:bg-library-ivory transition-colors"
              >
                取消
              </button>
              <button
                onClick={handleReserve}
                disabled={reserving}
                className="flex-1 py-3 rounded-xl font-medium text-white bg-gradient-to-r from-library-warm-gold to-library-soft-gold hover:from-amber-600 hover:to-amber-500 transition-all disabled:opacity-70"
              >
                {reserving ? (
                  <span className="flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    预约中
                  </span>
                ) : (
                  '确认预约'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
