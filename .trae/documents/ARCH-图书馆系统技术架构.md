## 1. 架构设计

```mermaid
graph TD
    subgraph "前端层 (React 18)"
        A1["登录/注册页面"]
        A2["馆员控制台"]
        A3["馆藏管理模块"]
        A4["读者服务模块"]
        A5["借阅管理模块"]
        A6["统计报表模块"]
        A7["个人中心模块"]
    end
    
    subgraph "API网关 (Express 4)"
        B1["认证中间件 JWT"]
        B2["权限控制 ACL"]
        B3["路由分发"]
    end
    
    subgraph "后端服务层 (Node.js + Express)"
        C1["认证服务"]
        C2["馆藏服务"]
        C3["借阅服务"]
        C4["预约服务"]
        C5["赔偿服务"]
        C6["统计服务"]
        C7["通知服务"]
    end
    
    subgraph "数据层"
        D1["SQLite 数据库"]
        D2["文件存储 (封面图)"]
    end
    
    subgraph "外部服务"
        E1["OpenLibrary ISBN API"]
        E2["Google Books API (备用)"]
    end
    
    A1 --> B1
    A2 --> B2
    A3 --> B3
    A4 --> B3
    A5 --> B3
    A6 --> B3
    A7 --> B3
    
    B1 --> C1
    B2 --> C1
    B3 --> C2
    B3 --> C3
    B3 --> C4
    B3 --> C5
    B3 --> C6
    B3 --> C7
    
    C2 --> D1
    C3 --> D1
    C4 --> D1
    C5 --> D1
    C6 --> D1
    C7 --> D1
    
    C2 --> E1
    C2 --> E2
    
    C2 --> D2
```

## 2. 技术描述

- **前端框架**: React 18 + TypeScript
- **构建工具**: Vite 5
- **UI样式**: TailwindCSS 3 + 自定义墨绿主题
- **状态管理**: Zustand
- **路由**: React Router DOM 6
- **图标库**: Lucide React
- **图表**: Recharts
- **后端框架**: Express 4 + TypeScript (ESM)
- **数据库**: SQLite 3 (better-sqlite3)
- **ORM**: Drizzle ORM
- **认证**: JWT (jsonwebtoken)
- **密码加密**: bcryptjs
- **初始化方式**: vite-init react-express-ts 模板

## 3. 路由定义

### 前端路由
| 路由 | 角色 | 页面 | 目的 |
|-------|------|------|------|
| /login | 公共 | Login | 登录页 |
| / | 馆员/读者 | Dashboard/Search | 首页仪表盘（馆员）或搜索页（读者） |
| /librarian/dashboard | 馆员 | LibrarianDashboard | 馆员控制台 |
| /librarian/collection | 馆员 | CollectionList | 馆藏列表 |
| /librarian/collection/add | 馆员 | AddBook | ISBN扫描录入馆藏 |
| /librarian/borrow | 馆员 | BorrowPage | 办理借阅/归还 |
| /librarian/renewal-review | 馆员 | RenewalReview | 续借审核 |
| /librarian/damage | 馆员 | DamageManagement | 损坏遗失管理 |
| /librarian/readers | 馆员 | ReaderManagement | 读者管理 |
| /librarian/statistics | 馆员 | Statistics | 统计报表 |
| /reader/search | 读者 | BookSearch | 图书搜索 |
| /reader/book/:id | 读者 | BookDetail | 图书详情+馆藏状态 |
| /reader/my-borrows | 读者 | MyBorrows | 我的借阅 |
| /reader/reservations | 读者 | Reservations | 我的预约 |
| /reader/profile | 读者/馆员 | Profile | 个人中心 |

