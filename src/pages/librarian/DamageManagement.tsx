import { useState, useEffect, useMemo } from 'react';
import {
  AlertTriangle,
  FileWarning,
  Ban,
  Clock as ClockIcon,
  CheckCircle2,
  Plus,
  X,
  Search,
  Barcode,
  User,
  DollarSign,
  FileText,
  Loader2,
  RefreshCw,
  BookOpen,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  getDamages,
  createDamage,
  resolveDamage,
  getCopies,
  getReaders,
} from '@/lib/api';
import type { DamageRecord } from '@shared/types';

type TabKey = 'all' | 'damage' | 'lost' | 'pending' | 'completed';

interface DamageRow extends DamageRecord {
  readerName?: string;
  readerUsername?: string;
  barcode?: string;
  bookId?: number;
  title?: string;
  isbn?: string;
  author?: string;
  location?: string;
}

const tabs: { key: TabKey; label: string; icon: typeof AlertTriangle }[] = [
  { key: 'all', label: '全部', icon: FileText },
  { key: 'damage', label: '损坏', icon: AlertTriangle },
  { key: 'lost', label: '遗失', icon: FileWarning },
  { key: 'pending', label: '处理中', icon: ClockIcon },
  { key: 'completed', label: '已完成', icon: CheckCircle2 },
];

const severityLabels: Record<DamageRecord['severity'], string> = {
  minor: '轻微',
  moderate: '中等',
  severe: '严重',
};

const severityColors: Record<DamageRecord['severity'], string> = {
  minor: 'bg-library-success-green/10 text-library-success-green',
  moderate: 'bg-library-warning-amber/10 text-library-warning-amber',
  severe: 'bg-library-danger-red/10 text-library-danger-red',
};

const statusLabels: Record<DamageRecord['status'], string> = {
  reported: '已登记',
  pending: '处理中',
  paid: '已赔偿',
  resolved: '已解决',
};

const statusColors: Record<DamageRecord['status'], string> = {
  reported: 'bg-library-warning-amber/10 text-library-warning-amber',
  pending: 'bg-library-forest-green/10 text-library-forest-green',
  paid: 'bg-library-success-green/10 text-library-success-green',
  resolved: 'bg-library-slate-light/10 text-library-slate-light',
};

const reasonLabels = {
  high_demand: '借阅需求高',
  low_stock: '库存不足',
  reservation_backlog: '预约积压',
  reader_request: '读者请求',
  category_gap: '分类空缺',
};

const priorityLabels = {
  high: { label: '高', color: 'bg-library-danger-red/10 text-library-danger-red' },
  medium: { label: '中', color: 'bg-library-warning-amber/10 text-library-warning-amber' },
  low: { label: '低', color: 'bg-library-slate-light/10 text-library-slate-light' },
};

