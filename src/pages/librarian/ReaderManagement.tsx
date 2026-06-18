import { useState, useEffect, useMemo } from 'react';
import {
  Users,
  Search,
  Plus,
  ChevronDown,
  ChevronUp,
  User as UserIcon,
  BookOpen,
  Calendar,
  Clock,
  DollarSign,
  RefreshCw,
  Loader2,
  X,
  CheckCircle2,
  Mail,
  Phone,
  Trash2,
  Edit3,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { getReaders, getReaderDetail, register } from '@/lib/api';
import type { User as UserType, Borrow, Reservation, Fine } from '@shared/types';

interface ReaderRow extends UserType {
  borrowCount?: number;
  activeBorrows?: number;
  totalBorrowCount?: number;
  reservationCount?: number;
  unpaidFine?: number;
  unpaidFineCount?: number;
}

interface ReaderDetailData {
  recentBorrows: (Borrow & {
    barcode?: string;
    title?: string;
    isbn?: string;
    coverUrl?: string;
  })[];
  recentReservations: (Reservation & {
    title?: string;
    isbn?: string;
    coverUrl?: string;
    author?: string;
  })[];
  recentFines: (Fine & {
    barcode?: string;
    title?: string;
  })[];
}

type DetailTabKey = 'borrows' | 'reservations' | 'fines';

export default function ReaderManagement() {
  const [readers, setReaders] = useState<ReaderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedRows, setExpandedRows] = useState<Set<number>>(new Set());
  const [detailCache, setDetailCache] = useState<Map<number, ReaderDetailData>>(
    new Map()
  );
  const [detailLoadingId, setDetailLoadingId] = useState<number | null>(null);
  const [detailTabCache, setDetailTabCache] = useState<Map<number, DetailTabKey>>(
    new Map()
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    name: '',
    email: '',
    phone: '',
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const fetchData = async () => {
    setLoading(true);
    try {
      const result = await getReaders();
      const data = (result as any).readers || (result as any).list || result || [];
      setReaders(data as ReaderRow[]);
    } catch (error) {
      console.error('获取读者列表失败:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filteredReaders = useMemo(() => {
    if (!searchQuery.trim()) return readers;
    const q = searchQuery.toLowerCase();
    return readers.filter(
      (r) =>
        r.name?.toLowerCase().includes(q) ||
        r.username?.toLowerCase().includes(q) ||
        r.email?.toLowerCase().includes(q) ||
        r.phone?.includes(q)
    );
  }, [readers, searchQuery]);

  const toggleRow = async (id: number) => {
    const newSet = new Set(expandedRows);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
      if (!detailCache.has(id)) {
        setDetailLoadingId(id);
        try {
          const detail = (await getReaderDetail(id)) as any;
          setDetailCache(
            new Map(detailCache).set(id, {
              recentBorrows: detail.recentBorrows || [],
              recentReservations: detail.recentReservations || [],
              recentFines: detail.recentFines || [],
            })
          );
          if (!detailTabCache.has(id)) {
            setDetailTabCache(new Map(detailTabCache).set(id, 'borrows'));
          }
        } catch (error) {
          console.error('获取读者详情失败:', error);
        } finally {
          setDetailLoadingId(null);
        }
      }
    }
    setExpandedRows(newSet);
  };

  const setDetailTab = (id: number, tab: DetailTabKey) => {
    setDetailTabCache(new Map(detailTabCache).set(id, tab));
  };

  const validateForm = () => {
    const errors: Record<string, string> = {};
    if (!formData.username.trim()) errors.username = '请输入账号';
    if (!formData.password.trim()) errors.password = '请输入密码';
    else if (formData.password.length < 6) errors.password = '密码至少6位';
    if (!formData.name.trim()) errors.name = '请输入姓名';
    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      errors.email = '请输入有效的邮箱';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;
    setSubmitting(true);
    try {
      await register({
        ...formData,
        role: 'reader',
      });
      alert('读者创建成功！');
      setModalOpen(false);
      resetForm();
      fetchData();
    } catch (error) {
      console.error('创建读者失败:', error);
      alert(error instanceof Error ? error.message : '创建失败');
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData({
      username: '',
      password: '',
      name: '',
      email: '',
      phone: '',
    });
    setFormErrors({});
  };

  const formatDate = (date: string) => {
    if (!date) return '-';
    return new Date(date).toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
  };

  const formatCurrency = (amount: number) => {
    return `¥${Number(amount).toFixed(2)}`;
  };

  const getStatusBadge = (unpaidFine: number = 0, activeBorrows: number = 0) => {
    if (unpaidFine > 0) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-library-danger-red/10 text-library-danger-red">
          <DollarSign className="w-3 h-3" />
          有欠费
        </span>
      );
    }
    if (activeBorrows > 0) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-library-forest-green/10 text-library-forest-green">
          <BookOpen className="w-3 h-3" />
          借阅中
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-library-slate-light/10 text-library-slate-light">
        <CheckCircle2 className="w-3 h-3" />
        正常
      </span>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-song font-bold text-library-ink-green">
            读者管理
          </h1>
          <p className="text-sm text-library-slate-light mt-1">
            管理系统读者信息，查看借阅历史和欠费记录
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={fetchData}
            className="flex items-center gap-2 px-4 py-2 bg-white border border-library-cream rounded-lg text-library-slate hover:bg-library-ivory hover:border-library-forest-green/30 transition-all text-sm font-medium"
          >
            <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} />
            刷新
          </button>
          <button
            onClick={() => setModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 bg-library-forest-green text-white rounded-lg hover:bg-library-deep-green transition-all text-sm font-medium shadow-md shadow-library-forest-green/20"
          >
            <Plus className="w-4 h-4" />
            新增读者
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[
          { label: '总读者数', value: readers.length, icon: Users, color: 'from-library-forest-green/20 to-library-forest-green/5', iconColor: 'text-library-forest-green' },
          { label: '当前借阅人数', value: readers.filter((r) => (r.activeBorrows ?? 0) > 0).length, icon: BookOpen, color: 'from-library-mint-green/20 to-library-mint-green/5', iconColor: 'text-library-mint-green' },
          { label: '有欠费读者', value: readers.filter((r) => (r.unpaidFine ?? 0) > 0).length, icon: DollarSign, color: 'from-library-danger-red/20 to-library-danger-red/5', iconColor: 'text-library-danger-red' },
          { label: '欠费总额', value: formatCurrency(readers.reduce((sum, r) => sum + (r.unpaidFine ?? 0), 0)), icon: DollarSign, color: 'from-library-warm-gold/20 to-library-warm-gold/5', iconColor: 'text-library-warm-gold' },
        ].map((stat, idx) => (
          <div
            key={idx}
            className={cn(
              'relative overflow-hidden bg-gradient-to-br rounded-2xl p-5 shadow-soft border border-library-cream/50',
              stat.color
            )}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-library-slate-light">{stat.label}</p>
                <p className="text-2xl font-bold text-library-ink-green mt-1">
                  {stat.value}
                </p>
              </div>
              <div
                className={cn(
                  'w-10 h-10 rounded-xl bg-white flex items-center justify-center shadow-sm',
                  stat.iconColor
                )}
              >
                <stat.icon className="w-5 h-5" />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-2xl shadow-card border border-library-cream/50 overflow-hidden">
        <div className="px-6 py-4 border-b border-library-cream/50">
          <div className="relative max-w-md">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-library-slate-light" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索读者姓名、账号、邮箱、电话..."
              className="w-full pl-11 pr-4 py-2.5 bg-library-ivory border border-library-cream rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-library-forest-green/30 focus:border-library-forest-green transition-all"
            />
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 text-library-forest-green animate-spin" />
          </div>
        ) : filteredReaders.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-library-slate-light">
            <Users className="w-16 h-16 mb-4 opacity-30" />
            <p className="text-lg font-medium">暂无读者数据</p>
            <p className="text-sm mt-1">点击右上角"新增读者"添加读者</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-library-ivory/50 text-library-slate">
                  <th className="w-12" />
                  <th className="text-left px-6 py-3.5 text-xs font-semibold uppercase tracking-wider">
                    ID
                  </th>
                  <th className="text-left px-6 py-3.5 text-xs font-semibold uppercase tracking-wider">
                    姓名
                  </th>
                  <th className="text-left px-6 py-3.5 text-xs font-semibold uppercase tracking-wider">
                    账号
                  </th>
                  <th className="text-left px-6 py-3.5 text-xs font-semibold uppercase tracking-wider">
                    邮箱
                  </th>
                  <th className="text-left px-6 py-3.5 text-xs font-semibold uppercase tracking-wider">
                    电话
                  </th>
                  <th className="text-left px-6 py-3.5 text-xs font-semibold uppercase tracking-wider">
                    注册时间
                  </th>
                  <th className="text-left px-6 py-3.5 text-xs font-semibold uppercase tracking-wider">
                    当前借阅
                  </th>
                  <th className="text-left px-6 py-3.5 text-xs font-semibold uppercase tracking-wider">
                    历史借阅
                  </th>
                  <th className="text-left px-6 py-3.5 text-xs font-semibold uppercase tracking-wider">
                    欠费金额
                  </th>
                  <th className="text-left px-6 py-3.5 text-xs font-semibold uppercase tracking-wider">
                    状态
                  </th>
                  <th className="text-left px-6 py-3.5 text-xs font-semibold uppercase tracking-wider">
                    操作
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-library-cream/50">
                {filteredReaders.map((row) => {
                  const isExpanded = expandedRows.has(row.id);
                  const details = detailCache.get(row.id);
                  const activeTab = detailTabCache.get(row.id) || 'borrows';
                  const activeBorrows = row.activeBorrows ?? 0;
                  const totalBorrows = row.totalBorrowCount ?? row.borrowCount ?? 0;
                  const unpaidFine = row.unpaidFine ?? 0;
                  return (
                    <>
                      <tr
                        key={row.id}
                        className={cn(
                          'hover:bg-library-ivory/30 transition-colors cursor-pointer',
                          isExpanded && 'bg-library-ivory/50'
                        )}
                        onClick={() => toggleRow(row.id)}
                      >
                        <td className="px-2 py-4">
                          <div className="p-1.5 rounded-lg hover:bg-library-cream transition-colors text-library-slate-light">
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4 text-sm text-library-slate-light font-mono">
                          #{row.id}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2.5">
                            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-library-forest-green to-library-deep-green flex items-center justify-center text-white text-sm font-bold">
                              {row.name?.charAt(0) || '?'}
                            </div>
                            <p className="font-medium text-library-ink-green">
                              {row.name}
                            </p>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-sm text-library-slate">
                          @{row.username}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-1.5 text-sm text-library-slate">
                            <Mail className="w-3.5 h-3.5 text-library-slate-light" />
                            <span className="truncate max-w-[160px]">
                              {row.email || '-'}
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-1.5 text-sm text-library-slate">
                            <Phone className="w-3.5 h-3.5 text-library-slate-light" />
                            {row.phone || '-'}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-1.5 text-sm text-library-slate">
                            <Calendar className="w-3.5 h-3.5 text-library-slate-light" />
                            {formatDate(row.createdAt)}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={cn(
                              'inline-flex items-center justify-center px-2.5 py-1 rounded-md text-xs font-semibold min-w-[40px]',
                              activeBorrows > 0
                                ? 'bg-library-forest-green/10 text-library-forest-green'
                                : 'bg-library-cream text-library-slate-light'
                            )}
                          >
                            {activeBorrows} 本
                          </span>
                        </td>
                        <td className="px-6 py-4 text-sm text-library-slate font-medium">
                          {totalBorrows} 次
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={cn(
                              'text-sm font-semibold',
                              unpaidFine > 0
                                ? 'text-library-danger-red'
                                : 'text-library-success-green'
                            )}
                          >
                            {formatCurrency(unpaidFine)}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          {getStatusBadge(unpaidFine, activeBorrows)}
                        </td>
                        <td className="px-6 py-4" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center gap-1.5">
                            <button
                              className="p-1.5 rounded-lg hover:bg-library-forest-green/10 text-library-forest-green transition-colors"
                              title="编辑"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              className="p-1.5 rounded-lg hover:bg-library-danger-red/10 text-library-danger-red transition-colors"
                              title="删除"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="bg-library-ivory/30">
                          <td colSpan={12} className="px-6 py-5">
                            {detailLoadingId === row.id ? (
                              <div className="flex items-center justify-center py-10">
                                <Loader2 className="w-6 h-6 text-library-forest-green animate-spin mr-2" />
                                <span className="text-library-slate-light">
                                  加载详情中...
                                </span>
                              </div>
                            ) : details ? (
                              <div className="bg-white rounded-xl border border-library-cream/50 shadow-soft overflow-hidden">
                                <div className="flex border-b border-library-cream/50 px-2">
                                  {[
                                    { key: 'borrows' as const, label: '借阅历史', icon: BookOpen, count: details.recentBorrows.length },
                                    { key: 'reservations' as const, label: '预约列表', icon: Clock, count: details.recentReservations.length },
                                    { key: 'fines' as const, label: '欠费记录', icon: DollarSign, count: details.recentFines.length },
                                  ].map((tab) => (
                                    <button
                                      key={tab.key}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setDetailTab(row.id, tab.key);
                                      }}
                                      className={cn(
                                        'flex items-center gap-2 px-5 py-3 text-sm font-medium transition-all border-b-2 -mb-px',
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
                                        {tab.count}
                                      </span>
                                    </button>
                                  ))}
                                </div>

                                <div className="p-5">
                                  {activeTab === 'borrows' && (
                                    details.recentBorrows.length > 0 ? (
                                      <div className="overflow-x-auto">
                                        <table className="w-full">
                                          <thead>
                                            <tr className="text-library-slate-light text-xs">
                                              <th className="text-left pb-3 font-semibold">书名</th>
                                              <th className="text-left pb-3 font-semibold">条码</th>
                                              <th className="text-left pb-3 font-semibold">借出日期</th>
                                              <th className="text-left pb-3 font-semibold">到期日期</th>
                                              <th className="text-left pb-3 font-semibold">归还日期</th>
                                              <th className="text-left pb-3 font-semibold">状态</th>
                                            </tr>
                                          </thead>
                                          <tbody className="divide-y divide-library-cream/50">
                                            {details.recentBorrows.map((b) => (
                                              <tr key={b.id} className="hover:bg-library-ivory/30">
                                                <td className="py-3">
                                                  <p className="text-sm font-medium text-library-ink-green">
                                                    {b.title || '未知图书'}
                                                  </p>
                                                  <p className="text-xs text-library-slate-light font-mono">
                                                    ISBN: {b.isbn || '-'}
                                                  </p>
                                                </td>
                                                <td className="py-3 text-sm text-library-slate font-mono">
                                                  {b.barcode || '-'}
                                                </td>
                                                <td className="py-3 text-sm text-library-slate">
                                                  {formatDate(b.borrowDate)}
                                                </td>
                                                <td className="py-3 text-sm text-library-slate">
                                                  {formatDate(b.dueDate)}
                                                </td>
                                                <td className="py-3 text-sm text-library-slate">
                                                  {b.returnDate ? formatDate(b.returnDate) : '-'}
                                                </td>
                                                <td className="py-3">
                                                  <span
                                                    className={cn(
                                                      'inline-flex px-2 py-0.5 rounded-full text-xs font-medium',
                                                      b.status === 'borrowing'
                                                        ? 'bg-library-forest-green/10 text-library-forest-green'
                                                        : b.status === 'overdue'
                                                        ? 'bg-library-danger-red/10 text-library-danger-red'
                                                        : 'bg-library-slate-light/10 text-library-slate-light'
                                                    )}
                                                  >
                                                    {b.status === 'borrowing'
                                                      ? '借阅中'
                                                      : b.status === 'overdue'
                                                      ? '已逾期'
                                                      : '已归还'}
                                                  </span>
                                                </td>
                                              </tr>
                                            ))}
                                          </tbody>
                                        </table>
                                      </div>
                                    ) : (
                                      <div className="flex flex-col items-center justify-center py-10 text-library-slate-light">
                                        <BookOpen className="w-10 h-10 mb-2 opacity-30" />
                                        <p className="text-sm">暂无借阅记录</p>
                                      </div>
                                    )
                                  )}

                                  {activeTab === 'reservations' && (
                                    details.recentReservations.length > 0 ? (
                                      <div className="overflow-x-auto">
                                        <table className="w-full">
                                          <thead>
                                            <tr className="text-library-slate-light text-xs">
                                              <th className="text-left pb-3 font-semibold">书名</th>
                                              <th className="text-left pb-3 font-semibold">作者</th>
                                              <th className="text-left pb-3 font-semibold">排队位置</th>
                                              <th className="text-left pb-3 font-semibold">创建时间</th>
                                              <th className="text-left pb-3 font-semibold">可借时间</th>
                                              <th className="text-left pb-3 font-semibold">状态</th>
                                            </tr>
                                          </thead>
                                          <tbody className="divide-y divide-library-cream/50">
                                            {details.recentReservations.map((r) => (
                                              <tr key={r.id} className="hover:bg-library-ivory/30">
                                                <td className="py-3">
                                                  <p className="text-sm font-medium text-library-ink-green">
                                                    {r.title || '未知图书'}
                                                  </p>
                                                  <p className="text-xs text-library-slate-light font-mono">
                                                    ISBN: {r.isbn || '-'}
                                                  </p>
                                                </td>
                                                <td className="py-3 text-sm text-library-slate">
                                                  {r.author || '-'}
                                                </td>
                                                <td className="py-3">
                                                  <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-library-warning-amber/10 text-library-warning-amber text-sm font-bold">
                                                    {r.queuePosition}
                                                  </span>
                                                </td>
                                                <td className="py-3 text-sm text-library-slate">
                                                  {formatDate(r.createdAt)}
                                                </td>
                                                <td className="py-3 text-sm text-library-slate">
                                                  {r.availableAt ? formatDate(r.availableAt) : '-'}
                                                </td>
                                                <td className="py-3">
                                                  <span
                                                    className={cn(
                                                      'inline-flex px-2 py-0.5 rounded-full text-xs font-medium',
                                                      r.status === 'waiting'
                                                        ? 'bg-library-warning-amber/10 text-library-warning-amber'
                                                        : r.status === 'available'
                                                        ? 'bg-library-success-green/10 text-library-success-green'
                                                        : r.status === 'borrowed'
                                                        ? 'bg-library-forest-green/10 text-library-forest-green'
                                                        : 'bg-library-slate-light/10 text-library-slate-light'
                                                    )}
                                                  >
                                                    {r.status === 'waiting'
                                                      ? '等待中'
                                                      : r.status === 'available'
                                                      ? '可借阅'
                                                      : r.status === 'borrowed'
                                                      ? '已借阅'
                                                      : r.status === 'expired'
                                                      ? '已过期'
                                                      : '已取消'}
                                                  </span>
                                                </td>
                                              </tr>
                                            ))}
                                          </tbody>
                                        </table>
                                      </div>
                                    ) : (
                                      <div className="flex flex-col items-center justify-center py-10 text-library-slate-light">
                                        <Clock className="w-10 h-10 mb-2 opacity-30" />
                                        <p className="text-sm">暂无预约记录</p>
                                      </div>
                                    )
                                  )}

                                  {activeTab === 'fines' && (
                                    details.recentFines.length > 0 ? (
                                      <div className="overflow-x-auto">
                                        <table className="w-full">
                                          <thead>
                                            <tr className="text-library-slate-light text-xs">
                                              <th className="text-left pb-3 font-semibold">类型</th>
                                              <th className="text-left pb-3 font-semibold">关联图书</th>
                                              <th className="text-left pb-3 font-semibold">金额</th>
                                              <th className="text-left pb-3 font-semibold">描述</th>
                                              <th className="text-left pb-3 font-semibold">创建时间</th>
                                              <th className="text-left pb-3 font-semibold">支付时间</th>
                                              <th className="text-left pb-3 font-semibold">状态</th>
                                            </tr>
                                          </thead>
                                          <tbody className="divide-y divide-library-cream/50">
                                            {details.recentFines.map((f) => (
                                              <tr key={f.id} className="hover:bg-library-ivory/30">
                                                <td className="py-3">
                                                  <span
                                                    className={cn(
                                                      'inline-flex px-2 py-0.5 rounded-full text-xs font-medium',
                                                      f.type === 'overdue'
                                                        ? 'bg-library-warning-amber/10 text-library-warning-amber'
                                                        : f.type === 'damage'
                                                        ? 'bg-library-warning-amber/10 text-library-warning-amber'
                                                        : 'bg-library-danger-red/10 text-library-danger-red'
                                                    )}
                                                  >
                                                    {f.type === 'overdue'
                                                      ? '逾期罚款'
                                                      : f.type === 'damage'
                                                      ? '损坏赔偿'
                                                      : '遗失赔偿'}
                                                  </span>
                                                </td>
                                                <td className="py-3">
                                                  <p className="text-sm font-medium text-library-ink-green">
                                                    {f.title || '未知图书'}
                                                  </p>
                                                  <p className="text-xs text-library-slate-light font-mono">
                                                    {f.barcode || '-'}
                                                  </p>
                                                </td>
                                                <td className="py-3">
                                                  <span
                                                    className={cn(
                                                      'text-sm font-semibold',
                                                      f.paid
                                                        ? 'text-library-slate-light line-through'
                                                        : 'text-library-danger-red'
                                                    )}
                                                  >
                                                    {formatCurrency(f.amount)}
                                                  </span>
                                                </td>
                                                <td className="py-3 text-sm text-library-slate max-w-[200px]">
                                                  <p className="truncate" title={f.description}>
                                                    {f.description || '-'}
                                                  </p>
                                                </td>
                                                <td className="py-3 text-sm text-library-slate">
                                                  {formatDate(f.createdAt)}
                                                </td>
                                                <td className="py-3 text-sm text-library-slate">
                                                  {f.paidAt ? formatDate(f.paidAt) : '-'}
                                                </td>
                                                <td className="py-3">
                                                  <span
                                                    className={cn(
                                                      'inline-flex px-2 py-0.5 rounded-full text-xs font-medium',
                                                      f.paid
                                                        ? 'bg-library-success-green/10 text-library-success-green'
                                                        : 'bg-library-danger-red/10 text-library-danger-red'
                                                    )}
                                                  >
                                                    {f.paid ? '已缴纳' : '待缴纳'}
                                                  </span>
                                                </td>
                                              </tr>
                                            ))}
                                          </tbody>
                                        </table>
                                      </div>
                                    ) : (
                                      <div className="flex flex-col items-center justify-center py-10 text-library-slate-light">
                                        <DollarSign className="w-10 h-10 mb-2 opacity-30" />
                                        <p className="text-sm">暂无欠费记录</p>
                                      </div>
                                    )
                                  )}
                                </div>
                              </div>
                            ) : null}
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

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-library-ink-green/40 backdrop-blur-sm"
            onClick={() => setModalOpen(false)}
          />
          <div className="relative w-full max-w-md bg-white rounded-2xl shadow-card-hover overflow-hidden flex flex-col animate-slide-up">
            <div className="flex items-center justify-between px-6 py-5 border-b border-library-cream/50">
              <div>
                <h2 className="text-xl font-song font-bold text-library-ink-green flex items-center gap-2">
                  <UserIcon className="w-5 h-5 text-library-forest-green" />
                  新增读者
                </h2>
                <p className="text-sm text-library-slate-light mt-0.5">
                  填写读者基本信息创建账号
                </p>
              </div>
              <button
                onClick={() => {
                  setModalOpen(false);
                  resetForm();
                }}
                className="p-2 rounded-lg hover:bg-library-cream transition-colors text-library-slate-light"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-library-slate mb-1.5">
                  账号 <span className="text-library-danger-red">*</span>
                </label>
                <input
                  type="text"
                  value={formData.username}
                  onChange={(e) =>
                    setFormData((p) => ({ ...p, username: e.target.value }))
                  }
                  placeholder="请输入登录账号"
                  className={cn(
                    'w-full px-4 py-2.5 bg-library-ivory border rounded-lg text-sm focus:outline-none focus:ring-2 transition-all',
                    formErrors.username
                      ? 'border-library-danger-red focus:ring-library-danger-red/30 focus:border-library-danger-red'
                      : 'border-library-cream focus:ring-library-forest-green/30 focus:border-library-forest-green'
                  )}
                />
                {formErrors.username && (
                  <p className="text-xs text-library-danger-red mt-1">
                    {formErrors.username}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-library-slate mb-1.5">
                  密码 <span className="text-library-danger-red">*</span>
                </label>
                <input
                  type="password"
                  value={formData.password}
                  onChange={(e) =>
                    setFormData((p) => ({ ...p, password: e.target.value }))
                  }
                  placeholder="请输入密码（至少6位）"
                  className={cn(
                    'w-full px-4 py-2.5 bg-library-ivory border rounded-lg text-sm focus:outline-none focus:ring-2 transition-all',
                    formErrors.password
                      ? 'border-library-danger-red focus:ring-library-danger-red/30 focus:border-library-danger-red'
                      : 'border-library-cream focus:ring-library-forest-green/30 focus:border-library-forest-green'
                  )}
                />
                {formErrors.password && (
                  <p className="text-xs text-library-danger-red mt-1">
                    {formErrors.password}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-library-slate mb-1.5">
                  姓名 <span className="text-library-danger-red">*</span>
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData((p) => ({ ...p, name: e.target.value }))
                  }
                  placeholder="请输入读者姓名"
                  className={cn(
                    'w-full px-4 py-2.5 bg-library-ivory border rounded-lg text-sm focus:outline-none focus:ring-2 transition-all',
                    formErrors.name
                      ? 'border-library-danger-red focus:ring-library-danger-red/30 focus:border-library-danger-red'
                      : 'border-library-cream focus:ring-library-forest-green/30 focus:border-library-forest-green'
                  )}
                />
                {formErrors.name && (
                  <p className="text-xs text-library-danger-red mt-1">
                    {formErrors.name}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-library-slate mb-1.5">
                  邮箱
                </label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) =>
                    setFormData((p) => ({ ...p, email: e.target.value }))
                  }
                  placeholder="请输入邮箱地址"
                  className={cn(
                    'w-full px-4 py-2.5 bg-library-ivory border rounded-lg text-sm focus:outline-none focus:ring-2 transition-all',
                    formErrors.email
                      ? 'border-library-danger-red focus:ring-library-danger-red/30 focus:border-library-danger-red'
                      : 'border-library-cream focus:ring-library-forest-green/30 focus:border-library-forest-green'
                  )}
                />
                {formErrors.email && (
                  <p className="text-xs text-library-danger-red mt-1">
                    {formErrors.email}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-library-slate mb-1.5">
                  电话
                </label>
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) =>
                    setFormData((p) => ({ ...p, phone: e.target.value }))
                  }
                  placeholder="请输入联系电话"
                  className="w-full px-4 py-2.5 bg-library-ivory border border-library-cream rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-library-forest-green/30 focus:border-library-forest-green transition-all"
                />
              </div>
            </form>

            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-library-cream/50 bg-library-ivory/30">
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  resetForm();
                }}
                className="px-5 py-2.5 rounded-lg text-sm font-medium text-library-slate hover:bg-library-cream transition-colors"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={submitting}
                className="flex items-center gap-2 px-5 py-2.5 bg-library-forest-green text-white rounded-lg hover:bg-library-deep-green transition-all text-sm font-medium shadow-md shadow-library-forest-green/20 disabled:opacity-50"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                确认创建
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
