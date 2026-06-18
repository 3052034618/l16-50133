import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Plus,
  Filter,
  ChevronLeft,
  ChevronRight,
  Eye,
  Edit2,
  Trash2,
  BookOpen,
  ImageIcon,
  X,
  Loader2,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { getBooks, deleteBook, getCategories } from '@/lib/api';
import type { Book } from '@shared/types';
import { cn } from '@/lib/utils';

interface DeleteModalProps {
  book: Book | null;
  onClose: () => void;
  onConfirm: () => void;
  loading: boolean;
}

function DeleteModal({ book, onClose, onConfirm, loading }: DeleteModalProps) {
  if (!book) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-2xl shadow-card-hover max-w-md w-full p-6 animate-slide-up">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-start gap-3">
            <div className="p-3 bg-red-100 rounded-xl shrink-0">
              <AlertTriangle className="w-6 h-6 text-library-danger-red" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-library-ink-green font-song">
                确认删除
              </h3>
              <p className="text-sm text-library-slate-light mt-1">
                此操作将永久删除该图书及其所有复本记录
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 hover:bg-library-cream rounded-lg transition-colors text-library-slate-light"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 bg-library-ivory rounded-xl mb-5">
          <div className="flex gap-4">
            <div className="w-16 h-20 rounded-lg bg-library-cream flex items-center justify-center shrink-0 overflow-hidden">
              {book.coverUrl ? (
                <img
                  src={book.coverUrl}
                  alt={book.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <ImageIcon className="w-8 h-8 text-library-slate-light" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <h4 className="font-semibold text-library-ink-green truncate">
                {book.title}
              </h4>
              <p className="text-sm text-library-slate mt-1">
                {book.author} · {book.publisher}
              </p>
              <p className="text-xs text-library-slate-light mt-2">
                ISBN: {book.isbn}
              </p>
              <div className="flex gap-2 mt-2">
                <span className="text-xs px-2 py-0.5 rounded-full bg-library-pale-green/40 text-library-deep-green">
                  {book.category}
                </span>
                <span className="text-xs text-library-slate-light">
                  共 {book.totalCopies} 册
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex gap-3">
          <button
            onClick={onClose}
            disabled={loading}
            className="flex-1 py-2.5 rounded-xl border border-library-cream text-library-slate hover:bg-library-ivory font-medium transition-colors disabled:opacity-50"
          >
            取消
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className={cn(
              'flex-1 py-2.5 rounded-xl font-medium text-white transition-all flex items-center justify-center gap-2',
              'bg-library-danger-red hover:bg-red-700 shadow-lg shadow-red-500/20',
              loading && 'opacity-70 cursor-not-allowed'
            )}
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                删除中...
              </>
            ) : (
              <>确认删除</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function CollectionList() {
  const navigate = useNavigate();
  const [books, setBooks] = useState<Book[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [loading, setLoading] = useState(true);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [bookToDelete, setBookToDelete] = useState<Book | null>(null);
  const [toast, setToast] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    loadCategories();
  }, []);

  useEffect(() => {
    loadBooks();
  }, [page, searchQuery, selectedCategory]);

  async function loadCategories() {
    try {
      const cats = await getCategories();
      setCategories(cats);
    } catch (err) {
      console.error('加载分类失败:', err);
    }
  }

  async function loadBooks() {
    setLoading(true);
    try {
      const res = await getBooks({
        page,
        limit,
        q: searchQuery || undefined,
        category: selectedCategory || undefined,
      });
      setBooks(res.books || []);
      setTotal(res.total || 0);
    } catch (err) {
      console.error('加载图书列表失败:', err);
      setBooks([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }

  async function handleDeleteConfirm() {
    if (!bookToDelete) return;
    setDeleteLoading(true);
    try {
      await deleteBook(bookToDelete.id);
      setToast({ type: 'success', message: '图书删除成功' });
      setBookToDelete(null);
      loadBooks();
    } catch (err) {
      setToast({
        type: 'error',
        message: err instanceof Error ? err.message : '删除失败',
      });
    } finally {
      setDeleteLoading(false);
    }
  }

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  const totalPages = Math.ceil(total / limit);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
  }

  function handleCategoryChange(value: string) {
    setSelectedCategory(value);
    setPage(1);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-library-ink-green font-song">
            馆藏管理
          </h1>
          <p className="text-library-slate-light mt-1 text-sm">
            管理所有馆藏图书列表，共 {total} 条记录
          </p>
        </div>
        <button
          onClick={() => navigate('/librarian/books/new')}
          className={cn(
            'inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-medium text-white transition-all',
            'bg-gradient-to-r from-library-ink-green to-library-deep-green hover:from-library-deep-green hover:to-library-forest-green shadow-lg shadow-library-ink-green/20 hover:shadow-xl hover:shadow-library-ink-green/30'
          )}
        >
          <Plus className="w-4.5 h-4.5" />
          新增图书
        </button>
      </div>

      <div className="bg-white rounded-2xl shadow-card border border-library-cream/50 p-4">
        <div className="flex flex-col lg:flex-row gap-3">
          <form onSubmit={handleSearchSubmit} className="flex-1">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-library-slate-light" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜索书名、ISBN、作者..."
                className="w-full pl-12 pr-4 py-2.5 bg-library-ivory border border-library-cream rounded-xl text-sm text-library-slate placeholder:text-library-slate-light/60 focus:outline-none focus:ring-2 focus:ring-library-forest-green/30 focus:border-library-forest-green transition-all"
              />
            </div>
          </form>

          <div className="flex items-center gap-2 min-w-0 lg:w-64">
            <div className="p-2.5 bg-library-ivory border border-library-cream rounded-xl shrink-0">
              <Filter className="w-4.5 h-4.5 text-library-slate-light" />
            </div>
            <select
              value={selectedCategory}
              onChange={(e) => handleCategoryChange(e.target.value)}
              className="flex-1 min-w-0 py-2.5 px-3 bg-library-ivory border border-library-cream rounded-xl text-sm text-library-slate focus:outline-none focus:ring-2 focus:ring-library-forest-green/30 focus:border-library-forest-green transition-all cursor-pointer"
            >
              <option value="">全部分类</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-card border border-library-cream/50 overflow-hidden">
        {loading ? (
          <div className="p-12">
            <div className="animate-pulse space-y-4">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-20 bg-library-cream/60 rounded-xl" />
              ))}
            </div>
          </div>
        ) : books.length > 0 ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-library-ivory/50 border-b border-library-cream/50">
                    <th className="px-5 py-3.5 text-left text-xs font-medium text-library-slate-light uppercase tracking-wider">
                      图书信息
                    </th>
                    <th className="px-5 py-3.5 text-left text-xs font-medium text-library-slate-light uppercase tracking-wider">
                      ISBN
                    </th>
                    <th className="px-5 py-3.5 text-left text-xs font-medium text-library-slate-light uppercase tracking-wider">
                      分类
                    </th>
                    <th className="px-5 py-3.5 text-center text-xs font-medium text-library-slate-light uppercase tracking-wider">
                      总复本
                    </th>
                    <th className="px-5 py-3.5 text-center text-xs font-medium text-library-slate-light uppercase tracking-wider">
                      可借
                    </th>
                    <th className="px-5 py-3.5 text-right text-xs font-medium text-library-slate-light uppercase tracking-wider">
                      操作
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-library-cream/50">
                  {books.map((book) => (
                    <tr
                      key={book.id}
                      className="hover:bg-library-ivory/30 transition-colors"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-16 rounded-lg bg-library-cream flex items-center justify-center shrink-0 overflow-hidden shadow-sm">
                            {book.coverUrl ? (
                              <img
                                src={book.coverUrl}
                                alt={book.title}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <BookOpen className="w-6 h-6 text-library-slate-light" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="font-medium text-library-ink-green truncate max-w-xs">
                              {book.title}
                            </div>
                            <div className="text-xs text-library-slate-light mt-0.5 truncate max-w-xs">
                              {book.author} · {book.publisher}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <span className="text-sm text-library-slate font-mono">
                          {book.isbn}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <span className="inline-flex px-2.5 py-1 rounded-lg text-xs bg-library-pale-green/40 text-library-deep-green font-medium">
                          {book.category}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-center">
                        <span className="font-semibold text-library-ink-green">
                          {book.totalCopies}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-center">
                        <span
                          className={cn(
                            'font-semibold',
                            book.availableCopies > 0
                              ? 'text-library-forest-green'
                              : 'text-library-slate-light'
                          )}
                        >
                          {book.availableCopies}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() =>
                              navigate(`/librarian/books/${book.id}`)
                            }
                            className="p-2 rounded-lg hover:bg-library-ivory text-library-slate-light hover:text-library-forest-green transition-colors"
                            title="查看详情"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            className="p-2 rounded-lg hover:bg-library-ivory text-library-slate-light hover:text-library-deep-green transition-colors"
                            title="编辑"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setBookToDelete(book)}
                            className="p-2 rounded-lg hover:bg-red-50 text-library-slate-light hover:text-library-danger-red transition-colors"
                            title="删除"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="px-5 py-4 border-t border-library-cream/50 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="text-sm text-library-slate-light">
                  显示 {(page - 1) * limit + 1} -{' '}
                  {Math.min(page * limit, total)} 条，共 {total} 条
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="p-2 rounded-lg hover:bg-library-ivory text-library-slate hover:text-library-ink-green transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                    let pageNum;
                    if (totalPages <= 5) {
                      pageNum = i + 1;
                    } else if (page <= 3) {
                      pageNum = i + 1;
                    } else if (page >= totalPages - 2) {
                      pageNum = totalPages - 4 + i;
                    } else {
                      pageNum = page - 2 + i;
                    }
                    return (
                      <button
                        key={pageNum}
                        onClick={() => setPage(pageNum)}
                        className={cn(
                          'min-w-9 h-9 px-3 rounded-lg text-sm font-medium transition-all',
                          page === pageNum
                            ? 'bg-library-forest-green text-white shadow-md shadow-library-forest-green/30'
                            : 'hover:bg-library-ivory text-library-slate'
                        )}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                  <button
                    onClick={() =>
                      setPage((p) => Math.min(totalPages, p + 1))
                    }
                    disabled={page === totalPages}
                    className="p-2 rounded-lg hover:bg-library-ivory text-library-slate hover:text-library-ink-green transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="p-16 text-center">
            <div className="w-20 h-20 mx-auto mb-4 rounded-2xl bg-library-ivory flex items-center justify-center">
              <BookOpen className="w-10 h-10 text-library-slate-light" />
            </div>
            <h3 className="text-lg font-semibold text-library-ink-green font-song">
              暂无图书记录
            </h3>
            <p className="text-library-slate-light mt-1 text-sm">
              {searchQuery || selectedCategory
                ? '没有找到匹配的图书，请尝试其他搜索条件'
                : '点击右上角按钮添加第一本图书'}
            </p>
          </div>
        )}
      </div>

      <DeleteModal
        book={bookToDelete}
        onClose={() => setBookToDelete(null)}
        onConfirm={handleDeleteConfirm}
        loading={deleteLoading}
      />

      {toast && (
        <div
          className={cn(
            'fixed bottom-6 right-6 z-50 flex items-center gap-3 px-5 py-3 rounded-xl shadow-card-hover animate-slide-in-right',
            toast.type === 'success'
              ? 'bg-library-success-green text-white'
              : 'bg-library-danger-red text-white'
          )}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 shrink-0" />
          ) : (
            <AlertTriangle className="w-5 h-5 shrink-0" />
          )}
          <span className="text-sm font-medium">{toast.message}</span>
        </div>
      )}
    </div>
  );
}
