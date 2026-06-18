import { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';
import Login from '@/pages/Login';
import BookSearch from '@/pages/reader/BookSearch';
import BookDetail from '@/pages/reader/BookDetail';
import MyBorrows from '@/pages/reader/MyBorrows';
import Reservations from '@/pages/reader/Reservations';
import Profile from '@/pages/reader/Profile';
import Dashboard from '@/pages/librarian/Dashboard';
import CollectionList from '@/pages/librarian/CollectionList';
import AddBook from '@/pages/librarian/AddBook';
import BorrowPage from '@/pages/librarian/BorrowPage';
import RenewalReview from '@/pages/librarian/RenewalReview';
import DamageManagement from '@/pages/librarian/DamageManagement';
import ReaderManagement from '@/pages/librarian/ReaderManagement';
import Statistics from '@/pages/librarian/Statistics';

export default function App() {
  const { init } = useAuthStore();

  useEffect(() => {
    init();
  }, [init]);

  return (
    <Router>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Login />} />

        <Route
          path="/librarian"
          element={
            <ProtectedRoute requiredRole="librarian">
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/librarian/dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="books" element={<CollectionList />} />
          <Route path="books/new" element={<AddBook />} />
          <Route
            path="books/:id"
            element={
              <div className="space-y-4">
                <h1 className="text-2xl font-bold text-library-ink-green font-song">
                  图书详情
                </h1>
              </div>
            }
          />
          <Route path="borrow" element={<BorrowPage />} />
          <Route path="renewals" element={<RenewalReview />} />
          <Route path="damages" element={<DamageManagement />} />
          <Route path="readers" element={<ReaderManagement />} />
          <Route
            path="readers/:id"
            element={
              <div className="space-y-4">
                <h1 className="text-2xl font-bold text-library-ink-green font-song">
                  读者详情
                </h1>
              </div>
            }
          />
          <Route path="reports" element={<Statistics />} />
          <Route path="profile" element={<Profile />} />
          <Route
            path="settings"
            element={
              <div className="space-y-4">
                <h1 className="text-2xl font-bold text-library-ink-green font-song">
                  账号设置
                </h1>
              </div>
            }
          />
        </Route>

        <Route
          path="/reader"
          element={
            <ProtectedRoute requiredRole="reader">
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/reader/search" replace />} />
          <Route path="search" element={<BookSearch />} />
          <Route path="books/:id" element={<BookDetail />} />
          <Route path="borrows" element={<MyBorrows />} />
          <Route path="reservations" element={<Reservations />} />
          <Route path="profile" element={<Profile />} />
          <Route
            path="settings"
            element={
              <div className="space-y-4">
                <h1 className="text-2xl font-bold text-library-ink-green font-song">
                  账号设置
                </h1>
              </div>
            }
          />
        </Route>

        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route
          path="*"
          element={
            <div className="min-h-screen flex items-center justify-center bg-library-ivory">
              <div className="text-center space-y-4">
                <div className="text-8xl font-bold text-library-ink-green/20 font-song">
                  404
                </div>
                <h2 className="text-2xl font-bold text-library-ink-green font-song">
                  页面未找到
                </h2>
                <p className="text-library-slate-light">
                  抱歉，您访问的页面不存在
                </p>
              </div>
            </div>
          }
        />
      </Routes>
    </Router>
  );
}
