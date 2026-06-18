import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search,
  Filter,
  Grid3X3,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Loader2,
} from 'lucide-react';
import { getBooks, getCategories } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { Book } from '@shared/types';

const categories = ['全部', '文学', '计算机', '经济', '历史', '科幻', '哲学', '艺术', '教育', '医学'];

export default function BookSearch() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlQuery = searchParams.get('q') || '';

  const [searchQuery, setSearchQuery] = useState(urlQuery);
  const [inputValue, setInputValue] = useState(urlQuery);
  const [activeCategory, setActiveCategory] = useState('全部');
  const [books, setBooks] = useState<Book[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(12);
  const [loading, setLoading] = useState(false);
  const [isSearching, setIsSearching] = useState(false);

  const fetchBooks = async (q?: string, category?: string, p: number = 1) => {
    setLoading(true);
    try {
      const params: { page: number; limit: number; q?: string; category?: string } = {
        page: p,
        limit: pageSize,
      };
      if (q) params.q = q;
      if (category && category !== '全部') params.category = category;
      const result = await getBooks(params);
      setBooks(result.books);
      setTotal(result.total);
      setPage(p);
    } catch (err) {
      console.error('获取图书列表失败:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBooks(urlQuery, activeCategory, 1);
  }, [urlQuery, activeCategory]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSearching(true);
    const q = inputValue.trim();
    setSearchQuery(q);
    setSearchParams(q ? { q } : {});
    setTimeout(() => setIsSearching(false), 800);
  };

  const handleCategoryClick = (cat: string) => {
    setActiveCategory(cat);
  };

  const totalPages = Math.ceil(total / pageSize);
  const pageNumbers = Array.from({ length: totalPages }, (_, i) => i + 1);

  const renderPageNumbers = () => {
    const numbers: (number | string)[] = [];
    if (totalPages <= 7) {
      return pageNumbers;
    }
    if (page <= 3) {
      numbers.push(1, 2, 3, 4, '...', totalPages);
    } else if (page >= totalPages - 2) {
      numbers.push(1, '...', totalPages - 3, totalPages - 2, totalPages - 1, totalPages);
    } else {
      numbers.push(1, '...', page - 1, page, page + 1, '...', totalPages);
    }
    return numbers;
  };

  return (
    <div className="space-y-6">
      <div className="text-center py-8 bg-gradient-to-br from-library-ink-green via-library-deep-green to-library-forest-green rounded-2xl relative overflow-hidden">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-0 left-10 w-40 h-40 bg-library-pale-green rounded-full blur-3xl" />
          <div className="absolute bottom-0 right-10 w-60 h-60 bg-library-mint-green rounded-full blur-3xl" />
        </div>
        <div className="relative z-10 max-w-3xl mx-auto px-4">
          <h1 className="font-song text-3xl md:text-4xl font-bold text-white mb-2">
            发现您的下一本好书
          </h1>
          <p className="text-library-pale-green/80 mb-6 text-sm md:text-base">
            海量藏书，智能检索，让阅读触手可及
          </p>
          <form onSubmit={handleSearch} className="relative">
            <div className="relative group">
              <Search
                className={cn(
                  'absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 transition-all duration-300',
                  isSearching ? 'text-library-mint-green animate-pulse' : 'text-library-slate-light group-focus-within:text-library-forest-green'
                )}
              />
              <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="搜索书名、作者、ISBN..."
                className="w-full pl-14 pr-28 py-4 bg-white rounded-2xl text-library-slate placeholder:text-library-slate-light/60 focus:outline-none focus:ring-4 focus:ring-library-mint-green/30 focus:border-library-forest-green shadow-lg shadow-black/10 transition-all duration-300 text-base"
              />
              <button
                type="submit"
                disabled={isSearching}
                className={cn(
                  'absolute right-2 top-1/2 -translate-y-1/2 px-6 py-2.5 rounded-xl font-medium text-white transition-all duration-300',
                  'bg-gradient-to-r from-library-forest-green to-library-mint-green hover:from-library-deep-green hover:to-library-forest-green',
                  'shadow-md hover:shadow-lg hover:-translate-y-0.5',
                  isSearching && 'opacity-80 cursor-wait'
                )}
              >
                {isSearching ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    搜索中
                  </span>
                ) : (
                  '搜索'
                )}
              </button>
            </div>
          </form>
          {searchQuery && (
            <div className="mt-4 text-library-pale-green/90 text-sm animate-fade-in">
              搜索关键词：<span className="font-medium text-white">"{searchQuery}"</span>
              {total > 0 && <span className="ml-2">共找到 {total} 条结果</span>}
            </div>
          )}
        </div>
      </div>

      <div className="card p-4">
        <div className="flex items-center gap-3 mb-4">
          <Filter className="w-5 h-5 text-library-forest-green" />
          <span className="font-medium text-library-slate">分类筛选</span>
          <div className="flex-1" />
          <div className="flex items-center gap-2 text-sm text-library-slate-light">
            <Grid3X3 className="w-4 h-4" />
            <span>共 {total} 本图书</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => handleCategoryClick(cat)}
              className={cn(
                'px-4 py-2 rounded-full text-sm font-medium transition-all duration-200',
                activeCategory === cat
                  ? 'bg-library-ink-green text-white shadow-md shadow-library-ink-green/20'
                  : 'bg-library-cream text-library-slate hover:bg-library-pale-green/50 hover:text-library-deep-green'
              )}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="w-10 h-10 text-library-forest-green animate-spin" />
            <p className="text-library-slate-light text-sm">正在加载图书列表...</p>
          </div>
        </div>
      ) : books.length === 0 ? (
        <div className="card p-16 text-center">
          <div className="w-20 h-20 rounded-full bg-library-cream flex items-center justify-center mx-auto mb-4">
            <BookOpen className="w-10 h-10 text-library-slate-light" />
          </div>
          <h3 className="text-lg font-medium text-library-slate mb-2">暂无图书</h3>
          <p className="text-library-slate-light text-sm">
            {searchQuery ? '没有找到匹配的图书，试试其他关键词' : '该分类下暂时没有图书'}
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
            {books.map((book, index) => (
              <div
                key={book.id}
                onClick={() => navigate(`/reader/books/${book.id}`)}
                className="card cursor-pointer p-4 group animate-slide-up hover:-translate-y-1"
                style={{ animationDelay: `${index * 50}ms` }}
              >
                <div className="aspect-[3/4] rounded-lg bg-gradient-to-br from-library-pale-green/50 to-library-cream mb-3 overflow-hidden relative">
                  {book.coverUrl ? (
                    <img
                      src={book.coverUrl}
                      alt={book.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.display = 'none';
                      }}
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-3">
                      <BookOpen className="w-12 h-12 text-library-forest-green/40 mb-2" />
                      <span className="text-xs text-library-slate-light/70 text-center line-clamp-3 font-song">
                        {book.title}
                      </span>
                    </div>
                  )}
                  <div className="absolute top-2 right-2">
                    {book.availableCopies > 0 ? (
                      <span className="badge-green shadow-sm">
                        可借 {book.availableCopies}
                      </span>
                    ) : (
                      <span className="badge-red shadow-sm">全部借出</span>
                    )}
                  </div>
                  <div className="absolute top-2 left-2">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-library-soft-gold/90 text-amber-900 shadow-sm">
                      {book.category}
                    </span>
                  </div>
                </div>
                <div className="space-y-1">
                  <h3 className="font-song font-semibold text-library-ink-green line-clamp-1 group-hover:text-library-deep-green transition-colors">
                    {book.title}
                  </h3>
                  <p className="text-xs text-library-slate-light line-clamp-1">
                    {book.author}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-4">
              <button
                onClick={() => fetchBooks(searchQuery, activeCategory, page - 1)}
                disabled={page === 1 || loading}
                className={cn(
                  'p-2 rounded-lg transition-all duration-200',
                  page === 1 || loading
                    ? 'text-library-slate-light/50 cursor-not-allowed'
                    : 'text-library-slate hover:bg-library-pale-green/30 hover:text-library-deep-green'
                )}
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              {renderPageNumbers().map((num, idx) =>
                typeof num === 'number' ? (
                  <button
                    key={idx}
                    onClick={() => fetchBooks(searchQuery, activeCategory, num)}
                    disabled={loading}
                    className={cn(
                      'w-10 h-10 rounded-lg font-medium text-sm transition-all duration-200',
                      page === num
                        ? 'bg-library-ink-green text-white shadow-md shadow-library-ink-green/20'
                        : 'text-library-slate hover:bg-library-pale-green/30 hover:text-library-deep-green'
                    )}
                  >
                    {num}
                  </button>
                ) : (
                  <span key={idx} className="px-2 text-library-slate-light">
                    {num}
                  </span>
                )
              )}
              <button
                onClick={() => fetchBooks(searchQuery, activeCategory, page + 1)}
                disabled={page === totalPages || loading}
                className={cn(
                  'p-2 rounded-lg transition-all duration-200',
                  page === totalPages || loading
                    ? 'text-library-slate-light/50 cursor-not-allowed'
                    : 'text-library-slate hover:bg-library-pale-green/30 hover:text-library-deep-green'
                )}
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
