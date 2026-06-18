import { useState, useEffect, useMemo } from 'react';
import {
  BarChart3,
  TrendingUp,
  BookOpen,
  Library,
  Clock,
  ShoppingCart,
  RefreshCw,
  Loader2,
  Calendar,
  Flame,
  PieChart as PieChartIcon,
  AlertCircle,
  ArrowUpRight,
  Star,
  ChevronRight,
} from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  PieChart,
  Pie,
  Legend,
} from 'recharts';
import { cn } from '@/lib/utils';
import { authFetch } from '@/store/authStore';
import {
  getHotBooks,
  getIdleBooks,
  getBorrowFrequency,
  getCategoryStats,
  getStats,
} from '@/lib/api';
import type {
  HotBook,
  IdleBook,
  OverviewStats,
  CategoryStat,
  ProcurementSuggestion,
} from '@shared/types';

type TimeRange = 7 | 30 | 90 | 365;

const timeRangeOptions: { key: TimeRange; label: string }[] = [
  { key: 7, label: '近7天' },
  { key: 30, label: '近30天' },
  { key: 90, label: '近90天' },
  { key: 365, label: '全年' },
];

const PIE_COLORS = [
  '#1B4332',
  '#2D6A4F',
  '#40916C',
  '#52B788',
  '#74C69D',
  '#B7E4C7',
  '#D4A373',
  '#E9C46A',
  '#F59E0B',
  '#DC2626',
];

const reasonLabels: Record<ProcurementSuggestion['reason'], string> = {
  high_demand: '借阅需求高',
  low_stock: '库存不足',
  reservation_backlog: '预约积压',
  reader_request: '读者请求',
  category_gap: '分类空缺',
};

const priorityStyles: Record<
  ProcurementSuggestion['priority'],
  { bg: string; text: string; dot: string }
> = {
  high: {
    bg: 'bg-library-danger-red/10',
    text: 'text-library-danger-red',
    dot: 'bg-library-danger-red',
  },
  medium: {
    bg: 'bg-library-warning-amber/10',
    text: 'text-library-warning-amber',
    dot: 'bg-library-warning-amber',
  },
  low: {
    bg: 'bg-library-slate-light/10',
    text: 'text-library-slate-light',
    dot: 'bg-library-slate-light',
  },
};

async function getProcurementSuggestions(): Promise<ProcurementSuggestion[]> {
  try {
    const response = await authFetch('/api/statistics/procurement');
    if (!response.ok) return [];
    const result = await response.json();
    return (result as any).data || result || [];
  } catch {
    return [];
  }
}

