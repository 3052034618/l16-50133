import { useState, useEffect } from 'react';
import {
  BookOpen,
  CalendarDays,
  AlertTriangle,
  RefreshCw,
  CheckCircle,
  XCircle,
  Loader2,
  Clock,
  MapPin,
  AlertCircle,
  DollarSign,
} from 'lucide-react';
import { getBorrows, requestRenew, getFines } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import { cn } from '@/lib/utils';
import type { Borrow, Fine } from '@shared/types';

type TabType = 'current' | 'history';

interface BorrowWithBook extends Borrow {
  barcode?: string;
  bookId?: number;
  title?: string;
  isbn?: string;
  location?: string;
  readerName?: string;
  readerUsername?: string;
}

export default function MyBorrows() {
  const { user } = useAuthStore();
  const [activeTab, setActiveTab] = useState<TabType>('current');
  const [currentBorrows, setCurrentBorrows] = useState<BorrowWithBook[]>([]);
  const [historyBorrows, setHistoryBorrows] = useState<BorrowWithBook[]>([]);
  const [loading, setLoading] = useState(true);
  const [renewLoading, setRenewLoading] = useState<number | null>(null);
  const [showRenewModal, setShowRenewModal] = useState<BorrowWithBook | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error' | 'warning'; message: string } | null>(null);
  const [unpaidFines, setUnpaidFines] = useState<Fine[]>([]);

  const calcDaysRemaining = (dueDate: string, status: Borrow['status']): number => {
    const due = new Date(dueDate);
    const now = new Date();
    const diff = Math.ceil((due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    return diff;
  };

  const calcOverdueFine = (dueDate: string): number => {
    const days = calcDaysRemaining(dueDate, 'overdue');
    if (days < 0) {
      return Math.abs(days) * 1.0;
    }
    return 0;
  };

  const showToastMsg = (type: 'success' | 'error' | 'warning', message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchData = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [currentRes, historyRes, finesRes] = await Promise.all([
        fetch('/api/borrows?status=borrowing&page=1&pageSize=50', {
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
        }).then((r) => r.json()),
        fetch('/api/borrows?status=returned&page=1&pageSize=50', {
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
        }).then((r) => r.json()),
        getFines({ readerId: user.id, paid: false }),
      ]);

      if (currentRes?.success && currentRes?.data?.list) {
        setCurrentBorrows(currentRes.data.list.map((row: any) => mapRowToBorrow(row)));
      }
      if (historyRes?.success && historyRes?.data?.list) {
        setHistoryBorrows(historyRes.data.list.map((row: any) => mapRowToBorrow(row)));
      }
      setUnpaidFines(Array.isArray(finesRes) ? finesRes : []);
    } catch (err) {
      console.error('获取借阅记录失败:', err);
    } finally {
      setLoading(false);
    }
  };

  const mapRowToBorrow = (row: any): BorrowWithBook => ({
    id: row.id,
    copyId: row.copy_id,
    readerId: row.reader_id,
    borrowDate: row.borrow_date,
    dueDate: row.due_date,
    returnDate: row.return_date,
    renewCount: row.renew_count,
    maxRenewCount: row.max_renew_count,
    status: row.status,
    renewalRequested: row.renewal_requested ? true : false,
    renewalApproved: row.renewal_approved,
    reminderSent: row.reminder_sent ? true : false,
    barcode: row.barcode,
    bookId: row.book_id,
    title: row.title,
    isbn: row.isbn,
    location: row.location,
    readerName: row.reader_name,
    readerUsername: row.reader_username,
  });

  useEffect(() => {
    fetchData();
  }, [user]);

  const handleRenew = async () => {
    if (!showRenewModal) return;
    setRenewLoading(showRenewModal.id);
    try {
      await requestRenew(showRenewModal.id);
      setShowRenewModal(null);
      showToastMsg('success', '续借申请提交成功！');
      await fetchData();
    } catch (err) {
      showToastMsg('error', err instanceof Error ? err.message : '续借失败');
    } finally {
      setRenewLoading(null);
    }
  };

  const displayList = activeTab === 'current' ? currentBorrows : historyBorrows;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-10 h-10 text-library-forest-green animate-spin" />
          <p className="text-library-slate-light text-sm">正在加载借阅记录...</p>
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
            toast.type === 'success' && 'bg-library-pale-green text-library-deep-green border border-library-forest-green/30',
            toast.type === 'error' && 'bg-red-50 text-library-danger-red border border-red-200',
            toast.type === 'warning' && 'bg-amber-50 text-library-warning-amber border border-amber-200'
          )}
        >
          <div className="flex items-center gap-2">
            {toast.type === 'success' ? (
              <CheckCircle className="w-5 h-5" />
            ) : toast.type === 'error' ? (
              <XCircle className="w-5 h-5" />
            ) : (
              <AlertTriangle className="w-5 h-5" />
            )}
            <span className="font-medium">{toast.message}</span>
          </div>
        </div>
      )}

      <div>
        <h1 className="section-title mb-1">我的借阅</h1>
        <p className="text-library-slate-light text-sm">查看您的图书借阅记录和续借管理</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="card p-5">
          <div className="flex items-center justify-between mb-2">
            <div className="w-10 h-10 rounded-xl bg-library-pale-green/60 flex items-center justify-center">
              <BookOpen className="w-5 h-5 text-library-deep-green" />
            </div>
          </div>
          <div className="text-3xl font-bold text-library-ink-green">{currentBorrows.length}</div>
          <div className="text-sm text-library-slate-light mt-1">当前借阅</div>
        </div>
        <div className="card p-5">
          <div className="flex items-center justify-between mb-2">
            <div className="w-10 h-10 rounded-xl bg-library-soft-gold/40 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-library-warning-amber" />
            </div>
          </div>
          <div className="text-3xl font-bold text-library-warning-amber">
            {currentBorrows.filter((b) => calcDaysRemaining(b.dueDate, b.status) < 3 && calcDaysRemaining(b.dueDate, b.status) >= 0).length}
          </div>
          <div className="text-sm text-library-slate-light mt-1">即将到期</div>
        </div>
        <div className="card p-5">
          <div className="flex items-center justify-between mb-2">
            <div className="w-10 h-10 rounded-xl bg-red-100 flex items-center justify-center">
              <XCircle className="w-5 h-5 text-library-danger-red" />
            </div>
          </div>
          <div className="text-3xl font-bold text-library-danger-red">
            {currentBorrows.filter((b) => calcDaysRemaining(b.dueDate, b.status) < 0).length}
          </div>
          <div className="text-sm text-library-slate-light mt-1">已逾期</div>
        </div>
        <div className="card p-5">
          <div className="flex items-center justify-between mb-2">
            <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center">
              <CheckCircle className="w-5 h-5 text-blue-600" />
            </div>
          </div>
          <div className="text-3xl font-bold text-library-ink-green">{historyBorrows.length}</div>
          <div className="text-sm text-library-slate-light mt-1">历史借阅</div>
        </div>
      </div>

      {unpaidFines.length > 0 && (
        <div className="p-5 rounded-2xl bg-gradient-to-r from-red-50 to-orange-50 border border-red-200 space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-library-danger-red flex items-center justify-center shrink-0">
              <DollarSign className="w-5 h-5 text-white" />
            </div>
            <div className="flex-1">
              <div className="font-semibold text-library-danger-red">
                您有 {unpaidFines.length} 笔未缴纳的欠费
              </div>
              <div className="text-sm text-library-slate">
                累计金额：<span className="font-bold text-library-danger-red">
                  ¥{unpaidFines.reduce((sum, f) => sum + f.amount, 0).toFixed(2)}
                </span>
              </div>
            </div>
            <button
              onClick={() => {}}
              className="px-4 py-2 rounded-lg bg-library-danger-red text-white text-sm font-medium hover:bg-red-600 transition-colors shrink-0"
            >
              去缴纳
            </button>
          </div>
        </div>
      )}

      <div className="card overflow-hidden">
        <div className="p-1 bg-library-ivory border-b border-library-cream/80 m-2 rounded-xl inline-flex w-auto">
          <button
            onClick={() => setActiveTab('current')}
            className={cn(
              'flex-1 flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg text-sm font-medium transition-all duration-200',
              activeTab === 'current'
                ? 'bg-white text-library-ink-green shadow-sm'
                : 'text-library-slate-light hover:text-library-slate'
            )}
          >
            <BookOpen className="w-4 h-4" />
            当前借阅
            <span className={cn(
              'ml-1 px-2 py-0.5 rounded-full text-xs',
              activeTab === 'current' ? 'bg-library-pale-green text-library-deep-green' : 'bg-library-cream text-library-slate'
            )}>
              {currentBorrows.length}
            </span>
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={cn(
              'flex-1 flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg text-sm font-medium transition-all duration-200',
              activeTab === 'history'
                ? 'bg-white text-library-ink-green shadow-sm'
                : 'text-library-slate-light hover:text-library-slate'
            )}
          >
            <CheckCircle className="w-4 h-4" />
            历史借阅
            <span className={cn(
              'ml-1 px-2 py-0.5 rounded-full text-xs',
              activeTab === 'history' ? 'bg-library-pale-green text-library-deep-green' : 'bg-library-cream text-library-slate'
            )}>
              {historyBorrows.length}
            </span>
          </button>
        </div>

        {displayList.length === 0 ? (
          <div className="p-16 text-center">
            <div className="w-20 h-20 rounded-full bg-library-ivory flex items-center justify-center mx-auto mb-4">
              <BookOpen className="w-10 h-10 text-library-slate-light" />
            </div>
            <h3 className="text-lg font-medium text-library-slate mb-2">
              {activeTab === 'current' ? '暂无借阅中的图书' : '暂无历史借阅记录'}
            </h3>
            <p className="text-library-slate-light text-sm">
              {activeTab === 'current' ? '前往图书搜索，发现您喜欢的书籍吧' : '快去借几本书开始您的阅读之旅吧'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-library-ivory">
                  <th className="table-header">图书信息</th>
                  <th className="table-header">馆藏条码</th>
                  <th className="table-header">馆藏位置</th>
                  <th className="table-header">借出日期</th>
                  <th className="table-header">到期日 / 状态</th>
                  {activeTab === 'current' && <th className="table-header">操作</th>}
                  {activeTab === 'history' && <th className="table-header">归还日期</th>}
                </tr>
              </thead>
              <tbody>
                {displayList.map((borrow, idx) => {
                  const daysRemaining = activeTab === 'current' ? calcDaysRemaining(borrow.dueDate, borrow.status) : 0;
                  const isOverdue = daysRemaining < 0 && activeTab === 'current';
                  const isWarning = daysRemaining >= 0 && daysRemaining < 3 && activeTab === 'current';
                  const overdueFine = isOverdue ? calcOverdueFine(borrow.dueDate) : 0;
                  const canRenew = activeTab === 'current' && !isOverdue && borrow.renewCount < borrow.maxRenewCount && !borrow.renewalRequested;

                  return (
                    <tr
                      key={borrow.id}
                      className={cn(
                        idx % 2 === 1 ? 'bg-library-ivory/30' : '',
                        isOverdue && 'bg-red-50'
                      )}
                    >
                      <td className="table-cell">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-16 rounded-lg bg-gradient-to-br from-library-pale-green/50 to-library-cream flex items-center justify-center shrink-0">
                            <BookOpen className="w-6 h-6 text-library-forest-green/50" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-medium text-library-ink-green line-clamp-1">
                              {borrow.title || '未知图书'}
                            </div>
                            <div className="text-xs text-library-slate-light mt-0.5 font-mono">
                              {borrow.isbn || '-'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="table-cell">
                        <span className="font-mono text-sm text-library-slate">
                          {borrow.barcode || '-'}
                        </span>
                      </td>
                      <td className="table-cell">
                        <div className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-library-forest-green shrink-0" />
                          <span className="text-sm">{borrow.location || '-'}</span>
                        </div>
                      </td>
                      <td className="table-cell">
                        <div className="flex items-center gap-1.5 text-sm">
                          <CalendarDays className="w-3.5 h-3.5 text-library-slate-light shrink-0" />
                          <span>{new Date(borrow.borrowDate).toLocaleDateString('zh-CN')}</span>
                        </div>
                      </td>
                      <td className="table-cell">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <Clock className={cn(
                              'w-3.5 h-3.5 shrink-0',
                              isOverdue ? 'text-library-danger-red' : isWarning ? 'text-library-warning-amber' : 'text-library-slate-light'
                            )} />
                            <span className={cn(
                              'text-sm font-medium',
                              isOverdue && 'text-library-danger-red',
                              isWarning && 'text-library-warning-amber'
                            )}>
                              {new Date(borrow.dueDate).toLocaleDateString('zh-CN')}
                            </span>
                          </div>
                          {activeTab === 'current' && (
                            <div className="pl-5">
                              {isOverdue ? (
                                <div className="flex items-center gap-1.5">
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-library-danger-red">
                                    <AlertCircle className="w-3 h-3 mr-1" />
                                    已逾期 {Math.abs(daysRemaining)} 天
                                  </span>
                                  <span className="text-xs font-semibold text-library-danger-red">
                                    ¥{overdueFine.toFixed(2)}
                                  </span>
                                </div>
                              ) : isWarning ? (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-library-warning-amber">
                                  <AlertTriangle className="w-3 h-3 mr-1" />
                                  仅剩 {daysRemaining} 天
                                </span>
                              ) : (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-library-pale-green text-library-deep-green">
                                  剩 {daysRemaining} 天
                                </span>
                              )}
                            </div>
                          )}
                          {activeTab === 'current' && borrow.renewalRequested && (
                            <div className="pl-5">
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700 mt-1">
                                <RefreshCw className="w-3 h-3 mr-1 animate-spin" />
                                续借审核中
                              </span>
                            </div>
                          )}
                          {activeTab === 'history' && (
                            <div className="pl-5">
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600">
                                {borrow.status === 'returned' ? '已归还' : borrow.status === 'overdue' ? '逾期归还' : borrow.status}
                              </span>
                            </div>
                          )}
                        </div>
                      </td>
                      {activeTab === 'current' && (
                        <td className="table-cell">
                          <button
                            onClick={() => setShowRenewModal(borrow)}
                            disabled={!canRenew || renewLoading === borrow.id}
                            className={cn(
                              'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all duration-200',
                              canRenew
                                ? 'bg-library-forest-green text-white hover:bg-library-deep-green hover:shadow-md'
                                : 'bg-library-cream text-library-slate-light cursor-not-allowed'
                            )}
                          >
                            {renewLoading === borrow.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <RefreshCw className="w-3.5 h-3.5" />
                            )}
                            {borrow.renewalRequested ? '审核中' : canRenew ? '申请续借' : '不可续借'}
                          </button>
                          {!canRenew && !borrow.renewalRequested && (
                            <div className="text-xs text-library-slate-light mt-1">
                              {borrow.renewCount >= borrow.maxRenewCount ? '已达续借上限' : ''}
                              {isOverdue ? '请先归还并缴费' : ''}
                            </div>
                          )}
                          <div className="text-xs text-library-slate-light mt-1">
                            续借次数：{borrow.renewCount}/{borrow.maxRenewCount}
                          </div>
                        </td>
                      )}
                      {activeTab === 'history' && (
                        <td className="table-cell">
                          {borrow.returnDate ? (
                            <span className="text-sm text-library-slate">
                              {new Date(borrow.returnDate).toLocaleDateString('zh-CN')}
                            </span>
                          ) : (
                            <span className="text-library-slate-light/60">-</span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showRenewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in">
          <div
            className="absolute inset-0 bg-library-ink-green/60 backdrop-blur-sm"
            onClick={() => setShowRenewModal(null)}
          />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 animate-slide-up">
            <div className="text-center mb-6">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-library-forest-green to-library-mint-green flex items-center justify-center mx-auto mb-4">
                <RefreshCw className="w-8 h-8 text-white" />
              </div>
              <h3 className="font-song text-xl font-bold text-library-ink-green mb-2">
                申请续借
              </h3>
              <p className="text-library-slate-light text-sm">
                确认续借《{showRenewModal.title}》？
              </p>
            </div>
            <div className="p-4 rounded-xl bg-library-ivory space-y-2 mb-6 text-sm">
              <div className="flex justify-between">
                <span className="text-library-slate-light">当前到期日</span>
                <span className="font-medium text-library-slate">
                  {new Date(showRenewModal.dueDate).toLocaleDateString('zh-CN')}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-library-slate-light">续借后期至</span>
                <span className="font-medium text-library-success-green">
                  {new Date(new Date(showRenewModal.dueDate).getTime() + 30 * 24 * 60 * 60 * 1000).toLocaleDateString('zh-CN')}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-library-slate-light">续借次数</span>
                <span className="font-medium text-library-slate">
                  {showRenewModal.renewCount + 1}/{showRenewModal.maxRenewCount}
                </span>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-library-pale-green/30 text-xs text-library-deep-green mb-6">
              <div className="flex gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>若该书有其他读者预约，续借申请需等待馆员审核。</span>
              </div>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setShowRenewModal(null)}
                disabled={renewLoading !== null}
                className="flex-1 py-3 rounded-xl border-2 border-library-cream font-medium text-library-slate hover:bg-library-ivory transition-colors"
              >
                取消
              </button>
              <button
                onClick={handleRenew}
                disabled={renewLoading !== null}
                className="flex-1 py-3 rounded-xl font-medium text-white bg-gradient-to-r from-library-forest-green to-library-mint-green hover:from-library-deep-green hover:to-library-forest-green transition-all disabled:opacity-70"
              >
                {renewLoading !== null ? (
                  <span className="flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    提交中
                  </span>
                ) : (
                  <span>确认续借</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
