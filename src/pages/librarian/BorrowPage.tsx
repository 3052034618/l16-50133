import { useState, useEffect } from 'react';
import {
  Barcode,
  User as UserIcon,
  BookOpen,
  Send,
  BookCheck,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Calendar,
  Clock,
  AlertCircle,
  UserCircle,
  ImageIcon,
  X,
  ArrowRight,
  ScanLine,
  RefreshCw,
} from 'lucide-react';
import {
  createBorrow,
  returnBook,
  getReaderDetail,
  getBookDetail,
} from '@/lib/api';
import type { Borrow, Copy } from '@shared/types';
import { cn } from '@/lib/utils';

interface ReaderInfo {
  id: number;
  name: string;
  email: string;
  phone?: string;
  activeBorrows: number;
  unpaidFines: number;
}

interface BookInfo {
  id: number;
  title: string;
  author: string;
  coverUrl?: string;
  category: string;
  copies: Copy[];
}

interface BorrowDetail {
  id: number;
  borrowDate: string;
  dueDate: string;
  returnDate?: string;
  status: Borrow['status'];
  renewCount: number;
  reader: {
    id: number;
    name: string;
  };
  book: {
    id: number;
    title: string;
    author: string;
    coverUrl?: string;
  };
  copy: {
    barcode: string;
    location: string;
  };
  fineAmount?: number;
  overdueDays?: number;
}

function InfoCardSkeleton() {
  return (
    <div className="p-4 rounded-xl bg-library-ivory animate-pulse space-y-3">
      <div className="flex gap-3">
        <div className="w-12 h-12 rounded-xl bg-library-cream" />
        <div className="flex-1 space-y-2">
          <div className="h-4 bg-library-cream rounded w-1/2" />
          <div className="h-3 bg-library-cream rounded w-2/3" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="h-8 bg-library-cream rounded" />
        <div className="h-8 bg-library-cream rounded" />
      </div>
    </div>
  );
}

