import { useState, useEffect } from 'react';
import {
  ArrowUpRight,
  ArrowDownRight,
  Send,
  BookCheck,
  AlertTriangle,
  Clock,
  ChevronRight,
  TrendingUp,
  AlertCircle,
  User,
  Flame,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  getStats,
  getBorrowFrequency,
  getCategoryStats,
  getHotBooks,
  getPendingRenewals,
  getDamages,
  getBorrows,
} from '@/lib/api';
import type {
  OverviewStats,
  HotBook,
  CategoryStat,
} from '@shared/types';
import { cn } from '@/lib/utils';

const PIE_COLORS = [
  '#1B4332',
  '#2D6A4F',
  '#40916C',
  '#52B788',
  '#74C69D',
  '#D4A373',
  '#E9C46A',
];

interface TodoItem {
  id: number;
  type: 'renew' | 'damage' | 'overdue';
  title: string;
  subtitle: string;
  urgency: 'high' | 'medium' | 'low';
}

export default function Dashboard() {
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [frequencyData, setFrequencyData] = useState<{ date: string; count: number }[]>([]);
  const [categoryData, setCategoryData] = useState<CategoryStat[]>([]);
  const [hotBooks, setHotBooks] = useState<HotBook[]>([]);
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, []);

  async function loadDashboardData() {
    try {
      const [statsRes, freqRes, catRes, hotRes, renewRes, damageRes, overdueRes] =
        await Promise.all([
          getStats(),
          getBorrowFrequency(30),
          getCategoryStats(),
          getHotBooks(5),
          getPendingRenewals(),
          getDamages({ status: 'pending' }),
          getBorrows({ status: 'overdue', limit: 10 }),
        ]);

      setStats(statsRes);
      setFrequencyData(freqRes);
      setCategoryData(catRes);
      setHotBooks(hotRes);

      const todoList: TodoItem[] = [];

      renewRes.slice(0, 3).forEach((b) => {
        todoList.push({
          id: b.id,
          type: 'renew',
          title: `续借审核 #${b.id}`,
          subtitle: `借阅ID: ${b.id}`,
          urgency: 'medium',
        });
      });

      damageRes.slice(0, 3).forEach((d) => {
        todoList.push({
          id: d.id + 10000,
          type: 'damage',
          title: `${d.type === 'lost' ? '遗失' : '损坏'}赔偿处理`,
          subtitle: `金额: ¥${d.compensationAmount}`,
          urgency: d.severity === 'severe' ? 'high' : d.severity === 'moderate' ? 'medium' : 'low',
        });
      });

      overdueRes.borrows.slice(0, 3).forEach((b) => {
        todoList.push({
          id: b.id + 20000,
          type: 'overdue',
          title: `逾期未还 #${b.id}`,
          subtitle: `到期日: ${new Date(b.dueDate).toLocaleDateString()}`,
          urgency: 'high',
        });
      });

      setTodos(todoList);
    } catch (err) {
      console.error('加载仪表盘数据失败:', err);
    } finally {
      setLoading(false);
    }
  }

  const statCards = [
    {
      label: '今日借出',
      value: stats?.borrowsToday ?? 0,
      icon: Send,
      trend: 12.5,
      trendUp: true,
      color: 'from-library-ink-green to-library-deep-green',
      iconBg: 'bg-white/15',
    },
    {
      label: '今日归还',
      value: stats?.returnsToday ?? 0,
      icon: BookCheck,
      trend: 8.3,
      trendUp: true,
      color: 'from-library-forest-green to-library-mint-green',
      iconBg: 'bg-white/15',
    },
    {
      label: '逾期欠费',
      value: `¥${stats?.unpaidFines ?? 0}`,
      icon: AlertTriangle,
      trend: 3.2,
      trendUp: false,
      color: 'from-library-warm-gold to-library-soft-gold',
      iconBg: 'bg-white/15',
    },
    {
      label: '待审核续借',
      value: stats?.pendingRenewals ?? 0,
      icon: Clock,
      trend: stats?.pendingRenewals && stats.pendingRenewals > 5 ? 15 : 0,
      trendUp: (stats?.pendingRenewals ?? 0) > 5,
      color: 'from-library-slate to-library-slate-light',
      iconBg: 'bg-white/15',
    },
  ];

  function renderSkeleton() {
    return (
      <div className="animate-pulse space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 bg-library-cream/60 rounded-2xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="h-80 bg-library-cream/60 rounded-2xl lg:col-span-2" />
          <div className="h-80 bg-library-cream/60 rounded-2xl" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="h-80 bg-library-cream/60 rounded-2xl lg:col-span-2" />
          <div className="h-80 bg-library-cream/60 rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-library-ink-green font-song">
          控制台
        </h1>
        <p className="text-library-slate-light mt-1">
          欢迎回来，这里是图书馆运营概览
        </p>
      </div>

      {loading ? (
        renderSkeleton()
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {statCards.map((card) => (
              <div
                key={card.label}
                className={cn(
                  'p-5 rounded-2xl bg-gradient-to-br text-white shadow-card hover:shadow-card-hover transition-all duration-300',
                  card.color
                )}
              >
                <div className="flex items-start justify-between">
                  <div className={cn('p-3 rounded-xl', card.iconBg)}>
                    <card.icon className="w-6 h-6" />
                  </div>
                  <div
                    className={cn(
                      'flex items-center gap-1 text-xs px-2 py-1 rounded-full',
                      card.trendUp
                        ? 'bg-white/20 text-white'
                        : 'bg-white/20 text-white'
                    )}
                  >
                    {card.trendUp ? (
                      <ArrowUpRight className="w-3 h-3" />
                    ) : (
                      <ArrowDownRight className="w-3 h-3" />
                    )}
                    {card.trend}%
                  </div>
                </div>
                <div className="mt-4">
                  <div className="text-sm opacity-80">{card.label}</div>
                  <div className="text-3xl font-bold mt-1 tracking-tight">
                    {card.value}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 bg-white rounded-2xl shadow-card p-5 border border-library-cream/50">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h3 className="font-semibold text-library-ink-green font-song">
                    近30天借阅频次
                  </h3>
                  <p className="text-xs text-library-slate-light mt-0.5">
                    每日借阅量趋势
                  </p>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-library-forest-green px-2.5 py-1 bg-library-pale-green/40 rounded-full">
                  <TrendingUp className="w-3.5 h-3.5" />
                  趋势上升
                </div>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={frequencyData}>
                    <defs>
                      <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#40916C" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#40916C" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F5F1E8" />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 11, fill: '#6B7280' }}
                      tickLine={false}
                      axisLine={{ stroke: '#F5F1E8' }}
                      tickFormatter={(v) => {
                        const d = new Date(v);
                        return `${d.getMonth() + 1}/${d.getDate()}`;
                      }}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#6B7280' }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #F5F1E8',
                        boxShadow: '0 4px 20px rgba(27,67,50,0.08)',
                        fontSize: '12px',
                      }}
                      labelFormatter={(v) => new Date(v).toLocaleDateString()}
                    />
                    <Area
                      type="monotone"
                      dataKey="count"
                      stroke="#2D6A4F"
                      strokeWidth={2.5}
                      fill="url(#colorCount)"
                      dot={false}
                      activeDot={{
                        r: 5,
                        fill: '#2D6A4F',
                        stroke: '#fff',
                        strokeWidth: 2,
                      }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-card p-5 border border-library-cream/50">
              <div className="mb-5">
                <h3 className="font-semibold text-library-ink-green font-song">
                  分类借阅占比
                </h3>
                <p className="text-xs text-library-slate-light mt-0.5">
                  各类别借阅分布
                </p>
              </div>
              <div className="h-52">
                {categoryData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categoryData}
                        cx="50%"
                        cy="50%"
                        innerRadius={45}
                        outerRadius={75}
                        paddingAngle={2}
                        dataKey="borrowCount"
                      >
                        {categoryData.map((_, index) => (
                          <Cell
                            key={`cell-${index}`}
                            fill={PIE_COLORS[index % PIE_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          borderRadius: '12px',
                          border: '1px solid #F5F1E8',
                          boxShadow: '0 4px 20px rgba(27,67,50,0.08)',
                          fontSize: '12px',
                        }}
                        formatter={(value: number, name: string) => [
                          `${value} 册`,
                          name,
                        ]}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-library-slate-light text-sm">
                    暂无数据
                  </div>
                )}
              </div>
              <div className="mt-3 space-y-1.5 max-h-24 overflow-y-auto">
                {categoryData.slice(0, 4).map((cat, idx) => (
                  <div
                    key={cat.category}
                    className="flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{
                          backgroundColor: PIE_COLORS[idx % PIE_COLORS.length],
                        }}
                      />
                      <span className="text-library-slate truncate max-w-20">
                        {cat.category}
                      </span>
                    </div>
                    <span className="text-library-ink-green font-medium">
                      {cat.percentage}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 bg-white rounded-2xl shadow-card border border-library-cream/50 overflow-hidden">
              <div className="px-5 py-4 border-b border-library-cream/50 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-2 bg-library-soft-gold/20 rounded-lg">
                    <Flame className="w-4.5 h-4.5 text-library-warm-gold" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-library-ink-green font-song">
                      热门图书 TOP5
                    </h3>
                    <p className="text-xs text-library-slate-light">
                      借阅量最高的图书
                    </p>
                  </div>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-library-ivory/50">
                      <th className="px-5 py-3 text-left text-xs font-medium text-library-slate-light uppercase tracking-wider">
                        排名
                      </th>
                      <th className="px-5 py-3 text-left text-xs font-medium text-library-slate-light uppercase tracking-wider">
                        书名
                      </th>
                      <th className="px-5 py-3 text-left text-xs font-medium text-library-slate-light uppercase tracking-wider">
                        作者
                      </th>
                      <th className="px-5 py-3 text-left text-xs font-medium text-library-slate-light uppercase tracking-wider">
                        分类
                      </th>
                      <th className="px-5 py-3 text-right text-xs font-medium text-library-slate-light uppercase tracking-wider">
                        借阅量
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-library-cream/50">
                    {hotBooks.length > 0 ? (
                      hotBooks.map((book) => (
                        <tr
                          key={book.bookId}
                          className="hover:bg-library-ivory/30 transition-colors"
                        >
                          <td className="px-5 py-4 whitespace-nowrap">
                            <span
                              className={cn(
                                'inline-flex items-center justify-center w-7 h-7 rounded-lg text-sm font-bold',
                                book.rank === 1
                                  ? 'bg-gradient-to-br from-library-soft-gold to-library-warm-gold text-white'
                                  : book.rank === 2
                                  ? 'bg-gradient-to-br from-library-slate-light to-library-slate text-white'
                                  : book.rank === 3
                                  ? 'bg-gradient-to-br from-library-warm-gold/60 to-library-soft-gold/60 text-white'
                                  : 'bg-library-cream text-library-slate'
                              )}
                            >
                              {book.rank}
                            </span>
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap">
                            <span className="font-medium text-library-ink-green">
                              {book.title}
                            </span>
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap text-sm text-library-slate">
                            {book.author}
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap">
                            <span className="inline-flex px-2 py-0.5 rounded-full text-xs bg-library-pale-green/40 text-library-deep-green">
                              {book.category}
                            </span>
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap text-right">
                            <span className="font-bold text-library-forest-green">
                              {book.borrowCount}
                            </span>
                            <span className="text-xs text-library-slate-light ml-1">
                              册
                            </span>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-5 py-12 text-center text-library-slate-light"
                        >
                          暂无热门图书数据
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-card border border-library-cream/50">
              <div className="px-5 py-4 border-b border-library-cream/50 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-2 bg-library-forest-green/15 rounded-lg">
                    <AlertCircle className="w-4.5 h-4.5 text-library-forest-green" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-library-ink-green font-song">
                      待办事项
                    </h3>
                    <p className="text-xs text-library-slate-light">
                      需要处理的事务
                    </p>
                  </div>
                </div>
                <span className="text-xs text-library-slate-light">
                  {todos.length} 项
                </span>
              </div>
              <div className="p-3 space-y-2">
                {todos.length > 0 ? (
                  todos.map((todo) => (
                    <div
                      key={todo.id}
                      className="p-3 rounded-xl bg-library-ivory/50 hover:bg-library-ivory transition-colors cursor-pointer group border border-transparent hover:border-library-cream"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <div
                            className={cn(
                              'p-2 rounded-lg shrink-0 mt-0.5',
                              todo.type === 'renew' && 'bg-library-forest-green/15',
                              todo.type === 'damage' && 'bg-library-warm-gold/20',
                              todo.type === 'overdue' && 'bg-red-100'
                            )}
                          >
                            {todo.type === 'renew' && (
                              <Clock
                                className={cn(
                                  'w-4 h-4',
                                  todo.urgency === 'high'
                                    ? 'text-library-danger-red'
                                    : 'text-library-forest-green'
                                )}
                              />
                            )}
                            {todo.type === 'damage' && (
                              <AlertTriangle
                                className={cn(
                                  'w-4 h-4',
                                  todo.urgency === 'high'
                                    ? 'text-library-danger-red'
                                    : todo.urgency === 'medium'
                                    ? 'text-library-warning-amber'
                                    : 'text-library-warm-gold'
                                )}
                              />
                            )}
                            {todo.type === 'overdue' && (
                              <User className="w-4 h-4 text-library-danger-red" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-library-ink-green text-sm truncate">
                                {todo.title}
                              </span>
                              {todo.urgency === 'high' && (
                                <span className="shrink-0 px-1.5 py-0.5 rounded text-[10px] bg-red-100 text-library-danger-red font-medium">
                                  紧急
                                </span>
                              )}
                              {todo.urgency === 'medium' && (
                                <span className="shrink-0 px-1.5 py-0.5 rounded text-[10px] bg-amber-100 text-library-warning-amber font-medium">
                                  一般
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-library-slate-light mt-1">
                              {todo.subtitle}
                            </p>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-library-slate-light shrink-0 mt-2 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="py-12 text-center text-library-slate-light text-sm">
                    暂无待办事项
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
