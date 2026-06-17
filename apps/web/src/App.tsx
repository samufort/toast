import {
  Navigate,
  RouterProvider,
  createBrowserRouter,
} from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { AssetsListPage } from './pages/AssetsListPage';
import { AssetFormPage } from './pages/AssetFormPage';
import { AdminUsersPage } from './pages/AdminUsersPage';
import { RequireAdmin, RequirePermission } from './auth/RouteGuards';
import { AuthGate } from './auth/AuthGate';
import { AuthProvider } from './auth/AuthProvider';

const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    children: [
      { index: true, element: <Navigate to="/assets" replace /> },
      {
        path: 'assets',
        element: (
          <RequirePermission permission="PHYSICAL_ASSET_READ">
            <AssetsListPage />
          </RequirePermission>
        ),
      },
      {
        path: 'assets/new',
        element: (
          <RequirePermission permission="PHYSICAL_ASSET_MANAGE">
            <AssetFormPage />
          </RequirePermission>
        ),
      },
      {
        path: 'assets/:id/edit',
        element: (
          <RequirePermission permission="PHYSICAL_ASSET_MANAGE">
            <AssetFormPage />
          </RequirePermission>
        ),
      },
      {
        path: 'admin/users',
        element: (
          <RequireAdmin>
            <AdminUsersPage />
          </RequireAdmin>
        ),
      },
    ],
  },
]);

export function App() {
  return (
    <AuthProvider>
      <AuthGate>
        <RouterProvider router={router} />
      </AuthGate>
    </AuthProvider>
  );
}