### 后端 API 路由
| 方法 | 路由 | 权限 | 说明 |
|------|------|------|------|
| POST | /api/auth/login | 公共 | 用户登录 |
| POST | /api/auth/register | 公共 | 读者注册 |
| GET | /api/auth/me | 登录用户 | 获取当前用户信息 |
| GET | /api/books | 登录用户 | 图书列表搜索 |
| GET | /api/books/:id | 登录用户 | 图书详情（含馆藏） |
| GET | /api/books/isbn/:isbn | 馆员 | ISBN查询外部API |
| POST | /api/books | 馆员 | 创建书目 |
| PUT | /api/books/:id | 馆员 | 更新书目 |
| DELETE | /api/books/:id | 馆员 | 删除书目 |
| GET | /api/copies | 馆员 | 馆藏列表 |
| POST | /api/copies | 馆员 | 添加馆藏复本 |
| PUT | /api/copies/:id | 馆员 | 更新馆藏 |
| DELETE | /api/copies/:id | 馆员 | 删除馆藏 |
| GET | /api/borrows | 登录用户 | 借阅记录（读者看自己，馆员看全部） |
| POST | /api/borrows | 馆员 | 办理借出 |
| POST | /api/borrows/:id/return | 馆员 | 办理归还 |
| POST | /api/borrows/:id/renew | 读者 | 申请续借 |
| PUT | /api/borrows/:id/renew-review | 馆员 | 续借审核 |
| GET | /api/reservations | 登录用户 | 预约记录 |
| POST | /api/reservations | 读者 | 创建预约 |
| DELETE | /api/reservations/:id | 读者 | 取消预约 |
| GET | /api/fines | 登录用户 | 欠费记录 |
| POST | /api/fines/:id/pay | 读者 | 缴纳欠费 |
| GET | /api/damages | 馆员 | 损坏遗失记录 |
| POST | /api/damages | 馆员 | 登记损坏/遗失 |
| PUT | /api/damages/:id | 馆员 | 更新赔偿状态 |
| GET | /api/statistics/overview | 馆员 | 概览统计 |
| GET | /api/statistics/borrow-frequency | 馆员 | 借阅频次统计 |
| GET | /api/statistics/hot-books | 馆员 | 热门图书TOP10 |
| GET | /api/statistics/idle-books | 馆员 | 长期闲置书目 |
| GET | /api/statistics/category | 馆员 | 分类借阅统计 |
| GET | /api/statistics/procurement | 馆员 | 采购建议 |
| GET | /api/readers | 馆员 | 读者列表 |
| PUT | /api/readers/:id | 馆员 | 更新读者信息 |

## 4. API 类型定义

```typescript
// 用户类型
interface User {
  id: number;
  username: string;
  name: string;
  role: 'librarian' | 'reader';
  email: string;
  phone?: string;
  createdAt: string;
}

// 书目
interface Book {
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
interface Copy {
  id: number;
  bookId: number;
  barcode: string;
  location: string;
  status: 'available' | 'borrowed' | 'reserved' | 'damaged' | 'lost';
  createdAt: string;
}

// 借阅记录
interface Borrow {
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
interface Reservation {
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
interface Fine {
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
interface DamageRecord {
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

// 统计类型
interface BorrowFrequency {
  date: string;
  count: number;
}

interface HotBook {
  rank: number;
  bookId: number;
  title: string;
  author: string;
  borrowCount: number;
  category: string;
}

interface IdleBook {
  bookId: number;
  title: string;
  author: string;
  lastBorrowDate?: string;
  idleDays: number;
  totalCopies: number;
  category: string;
}

interface CategoryStat {
  category: string;
  borrowCount: number;
  percentage: number;
}
```

## 5. 服务器架构图

```mermaid
graph LR
    subgraph "客户端 (Browser)"
        REACT["React 前端<br/>路由/组件/状态"]
    end
    
    subgraph "Express 服务层"
        MID["中间件层<br/>CORS / JWT / BodyParser"]
        ROUTE["路由层<br/>controllers"]
        SRV["服务层<br/>services"]
        REPO["数据访问层<br/>repositories"]
    end
    
    subgraph "基础设施"
        DB["SQLite 数据库<br/>drizzle schema"]
        EXT["外部图书 API<br/>OpenLibrary"]
    end
    
    REACT -->|HTTP/JSON| MID
    MID --> ROUTE
    ROUTE --> SRV
    SRV --> REPO
    REPO --> DB
    SRV --> EXT
```

