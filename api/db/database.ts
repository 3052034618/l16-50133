import Database from 'better-sqlite3'
import bcrypt from 'bcryptjs'
import path from 'path'
import fs from 'fs'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const projectRoot = path.resolve(__dirname, '..', '..')
const dataDir = path.join(projectRoot, 'data')
const dbPath = path.join(dataDir, 'library.db')

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true })
}

export const db = new Database(dbPath)
db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')

function addDays(date: Date, days: number): string {
  const result = new Date(date)
  result.setDate(result.getDate() + days)
  return result.toISOString().slice(0, 19).replace('T', ' ')
}

function daysAgo(days: number): string {
  return addDays(new Date(), -days)
}

function daysFromNow(days: number): string {
  return addDays(new Date(), days)
}

const createTablesSQL = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('librarian', 'reader')),
  email TEXT,
  phone TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS books (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  isbn TEXT,
  title TEXT NOT NULL,
  author TEXT NOT NULL,
  publisher TEXT,
  publish_date TEXT,
  pages INTEGER,
  category TEXT,
  description TEXT,
  cover_url TEXT,
  borrow_count INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS copies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  book_id INTEGER NOT NULL,
  barcode TEXT UNIQUE NOT NULL,
  location TEXT,
  status TEXT NOT NULL CHECK (status IN ('available', 'borrowed', 'reserved', 'damaged', 'lost')),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS borrows (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  copy_id INTEGER NOT NULL,
  reader_id INTEGER NOT NULL,
  borrow_date DATETIME NOT NULL,
  due_date DATETIME NOT NULL,
  return_date DATETIME,
  renew_count INTEGER DEFAULT 0,
  max_renew_count INTEGER DEFAULT 2,
  status TEXT NOT NULL CHECK (status IN ('borrowing', 'returned', 'overdue')),
  renewal_requested BOOLEAN DEFAULT 0,
  renewal_approved BOOLEAN,
  reminder_sent BOOLEAN DEFAULT 0,
  FOREIGN KEY (copy_id) REFERENCES copies(id) ON DELETE CASCADE,
  FOREIGN KEY (reader_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS reservations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  book_id INTEGER NOT NULL,
  reader_id INTEGER NOT NULL,
  queue_position INTEGER,
  status TEXT NOT NULL CHECK (status IN ('waiting', 'available', 'expired', 'cancelled', 'borrowed')),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  available_at DATETIME,
  expires_at DATETIME,
  FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE,
  FOREIGN KEY (reader_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS fines (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  borrow_id INTEGER,
  reader_id INTEGER NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('overdue', 'damage', 'lost')),
  amount DECIMAL(10,2) NOT NULL,
  paid BOOLEAN DEFAULT 0,
  paid_at DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  description TEXT,
  FOREIGN KEY (borrow_id) REFERENCES borrows(id) ON DELETE SET NULL,
  FOREIGN KEY (reader_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS damage_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  copy_id INTEGER NOT NULL,
  reader_id INTEGER NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('damage', 'lost')),
  severity TEXT NOT NULL CHECK (severity IN ('minor', 'moderate', 'severe')),
  description TEXT,
  compensation_amount DECIMAL(10,2) NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('reported', 'pending', 'paid', 'resolved')),
  reported_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  resolved_at DATETIME,
  FOREIGN KEY (copy_id) REFERENCES copies(id) ON DELETE CASCADE,
  FOREIGN KEY (reader_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  content TEXT,
  read BOOLEAN DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_copies_book_id ON copies(book_id);
CREATE INDEX IF NOT EXISTS idx_borrows_copy_id ON borrows(copy_id);
CREATE INDEX IF NOT EXISTS idx_borrows_reader_id ON borrows(reader_id);
CREATE INDEX IF NOT EXISTS idx_borrows_status ON borrows(status);
CREATE INDEX IF NOT EXISTS idx_reservations_book_id ON reservations(book_id);
CREATE INDEX IF NOT EXISTS idx_reservations_reader_id ON reservations(reader_id);
CREATE INDEX IF NOT EXISTS idx_fines_reader_id ON fines(reader_id);
CREATE INDEX IF NOT EXISTS idx_fines_paid ON fines(paid);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_read ON notifications(read);
`

export function initDatabase(): void {
  db.exec(createTablesSQL)

  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number }
  if (userCount.count > 0) {
    return
  }

  const insertUser = db.prepare(
    'INSERT INTO users (username, password_hash, name, role, email, phone) VALUES (?, ?, ?, ?, ?, ?)'
  )
  const insertBook = db.prepare(
    'INSERT INTO books (isbn, title, author, publisher, publish_date, pages, category, description, cover_url, borrow_count) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  )
  const insertCopy = db.prepare(
    'INSERT INTO copies (book_id, barcode, location, status) VALUES (?, ?, ?, ?)'
  )
  const insertBorrow = db.prepare(
    'INSERT INTO borrows (copy_id, reader_id, borrow_date, due_date, return_date, renew_count, max_renew_count, status, renewal_requested, renewal_approved, reminder_sent) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  )
  const insertReservation = db.prepare(
    'INSERT INTO reservations (book_id, reader_id, queue_position, status, created_at) VALUES (?, ?, ?, ?, ?)'
  )
  const insertFine = db.prepare(
    'INSERT INTO fines (borrow_id, reader_id, type, amount, paid, created_at, description) VALUES (?, ?, ?, ?, ?, ?, ?)'
  )

  const adminHash = bcrypt.hashSync('admin123', 10)
  const readerHash = bcrypt.hashSync('reader123', 10)

  const insertUsers = db.transaction(() => {
    insertUser.run('admin', adminHash, '张馆员', 'librarian', 'admin@library.com', '13800000000')
    insertUser.run('reader1', readerHash, '李小明', 'reader', 'xiaoming@test.com', '13912345678')
    insertUser.run('reader2', readerHash, '王小红', 'reader', 'xiaohong@test.com', '13987654321')
  })
  insertUsers()

  const insertBooks = db.transaction(() => {
    insertBook.run('9787020002207', '红楼梦', '曹雪芹', '人民文学出版社', '1996-12-01', 1606, '古典文学', '中国古典四大名著之首', 'https://covers.openlibrary.org/b/isbn/9787020002207-M.jpg', 128)
    insertBook.run('9787544270878', '百年孤独', '加西亚·马尔克斯', '南海出版公司', '2011-06-01', 360, '外国文学', '魔幻现实主义代表作', 'https://covers.openlibrary.org/b/isbn/9787544270878-M.jpg', 95)
    insertBook.run('9787111213826', '算法导论', 'Thomas H. Cormen', '机械工业出版社', '2006-09-01', 1170, '计算机', '算法领域经典教材', 'https://covers.openlibrary.org/b/isbn/9787111213826-M.jpg', 210)
    insertBook.run('9787115428028', '深入理解计算机系统', 'Randal E. Bryant', '人民邮电出版社', '2016-11-01', 738, '计算机', 'CSAPP经典', 'https://covers.openlibrary.org/b/isbn/9787115428028-M.jpg', 156)
    insertBook.run('9787300170893', '经济学原理', '曼昆', '中国人民大学出版社', '2015-06-01', 586, '经济学', '经济学入门经典', 'https://covers.openlibrary.org/b/isbn/9787300170893-M.jpg', 67)
    insertBook.run('9787020070442', '三体', '刘慈欣', '重庆出版社', '2008-01-01', 302, '科幻小说', '中国科幻里程碑', 'https://covers.openlibrary.org/b/isbn/9787020070442-M.jpg', 312)
    insertBook.run('9787544253994', '活着', '余华', '南海出版公司', '2012-08-01', 191, '中国文学', '当代文学经典', 'https://covers.openlibrary.org/b/isbn/9787544253994-M.jpg', 189)
    insertBook.run('9787108044419', '人类简史', '尤瓦尔·赫拉利', '中信出版社', '2014-11-01', 440, '历史', '从动物到上帝', 'https://covers.openlibrary.org/b/isbn/9787108044419-M.jpg', 245)
  })
  insertBooks()

  const insertCopies = db.transaction(() => {
    insertCopy.run(1, 'LIB-0001-A', 'A区-3层-01架', 'available')
    insertCopy.run(1, 'LIB-0001-B', 'A区-3层-01架', 'borrowed')
    insertCopy.run(2, 'LIB-0002-A', 'A区-2层-05架', 'available')
    insertCopy.run(2, 'LIB-0002-B', 'A区-2层-05架', 'available')
    insertCopy.run(3, 'LIB-0003-A', 'C区-1层-02架', 'borrowed')
    insertCopy.run(3, 'LIB-0003-B', 'C区-1层-02架', 'available')
    insertCopy.run(3, 'LIB-0003-C', 'C区-1层-02架', 'available')
    insertCopy.run(4, 'LIB-0004-A', 'C区-1层-03架', 'available')
    insertCopy.run(5, 'LIB-0005-A', 'B区-2层-08架', 'available')
    insertCopy.run(6, 'LIB-0006-A', 'A区-1层-12架', 'borrowed')
    insertCopy.run(6, 'LIB-0006-B', 'A区-1层-12架', 'borrowed')
    insertCopy.run(6, 'LIB-0006-C', 'A区-1层-12架', 'reserved')
    insertCopy.run(7, 'LIB-0007-A', 'A区-2层-03架', 'available')
    insertCopy.run(7, 'LIB-0007-B', 'A区-2层-03架', 'available')
    insertCopy.run(8, 'LIB-0008-A', 'D区-2层-01架', 'borrowed')
    insertCopy.run(8, 'LIB-0008-B', 'D区-2层-01架', 'available')
  })
  insertCopies()

  const insertBorrows = db.transaction(() => {
    insertBorrow.run(2, 2, daysAgo(20), daysFromNow(10), null, 0, 2, 'borrowing', 0, null, 0)
    insertBorrow.run(5, 2, daysAgo(35), daysAgo(5), null, 1, 2, 'overdue', 0, null, 1)
    insertBorrow.run(10, 3, daysAgo(15), daysFromNow(15), null, 0, 2, 'borrowing', 1, null, 0)
    insertBorrow.run(11, 2, daysAgo(10), daysFromNow(20), null, 0, 2, 'borrowing', 0, null, 0)
    insertBorrow.run(15, 3, daysAgo(25), daysFromNow(5), null, 0, 2, 'borrowing', 0, null, 1)
  })
  insertBorrows()

  const insertReservationsTx = db.transaction(() => {
    insertReservation.run(6, 2, 1, 'waiting', daysAgo(2))
  })
  insertReservationsTx()

  const insertFinesTx = db.transaction(() => {
    insertFine.run(2, 2, 'overdue', 5.00, 0, daysAgo(5), '逾期5天，每日1元')
  })
  insertFinesTx()
}
