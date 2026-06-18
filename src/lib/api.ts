import { authFetch } from '@/store/authStore';
import type {
  User,
  Book,
  Copy,
  Borrow,
  Reservation,
  Fine,
  DamageRecord,
  OverviewStats,
  HotBook,
  IdleBook,
} from '@shared/types';

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || `请求失败 (${response.status})`);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  const result = await response.json();
  return (result.data !== undefined ? result.data : result) as T;
}

async function request<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await authFetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });
  return handleResponse<T>(response);
}

export async function login(
  username: string,
  password: string
): Promise<{ token: string; user: User }> {
  const response = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  return handleResponse(response);
}

export async function register(data: {
  username: string;
  password: string;
  name: string;
  email: string;
  phone?: string;
  role?: 'librarian' | 'reader';
}): Promise<{ token: string; user: User }> {
  const response = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  return handleResponse(response);
}

export async function getMe(): Promise<User> {
  return request<User>('/api/auth/me');
}

export async function getBooks(params?: {
  page?: number;
  limit?: number;
  q?: string;
  category?: string;
}): Promise<{ books: Book[]; total: number }> {
  const searchParams = new URLSearchParams();
  if (params?.page) searchParams.set('page', String(params.page));
  if (params?.limit) searchParams.set('limit', String(params.limit));
  if (params?.q) searchParams.set('q', params.q);
  if (params?.category) searchParams.set('category', params.category);
  const query = searchParams.toString();
  return request<{ books: Book[]; total: number }>(
    `/api/books${query ? `?${query}` : ''}`
  );
}

export async function getBookDetail(id: number): Promise<Book & { copies: Copy[] }> {
  return request<Book & { copies: Copy[] }>(`/api/books/${id}`);
}

export async function searchIsbn(isbn: string): Promise<{
  isbn: string;
  title: string;
  author: string;
  publisher: string;
  publishDate?: string;
  pages?: number;
  category?: string;
  description?: string;
  coverUrl?: string;
} | null> {
  return request<{
    isbn: string;
    title: string;
    author: string;
    publisher: string;
    publishDate?: string;
    pages?: number;
    category?: string;
    description?: string;
    coverUrl?: string;
  } | null>(`/api/books/isbn/${encodeURIComponent(isbn)}`);
}