## 6. 数据模型

### 6.1 ER 图

```mermaid
erDiagram
    USER {
        int id PK
        string username
        string password_hash
        string name
        string role
        string email
        string phone
        datetime created_at
    }
    
    BOOK {
        int id PK
        string isbn
        string title
        string author
        string publisher
        string publish_date
        int pages
        string category
        text description
        string cover_url
        int borrow_count
        datetime created_at
    }
    
    COPY {
        int id PK
        int book_id FK
        string barcode
        string location
        string status
        datetime created_at
    }
    
    BORROW {
        int id PK
        int copy_id FK
        int reader_id FK
        datetime borrow_date
        datetime due_date
        datetime return_date
        int renew_count
        int max_renew_count
        string status
        boolean renewal_requested
        boolean renewal_approved
        boolean reminder_sent
    }
    
    RESERVATION {
        int id PK
        int book_id FK
        int reader_id FK
        int queue_position
        string status
        datetime created_at
        datetime available_at
        datetime expires_at
    }
    
    FINE {
        int id PK
        int borrow_id FK
        int reader_id FK
        string type
        decimal amount
        boolean paid
        datetime paid_at
        datetime created_at
        text description
    }
    
    DAMAGE_RECORD {
        int id PK
        int copy_id FK
        int reader_id FK
        string type
        string severity
        text description
        decimal compensation_amount
        string status
        datetime reported_at
        datetime resolved_at
    }
    
    NOTIFICATION {
        int id PK
        int user_id FK
        string type
        string title
        text content
        boolean read
        datetime created_at
    }
    
    USER ||--o{ BORROW : "读者借阅"
    USER ||--o{ RESERVATION : "读者预约"
    USER ||--o{ FINE : "读者欠费"
    USER ||--o{ NOTIFICATION : "接收通知"
    BOOK ||--o{ COPY : "包含复本"
    BOOK ||--o{ RESERVATION : "被预约"
    COPY ||--o{ BORROW : "被借出"
    COPY ||--o{ DAMAGE_RECORD : "损坏/遗失"
    BORROW ||--o{ FINE : "产生欠费"
    BORROW }o--|| USER : "关联读者"
    DAMAGE_RECORD }o--|| USER : "关联责任读者"
```

### 6.2 初始化数据 (Seed SQL)

