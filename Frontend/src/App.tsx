import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import Login from '@/auth/Login';
import { AuthContextProvider } from '@/context/AuthContext';
import { ThemeContextProvider } from '@/context/ThemeContext';
import AuthLayout from '@/layouts/AuthLayout';
import MainLayout from '@/layouts/MainLayout';
import { lazy } from 'react';
import Dashboard from '@/pages/dashboard/Dashboard';
import NotFound from '@/pages/NotFound';
import ProtectedAuthRoute from '@/ProtectedRoutes/ProtectedAuthRoute';
import ProtectedRoute from '@/ProtectedRoutes/ProtectedRoute';

// heavier pages are loaded on demand
const Rooms = lazy(() => import('@/pages/rooms/Rooms'));
const ProofTrail = lazy(() => import('@/pages/proof-trail/ProofTrail'));

const router = createBrowserRouter([
  {
    element: <ProtectedAuthRoute />,
    children: [{ element: <AuthLayout />, children: [{ path: '/login', element: <Login /> }] }],
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <MainLayout />,
        children: [
          { index: true, element: <Dashboard /> },
          { path: '/rooms', element: <Rooms /> },
          { path: '/proof-trail', element: <ProofTrail /> },
          { path: '*', element: <NotFound /> },
        ],
      },
    ],
  },
]);

export default function App() {
  return (
    <ThemeContextProvider>
      <AuthContextProvider>
        <RouterProvider router={router} />
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 4000,
            className: '!bg-white !text-slate-800 dark:!bg-slate-800 dark:!text-slate-100 !shadow-lg',
          }}
        />
      </AuthContextProvider>
    </ThemeContextProvider>
  );
}
