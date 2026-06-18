import { useState, useEffect, useMemo } from 'react';
import {
  Clock,
  CheckCircle,
  XCircle,
  ChevronDown,
  ChevronUp,
  User,
  BookOpen,
  Users,
  Calendar,
  RefreshCw,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  getPendingRenewals,
  reviewRenew,
  getReservations,
  getReaderDetail,
  getBookDetail,
} from '@/lib/api';
import type { Borrow, Reservation } from '@shared/types';

type TabKey = 'all' | 'pending' | 'approved' | 'rejected';

interface RenewalRow extends Borrow {
  title?: string;
  isbn?: string;
  barcode?: string;
  bookId?: number;
  readerName?: string;
  readerUsername?: string;
  readerEmail?: string;
  readerPhone?: string;
}

const tabs: { key: TabKey; label: string; icon: typeof Clock }[] = [
  { key: 'all', label: '全部', icon: Clock },
  { key: 'pending', label: '待审核', icon: AlertCircle },
  { key: 'approved', label: '已通过', icon: CheckCircle },
  { key: 'rejected', label: '已驳回', icon: XCircle },
];

export default function RenewalReview() {
  const [activeTab, setActiveTab] = useState<TabKey>('pending');
  const [renewals, setRenewals] = useState<RenewalRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedRows, setExpandedRows] = useState<Set<number>>(new Set());
  const [processingId, setProcessingId] = useState<number | null>(null);
  const [detailCache, setDetailCache] = useState<
    Map<
      number,
      {
        reservations?: Reservation[];
        readerDetail?: Awaited<ReturnType<typeof getReaderDetail>>;
        bookDetail?: Awaited<ReturnType<typeof getBookDetail>>;
      }
    >
  >(new Map());

  const fetchData = async () => {
    setLoading(true);
    try {
      const data = await getPendingRenewals();
      setRenewals(data as RenewalRow[]);
    } catch (error) {
      console.error('获取续借列表失败:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filteredRenewals = useMemo(() => {
    switch (activeTab) {
      case 'pending':
        return renewals.filter(
          (r) => r.renewalRequested && r.renewalApproved === undefined
        );
      case 'approved':
        return renewals.filter((r) => r.renewalApproved === true);
      case 'rejected':
        return renewals.filter((r) => r.renewalApproved === false);
      default:
        return renewals;
    }
  }, [renewals, activeTab]);

  const toggleRow = async (id: number, row: RenewalRow) => {
    const newSet = new Set(expandedRows);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
      if (!detailCache.has(id)) {
        try {
          const [reservations, readerDetail, bookDetail] = await Promise.all([
            row.bookId ? getReservations({ status: 'waiting' }) : Promise.resolve([]),
            row.readerId ? getReaderDetail(row.readerId) : Promise.resolve(undefined),
            row.bookId ? getBookDetail(row.bookId) : Promise.resolve(undefined),
          ]);
          const bookReservations = reservations.filter(
            (r) => r.bookId === row.bookId
          );
          setDetailCache(
            new Map(detailCache).set(id, {
              reservations: bookReservations,
              readerDetail,
              bookDetail,
            })
          );
        } catch (error) {
          console.error('获取详情失败:', error);
        }
      }
    }
    setExpandedRows(newSet);
  };

  const handleReview = async (borrowId: number, approved: boolean) => {
    setProcessingId(borrowId);
    try {
      await reviewRenew(borrowId, approved);
      setRenewals((prev) =>
        prev.map((r) =>
          r.id === borrowId
            ? {
                ...r,
                renewalRequested: false,
                renewalApproved: approved,
              }
            : r
        )
      );
    } catch (error) {
      console.error('审核失败:', error);
      alert(error instanceof Error ? error.message : '审核失败');
    } finally {
      setProcessingId(null);
    }
  };

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
  };

  const getStatusBadge = (row: RenewalRow) => {
    if (row.renewalRequested && row.renewalApproved === undefined) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-library-warning-amber/10 text-library-warning-amber">
          <Clock className="w-3 h-3" />
          待审核
        </span>
      );
    }
    if (row.renewalApproved === true) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-library-success-green/10 text-library-success-green">
          <CheckCircle className="w-3 h-3" />
          已通过
        </span>
      );
    }
    if (row.renewalApproved === false) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-library-danger-red/10 text-library-danger-red">
          <XCircle className="w-3 h-3" />
          已驳回
        </span>
      );
    }
    return null;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-song font-bold text-library-ink-green">
            续借审核
          </h1>
          <p className="text-sm text-library-slate-light mt-1">
            审核读者的续借申请，管理借阅延期
          </p>
        </div>
        <button
          onClick={fetchData}
          className="flex items-center gap-2 px-4 py-2 bg-white border border-library-cream rounded-lg text-library-slate hover:bg-library-ivory hover:border-library-forest-green/30 transition-all text-sm font-medium"
        >
          <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} />
          刷新
        </button>
      </div>

      <div className="bg-white rounded-2xl shadow-card border border-library-cream/50 overflow-hidden">
        <div className="flex border-b border-library-cream/50 px-2">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                'flex items-center gap-2 px-5 py-4 text-sm font-medium transition-all border-b-2 -mb-px',
                activeTab === tab.key
                  ? 'border-library-forest-green text-library-forest-green'
                  : 'border-transparent text-library-slate-light hover:text-library-slate hover:bg-library-ivory/50'
              )}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
              <span
                className={cn(
                  'px-2 py-0.5 rounded-full text-xs',
                  activeTab === tab.key
                    ? 'bg-library-forest-green/10 text-library-forest-green'
                    : 'bg-library-cream text-library-slate-light'
                )}
              >
                {tab.key === 'all'
                  ? renewals.length
                  : filteredRenewals.length}
              </span>
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 text-library-forest-green animate-spin" />
          </div>
        ) : filteredRenewals.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-library-slate-light">
            <Clock className="w-16 h-16 mb-4 opacity-30" />
            <p className="text-lg font-medium">暂无数据</p>
            <p className="text-sm mt-1">当前分类下没有续借记录</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-library-ivory/50 text-library-slate">
                  <th className="text-left px-6 py-3.5 text-xs font-semibold uppercase tracking-wider w-14">
                    序号
                  </th>
                  <th className="text-left px-6 py-3.5 text-xs font-semibold uppercase tracking-wider">
                    书名
                  </th>
                  <th className="text-left px-6 py-3.5 text-xs font-semibold uppercase tracking-wider">
                    条码
                  </th>
                  <th className="text-left px-6 py-3.5 text-xs font-semibold uppercase tracking-wider">
                    读者
                  </th>
                  <th className="text-left px-6 py-3.5 text-xs font-semibold uppercase tracking-wider">
                    借出日期
                  </th>
                  <th className="text-left px-6 py-3.5 text-xs font-semibold uppercase tracking-wider">
                    原到期日
                  </th>
                  <th className="text-left px-6 py-3.5 text-xs font-semibold uppercase tracking-wider">
                    续借次数
                  </th>
                  <th className="text-left px-6 py-3.5 text-xs font-semibold uppercase tracking-wider">
                    预约排队
                  </th>
                  <th className="text-left px-6 py-3.5 text-xs font-semibold uppercase tracking-wider">
                    操作
                  </th>
                  <th className="w-12" />
                </tr>
              </thead>
              <tbody className="divide-y divide-library-cream/50">
                {filteredRenewals.map((row, index) => {
                  const isExpanded = expandedRows.has(row.id);
                  const details = detailCache.get(row.id);
                  const reservationCount = details?.reservations?.length ?? 0;
                  const isPending =
                    row.renewalRequested &&
                    row.renewalApproved === undefined;
                  return (
                    <>
                      <tr
                        key={row.id}
                        className={cn(
                          'hover:bg-library-ivory/30 transition-colors',
                          isExpanded && 'bg-library-ivory/50'
                        )}
                      >
                        <td className="px-6 py-4 text-sm text-library-slate-light">
                          {index + 1}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-lg bg-library-forest-green/10 flex items-center justify-center shrink-0">
                              <BookOpen className="w-5 h-5 text-library-forest-green" />
                            </div>
                            <div className="min-w-0">
                              <p className="font-medium text-library-ink-green truncate max-w-[200px]">
                                {row.title || '未知图书'}
                              </p>
                              <p className="text-xs text-library-slate-light">
                                ISBN: {row.isbn || '-'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-sm text-library-slate font-mono">
                          {row.barcode || '-'}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-full bg-library-pale-green flex items-center justify-center">
                              <User className="w-4 h-4 text-library-deep-green" />
                            </div>
                            <div>
                              <p className="text-sm font-medium text-library-ink-green">
                                {row.readerName || '未知读者'}
                              </p>
                              <p className="text-xs text-library-slate-light">
                                @{row.readerUsername || '-'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-sm text-library-slate">
                          <div className="flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-library-slate-light" />
                            {formatDate(row.borrowDate)}
                          </div>
                        </td>
                        <td className="px-6 py-4 text-sm text-library-slate">
                          {formatDate(row.dueDate)}
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={cn(
                              'inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium',
                              row.renewCount >= row.maxRenewCount
                                ? 'bg-library-danger-red/10 text-library-danger-red'
                                : 'bg-library-forest-green/10 text-library-forest-green'
                            )}
                          >
                            {row.renewCount} / {row.maxRenewCount}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          {reservationCount > 0 ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-library-warning-amber/10 text-library-warning-amber">
                              <Users className="w-3 h-3" />
                              {reservationCount} 人排队
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-library-pale-green text-library-deep-green">
                              无预约
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            {getStatusBadge(row)}
                            {isPending && (
                              <div className="flex items-center gap-1.5">
                                <button
                                  onClick={() =>
                                    handleReview(row.id, true)
                                  }
                                  disabled={processingId === row.id}
                                  className="p-1.5 rounded-lg bg-library-success-green/10 text-library-success-green hover:bg-library-success-green hover:text-white transition-colors disabled:opacity-50"
                                  title="通过"
                                >
                                  {processingId === row.id ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                  ) : (
                                    <CheckCircle className="w-4 h-4" />
                                  )}
                                </button>
                                <button
                                  onClick={() =>
                                    handleReview(row.id, false)
                                  }
                                  disabled={processingId === row.id}
                                  className="p-1.5 rounded-lg bg-library-danger-red/10 text-library-danger-red hover:bg-library-danger-red hover:text-white transition-colors disabled:opacity-50"
                                  title="驳回"
                                >
                                  <XCircle className="w-4 h-4" />
                                </button>
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="px-2 py-4">
                          <button
                            onClick={() => toggleRow(row.id, row)}
                            className="p-1.5 rounded-lg hover:bg-library-cream transition-colors text-library-slate-light"
                          >
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </button>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="bg-library-ivory/30">
                          <td colSpan={10} className="px-6 py-5">
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                              <div className="bg-white rounded-xl p-5 border border-library-cream/50 shadow-soft">
                                <h3 className="flex items-center gap-2 font-semibold text-library-ink-green mb-4">
                                  <User className="w-4 h-4 text-library-forest-green" />
                                  读者详情
                                </h3>
                                {details?.readerDetail ? (
                                  <div className="space-y-3 text-sm">
                                    <div className="flex justify-between">
                                      <span className="text-library-slate-light">
                                        姓名
                                      </span>
                                      <span className="text-library-ink-green font-medium">
                                        {details.readerDetail.name}
                                      </span>
                                    </div>
                                    <div className="flex justify-between">
                                      <span className="text-library-slate-light">
                                        账号
                                      </span>
                                      <span className="text-library-slate">
                                        @{details.readerDetail.username}
                                      </span>
                                    </div>
                                    <div className="flex justify-between">
                                      <span className="text-library-slate-light">
                                        邮箱
                                      </span>
                                      <span className="text-library-slate">
                                        {details.readerDetail.email || '-'}
                                      </span>
                                    </div>
                                    <div className="flex justify-between">
                                      <span className="text-library-slate-light">
                                        电话
                                      </span>
                                      <span className="text-library-slate">
                                        {details.readerDetail.phone || '-'}
                                      </span>
                                    </div>
                                    <div className="pt-3 mt-3 border-t border-library-cream/50 space-y-2">
                                      <div className="flex justify-between">
                                        <span className="text-library-slate-light">
                                          当前借阅
                                        </span>
                                        <span className="text-library-forest-green font-semibold">
                                          {
                                            (
                                              details.readerDetail as Awaited<
                                                ReturnType<typeof getReaderDetail>
                                              >
                                            ).activeBorrows ?? 0
                                          }{' '}
                                          本
                                        </span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-library-slate-light">
                                          累计借阅
                                        </span>
                                        <span className="text-library-slate">
                                          {
                                            (
                                              details.readerDetail as Awaited<
                                                ReturnType<typeof getReaderDetail>
                                              >
                                            ).borrowCount ?? 0
                                          }{' '}
                                          次
                                        </span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-library-slate-light">
                                          欠费金额
                                        </span>
                                        <span
                                          className={cn(
                                            'font-semibold',
                                            (
                                              details.readerDetail as Awaited<
                                                ReturnType<
                                                  typeof getReaderDetail
                                                >
                                              >
                                            ).unpaidFines > 0
                                              ? 'text-library-danger-red'
                                              : 'text-library-success-green'
                                          )}
                                        >
                                          ¥
                                          {
                                            (
                                              details.readerDetail as Awaited<
                                                ReturnType<
                                                  typeof getReaderDetail
                                                >
                                              >
                                            ).unpaidFines ?? 0
                                          }
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="flex items-center justify-center py-8 text-library-slate-light">
                                    <Loader2 className="w-5 h-5 animate-spin mr-2" />
                                    加载中...
                                  </div>
                                )}
                              </div>

                              <div className="bg-white rounded-xl p-5 border border-library-cream/50 shadow-soft">
                                <h3 className="flex items-center gap-2 font-semibold text-library-ink-green mb-4">
                                  <BookOpen className="w-4 h-4 text-library-forest-green" />
                                  图书详情
                                </h3>
                                {details?.bookDetail ? (
                                  <div className="space-y-3 text-sm">
                                    <div className="flex justify-between">
                                      <span className="text-library-slate-light">
                                        书名
                                      </span>
                                      <span className="text-library-ink-green font-medium">
                                        {details.bookDetail.title}
                                      </span>
                                    </div>
                                    <div className="flex justify-between">
                                      <span className="text-library-slate-light">
                                        作者
                                      </span>
                                      <span className="text-library-slate">
                                        {details.bookDetail.author}
                                      </span>
                                    </div>
                                    <div className="flex justify-between">
                                      <span className="text-library-slate-light">
                                        出版社
                                      </span>
                                      <span className="text-library-slate">
                                        {details.bookDetail.publisher}
                                      </span>
                                    </div>
                                    <div className="flex justify-between">
                                      <span className="text-library-slate-light">
                                        分类
                                      </span>
                                      <span className="px-2 py-0.5 bg-library-forest-green/10 text-library-forest-green rounded text-xs">
                                        {details.bookDetail.category}
                                      </span>
                                    </div>
                                    <div className="pt-3 mt-3 border-t border-library-cream/50 space-y-2">
                                      <div className="flex justify-between">
                                        <span className="text-library-slate-light">
                                          总藏量
                                        </span>
                                        <span className="text-library-slate font-medium">
                                          {details.bookDetail.totalCopies} 册
                                        </span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-library-slate-light">
                                          可借册数
                                        </span>
                                        <span className="text-library-success-green font-semibold">
                                          {details.bookDetail.availableCopies}{' '}
                                          册
                                        </span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-library-slate-light">
                                          累计借阅
                                        </span>
                                        <span className="text-library-slate">
                                          {details.bookDetail.borrowCount} 次
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="flex items-center justify-center py-8 text-library-slate-light">
                                    <Loader2 className="w-5 h-5 animate-spin mr-2" />
                                    加载中...
                                  </div>
                                )}
                              </div>

                              <div className="bg-white rounded-xl p-5 border border-library-cream/50 shadow-soft">
                                <h3 className="flex items-center gap-2 font-semibold text-library-ink-green mb-4">
                                  <Users className="w-4 h-4 text-library-forest-green" />
                                  预约队列
                                </h3>
                                {details?.reservations?.length ? (
                                  <div className="space-y-3">
                                    {details.reservations.map((r, idx) => (
                                      <div
                                        key={r.id}
                                        className="flex items-center gap-3 p-3 bg-library-ivory/50 rounded-lg"
                                      >
                                        <div
                                          className={cn(
                                            'w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold',
                                            idx === 0
                                              ? 'bg-library-warning-amber text-white'
                                              : 'bg-library-pale-green text-library-deep-green'
                                          )}
                                        >
                                          {idx + 1}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                          <p className="text-sm font-medium text-library-ink-green">
                                            读者 #{r.readerId}
                                          </p>
                                          <p className="text-xs text-library-slate-light">
                                            排队位置: {r.queuePosition}
                                          </p>
                                        </div>
                                        <span className="text-xs px-2 py-1 rounded bg-library-cream text-library-slate">
                                          {r.status === 'waiting'
                                            ? '等待中'
                                            : r.status}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                ) : (
                                  <div className="flex flex-col items-center justify-center py-8 text-library-slate-light">
                                    <Users className="w-10 h-10 mb-2 opacity-30" />
                                    <p className="text-sm">暂无预约排队</p>
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