export default function Statistics() {
  const [timeRange, setTimeRange] = useState<TimeRange>(90);
  const [loading, setLoading] = useState(true);
  const [overviewStats, setOverviewStats] = useState<OverviewStats | null>(null);
  const [borrowFrequency, setBorrowFrequency] = useState<
    { date: string; count: number }[]
  >([]);
  const [hotBooks, setHotBooks] = useState<HotBook[]>([]);
  const [categoryStats, setCategoryStats] = useState<CategoryStat[]>([]);
  const [idleBooks, setIdleBooks] = useState<IdleBook[]>([]);
  const [procurementSuggestions, setProcurementSuggestions] = useState<
    ProcurementSuggestion[]
  >([]);

  const fetchAllData = async () => {
    setLoading(true);
    try {
      const [stats, frequency, hot, category, idle, procurement] =
        await Promise.all([
          getStats().catch(() => null),
          getBorrowFrequency(timeRange).catch(() => []),
          getHotBooks(10).catch(() => []),
          getCategoryStats().catch(() => []),
          getIdleBooks({ days: 90, limit: 20 }).catch(() => []),
          getProcurementSuggestions(),
        ]);

      setOverviewStats(stats as OverviewStats | null);
      setBorrowFrequency(
        (frequency as any).data || frequency || []
      );
      setHotBooks((hot as any).data || hot || []);
      setCategoryStats(
        (category as any).data || category || []
      );
      setIdleBooks((idle as any).data || idle || []);
      setProcurementSuggestions(procurement);
    } catch (error) {
      console.error('获取统计数据失败:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, [timeRange]);

  const lineChartData = useMemo(() => {
    return borrowFrequency.map((item) => ({
      ...item,
      date: item.date.slice(5),
    }));
  }, [borrowFrequency]);

  const barChartData = useMemo(() => {
    return [...hotBooks]
      .sort((a, b) => a.borrowCount - b.borrowCount)
      .map((book) => ({
        ...book,
        shortTitle:
          book.title.length > 15
            ? book.title.slice(0, 15) + '...'
            : book.title,
      }));
  }, [hotBooks]);

  const pieChartData = useMemo(() => {
    return categoryStats.slice(0, 8).map((item) => ({
      name: item.category,
      value: item.borrowCount,
      percentage: item.percentage,
    }));
  }, [categoryStats]);

  const totalBorrowInRange = useMemo(() => {
    return borrowFrequency.reduce((sum, item) => sum + item.count, 0);
  }, [borrowFrequency]);

  const formatNumber = (num: number) => {
    if (num >= 10000) return (num / 10000).toFixed(1) + '万';
    return num.toLocaleString();
  };

  const CustomTooltip = ({
    active,
    payload,
    label,
  }: {
    active?: boolean;
    payload?: { value: number; color: string }[];
    label?: string;
  }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white px-4 py-3 rounded-xl shadow-card-hover border border-library-cream/80">
          <p className="text-sm text-library-slate mb-1">{label}</p>
          <p className="text-lg font-bold text-library-forest-green">
            {payload[0].value} 次借阅
          </p>
        </div>
      );
    }
    return null;
  };

  const BarTooltip = ({
    active,
    payload,
  }: {
    active?: boolean;
    payload?: { payload: HotBook & { shortTitle: string } }[];
  }) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-white px-4 py-3 rounded-xl shadow-card-hover border border-library-cream/80 max-w-xs">
          <p className="text-sm font-semibold text-library-ink-green mb-1">
            {data.title}
          </p>
          <p className="text-xs text-library-slate-light mb-2">
            {data.author} · {data.category}
          </p>
          <p className="text-lg font-bold text-library-forest-green">
            借阅 {data.borrowCount} 次
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-song font-bold text-library-ink-green flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-library-forest-green" />
            统计报表
          </h1>
          <p className="text-sm text-library-slate-light mt-1">
            查看图书馆运营数据、借阅趋势和采购建议
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center bg-white border border-library-cream rounded-lg p-1 shadow-sm">
            {timeRangeOptions.map((opt) => (
              <button
                key={opt.key}
                onClick={() => setTimeRange(opt.key)}
                className={cn(
                  'flex items-center gap-1.5 px-3.5 py-2 rounded-md text-sm font-medium transition-all',
                  timeRange === opt.key
                    ? 'bg-library-forest-green text-white shadow-sm'
                    : 'text-library-slate hover:bg-library-ivory'
                )}
              >
                <Calendar className="w-3.5 h-3.5" />
                {opt.label}
              </button>
            ))}
          </div>
          <button
            onClick={fetchAllData}
            className="flex items-center gap-2 px-4 py-2 bg-white border border-library-cream rounded-lg text-library-slate hover:bg-library-ivory hover:border-library-forest-green/30 transition-all text-sm font-medium shadow-sm"
          >
            <RefreshCw
              className={cn('w-4 h-4', loading && 'animate-spin')}
            />
            刷新
          </button>
        </div>
      </div>

      {overviewStats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            {
              label: '馆藏总量',
              value: formatNumber(overviewStats.totalBooks),
              sub: `${formatNumber(overviewStats.totalCopies)} 册`,
              icon: Library,
              color: 'from-library-ink-green/20 to-library-ink-green/5',
              iconColor: 'text-library-ink-green',
            },
            {
              label: '在借中',
              value: formatNumber(overviewStats.borrowedCopies),
              sub: `可借 ${formatNumber(overviewStats.availableCopies)} 册`,
              icon: BookOpen,
              color: 'from-library-forest-green/20 to-library-forest-green/5',
              iconColor: 'text-library-forest-green',
            },
            {
              label: `${timeRange}天借阅`,
              value: formatNumber(totalBorrowInRange),
              sub: `今日 ${overviewStats.borrowsToday} 次`,
              icon: TrendingUp,
              color: 'from-library-warm-gold/20 to-library-warm-gold/5',
              iconColor: 'text-library-warm-gold',
            },
            {
              label: '活跃读者',
              value: formatNumber(overviewStats.activeReaders),
              sub: `注册 ${formatNumber(overviewStats.totalReaders)} 人`,
              icon: Star,
              color: 'from-library-mint-green/20 to-library-mint-green/5',
              iconColor: 'text-library-mint-green',
            },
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
                  <p className="text-sm text-library-slate-light">
                    {stat.label}
                  </p>
                  <p className="text-2xl font-bold text-library-ink-green mt-1.5">
                    {stat.value}
                  </p>
                  <p className="text-xs text-library-slate-light mt-1">
                    {stat.sub}
                  </p>
                </div>
                <div
                  className={cn(
                    'w-11 h-11 rounded-xl bg-white flex items-center justify-center shadow-sm',
                    stat.iconColor
                  )}
                >
                  <stat.icon className="w-5 h-5" />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-32 bg-white rounded-2xl shadow-card border border-library-cream/50">
          <Loader2 className="w-10 h-10 text-library-forest-green animate-spin" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl shadow-card border border-library-cream/50 p-6 lg:col-span-2">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-lg font-song font-bold text-library-ink-green flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-library-forest-green" />
                  借阅频次趋势
                </h2>
                <p className="text-sm text-library-slate-light mt-1">
                  近{timeRange}天每日借阅次数变化
                </p>
              </div>
              <div className="flex items-center gap-2 text-sm text-library-forest-green font-semibold">
                <ArrowUpRight className="w-4 h-4" />
                总计 {formatNumber(totalBorrowInRange)} 次
              </div>
            </div>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={lineChartData}>
                  <defs>
                    <linearGradient
                      id="colorBorrow"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="5%"
                        stopColor="#40916C"
                        stopOpacity={0.3}
                      />
                      <stop
                        offset="95%"
                        stopColor="#40916C"
                        stopOpacity={0}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#F5F1E8"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="date"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#6B7280', fontSize: 11 }}
                    interval={
                      timeRange <= 7
                        ? 0
                        : timeRange <= 30
                        ? 4
                        : timeRange <= 90
                        ? 14
                        : 60
                    }
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#6B7280', fontSize: 11 }}
                    width={40}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Line
                    type="monotone"
                    dataKey="count"
                    stroke="#40916C"
                    strokeWidth={2.5}
                    dot={false}
                    activeDot={{
                      r: 6,
                      fill: '#40916C',
                      stroke: '#fff',
                      strokeWidth: 2,
                    }}
                    name="借阅次数"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-card border border-library-cream/50 p-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-lg font-song font-bold text-library-ink-green flex items-center gap-2">
                  <Flame className="w-5 h-5 text-library-warning-amber" />
                  热门图书 TOP 10
                </h2>
                <p className="text-sm text-library-slate-light mt-1">
                  按借阅次数排名
                </p>
              </div>
            </div>
            <div className="h-80">
              {barChartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={barChartData}
                    layout="vertical"
                    margin={{ left: 10, right: 20 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#F5F1E8"
                      horizontal={false}
                    />
                    <XAxis
                      type="number"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#6B7280', fontSize: 11 }}
                    />
                    <YAxis
                      type="category"
                      dataKey="shortTitle"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#4A4E5A', fontSize: 11 }}
                      width={110}
                    />
                    <Tooltip
                      cursor={{ fill: '#FAF8F5' }}
                      content={<BarTooltip />}
                    />
                    <Bar
                      dataKey="borrowCount"
                      radius={[0, 6, 6, 0]}
                      name="借阅次数"
                      barSize={16}
                    >
                      {barChartData.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={
                            index < 3
                              ? '#D4A373'
                              : index < 6
                              ? '#52B788'
                              : '#40916C'
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-library-slate-light">
                  <Flame className="w-12 h-12 mb-3 opacity-30" />
                  <p className="text-sm">暂无热门图书数据</p>
                </div>
              )}
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-card border border-library-cream/50 p-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-lg font-song font-bold text-library-ink-green flex items-center gap-2">
                  <PieChartIcon className="w-5 h-5 text-library-forest-green" />
                  分类借阅占比
                </h2>
                <p className="text-sm text-library-slate-light mt-1">
                  各图书分类借阅次数分布
                </p>
              </div>
            </div>
            <div className="h-80">
              {pieChartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieChartData}
                      cx="50%"
                      cy="45%"
                      innerRadius={55}
                      outerRadius={90}
                      paddingAngle={2}
                      dataKey="value"
                      nameKey="name"
                    >
                      {pieChartData.map((_, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={PIE_COLORS[index % PIE_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value: number, name: string) => [
                        `${value} 次`,
                        name,
                      ]}
                    />
                    <Legend
                      iconType="circle"
                      iconSize={8}
                      wrapperStyle={{
                        fontSize: '11px',
                        paddingTop: '20px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-library-slate-light">
                  <PieChartIcon className="w-12 h-12 mb-3 opacity-30" />
                  <p className="text-sm">暂无分类统计数据</p>
                </div>
              )}
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-card border border-library-cream/50 p-6 lg:col-span-2">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-lg font-song font-bold text-library-ink-green flex items-center gap-2">
                  <Clock className="w-5 h-5 text-library-slate" />
                  长期闲置书目
                </h2>
                <p className="text-sm text-library-slate-light mt-1">
                  超过90天未被借阅的图书（前20条）
                </p>
              </div>
              <span className="px-3 py-1.5 rounded-full bg-library-slate-light/10 text-library-slate-light text-xs font-medium">
                共 {idleBooks.length} 条
              </span>
            </div>
            <div className="overflow-x-auto -mx-6">
              <table className="w-full">
                <thead>
                  <tr className="bg-library-ivory/50 text-library-slate">
                    <th className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-wider">
                      书名
                    </th>
                    <th className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-wider">
                      作者
                    </th>
                    <th className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-wider">
                      分类
                    </th>
                    <th className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-wider">
                      总藏量
                    </th>
                    <th className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-wider">
                      上次借阅
                    </th>
                    <th className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-wider">
                      闲置天数
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-library-cream/50">
                  {idleBooks.length > 0 ? (
                    idleBooks.slice(0, 10).map((book) => (
                      <tr
                        key={book.bookId}
                        className="hover:bg-library-ivory/30 transition-colors"
                      >
                        <td className="px-6 py-3.5">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-lg bg-library-slate-light/10 flex items-center justify-center shrink-0">
                              <BookOpen className="w-4 h-4 text-library-slate-light" />
                            </div>
                            <p className="font-medium text-library-ink-green text-sm truncate max-w-[200px]">
                              {book.title}
                            </p>
                          </div>
                        </td>
                        <td className="px-6 py-3.5 text-sm text-library-slate">
                          {book.author || '-'}
                        </td>
                        <td className="px-6 py-3.5">
                          <span className="px-2 py-0.5 bg-library-cream rounded text-xs text-library-slate">
                            {book.category || '-'}
                          </span>
                        </td>
                        <td className="px-6 py-3.5 text-sm text-library-slate font-medium">
                          {book.totalCopies} 册
                        </td>
                        <td className="px-6 py-3.5 text-sm text-library-slate">
                          {book.lastBorrowDate
                            ? new Date(
                                book.lastBorrowDate
                              ).toLocaleDateString('zh-CN')
                            : '从未借阅'}
                        </td>
                        <td className="px-6 py-3.5">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-library-danger-red/10 text-library-danger-red">
                            <AlertCircle className="w-3 h-3" />
                            {book.idleDays} 天
                          </span>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-6 py-12 text-center text-library-slate-light"
                      >
                        <Clock className="w-10 h-10 mx-auto mb-3 opacity-30" />
                        <p className="text-sm">暂无闲置图书数据</p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-card border border-library-cream/50 p-6 lg:col-span-2">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-lg font-song font-bold text-library-ink-green flex items-center gap-2">
                  <ShoppingCart className="w-5 h-5 text-library-forest-green" />
                  采购建议
                </h2>
                <p className="text-sm text-library-slate-light mt-1">
                  基于借阅需求、库存和预约情况智能推荐
                </p>
              </div>
              <span className="px-3 py-1.5 rounded-full bg-library-forest-green/10 text-library-forest-green text-xs font-medium">
                共 {procurementSuggestions.length} 条建议
              </span>
            </div>
            <div className="overflow-x-auto -mx-6">
              <table className="w-full">
                <thead>
                  <tr className="bg-library-ivory/50 text-library-slate">
                    <th className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-wider">
                      建议原因
                    </th>
                    <th className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-wider">
                      书名
                    </th>
                    <th className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-wider">
                      分类
                    </th>
                    <th className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-wider">
                      当前册数
                    </th>
                    <th className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-wider">
                      建议增加
                    </th>
                    <th className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-wider">
                      优先级
                    </th>
                    <th className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-wider">
                      操作
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-library-cream/50">
                  {procurementSuggestions.length > 0 ? (
                    procurementSuggestions.map((suggestion, index) => {
                      const style = priorityStyles[suggestion.priority];
                      return (
                        <tr
                          key={suggestion.id || index}
                          className="hover:bg-library-ivory/30 transition-colors"
                        >
                          <td className="px-6 py-3.5">
                            <span
                              className={cn(
                                'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium',
                                suggestion.reason === 'high_demand' &&
                                  'bg-library-warning-amber/10 text-library-warning-amber',
                                suggestion.reason === 'low_stock' &&
                                  'bg-library-danger-red/10 text-library-danger-red',
                                suggestion.reason === 'reservation_backlog' &&
                                  'bg-library-forest-green/10 text-library-forest-green',
                                suggestion.reason === 'reader_request' &&
                                  'bg-library-mint-green/10 text-library-mint-green',
                                suggestion.reason === 'category_gap' &&
                                  'bg-library-warm-gold/10 text-library-warm-gold'
                              )}
                            >
                              <span className="w-1.5 h-1.5 rounded-full bg-current" />
                              {reasonLabels[suggestion.reason]}
                            </span>
                          </td>
                          <td className="px-6 py-3.5">
                            <p className="font-medium text-library-ink-green text-sm truncate max-w-[220px]">
                              {suggestion.title}
                            </p>
                            <p className="text-xs text-library-slate-light mt-0.5">
                              {suggestion.author}
                              {suggestion.publisher &&
                                ` · ${suggestion.publisher}`}
                            </p>
                          </td>
                          <td className="px-6 py-3.5">
                            <span className="px-2 py-0.5 bg-library-cream rounded text-xs text-library-slate">
                              {suggestion.category}
                            </span>
                          </td>
                          <td className="px-6 py-3.5 text-sm text-library-slate font-medium">
                            {suggestion.currentCopies ?? '-'} 册
                          </td>
                          <td className="px-6 py-3.5">
                            <span className="inline-flex items-center gap-1 text-sm font-bold text-library-forest-green">
                              +{suggestion.suggestedCopies} 册
                              {suggestion.estimatedPrice && (
                                <span className="text-xs font-normal text-library-slate-light ml-1">
                                  (约¥
                                  {(
                                    suggestion.suggestedCopies *
                                    (suggestion.estimatedPrice || 0)
                                  ).toFixed(0)}
                                  )
                                </span>
                              )}
                            </span>
                          </td>
                          <td className="px-6 py-3.5">
                            <span
                              className={cn(
                                'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold',
                                style.bg,
                                style.text
                              )}
                            >
                              <span
                                className={cn(
                                  'w-2 h-2 rounded-full',
                                  style.dot
                                )}
                              />
                              {suggestion.priority === 'high'
                                ? '高优先'
                                : suggestion.priority === 'medium'
                                ? '中优先'
                                : '低优先'}
                            </span>
                          </td>
                          <td className="px-6 py-3.5">
                            <button className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-library-forest-green/10 text-library-forest-green hover:bg-library-forest-green hover:text-white transition-colors text-xs font-medium">
                              加入采购单
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-6 py-12 text-center text-library-slate-light"
                      >
                        <ShoppingCart className="w-10 h-10 mx-auto mb-3 opacity-30" />
                        <p className="text-sm">暂无采购建议</p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