```sql
-- 馆员账号 (密码: admin123)
INSERT INTO users (username, password_hash, name, role, email, phone) VALUES
('admin', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '张馆员', 'librarian', 'admin@library.com', '13800000000');

-- 读者账号 (密码: reader123)
INSERT INTO users (username, password_hash, name, role, email, phone) VALUES
('reader1', '$2a$10$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW', '李小明', 'reader', 'xiaoming@test.com', '13912345678'),
('reader2', '$2a$10$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW', '王小红', 'reader', 'xiaohong@test.com', '13987654321');

-- 示例图书数据
INSERT INTO books (isbn, title, author, publisher, publish_date, pages, category, description, cover_url, borrow_count) VALUES
('9787020002207', '红楼梦', '曹雪芹', '人民文学出版社', '1996-12-01', 1606, '古典文学', '中国古典四大名著之首', 'https://covers.openlibrary.org/b/isbn/9787020002207-M.jpg', 128),
('9787544270878', '百年孤独', '加西亚·马尔克斯', '南海出版公司', '2011-06-01', 360, '外国文学', '魔幻现实主义代表作', 'https://covers.openlibrary.org/b/isbn/9787544270878-M.jpg', 95),
('9787111213826', '算法导论', 'Thomas H. Cormen', '机械工业出版社', '2006-09-01', 1170, '计算机', '算法领域经典教材', 'https://covers.openlibrary.org/b/isbn/9787111213826-M.jpg', 210),
('9787115428028', '深入理解计算机系统', 'Randal E. Bryant', '人民邮电出版社', '2016-11-01', 738, '计算机', 'CSAPP经典', 'https://covers.openlibrary.org/b/isbn/9787115428028-M.jpg', 156),
('9787300170893', '经济学原理', '曼昆', '中国人民大学出版社', '2015-06-01', 586, '经济学', '经济学入门经典', 'https://covers.openlibrary.org/b/isbn/9787300170893-M.jpg', 67),
('9787020070442', '三体', '刘慈欣', '重庆出版社', '2008-01-01', 302, '科幻小说', '中国科幻里程碑', 'https://covers.openlibrary.org/b/isbn/9787020070442-M.jpg', 312),
('9787544253994', '活着', '余华', '南海出版公司', '2012-08-01', 191, '中国文学', '当代文学经典', 'https://covers.openlibrary.org/b/isbn/9787544253994-M.jpg', 189),
('9787108044419', '人类简史', '尤瓦尔·赫拉利', '中信出版社', '2014-11-01', 440, '历史', '从动物到上帝', 'https://covers.openlibrary.org/b/isbn/9787108044419-M.jpg', 245);

-- 馆藏复本
INSERT INTO copies (book_id, barcode, location, status) VALUES
(1, 'LIB-0001-A', 'A区-3层-01架', 'available'),
(1, 'LIB-0001-B', 'A区-3层-01架', 'borrowed'),
(2, 'LIB-0002-A', 'A区-2层-05架', 'available'),
(2, 'LIB-0002-B', 'A区-2层-05架', 'available'),
(3, 'LIB-0003-A', 'C区-1层-02架', 'borrowed'),
(3, 'LIB-0003-B', 'C区-1层-02架', 'available'),
(3, 'LIB-0003-C', 'C区-1层-02架', 'available'),
(4, 'LIB-0004-A', 'C区-1层-03架', 'available'),
(5, 'LIB-0005-A', 'B区-2层-08架', 'available'),
(6, 'LIB-0006-A', 'A区-1层-12架', 'borrowed'),
(6, 'LIB-0006-B', 'A区-1层-12架', 'borrowed'),
(6, 'LIB-0006-C', 'A区-1层-12架', 'reserved'),
(7, 'LIB-0007-A', 'A区-2层-03架', 'available'),
(7, 'LIB-0007-B', 'A区-2层-03架', 'available'),
(8, 'LIB-0008-A', 'D区-2层-01架', 'borrowed'),
(8, 'LIB-0008-B', 'D区-2层-01架', 'available');

-- 示例借阅记录
INSERT INTO borrows (copy_id, reader_id, borrow_date, due_date, return_date, renew_count, max_renew_count, status, renewal_requested, reminder_sent) VALUES
(2, 2, datetime('now', '-20 days'), datetime('now', '+10 days'), NULL, 0, 2, 'borrowing', 0, 0),
(5, 2, datetime('now', '-35 days'), datetime('now', '-5 days'), NULL, 1, 2, 'overdue', 0, 1),
(10, 3, datetime('now', '-15 days'), datetime('now', '+15 days'), NULL, 0, 2, 'borrowing', 1, 0),
(11, 2, datetime('now', '-10 days'), datetime('now', '+20 days'), NULL, 0, 2, 'borrowing', 0, 0),
(15, 3, datetime('now', '-25 days'), datetime('now', '+5 days'), NULL, 0, 2, 'borrowing', 0, 1);

-- 示例预约记录
INSERT INTO reservations (book_id, reader_id, queue_position, status, created_at) VALUES
(6, 2, 1, 'waiting', datetime('now', '-2 days'));

-- 示例欠费记录
INSERT INTO fines (borrow_id, reader_id, type, amount, paid, created_at, description) VALUES
(2, 2, 'overdue', 5.00, 0, datetime('now', '-5 days'), '逾期5天，每日1元');
```
