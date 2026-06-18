import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Barcode,
  Search as SearchIcon,
  BookOpen,
  ImageIcon,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  MapPin,
  Hash,
  ArrowLeft,
  Sparkles,
  X,
  RefreshCw,
} from 'lucide-react';
import { searchIsbn, createBook, getCategories } from '@/lib/api';
import type { Book } from '@shared/types';
import { cn } from '@/lib/utils';

interface IsbnSearchResult {
  isbn: string;
  title: string;
  author: string;
  publisher: string;
  publishDate?: string;
  pages?: number;
  category?: string;
  description?: string;
  coverUrl?: string;
}

interface BookFormState {
  isbn: string;
  title: string;
  author: string;
  publisher: string;
  publishDate: string;
  pages: string;
  category: string;
  description: string;
  coverUrl: string;
}

const initialFormState: BookFormState = {
  isbn: '',
  title: '',
  author: '',
  publisher: '',
  publishDate: '',
  pages: '',
  category: '',
  description: '',
  coverUrl: '',
};

export default function AddBook() {
  const navigate = useNavigate();
  const [isbnInput, setIsbnInput] = useState('');
  const [isbnSearching, setIsbnSearching] = useState(false);
  const [isbnError, setIsbnError] = useState('');
  const [formData, setFormData] = useState<BookFormState>(initialFormState);
  const [formFilled, setFormFilled] = useState(false);
  const [location, setLocation] = useState('');
  const [copyCount, setCopyCount] = useState(1);
  const [barcodePrefix, setBarcodePrefix] = useState('LIB');
  const [categories, setCategories] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [successData, setSuccessData] = useState<Book | null>(null);
  const [toast, setToast] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    loadCategories();
  }, []);

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  async function loadCategories() {
    try {
      const cats = await getCategories();
      setCategories(cats);
    } catch (err) {
      console.error('加载分类失败:', err);
    }
  }

  function generateBarcodes(): { barcode: string; location: string }[] {
    const timestamp = Date.now().toString().slice(-6);
    const copies: { barcode: string; location: string }[] = [];
    for (let i = 0; i < copyCount; i++) {
      const seq = (i + 1).toString().padStart(3, '0');
      copies.push({
        barcode: `${barcodePrefix}-${timestamp}-${seq}`,
        location: location || '默认位置',
      });
    }
    return copies;
  }

  async function handleIsbnSearch() {
    const trimmedIsbn = isbnInput.trim();
    if (!trimmedIsbn) {
      setIsbnError('请输入ISBN号');
      return;
    }

    setIsbnError('');
    setIsbnSearching(true);
    try {
      const result = await searchIsbn(trimmedIsbn);
      if (result) {
        fillFormFromIsbn(result);
        setIsbnError('');
      } else {
        setIsbnError('未找到该ISBN的图书信息，请手动填写');
        setFormData({ ...initialFormState, isbn: trimmedIsbn });
        setFormFilled(true);
      }
    } catch (err) {
      setIsbnError(
        err instanceof Error ? err.message : 'ISBN查询失败，请手动填写'
      );
      setFormData({ ...initialFormState, isbn: trimmedIsbn });
      setFormFilled(true);
    } finally {
      setIsbnSearching(false);
    }
  }

  function fillFormFromIsbn(data: IsbnSearchResult) {
    setFormData({
      isbn: data.isbn,
      title: data.title || '',
      author: data.author || '',
      publisher: data.publisher || '',
      publishDate: data.publishDate || '',
      pages: data.pages ? String(data.pages) : '',
      category: data.category || '',
      description: data.description || '',
      coverUrl: data.coverUrl || '',
    });
    setFormFilled(true);
  }

  function handleInputChange<K extends keyof BookFormState>(
    key: K,
    value: BookFormState[K]
  ) {
    setFormData((prev) => ({ ...prev, [key]: value }));
  }

  function validateForm(): string | null {
    if (!formData.title.trim()) return '请填写书名';
    if (!formData.author.trim()) return '请填写作者';
    if (!formData.publisher.trim()) return '请填写出版社';
    if (!formData.category.trim()) return '请选择分类';
    if (!location.trim()) return '请填写馆藏位置';
    if (copyCount < 1) return '复本数量至少为1';
    return null;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const err = validateForm();
    if (err) {
      setToast({ type: 'error', message: err });
      return;
    }

    setSubmitting(true);
    try {
      const copies = generateBarcodes();
      const newBook = await createBook({
        isbn: formData.isbn,
        title: formData.title.trim(),
        author: formData.author.trim(),
        publisher: formData.publisher.trim(),
        publishDate: formData.publishDate || undefined,
        pages: formData.pages ? Number(formData.pages) : undefined,
        category: formData.category,
        description: formData.description || undefined,
        coverUrl: formData.coverUrl || undefined,
        copies,
      });
      setSuccessData(newBook);
    } catch (err) {
      setToast({
        type: 'error',
        message: err instanceof Error ? err.message : '创建图书失败',
      });
    } finally {
      setSubmitting(false);
    }
  }

  function resetForm() {
    setIsbnInput('');
    setFormData(initialFormState);
    setFormFilled(false);
    setLocation('');
    setCopyCount(1);
    setIsbnError('');
    setSuccessData(null);
  }

  if (successData) {
    return (
      <div className="max-w-2xl mx-auto">
        <div className="bg-white rounded-2xl shadow-card border border-library-cream/50 p-8 text-center animate-fade-in">
          <div className="w-24 h-24 mx-auto mb-6 rounded-full bg-gradient-to-br from-library-forest-green to-library-mint-green flex items-center justify-center shadow-lg shadow-library-forest-green/30">
            <CheckCircle2 className="w-12 h-12 text-white" />
          </div>

          <h2 className="text-2xl font-bold text-library-ink-green font-song mb-2">
            图书录入成功！
          </h2>
          <p className="text-library-slate-light mb-8">
            已成功添加到馆藏系统中
          </p>

          <div className="p-6 bg-library-ivory rounded-2xl text-left mb-8">
            <div className="flex gap-5">
              <div className="w-28 h-36 rounded-xl bg-library-cream flex items-center justify-center shrink-0 overflow-hidden shadow-sm">
                {successData.coverUrl ? (
                  <img
                    src={successData.coverUrl}
                    alt={successData.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <BookOpen className="w-10 h-10 text-library-slate-light" />
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-2">
                <h3 className="text-lg font-semibold text-library-ink-green truncate">
                  {successData.title}
                </h3>
                <div className="text-sm text-library-slate">
                  {successData.author} · {successData.publisher}
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <span className="inline-flex px-2.5 py-1 rounded-lg text-xs bg-library-pale-green/40 text-library-deep-green font-medium">
                    {successData.category}
                  </span>
                  <span className="text-xs text-library-slate-light font-mono">
                    ISBN: {successData.isbn}
                  </span>
                </div>
                <div className="flex gap-4 pt-2 text-sm">
                  <div>
                    <span className="text-library-slate-light">总复本</span>
                    <span className="ml-2 font-semibold text-library-ink-green">
                      {successData.totalCopies}
                    </span>
                  </div>
                  <div>
                    <span className="text-library-slate-light">可借</span>
                    <span className="ml-2 font-semibold text-library-forest-green">
                      {successData.availableCopies}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              onClick={() => navigate(`/librarian/books/${successData.id}`)}
              className={cn(
                'flex-1 py-3 rounded-xl font-medium text-white transition-all flex items-center justify-center gap-2',
                'bg-gradient-to-r from-library-ink-green to-library-deep-green hover:from-library-deep-green hover:to-library-forest-green shadow-lg shadow-library-ink-green/20'
              )}
            >
              查看详情
            </button>
            <button
              onClick={resetForm}
              className={cn(
                'flex-1 py-3 rounded-xl font-medium transition-all flex items-center justify-center gap-2',
                'border-2 border-library-cream text-library-ink-green hover:bg-library-ivory'
              )}
            >
              <RefreshCw className="w-4.5 h-4.5" />
              继续录入
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <button
          onClick={() => navigate('/librarian/books')}
          className="p-2 rounded-xl hover:bg-library-ivory text-library-slate-light hover:text-library-ink-green transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-library-ink-green font-song">
            录入新书
          </h1>
          <p className="text-library-slate-light mt-1 text-sm">
            通过ISBN快速录入图书信息，或手动填写完整信息
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl shadow-card border border-library-cream/50 p-6">
          <div className="flex items-center gap-3 mb-5">
            <div className="p-2.5 bg-library-ink-green/10 rounded-xl">
              <Barcode className="w-5 h-5 text-library-ink-green" />
            </div>
            <div>
              <h3 className="font-semibold text-library-ink-green font-song">
                ISBN扫描录入
              </h3>
              <p className="text-xs text-library-slate-light">
                扫描或输入ISBN自动获取图书信息
              </p>
            </div>
          </div>

          <div className="relative">
            <div className="rounded-2xl bg-gradient-to-br from-library-ink-green to-library-deep-green p-1">
              <div className="rounded-xl bg-white p-6">
                <div className="relative">
                  <div className="relative h-40 rounded-xl bg-library-ivory border-2 border-dashed border-library-forest-green/30 overflow-hidden">
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="relative">
                        <Barcode className="w-20 h-20 text-library-forest-green/40" />
                        <div className="absolute inset-x-6 top-0 h-0.5 bg-gradient-to-r from-transparent via-library-forest-green to-transparent animate-scan-line" />
                      </div>
                    </div>
                    <div className="absolute top-2 left-2 flex items-center gap-1.5 text-[10px] text-library-forest-green px-2 py-1 rounded-md bg-library-forest-green/10">
                      <Sparkles className="w-3 h-3" />
                      扫描区域
                    </div>
                  </div>

                  <div className="mt-4 space-y-3">
                    <div className="relative">
                      <Barcode className="absolute left-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-library-slate-light" />
                      <input
                        type="text"
                        value={isbnInput}
                        onChange={(e) => setIsbnInput(e.target.value)}
                        onKeyDown={(e) =>
                          e.key === 'Enter' && handleIsbnSearch()
                        }
                        placeholder="请输入或扫描ISBN号"
                        className="w-full pl-12 pr-4 py-3.5 bg-library-ivory border-2 border-library-cream rounded-xl text-base font-mono text-library-slate placeholder:text-library-slate-light/60 focus:outline-none focus:ring-2 focus:ring-library-forest-green/30 focus:border-library-forest-green transition-all"
                      />
                    </div>

                    <button
                      onClick={handleIsbnSearch}
                      disabled={isbnSearching || !isbnInput.trim()}
                      className={cn(
                        'w-full py-3.5 rounded-xl font-medium text-white transition-all flex items-center justify-center gap-2',
                        'bg-gradient-to-r from-library-ink-green to-library-deep-green hover:from-library-deep-green hover:to-library-forest-green shadow-lg shadow-library-ink-green/20',
                        (!isbnInput.trim() || isbnSearching) &&
                          'opacity-50 cursor-not-allowed'
                      )}
                    >
                      {isbnSearching ? (
                        <>
                          <Loader2 className="w-4.5 h-4.5 animate-spin" />
                          查询中...
                        </>
                      ) : (
                        <>
                          <SearchIcon className="w-4.5 h-4.5" />
                          查询图书信息
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {isbnError && (
              <div className="mt-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-sm text-library-warning-amber flex items-start gap-2 animate-fade-in">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                {isbnError}
              </div>
            )}
          </div>

          <div className="mt-6 p-4 rounded-xl bg-library-ivory/50">
            <h4 className="text-sm font-semibold text-library-ink-green mb-2">
              录入提示
            </h4>
            <ul className="space-y-1.5 text-xs text-library-slate-light">
              <li className="flex items-start gap-2">
                <span className="w-1 h-1 rounded-full bg-library-forest-green shrink-0 mt-1.5" />
                ISBN通常为10位或13位数字
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1 h-1 rounded-full bg-library-forest-green shrink-0 mt-1.5" />
                自动查询后仍可手动修改信息
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1 h-1 rounded-full bg-library-forest-green shrink-0 mt-1.5" />
                条码规则：前缀-时间戳-序号
              </li>
            </ul>
          </div>
        </div>

        <div className="lg:col-span-3 space-y-6">
          <div className="bg-white rounded-2xl shadow-card border border-library-cream/50 p-6">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-library-forest-green/15 rounded-xl">
                  <BookOpen className="w-5 h-5 text-library-forest-green" />
                </div>
                <div>
                  <h3 className="font-semibold text-library-ink-green font-song">
                    图书信息
                  </h3>
                  <p className="text-xs text-library-slate-light">
                    确认并编辑图书详细信息
                  </p>
                </div>
              </div>
              {formFilled && (
                <span className="text-xs px-2.5 py-1 rounded-full bg-library-success-green/15 text-library-success-green font-medium flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  已填充
                </span>
              )}
            </div>

            <div className="flex flex-col md:flex-row gap-6">
              <div className="w-full md:w-40 shrink-0">
                <div className="aspect-[3/4] w-full rounded-xl bg-library-ivory border-2 border-library-cream/50 flex flex-col items-center justify-center overflow-hidden shadow-sm">
                  {formData.coverUrl ? (
                    <img
                      src={formData.coverUrl}
                      alt={formData.title || '封面预览'}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <>
                      <ImageIcon className="w-10 h-10 text-library-slate-light/50" />
                      <span className="text-[10px] text-library-slate-light/60 mt-2">
                        封面预览
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2 space-y-1.5">
                  <label className="block text-sm font-medium text-library-slate">
                    书名 <span className="text-library-danger-red">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={(e) => handleInputChange('title', e.target.value)}
                    placeholder="请输入书名"
                    className="w-full px-4 py-2.5 bg-library-ivory border border-library-cream rounded-xl text-sm text-library-slate placeholder:text-library-slate-light/60 focus:outline-none focus:ring-2 focus:ring-library-forest-green/30 focus:border-library-forest-green transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-library-slate">
                    作者 <span className="text-library-danger-red">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.author}
                    onChange={(e) =>
                      handleInputChange('author', e.target.value)
                    }
                    placeholder="请输入作者"
                    className="w-full px-4 py-2.5 bg-library-ivory border border-library-cream rounded-xl text-sm text-library-slate placeholder:text-library-slate-light/60 focus:outline-none focus:ring-2 focus:ring-library-forest-green/30 focus:border-library-forest-green transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-library-slate">
                    出版社 <span className="text-library-danger-red">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.publisher}
                    onChange={(e) =>
                      handleInputChange('publisher', e.target.value)
                    }
                    placeholder="请输入出版社"
                    className="w-full px-4 py-2.5 bg-library-ivory border border-library-cream rounded-xl text-sm text-library-slate placeholder:text-library-slate-light/60 focus:outline-none focus:ring-2 focus:ring-library-forest-green/30 focus:border-library-forest-green transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-library-slate">
                    ISBN
                  </label>
                  <input
                    type="text"
                    value={formData.isbn}
                    onChange={(e) => handleInputChange('isbn', e.target.value)}
                    placeholder="ISBN号"
                    className="w-full px-4 py-2.5 bg-library-ivory border border-library-cream rounded-xl text-sm font-mono text-library-slate placeholder:text-library-slate-light/60 focus:outline-none focus:ring-2 focus:ring-library-forest-green/30 focus:border-library-forest-green transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-library-slate">
                    分类 <span className="text-library-danger-red">*</span>
                  </label>
                  <select
                    value={formData.category}
                    onChange={(e) =>
                      handleInputChange('category', e.target.value)
                    }
                    className="w-full px-4 py-2.5 bg-library-ivory border border-library-cream rounded-xl text-sm text-library-slate focus:outline-none focus:ring-2 focus:ring-library-forest-green/30 focus:border-library-forest-green transition-all cursor-pointer"
                  >
                    <option value="">请选择分类</option>
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-library-slate">
                    出版日期
                  </label>
                  <input
                    type="date"
                    value={formData.publishDate}
                    onChange={(e) =>
                      handleInputChange('publishDate', e.target.value)
                    }
                    className="w-full px-4 py-2.5 bg-library-ivory border border-library-cream rounded-xl text-sm text-library-slate focus:outline-none focus:ring-2 focus:ring-library-forest-green/30 focus:border-library-forest-green transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-library-slate">
                    页数
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={formData.pages}
                    onChange={(e) => handleInputChange('pages', e.target.value)}
                    placeholder="页数"
                    className="w-full px-4 py-2.5 bg-library-ivory border border-library-cream rounded-xl text-sm text-library-slate placeholder:text-library-slate-light/60 focus:outline-none focus:ring-2 focus:ring-library-forest-green/30 focus:border-library-forest-green transition-all"
                  />
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label className="block text-sm font-medium text-library-slate">
                    封面图片URL
                  </label>
                  <div className="relative">
                    <ImageIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-library-slate-light" />
                    <input
                      type="text"
                      value={formData.coverUrl}
                      onChange={(e) =>
                        handleInputChange('coverUrl', e.target.value)
                      }
                      placeholder="https://..."
                      className="w-full pl-10 pr-4 py-2.5 bg-library-ivory border border-library-cream rounded-xl text-sm text-library-slate placeholder:text-library-slate-light/60 focus:outline-none focus:ring-2 focus:ring-library-forest-green/30 focus:border-library-forest-green transition-all"
                    />
                    {formData.coverUrl && (
                      <button
                        type="button"
                        onClick={() => handleInputChange('coverUrl', '')}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md hover:bg-library-cream text-library-slate-light hover:text-library-slate transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label className="block text-sm font-medium text-library-slate">
                    内容简介
                  </label>
                  <textarea
                    value={formData.description}
                    onChange={(e) =>
                      handleInputChange('description', e.target.value)
                    }
                    rows={3}
                    placeholder="请输入图书内容简介"
                    className="w-full px-4 py-2.5 bg-library-ivory border border-library-cream rounded-xl text-sm text-library-slate placeholder:text-library-slate-light/60 focus:outline-none focus:ring-2 focus:ring-library-forest-green/30 focus:border-library-forest-green transition-all resize-none"
                  />
                </div>
              </div>
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-2xl shadow-card border border-library-cream/50 p-6"
          >
            <div className="flex items-center gap-3 mb-5">
              <div className="p-2.5 bg-library-warm-gold/20 rounded-xl">
                <MapPin className="w-5 h-5 text-library-warm-gold" />
              </div>
              <div>
                <h3 className="font-semibold text-library-ink-green font-song">
                  馆藏录入
                </h3>
                <p className="text-xs text-library-slate-light">
                  设置馆藏位置、复本数量和条码规则
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              <div className="md:col-span-2 space-y-1.5">
                <label className="block text-sm font-medium text-library-slate">
                  馆藏位置 <span className="text-library-danger-red">*</span>
                </label>
                <div className="relative">
                  <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-library-slate-light" />
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="例如：A区-2排-3层"
                    className="w-full pl-11 pr-4 py-2.5 bg-library-ivory border border-library-cream rounded-xl text-sm text-library-slate placeholder:text-library-slate-light/60 focus:outline-none focus:ring-2 focus:ring-library-forest-green/30 focus:border-library-forest-green transition-all"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-library-slate">
                  复本数量 <span className="text-library-danger-red">*</span>
                </label>
                <div className="relative">
                  <Hash className="absolute left-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-library-slate-light" />
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={copyCount}
                    onChange={(e) =>
                      setCopyCount(
                        Math.max(1, Math.min(100, Number(e.target.value) || 1))
                      )
                    }
                    className="w-full pl-11 pr-4 py-2.5 bg-library-ivory border border-library-cream rounded-xl text-sm text-library-slate focus:outline-none focus:ring-2 focus:ring-library-forest-green/30 focus:border-library-forest-green transition-all"
                  />
                </div>
              </div>

              <div className="md:col-span-3 space-y-1.5">
                <label className="block text-sm font-medium text-library-slate">
                  条码前缀
                </label>
                <div className="relative">
                  <Barcode className="absolute left-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-library-slate-light" />
                  <input
                    type="text"
                    value={barcodePrefix}
                    onChange={(e) => setBarcodePrefix(e.target.value)}
                    placeholder="LIB"
                    className="w-full pl-11 pr-4 py-2.5 bg-library-ivory border border-library-cream rounded-xl text-sm font-mono uppercase text-library-slate placeholder:text-library-slate-light/60 focus:outline-none focus:ring-2 focus:ring-library-forest-green/30 focus:border-library-forest-green transition-all"
                  />
                </div>
                <p className="text-xs text-library-slate-light mt-1.5">
                  条码预览:{' '}
                  <code className="font-mono px-2 py-0.5 rounded bg-library-ivory text-library-deep-green">
                    {barcodePrefix || 'LIB'}-******-***
                  </code>
                </p>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className={cn(
                'w-full py-3.5 rounded-xl font-medium text-white transition-all flex items-center justify-center gap-2',
                'bg-gradient-to-r from-library-ink-green to-library-deep-green hover:from-library-deep-green hover:to-library-forest-green shadow-lg shadow-library-ink-green/20 hover:shadow-xl hover:shadow-library-ink-green/30',
                submitting && 'opacity-70 cursor-not-allowed'
              )}
            >
              {submitting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  录入中...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-5 h-5" />
                  确认录入图书
                </>
              )}
            </button>
          </form>
        </div>
      </div>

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