export async function createBook(data: {
  isbn: string;
  title: string;
  author: string;
  publisher: string;
  publishDate?: string;
  pages?: number;
  category: string;
  description?: string;
  coverUrl?: string;
  copies: { barcode: string; location: string }[];
}): Promise<Book> {
  return request<Book>('/api/books', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateBook(
  id: number,
  data: Partial<{
    isbn: string;
    title: string;
    author: string;
    publisher: string;
    publishDate?: string;
    pages?: number;
    category: string;
    description?: string;
    coverUrl?: string;
  }>
): Promise<Book> {
  return request<Book>(`/api/books/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function deleteBook(id: number): Promise<void> {
  return request<void>(`/api/books/${id}`, {
    method: 'DELETE',
  });
}

export async function getCopies(bookId: number): Promise<Copy[]> {
  return request<Copy[]>(`/api/books/${bookId}/copies`);
}

export async function createBorrow(data: {
  copyBarcode: string;
  readerId: number;
  dueDate: string;
}): Promise<Borrow> {
  return request<Borrow>('/api/borrows', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function returnBook(copyBarcode: string): Promise<Borrow> {
  return request<Borrow>('/api/borrows/return', {
    method: 'POST',
    body: JSON.stringify({ copyBarcode }),
  });
}

export async function requestRenew(borrowId: number): Promise<Borrow> {
  return request<Borrow>(`/api/borrows/${borrowId}/renew`, {
    method: 'POST',
  });
}

export async function reviewRenew(
  borrowId: number,
  approved: boolean,
  newDueDate?: string
): Promise<Borrow> {
  return request<Borrow>(`/api/borrows/${borrowId}/renew/review`, {
    method: 'POST',
    body: JSON.stringify({ approved, newDueDate }),
  });
}

export async function getReservations(params?: {
  readerId?: number;
  status?: string;
}): Promise<Reservation[]> {
  const searchParams = new URLSearchParams();
  if (params?.readerId) searchParams.set('readerId', String(params.readerId));
  if (params?.status) searchParams.set('status', params.status);
  const query = searchParams.toString();
  return request<Reservation[]>(
    `/api/reservations${query ? `?${query}` : ''}`
  );
}

export async function createReservation(data: {
  bookId: number;
  readerId: number;
}): Promise<Reservation> {
  return request<Reservation>('/api/reservations', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function cancelReservation(id: number): Promise<Reservation> {
  return request<Reservation>(`/api/reservations/${id}/cancel`, {
    method: 'POST',
  });
}

export async function getFines(params?: {
  readerId?: number;
  paid?: boolean;
}): Promise<Fine[]> {
  const searchParams = new URLSearchParams();
  if (params?.readerId) searchParams.set('readerId', String(params.readerId));
  if (params?.paid !== undefined) searchParams.set('paid', String(params.paid));
  const query = searchParams.toString();
  return request<Fine[]>(`/api/fines${query ? `?${query}` : ''}`);
}

export async function payFine(id: number): Promise<Fine> {
  return request<Fine>(`/api/fines/${id}/pay`, {
    method: 'POST',
  });
}

export async function getDamages(params?: {
  status?: string;
}): Promise<DamageRecord[]> {
  const searchParams = new URLSearchParams();
  if (params?.status) searchParams.set('status', params.status);
  const query = searchParams.toString();
  return request<DamageRecord[]>(
    `/api/damages${query ? `?${query}` : ''}`
  );
}

export async function createDamage(data: {
  copyBarcode: string;
  readerId: number;
  type: 'damage' | 'lost';
  severity: 'minor' | 'moderate' | 'severe';
  description: string;
  compensationAmount: number;
}): Promise<DamageRecord> {
  return request<DamageRecord>('/api/damages', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function getStats(): Promise<OverviewStats> {
  return request<OverviewStats>('/api/statistics/overview');
}

export async function getHotBooks(limit: number = 10): Promise<HotBook[]> {
  return request<HotBook[]>(`/api/statistics/hot-books?limit=${limit}`);
}

export async function getIdleBooks(
  params?: {
    days?: number;
    limit?: number;
  }
): Promise<IdleBook[]> {
  const searchParams = new URLSearchParams();
  if (params?.days) searchParams.set('days', String(params.days));
  if (params?.limit) searchParams.set('limit', String(params.limit));
  const query = searchParams.toString();
  return request<IdleBook[]>(
    `/api/statistics/idle-books${query ? `?${query}` : ''}`
  );
}

export async function getBorrows(params?: {
  readerId?: number;
  status?: string;
  page?: number;
  limit?: number;
}): Promise<{ borrows: Borrow[]; total: number }> {
  const searchParams = new URLSearchParams();
  if (params?.readerId) searchParams.set('readerId', String(params.readerId));
  if (params?.status) searchParams.set('status', params.status);
  if (params?.page) searchParams.set('page', String(params.page));
  if (params?.limit) searchParams.set('limit', String(params.limit));
  const query = searchParams.toString();
  return request<{ borrows: Borrow[]; total: number }>(
    `/api/borrows${query ? `?${query}` : ''}`
  );
}

export async function getPendingRenewals(): Promise<Borrow[]> {
  return request<Borrow[]>('/api/borrows/pending-renewals');
}

export async function getReaders(params?: {
  q?: string;
  page?: number;
  limit?: number;
}): Promise<{ readers: User[]; total: number }> {
  const searchParams = new URLSearchParams();
  if (params?.q) searchParams.set('q', params.q);
  if (params?.page) searchParams.set('page', String(params.page));
  if (params?.limit) searchParams.set('limit', String(params.limit));
  const query = searchParams.toString();
  return request<{ readers: User[]; total: number }>(
    `/api/readers${query ? `?${query}` : ''}`
  );
}

export async function getReaderDetail(id: number): Promise<
  User & {
    borrowCount: number;
    activeBorrows: number;
    reservationCount: number;
    unpaidFines: number;
  }
> {
  return request<
    User & {
      borrowCount: number;
      activeBorrows: number;
      reservationCount: number;
      unpaidFines: number;
    }
  >(`/api/readers/${id}`);
}

export async function updateProfile(data: Partial<{
  name: string;
  email: string;
  phone: string;
}>): Promise<User> {
  return request<User>('/api/auth/profile', {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function changePassword(data: {
  oldPassword: string;
  newPassword: string;
}): Promise<void> {
  return request<void>('/api/auth/password', {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function getCategories(): Promise<string[]> {
  return request<string[]>('/api/books/categories');
}

export async function addCopy(
  bookId: number,
  data: { barcode: string; location: string }
): Promise<Copy> {
  return request<Copy>(`/api/books/${bookId}/copies`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateCopy(
  id: number,
  data: { location?: string; status?: Copy['status'] }
): Promise<Copy> {
  return request<Copy>(`/api/copies/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function deleteCopy(id: number): Promise<void> {
  return request<void>(`/api/copies/${id}`, {
    method: 'DELETE',
  });
}

export async function resolveDamage(
  id: number,
  data: { status: 'paid' | 'resolved'; note?: string }
): Promise<DamageRecord> {
  return request<DamageRecord>(`/api/damages/${id}/resolve`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function getBorrowFrequency(
  days: number = 30
): Promise<{ date: string; count: number }[]> {
  return request<{ date: string; count: number }[]>(
    `/api/statistics/borrow-frequency?days=${days}`
  );
}

export async function getCategoryStats(): Promise<
  { category: string; borrowCount: number; percentage: number }[]
> {
  return request<{ category: string; borrowCount: number; percentage: number }[]>(
    '/api/statistics/category'
  );
}

export async function getNotifications(): Promise<
  {
    id: number;
    type: 'info' | 'warning' | 'urgent';
    title: string;
    content: string;
    read: boolean;
    createdAt: string;
  }[]
> {
  return request<
    {
      id: number;
      type: 'info' | 'warning' | 'urgent';
      title: string;
      content: string;
      read: boolean;
      createdAt: string;
    }[]
  >('/api/notifications');
}

export async function markNotificationRead(id: number): Promise<void> {
  return request<void>(`/api/notifications/${id}/read`, {
    method: 'POST',
  });
}