export default function BorrowPage() {
  const [readerInput, setReaderInput] = useState('');
  const [borrowBookBarcode, setBorrowBookBarcode] = useState('');
  const [readerInfo, setReaderInfo] = useState<ReaderInfo | null>(null);
  const [readerLoading, setReaderLoading] = useState(false);
  const [readerError, setReaderError] = useState('');

  const [bookInfo, setBookInfo] = useState<BookInfo | null>(null);
  const [bookLoading, setBookLoading] = useState(false);
  const [bookError, setBookError] = useState('');

  const [borrowSubmitting, setBorrowSubmitting] = useState(false);
  const [borrowSuccess, setBorrowSuccess] = useState<Borrow | null>(null);

  const [returnBarcode, setReturnBarcode] = useState('');
  const [returnDetail, setReturnDetail] = useState<BorrowDetail | null>(null);
  const [returnLoading, setReturnLoading] = useState(false);
  const [returnError, setReturnError] = useState('');
  const [returnSubmitting, setReturnSubmitting] = useState(false);
  const [returnSuccess, setReturnSuccess] = useState<Borrow | null>(null);

  const [toast, setToast] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  async function handleReaderSearch() {
    const input = readerInput.trim();
    if (!input) {
      setReaderError('请输入读者条码或ID');
      return;
    }
    setReaderError('');
    setReaderLoading(true);
    setReaderInfo(null);
    try {
      let readerId: number;
      if (/^\d+$/.test(input)) {
        readerId = Number(input);
      } else {
        throw new Error('请输入有效的读者ID（数字）');
      }
      const detail = await getReaderDetail(readerId);
      setReaderInfo({
        id: detail.id,
        name: detail.name,
        email: detail.email,
        phone: detail.phone,
        activeBorrows: detail.activeBorrows,
        unpaidFines: detail.unpaidFines,
      });
    } catch (err) {
      setReaderError(
        err instanceof Error ? err.message : '未找到该读者信息'
      );
    } finally {
      setReaderLoading(false);
    }
  }

  async function handleBookSearch() {
    const barcode = borrowBookBarcode.trim();
    if (!barcode) {
      setBookError('请输入图书条码');
      return;
    }
    if (!readerInfo) {
      setBookError('请先输入读者信息');
      return;
    }
    setBookError('');
    setBookLoading(true);
    setBookInfo(null);
    try {
      const allBooks = await getBookDetail(0);
      void allBooks;
      const res = await fetch('/api/books', { credentials: 'include' });
      const data = await res.json().catch(() => ({}));
      let matchedBook: BookInfo | null = null;
      if (data.books && Array.isArray(data.books)) {
        for (const b of data.books) {
          try {
            const detail = await getBookDetail(b.id);
            const matchedCopy = detail.copies.find(
              (c) => c.barcode === barcode && c.status === 'available'
            );
            if (matchedCopy) {
              matchedBook = {
                id: detail.id,
                title: detail.title,
                author: detail.author,
                coverUrl: detail.coverUrl,
                category: detail.category,
                copies: [matchedCopy],
              };
              break;
            }
          } catch {
            continue;
          }
        }
      }
      if (!matchedBook) {
        throw new Error('未找到该条码的可借图书，请确认条码正确');
      }
      setBookInfo(matchedBook);
    } catch (err) {
      setBookError(
        err instanceof Error ? err.message : '未找到该条码的图书信息'
      );
    } finally {
      setBookLoading(false);
    }
  }

  async function handleBorrowSubmit() {
    if (!readerInfo || !bookInfo) return;
    const copy = bookInfo.copies[0];
    if (!copy) return;

    setBorrowSubmitting(true);
    try {
      const dueDate = new Date();
      dueDate.setDate(dueDate.getDate() + 30);
      const borrow = await createBorrow({
        copyBarcode: copy.barcode,
        readerId: readerInfo.id,
        dueDate: dueDate.toISOString().split('T')[0],
      });
      setBorrowSuccess(borrow);
      setToast({ type: 'success', message: '借出办理成功！' });
      resetBorrowForm();
    } catch (err) {
      setToast({
        type: 'error',
        message: err instanceof Error ? err.message : '借出办理失败',
      });
    } finally {
      setBorrowSubmitting(false);
    }
  }

  function resetBorrowForm() {
    setReaderInput('');
    setBorrowBookBarcode('');
    setReaderInfo(null);
    setBookInfo(null);
    setReaderError('');
    setBookError('');
  }

  async function handleReturnSearch() {
    const barcode = returnBarcode.trim();
    if (!barcode) {
      setReturnError('请输入图书条码');
      return;
    }
    setReturnError('');
    setReturnLoading(true);
    setReturnDetail(null);
    try {
      const res = await fetch(`/api/borrows?status=borrowing&limit=100`, {
        credentials: 'include',
      });
      const data = await res.json().catch(() => ({}));
      let matchedBorrow: BorrowDetail | null = null;
      if (data.borrows && Array.isArray(data.borrows)) {
        for (const b of data.borrows) {
          try {
            const bookRes = await fetch(`/api/books/${b.copyId ? 0 : b.id}`, {
              credentials: 'include',
            });
            void bookRes;
            const readersRes = await fetch(
              `/api/readers/${b.readerId}`,
              { credentials: 'include' }
            );
            const readerData = await readersRes.json().catch(() => null);
            const allBooksRes = await fetch('/api/books?limit=200', {
              credentials: 'include',
            });
            const allBooks = await allBooksRes.json().catch(() => ({}));
            let matchedBook: {
              id: number;
              title: string;
              author: string;
              coverUrl?: string;
              copyBarcode?: string;
              location?: string;
            } | null = null;
            if (allBooks.books && Array.isArray(allBooks.books)) {
              for (const book of allBooks.books) {
                try {
                  const detail = await getBookDetail(book.id);
                  const copy = detail.copies.find(
                    (c) => c.id === b.copyId || c.barcode === barcode
                  );
                  if (copy) {
                    matchedBook = {
                      id: detail.id,
                      title: detail.title,
                      author: detail.author,
                      coverUrl: detail.coverUrl,
                      copyBarcode: copy.barcode,
                      location: copy.location,
                    };
                    break;
                  }
                } catch {
                  continue;
                }
              }
            }
            if (
              matchedBook &&
              (matchedBook.copyBarcode === barcode || b.copyId)
            ) {
              const now = new Date();
              const due = new Date(b.dueDate);
              const overdueDays =
                now > due
                  ? Math.ceil(
                      (now.getTime() - due.getTime()) / (1000 * 60 * 60 * 24)
                    )
                  : 0;
              matchedBorrow = {
                id: b.id,
                borrowDate: b.borrowDate,
                dueDate: b.dueDate,
                returnDate: b.returnDate,
                status: overdueDays > 0 ? 'overdue' : b.status,
                renewCount: b.renewCount,
                reader: {
                  id: b.readerId,
                  name: readerData?.name || `读者${b.readerId}`,
                },
                book: {
                  id: matchedBook.id,
                  title: matchedBook.title,
                  author: matchedBook.author,
                  coverUrl: matchedBook.coverUrl,
                },
                copy: {
                  barcode: matchedBook.copyBarcode || barcode,
                  location: matchedBook.location || '未知位置',
                },
                fineAmount: overdueDays > 0 ? overdueDays * 0.5 : 0,
                overdueDays,
              };
              break;
            }
          } catch {
            continue;
          }
        }
      }
      if (!matchedBorrow) {
        throw new Error('未找到该条码的借阅记录，或图书已归还');
      }
      setReturnDetail(matchedBorrow);
    } catch (err) {
      setReturnError(
        err instanceof Error ? err.message : '未找到该图书的借阅记录'
      );
    } finally {
      setReturnLoading(false);
    }
  }

  async function handleReturnSubmit() {
    if (!returnDetail) return;
    setReturnSubmitting(true);
    try {
      const result = await returnBook(returnDetail.copy.barcode);
      setReturnSuccess(result);
      setToast({ type: 'success', message: '归还办理成功！' });
      resetReturnForm();
    } catch (err) {
      setToast({
        type: 'error',
        message: err instanceof Error ? err.message : '归还办理失败',
      });
    } finally {
      setReturnSubmitting(false);
    }
  }

  function resetReturnForm() {
    setReturnBarcode('');
    setReturnDetail(null);
    setReturnError('');
  }

  const todayStr = new Date().toLocaleDateString();
  const defaultDueDate = (() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toLocaleDateString();
  })();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-library-ink-green font-song">
          借还办理
        </h1>
        <p className="text-library-slate-light mt-1 text-sm">
          快速办理图书借阅和归还手续 · 今日 {todayStr}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl shadow-card border border-library-cream/50 overflow-hidden">
          <div className="px-6 py-4 bg-gradient-to-r from-library-ink-green to-library-deep-green flex items-center justify-between">
            <div className="flex items-center gap-3 text-white">
              <div className="p-2 bg-white/15 rounded-xl">
                <Send className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-semibold font-song">图书借出</h3>
                <p className="text-xs text-white/70">办理读者借阅手续</p>
              </div>
            </div>
            <button
              onClick={resetBorrowForm}
              className="p-2 rounded-xl hover:bg-white/10 text-white/80 hover:text-white transition-colors"
              title="重置"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          <div className="p-6 space-y-5">
            <div className="space-y-2">
              <label className="block text-sm font-medium text-library-slate flex items-center gap-1.5">
                <UserIcon className="w-4 h-4 text-library-slate-light" />
                读者条码 / ID <span className="text-library-danger-red">*</span>
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <ScanLine className="absolute left-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-library-slate-light" />
                  <input
                    type="text"
                    value={readerInput}
                    onChange={(e) => setReaderInput(e.target.value)}
                    onKeyDown={(e) =>
                      e.key === 'Enter' && handleReaderSearch()
                    }
                    placeholder="扫描或输入读者ID"
                    className="w-full pl-11 pr-4 py-3 bg-library-ivory border border-library-cream rounded-xl text-sm text-library-slate placeholder:text-library-slate-light/60 focus:outline-none focus:ring-2 focus:ring-library-forest-green/30 focus:border-library-forest-green transition-all font-mono"
                  />
                </div>
                <button
                  onClick={handleReaderSearch}
                  disabled={readerLoading}
                  className={cn(
                    'px-5 py-3 rounded-xl font-medium text-white transition-all flex items-center justify-center gap-1.5 whitespace-nowrap',
                    'bg-library-forest-green hover:bg-library-deep-green shadow-md shadow-library-forest-green/20',
                    readerLoading && 'opacity-70 cursor-not-allowed'
                  )}
                >
                  {readerLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>查询</>
                  )}
                </button>
              </div>
              {readerError && (
                <div className="flex items-center gap-2 text-xs text-library-danger-red px-3 py-2 rounded-lg bg-red-50">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  {readerError}
                </div>
              )}
            </div>

            {readerLoading && <InfoCardSkeleton />}
            {readerInfo && !readerLoading && (
              <div className="p-4 rounded-xl bg-gradient-to-br from-library-ivory to-library-pale-green/20 border border-library-pale-green/30 animate-fade-in">
                <div className="flex items-start gap-3">
                  <div className="w-12 h-12 rounded-xl bg-library-forest-green flex items-center justify-center shrink-0 shadow-md shadow-library-forest-green/20">
                    <UserCircle className="w-6 h-6 text-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className="font-semibold text-library-ink-green truncate">
                        {readerInfo.name}
                      </h4>
                      <span className="px-2 py-0.5 rounded-full text-[10px] bg-library-forest-green/15 text-library-forest-green font-medium">
                        ID: {readerInfo.id}
                      </span>
                    </div>
                    <p className="text-xs text-library-slate-light mt-0.5 truncate">
                      {readerInfo.email}
                      {readerInfo.phone && ` · ${readerInfo.phone}`}
                    </p>
                    <div className="flex gap-4 mt-3 pt-3 border-t border-library-cream/60">
                      <div className="text-center">
                        <div className="text-xs text-library-slate-light">
                          在借图书
                        </div>
                        <div className="text-lg font-bold text-library-ink-green mt-0.5">
                          {readerInfo.activeBorrows}
                        </div>
                      </div>
                      <div className="w-px bg-library-cream/60" />
                      <div className="text-center">
                        <div className="text-xs text-library-slate-light">
                          待缴欠费
                        </div>
                        <div
                          className={cn(
                            'text-lg font-bold mt-0.5',
                            readerInfo.unpaidFines > 0
                              ? 'text-library-danger-red'
                              : 'text-library-forest-green'
                          )}
                        >
                          ¥{readerInfo.unpaidFines}
                        </div>
                      </div>
                    </div>
                  </div>
                  <CheckCircle2 className="w-5 h-5 text-library-success-green shrink-0" />
                </div>
              </div>
            )}

            <div className="h-px bg-gradient-to-r from-transparent via-library-cream to-transparent" />

            <div className="space-y-2">
              <label className="block text-sm font-medium text-library-slate flex items-center gap-1.5">
                <Barcode className="w-4 h-4 text-library-slate-light" />
                图书条码 <span className="text-library-danger-red">*</span>
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <ScanLine className="absolute left-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-library-slate-light" />
                  <input
                    type="text"
                    value={borrowBookBarcode}
                    onChange={(e) => setBorrowBookBarcode(e.target.value)}
                    onKeyDown={(e) =>
                      e.key === 'Enter' && handleBookSearch()
                    }
                    placeholder={
                      readerInfo ? '扫描或输入图书条码' : '请先输入读者信息'
                    }
                    disabled={!readerInfo}
                    className="w-full pl-11 pr-4 py-3 bg-library-ivory border border-library-cream rounded-xl text-sm text-library-slate placeholder:text-library-slate-light/60 focus:outline-none focus:ring-2 focus:ring-library-forest-green/30 focus:border-library-forest-green transition-all font-mono disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                </div>
                <button
                  onClick={handleBookSearch}
                  disabled={bookLoading || !readerInfo}
                  className={cn(
                    'px-5 py-3 rounded-xl font-medium text-white transition-all flex items-center justify-center gap-1.5 whitespace-nowrap',
                    'bg-library-forest-green hover:bg-library-deep-green shadow-md shadow-library-forest-green/20',
                    (!readerInfo || bookLoading) &&
                      'opacity-50 cursor-not-allowed bg-library-slate hover:bg-library-slate shadow-none'
                  )}
                >
                  {bookLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>查询</>
                  )}
                </button>
              </div>
              {bookError && (
                <div className="flex items-center gap-2 text-xs text-library-danger-red px-3 py-2 rounded-lg bg-red-50">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  {bookError}
                </div>
              )}
            </div>

            {bookLoading && <InfoCardSkeleton />}
            {bookInfo && !bookLoading && (
              <div className="p-4 rounded-xl bg-gradient-to-br from-library-ivory to-library-mint-green/15 border border-library-mint-green/30 animate-fade-in">
                <div className="flex items-start gap-3">
                  <div className="w-16 h-20 rounded-lg bg-library-cream flex items-center justify-center shrink-0 overflow-hidden shadow-sm">
                    {bookInfo.coverUrl ? (
                      <img
                        src={bookInfo.coverUrl}
                        alt={bookInfo.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <BookOpen className="w-8 h-8 text-library-slate-light" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="font-semibold text-library-ink-green truncate">
                      {bookInfo.title}
                    </h4>
                    <p className="text-xs text-library-slate-light mt-0.5 truncate">
                      {bookInfo.author}
                    </p>
                    <div className="flex items-center gap-2 mt-2">
                      <span className="inline-flex px-2 py-0.5 rounded-lg text-[11px] bg-library-pale-green/50 text-library-deep-green font-medium">
                        {bookInfo.category}
                      </span>
                    </div>
                    {bookInfo.copies[0] && (
                      <div className="mt-3 pt-3 border-t border-library-cream/60 space-y-1.5">
                        <div className="flex items-center gap-2 text-xs">
                          <Barcode className="w-3.5 h-3.5 text-library-slate-light" />
                          <span className="text-library-slate-light">条码:</span>
                          <span className="font-mono text-library-ink-green font-medium">
                            {bookInfo.copies[0].barcode}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-xs">
                          <UserIcon className="w-3.5 h-3.5 text-library-slate-light" />
                          <span className="text-library-slate-light">馆藏:</span>
                          <span className="text-library-slate">
                            {bookInfo.copies[0].location}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                  <CheckCircle2 className="w-5 h-5 text-library-success-green shrink-0" />
                </div>
              </div>
            )}

            {readerInfo && bookInfo && (
              <>
                <div className="p-4 rounded-xl bg-library-soft-gold/10 border border-library-soft-gold/20">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2 text-library-warm-gold">
                      <Calendar className="w-4 h-4" />
                      <span>到期日期</span>
                    </div>
                    <span className="font-semibold text-library-ink-green">
                      {defaultDueDate}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm mt-2">
                    <div className="flex items-center gap-2 text-library-slate-light">
                      <Clock className="w-4 h-4" />
                      <span>借阅时长</span>
                    </div>
                    <span className="font-medium text-library-slate">30 天</span>
                  </div>
                </div>

                <button
                  onClick={handleBorrowSubmit}
                  disabled={borrowSubmitting}
                  className={cn(
                    'w-full py-3.5 rounded-xl font-medium text-white transition-all flex items-center justify-center gap-2',
                    'bg-gradient-to-r from-library-ink-green to-library-deep-green hover:from-library-deep-green hover:to-library-forest-green shadow-lg shadow-library-ink-green/20 hover:shadow-xl hover:shadow-library-ink-green/30',
                    borrowSubmitting && 'opacity-70 cursor-not-allowed'
                  )}
                >
                  {borrowSubmitting ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      办理中...
                    </>
                  ) : (
                    <>
                      <BookCheck className="w-5 h-5" />
                      确认借出
                      <ArrowRight className="w-5 h-5" />
                    </>
                  )}
                </button>
              </>
            )}

            {borrowSuccess && (
              <div className="flex items-center gap-3 p-4 rounded-xl bg-library-success-green/10 border border-library-success-green/20 text-library-success-green animate-fade-in">
                <CheckCircle2 className="w-6 h-6 shrink-0" />
                <div>
                  <div className="font-semibold text-sm">借出成功</div>
                  <div className="text-xs opacity-80 mt-0.5">
                    借阅ID: #{borrowSuccess.id}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-card border border-library-cream/50 overflow-hidden">
          <div className="px-6 py-4 bg-gradient-to-r from-library-forest-green to-library-mint-green flex items-center justify-between">
            <div className="flex items-center gap-3 text-white">
              <div className="p-2 bg-white/15 rounded-xl">
                <BookCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-semibold font-song">图书归还</h3>
                <p className="text-xs text-white/70">办理读者归还手续</p>
              </div>
            </div>
            <button
              onClick={resetReturnForm}
              className="p-2 rounded-xl hover:bg-white/10 text-white/80 hover:text-white transition-colors"
              title="重置"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          <div className="p-6 space-y-5">
            <div className="space-y-2">
              <label className="block text-sm font-medium text-library-slate flex items-center gap-1.5">
                <Barcode className="w-4 h-4 text-library-slate-light" />
                图书条码 <span className="text-library-danger-red">*</span>
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <ScanLine className="absolute left-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-library-slate-light" />
                  <input
                    type="text"
                    value={returnBarcode}
                    onChange={(e) => setReturnBarcode(e.target.value)}
                    onKeyDown={(e) =>
                      e.key === 'Enter' && handleReturnSearch()
                    }
                    placeholder="扫描或输入图书条码"
                    className="w-full pl-11 pr-4 py-3 bg-library-ivory border border-library-cream rounded-xl text-sm text-library-slate placeholder:text-library-slate-light/60 focus:outline-none focus:ring-2 focus:ring-library-forest-green/30 focus:border-library-forest-green transition-all font-mono"
                  />
                </div>
                <button
                  onClick={handleReturnSearch}
                  disabled={returnLoading}
                  className={cn(
                    'px-5 py-3 rounded-xl font-medium text-white transition-all flex items-center justify-center gap-1.5 whitespace-nowrap',
                    'bg-library-forest-green hover:bg-library-deep-green shadow-md shadow-library-forest-green/20',
                    returnLoading && 'opacity-70 cursor-not-allowed'
                  )}
                >
                  {returnLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>查询</>
                  )}
                </button>
              </div>
              {returnError && (
                <div className="flex items-center gap-2 text-xs text-library-danger-red px-3 py-2 rounded-lg bg-red-50">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  {returnError}
                </div>
              )}
            </div>

            {returnLoading && <InfoCardSkeleton />}
            {returnDetail && !returnLoading && (
              <div className="space-y-4 animate-fade-in">
                <div
                  className={cn(
                    'p-4 rounded-xl border-2',
                    returnDetail.status === 'overdue'
                      ? 'bg-red-50/50 border-library-danger-red/30'
                      : 'bg-gradient-to-br from-library-ivory to-library-mint-green/15 border-library-mint-green/30'
                  )}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={cn(
                        'w-16 h-20 rounded-lg flex items-center justify-center shrink-0 overflow-hidden shadow-sm',
                        returnDetail.status === 'overdue'
                          ? 'bg-red-100'
                          : 'bg-library-cream'
                      )}
                    >
                      {returnDetail.book.coverUrl ? (
                        <img
                          src={returnDetail.book.coverUrl}
                          alt={returnDetail.book.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <BookOpen
                          className={cn(
                            'w-8 h-8',
                            returnDetail.status === 'overdue'
                              ? 'text-library-danger-red/50'
                              : 'text-library-slate-light'
                          )}
                        />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-semibold text-library-ink-green truncate">
                          {returnDetail.book.title}
                        </h4>
                        {returnDetail.status === 'overdue' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] bg-library-danger-red/15 text-library-danger-red font-medium">
                            <AlertCircle className="w-3 h-3" />
                            已逾期
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-library-slate-light mt-0.5 truncate">
                        {returnDetail.book.author}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-library-ivory">
                    <div className="text-xs text-library-slate-light flex items-center gap-1.5">
                      <UserCircle className="w-3.5 h-3.5" />
                      借阅人
                    </div>
                    <div className="font-semibold text-library-ink-green mt-1 text-sm">
                      {returnDetail.reader.name}
                    </div>
                    <div className="text-[11px] text-library-slate-light mt-0.5">
                      ID: {returnDetail.reader.id}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-library-ivory">
                    <div className="text-xs text-library-slate-light flex items-center gap-1.5">
                      <Barcode className="w-3.5 h-3.5" />
                      图书条码
                    </div>
                    <div className="font-mono font-semibold text-library-ink-green mt-1 text-sm truncate">
                      {returnDetail.copy.barcode}
                    </div>
                    <div className="text-[11px] text-library-slate-light mt-0.5 truncate">
                      {returnDetail.copy.location}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-library-ivory">
                    <div className="text-xs text-library-slate-light flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" />
                      借出日期
                    </div>
                    <div className="font-semibold text-library-ink-green mt-1 text-sm">
                      {new Date(
                        returnDetail.borrowDate
                      ).toLocaleDateString()}
                    </div>
                  </div>
                  <div
                    className={cn(
                      'p-3 rounded-xl',
                      returnDetail.status === 'overdue'
                        ? 'bg-red-50'
                        : 'bg-library-ivory'
                    )}
                  >
                    <div
                      className={cn(
                        'text-xs flex items-center gap-1.5',
                        returnDetail.status === 'overdue'
                          ? 'text-library-danger-red'
                          : 'text-library-slate-light'
                      )}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      到期日期
                    </div>
                    <div
                      className={cn(
                        'font-semibold mt-1 text-sm',
                        returnDetail.status === 'overdue'
                          ? 'text-library-danger-red'
                          : 'text-library-ink-green'
                      )}
                    >
                      {new Date(
                        returnDetail.dueDate
                      ).toLocaleDateString()}
                    </div>
                  </div>
                </div>

                {returnDetail.overdueDays && returnDetail.overdueDays > 0 && (
                  <div className="p-4 rounded-xl bg-gradient-to-r from-library-danger-red/10 to-library-warning-amber/10 border border-library-warning-amber/20">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <AlertCircle className="w-5 h-5 text-library-danger-red" />
                        <span className="text-sm font-medium text-library-ink-green">
                          逾期 {returnDetail.overdueDays} 天
                        </span>
                      </div>
                      <div className="text-right">
                        <div className="text-xs text-library-slate-light">
                          产生罚金
                        </div>
                        <div className="text-xl font-bold text-library-danger-red">
                          ¥{returnDetail.fineAmount?.toFixed(2) || '0.00'}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between text-sm px-4 py-3 rounded-xl bg-library-ivory">
                  <div className="flex items-center gap-2 text-library-slate-light">
                    <RefreshCw className="w-4 h-4" />
                    <span>续借次数</span>
                  </div>
                  <span className="font-semibold text-library-ink-green">
                    {returnDetail.renewCount} 次
                  </span>
                </div>

                <button
                  onClick={handleReturnSubmit}
                  disabled={returnSubmitting}
                  className={cn(
                    'w-full py-3.5 rounded-xl font-medium text-white transition-all flex items-center justify-center gap-2',
                    'bg-gradient-to-r from-library-forest-green to-library-mint-green hover:from-library-deep-green hover:to-library-forest-green shadow-lg shadow-library-forest-green/20 hover:shadow-xl hover:shadow-library-forest-green/30',
                    returnSubmitting && 'opacity-70 cursor-not-allowed'
                  )}
                >
                  {returnSubmitting ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      办理中...
                    </>
                  ) : (
                    <>
                      <BookCheck className="w-5 h-5" />
                      确认归还
                      <CheckCircle2 className="w-5 h-5" />
                    </>
                  )}
                </button>
              </div>
            )}

            {returnSuccess && (
              <div className="flex items-center gap-3 p-4 rounded-xl bg-library-success-green/10 border border-library-success-green/20 text-library-success-green animate-fade-in">
                <CheckCircle2 className="w-6 h-6 shrink-0" />
                <div>
                  <div className="font-semibold text-sm">归还成功</div>
                  <div className="text-xs opacity-80 mt-0.5">
                    借阅ID: #{returnSuccess.id}
                  </div>
                </div>
              </div>
            )}

            {!returnDetail && !returnLoading && !returnError && (
              <div className="py-12 text-center">
                <div className="w-20 h-20 mx-auto mb-4 rounded-2xl bg-library-ivory flex items-center justify-center">
                  <BookCheck className="w-10 h-10 text-library-slate-light" />
                </div>
                <h4 className="text-sm font-semibold text-library-ink-green">
                  扫描图书条码
                </h4>
                <p className="text-library-slate-light text-xs mt-1">
                  输入要归还图书的条码以查询借阅信息
                </p>
              </div>
            )}
          </div>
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
          <button
            onClick={() => setToast(null)}
            className="p-0.5 hover:bg-white/20 rounded-md transition-colors ml-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