export default function DamageManagement() {
  const [activeTab, setActiveTab] = useState<TabKey>('all');
  const [damages, setDamages] = useState<DamageRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resolvingId, setResolvingId] = useState<number | null>(null);
  const [searchCopy, setSearchCopy] = useState('');
  const [copyResults, setCopyResults] = useState<any[]>([]);
  const [searchCopyLoading, setSearchCopyLoading] = useState(false);
  const [searchReader, setSearchReader] = useState('');
  const [readerResults, setReaderResults] = useState<any[]>([]);
  const [searchReaderLoading, setSearchReaderLoading] = useState(false);

  const [formData, setFormData] = useState({
    copyId: null as number | null,
    copyBarcode: '',
    copyInfo: null as any,
    readerId: null as number | null,
    readerInfo: null as any,
    type: 'damage' as 'damage' | 'lost',
    severity: 'minor' as 'minor' | 'moderate' | 'severe',
    description: '',
    compensationAmount: 0,
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const data = await getDamages();
      setDamages(data as unknown as DamageRow[]);
    } catch (error) {
      console.error('获取损坏记录失败:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filteredDamages = useMemo(() => {
    switch (activeTab) {
      case 'damage':
        return damages.filter((d) => d.type === 'damage');
      case 'lost':
        return damages.filter((d) => d.type === 'lost');
      case 'pending':
        return damages.filter((d) => d.status === 'reported' || d.status === 'pending');
      case 'completed':
        return damages.filter((d) => d.status === 'paid' || d.status === 'resolved');
      default:
        return damages;
    }
  }, [damages, activeTab]);

  const handleSearchCopy = async (query: string) => {
    setSearchCopy(query);
    if (!query.trim()) {
      setCopyResults([]);
      return;
    }
    setSearchCopyLoading(true);
    try {
      setCopyResults([]);
    } catch (error) {
      console.error('搜索馆藏失败:', error);
    } finally {
      setSearchCopyLoading(false);
    }
  };

  const handleSearchReader = async (query: string) => {
    setSearchReader(query);
    if (!query.trim()) {
      setReaderResults([]);
      return;
    }
    setSearchReaderLoading(true);
    try {
      const result = await getReaders({ q: query, limit: 5 });
      setReaderResults((result as any).readers || result || []);
    } catch (error) {
      console.error('搜索读者失败:', error);
    } finally {
      setSearchReaderLoading(false);
    }
  };

  const handleSelectCopy = (copy: any) => {
    setFormData((prev) => ({
      ...prev,
      copyId: copy.id,
      copyBarcode: copy.barcode,
      copyInfo: copy,
    }));
    setCopyResults([]);
    setSearchCopy(copy.barcode);
  };

  const handleSelectReader = (reader: any) => {
    setFormData((prev) => ({
      ...prev,
      readerId: reader.id,
      readerInfo: reader,
    }));
    setReaderResults([]);
    setSearchReader(`${reader.name} (@${reader.username})`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.copyId || !formData.readerId) {
      alert('请选择馆藏和读者');
      return;
    }
    if (!formData.description.trim()) {
      alert('请填写描述');
      return;
    }
    setSubmitting(true);
    try {
      await createDamage({
        copyBarcode: formData.copyBarcode,
        readerId: formData.readerId,
        type: formData.type,
        severity: formData.severity,
        description: formData.description,
        compensationAmount: Number(formData.compensationAmount),
      });
      alert('登记成功！');
      setModalOpen(false);
      resetForm();
      fetchData();
    } catch (error) {
      console.error('登记失败:', error);
      alert(error instanceof Error ? error.message : '登记失败');
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData({
      copyId: null,
      copyBarcode: '',
      copyInfo: null,
      readerId: null,
      readerInfo: null,
      type: 'damage',
      severity: 'minor',
      description: '',
      compensationAmount: 0,
    });
    setSearchCopy('');
    setSearchReader('');
    setCopyResults([]);
    setReaderResults([]);
  };

  const handleResolve = async (id: number, status: 'paid' | 'resolved') => {
    setResolvingId(id);
    try {
      await resolveDamage(id, { status });
      fetchData();
    } catch (error) {
      console.error('处理失败:', error);
      alert(error instanceof Error ? error.message : '处理失败');
    } finally {
      setResolvingId(null);
    }
  };

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
  };

  const formatCurrency = (amount: number) => {
    return `¥${amount.toFixed(2)}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-song font-bold text-library-ink-green">
            损坏遗失管理
          </h1>
          <p className="text-sm text-library-slate-light mt-1">
            登记和处理图书损坏与遗失记录，管理赔偿事宜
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
            新增登记
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[
          { label: '损坏记录', value: damages.filter((d) => d.type === 'damage').length, icon: AlertTriangle, color: 'from-library-warning-amber/20 to-library-warning-amber/5', iconColor: 'text-library-warning-amber' },
          { label: '遗失记录', value: damages.filter((d) => d.type === 'lost').length, icon: FileWarning, color: 'from-library-danger-red/20 to-library-danger-red/5', iconColor: 'text-library-danger-red' },
          { label: '处理中', value: damages.filter((d) => d.status === 'reported' || d.status === 'pending').length, icon: ClockIcon, color: 'from-library-forest-green/20 to-library-forest-green/5', iconColor: 'text-library-forest-green' },
          { label: '待赔偿总额', value: formatCurrency(damages.filter((d) => d.status === 'reported' || d.status === 'pending').reduce((sum, d) => sum + d.compensationAmount, 0)), icon: DollarSign, color: 'from-library-warm-gold/20 to-library-warm-gold/5', iconColor: 'text-library-warm-gold' },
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
        <div className="flex border-b border-library-cream/50 px-2 overflow-x-auto">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                'flex items-center gap-2 px-5 py-4 text-sm font-medium transition-all border-b-2 -mb-px whitespace-nowrap',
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
                {tab.key === 'all' ? damages.length : filteredDamages.length}
              </span>
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 text-library-forest-green animate-spin" />
          </div>
        ) : filteredDamages.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-library-slate-light">
            <AlertTriangle className="w-16 h-16 mb-4 opacity-30" />
            <p className="text-lg font-medium">暂无记录</p>
            <p className="text-sm mt-1">点击右上角"新增登记"创建新记录</p>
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
                    馆藏信息
                  </th>
                  <th className="text-left px-6 py-3.5 text-xs font-semibold uppercase tracking-wider">
                    类型
                  </th>
                  <th className="text-left px-6 py-3.5 text-xs font-semibold uppercase tracking-wider">
                    严重程度
                  </th>
                  <th className="text-left px-6 py-3.5 text-xs font-semibold uppercase tracking-wider">
                    描述
                  </th>
                  <th className="text-left px-6 py-3.5 text-xs font-semibold uppercase tracking-wider">
                    责任读者
                  </th>
                  <th className="text-left px-6 py-3.5 text-xs font-semibold uppercase tracking-wider">
                    赔偿金额
                  </th>
                  <th className="text-left px-6 py-3.5 text-xs font-semibold uppercase tracking-wider">
                    状态
                  </th>
                  <th className="text-left px-6 py-3.5 text-xs font-semibold uppercase tracking-wider">
                    登记时间
                  </th>
                  <th className="text-left px-6 py-3.5 text-xs font-semibold uppercase tracking-wider">
                    操作
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-library-cream/50">
                {filteredDamages.map((row, index) => (
                  <tr
                    key={row.id}
                    className="hover:bg-library-ivory/30 transition-colors"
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
                          <p className="font-medium text-library-ink-green truncate max-w-[180px]">
                            {row.title || '未知图书'}
                          </p>
                          <p className="text-xs text-library-slate-light font-mono">
                            {row.barcode || '-'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium',
                          row.type === 'damage'
                            ? 'bg-library-warning-amber/10 text-library-warning-amber'
                            : 'bg-library-danger-red/10 text-library-danger-red'
                        )}
                      >
                        {row.type === 'damage' ? (
                          <AlertTriangle className="w-3 h-3" />
                        ) : (
                          <FileWarning className="w-3 h-3" />
                        )}
                        {row.type === 'damage' ? '损坏' : '遗失'}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={cn(
                          'inline-flex px-2.5 py-1 rounded-full text-xs font-medium',
                          severityColors[row.severity]
                        )}
                      >
                        {severityLabels[row.severity]}
                      </span>
                    </td>
                    <td className="px-6 py-4 max-w-[200px]">
                      <p className="text-sm text-library-slate truncate" title={row.description}>
                        {row.description || '-'}
                      </p>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-library-pale-green flex items-center justify-center">
                          <User className="w-4 h-4 text-library-deep-green" />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-library-ink-green">
                            {row.readerName || '-'}
                          </p>
                          <p className="text-xs text-library-slate-light">
                            @{row.readerUsername || '-'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={cn(
                          'text-sm font-semibold',
                          row.status === 'paid' || row.status === 'resolved'
                            ? 'text-library-slate-light line-through'
                            : 'text-library-danger-red'
                        )}
                      >
                        {formatCurrency(row.compensationAmount)}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium',
                          statusColors[row.status]
                        )}
                      >
                        {statusLabels[row.status]}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-library-slate">
                      {formatDate(row.reportedAt)}
                    </td>
                    <td className="px-6 py-4">
                      {(row.status === 'reported' || row.status === 'pending') && (
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleResolve(row.id, 'paid')}
                            disabled={resolvingId === row.id}
                            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-library-success-green/10 text-library-success-green hover:bg-library-success-green hover:text-white transition-colors text-xs font-medium disabled:opacity-50"
                          >
                            {resolvingId === row.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <DollarSign className="w-3.5 h-3.5" />
                            )}
                            标记已赔偿
                          </button>
                          <button
                            onClick={() => handleResolve(row.id, 'resolved')}
                            disabled={resolvingId === row.id}
                            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-library-forest-green/10 text-library-forest-green hover:bg-library-forest-green hover:text-white transition-colors text-xs font-medium disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            解决
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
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
          <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-card-hover max-h-[90vh] overflow-hidden flex flex-col animate-slide-up">
            <div className="flex items-center justify-between px-6 py-5 border-b border-library-cream/50">
              <div>
                <h2 className="text-xl font-song font-bold text-library-ink-green flex items-center gap-2">
                  <Plus className="w-5 h-5 text-library-forest-green" />
                  新增损坏/遗失登记
                </h2>
                <p className="text-sm text-library-slate-light mt-0.5">
                  填写图书损坏或遗失信息并记录赔偿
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

            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-medium text-library-slate mb-2">
                    <Barcode className="w-4 h-4 inline mr-1.5 -mt-0.5" />
                    馆藏条码 <span className="text-library-danger-red">*</span>
                  </label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-library-slate-light" />
                    <input
                      type="text"
                      value={searchCopy}
                      onChange={(e) => handleSearchCopy(e.target.value)}
                      placeholder="输入条码搜索馆藏..."
                      className="w-full pl-10 pr-4 py-2.5 bg-library-ivory border border-library-cream rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-library-forest-green/30 focus:border-library-forest-green transition-all"
                    />
                    {searchCopyLoading && (
                      <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-library-forest-green animate-spin" />
                    )}
                  </div>
                  {copyResults.length > 0 && (
                    <div className="absolute z-10 mt-1 w-full bg-white border border-library-cream rounded-lg shadow-card-hover overflow-hidden">
                      {copyResults.map((copy) => (
                        <button
                          key={copy.id}
                          type="button"
                          onClick={() => handleSelectCopy(copy)}
                          className="w-full px-4 py-3 text-left hover:bg-library-ivory transition-colors border-b border-library-cream/50 last:border-b-0"
                        >
                          <p className="font-medium text-library-ink-green">
                            {copy.title || '未知图书'}
                          </p>
                          <p className="text-xs text-library-slate-light font-mono">
                            {copy.barcode} - {copy.location || '无位置信息'}
                          </p>
                        </button>
                      ))}
                    </div>
                  )}
                  {formData.copyInfo && (
                    <div className="mt-2 p-3 bg-library-forest-green/5 rounded-lg border border-library-forest-green/20">
                      <p className="text-sm font-medium text-library-ink-green">
                        {formData.copyInfo.title || formData.copyInfo.bookTitle || '图书'}
                      </p>
                      <p className="text-xs text-library-slate-light">
                        条码: {formData.copyInfo.barcode} · 状态: {formData.copyInfo.status}
                      </p>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-library-slate mb-2">
                    <User className="w-4 h-4 inline mr-1.5 -mt-0.5" />
                    责任读者 <span className="text-library-danger-red">*</span>
                  </label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-library-slate-light" />
                    <input
                      type="text"
                      value={searchReader}
                      onChange={(e) => handleSearchReader(e.target.value)}
                      placeholder="搜索读者姓名、账号..."
                      className="w-full pl-10 pr-4 py-2.5 bg-library-ivory border border-library-cream rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-library-forest-green/30 focus:border-library-forest-green transition-all"
                    />
                    {searchReaderLoading && (
                      <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-library-forest-green animate-spin" />
                    )}
                  </div>
                  {readerResults.length > 0 && (
                    <div className="absolute z-10 mt-1 w-full bg-white border border-library-cream rounded-lg shadow-card-hover overflow-hidden">
                      {readerResults.map((reader) => (
                        <button
                          key={reader.id}
                          type="button"
                          onClick={() => handleSelectReader(reader)}
                          className="w-full px-4 py-3 text-left hover:bg-library-ivory transition-colors border-b border-library-cream/50 last:border-b-0"
                        >
                          <p className="font-medium text-library-ink-green">
                            {reader.name}
                          </p>
                          <p className="text-xs text-library-slate-light">
                            @{reader.username} · {reader.email || '无邮箱'}
                          </p>
                        </button>
                      ))}
                    </div>
                  )}
                  {formData.readerInfo && (
                    <div className="mt-2 p-3 bg-library-forest-green/5 rounded-lg border border-library-forest-green/20">
                      <p className="text-sm font-medium text-library-ink-green">
                        {formData.readerInfo.name}
                      </p>
                      <p className="text-xs text-library-slate-light">
                        @{formData.readerInfo.username} · {formData.readerInfo.phone || formData.readerInfo.email || ''}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-medium text-library-slate mb-2">
                    <AlertTriangle className="w-4 h-4 inline mr-1.5 -mt-0.5" />
                    类型 <span className="text-library-danger-red">*</span>
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setFormData((p) => ({ ...p, type: 'damage' }))}
                      className={cn(
                        'flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border-2 text-sm font-medium transition-all',
                        formData.type === 'damage'
                          ? 'border-library-warning-amber bg-library-warning-amber/10 text-library-warning-amber'
                          : 'border-library-cream bg-library-ivory text-library-slate hover:border-library-forest-green/30'
                      )}
                    >
                      <AlertTriangle className="w-4 h-4" />
                      损坏
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormData((p) => ({ ...p, type: 'lost' }))}
                      className={cn(
                        'flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border-2 text-sm font-medium transition-all',
                        formData.type === 'lost'
                          ? 'border-library-danger-red bg-library-danger-red/10 text-library-danger-red'
                          : 'border-library-cream bg-library-ivory text-library-slate hover:border-library-forest-green/30'
                      )}
                    >
                      <FileWarning className="w-4 h-4" />
                      遗失
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-library-slate mb-2">
                    <Ban className="w-4 h-4 inline mr-1.5 -mt-0.5" />
                    严重程度 <span className="text-library-danger-red">*</span>
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['minor', 'moderate', 'severe'] as const).map((sev) => (
                      <button
                        key={sev}
                        type="button"
                        onClick={() => setFormData((p) => ({ ...p, severity: sev }))}
                        className={cn(
                          'px-3 py-2.5 rounded-lg border-2 text-sm font-medium transition-all',
                          formData.severity === sev
                            ? sev === 'minor'
                              ? 'border-library-success-green bg-library-success-green/10 text-library-success-green'
                              : sev === 'moderate'
                              ? 'border-library-warning-amber bg-library-warning-amber/10 text-library-warning-amber'
                              : 'border-library-danger-red bg-library-danger-red/10 text-library-danger-red'
                            : 'border-library-cream bg-library-ivory text-library-slate hover:border-library-forest-green/30'
                        )}
                      >
                        {severityLabels[sev]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-library-slate mb-2">
                  <DollarSign className="w-4 h-4 inline mr-1.5 -mt-0.5" />
                  赔偿金额 (元) <span className="text-library-danger-red">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-library-slate-light font-medium">
                    ¥
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.compensationAmount}
                    onChange={(e) =>
                      setFormData((p) => ({
                        ...p,
                        compensationAmount: Number(e.target.value),
                      }))
                    }
                    placeholder="请输入赔偿金额"
                    className="w-full pl-10 pr-4 py-2.5 bg-library-ivory border border-library-cream rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-library-forest-green/30 focus:border-library-forest-green transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-library-slate mb-2">
                  <FileText className="w-4 h-4 inline mr-1.5 -mt-0.5" />
                  情况描述 <span className="text-library-danger-red">*</span>
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) =>
                    setFormData((p) => ({ ...p, description: e.target.value }))
                  }
                  rows={4}
                  placeholder="请详细描述损坏或遗失情况..."
                  className="w-full px-4 py-3 bg-library-ivory border border-library-cream rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-library-forest-green/30 focus:border-library-forest-green transition-all resize-none"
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
                确认登记
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
