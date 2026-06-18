// 用户类型
export interface User {
  id: number;
  username: string;
  name: string;
  role: 'librarian' | 'reader';
  email: string;
  phone?: string;
  createdAt: string;
}

// 书目
export interface Book {
  id: number;
  isbn: string;
  title: string;
  author: string;
  publisher: string;
  publishDate?: string;
  pages?: number;
  category: string;
  description?: string;
  coverUrl?: string;
  totalCopies: number;
  availableCopies: number;
  borrowCount: number;
  createdAt: string;
}

// 馆藏复本
export interface Copy {
  id: number;
  bookId: number;
  barcode: string;
  location: string;
  status: 'available' | 'borrowed' | 'reserved' | 'damaged' | 'lost';
  createdAt: string;
}

// 借阅记录
export interface Borrow {
  id: number;
  copyId: number;
  readerId: number;
  borrowDate: string;
  dueDate: string;
  returnDate?: string;
  renewCount: number;
  maxRenewCount: number;
  status: 'borrowing' | 'returned' | 'overdue';
  renewalRequested: boolean;
  renewalApproved?: boolean;
  reminderSent: boolean;
}

// 预约记录
export interface Reservation {
  id: number;
  bookId: number;
  readerId: number;
  queuePosition: number;
  status: 'waiting' | 'available' | 'expired' | 'cancelled' | 'borrowed';
  createdAt: string;
  availableAt?: string;
  expiresAt?: string;
}

// 欠费记录
export interface Fine {
  id: number;
  borrowId: number;
  readerId: number;
  type: 'overdue' | 'damage' | 'lost';
  amount: number;
  paid: boolean;
  paidAt?: string;
  createdAt: string;
  description?: string;
}

// 损坏/遗失记录
export interface DamageRecord {
  id: number;
  copyId: number;
  readerId: number;
  type: 'damage' | 'lost';
  severity: 'minor' | 'moderate' | 'severe';
  description: string;
  compensationAmount: number;
  status: 'reported' | 'pending' | 'paid' | 'resolved';
  reportedAt: string;
  resolvedAt?: string;
}

// 通知
export interface Notification {
  id: number;
  userId: number;
  type: 'info' | 'warning' | 'urgent';
  title: string;
  content: string;
  read: boolean;
  createdAt: string;
}

// 借阅频次统计
export interface BorrowFrequency {
  date: string;
  count: number;
}

// 热门图书
export interface HotBook {
  rank: number;
  bookId: number;
  title: string;
  author: string;
  borrowCount: number;
  category: string;
}

// 闲置图书
export interface IdleBook {
  bookId: number;
  title: string;
  author: string;
  lastBorrowDate?: string;
  idleDays: number;
  totalCopies: number;
  category: string;
}

// 分类借阅统计
export interface CategoryStat {
  category: string;
  borrowCount: number;
  percentage: number;
}

// 采购建议
export interface ProcurementSuggestion {
  id?: number;
  bookId?: number;
  isbn?: string;
  title: string;
  author: string;
  category: string;
  publisher?: string;
  reason: 'high_demand' | 'low_stock' | 'reservation_backlog' | 'reader_request' | 'category_gap';
  borrowCountLast30Days?: number;
  reservationCount?: number;
  currentCopies?: number;
  suggestedCopies: number;
  priority: 'high' | 'medium' | 'low';
  estimatedPrice?: number;
  createdAt: string;
}

// 概览统计
export interface OverviewStats {
  totalBooks: number;
  totalCopies: number;
  availableCopies: number;
  borrowedCopies: number;
  reservedCopies: number;
  damagedCopies: number;
  lostCopies: number;
  totalReaders: number;
  activeReaders: number;
  totalBorrows: number;
  borrowsToday: number;
  borrowsThisMonth: number;
  returnsToday: number;
  overdueCount: number;
  totalReservations: number;
  pendingReservations: number;
  totalFines: number;
  unpaidFines: number;
  unpaidFineCount: number;
  pendingRenewals: number;
  pendingDamageRecords: number;
}
