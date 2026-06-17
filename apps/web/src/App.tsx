import {
  Navigate,
  RouterProvider,
  createBrowserRouter,
} from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { AssetsListPage } from './pages/AssetsListPage';
import { AssetFormPage } from './pages/AssetFormPage';
import { AdminAssetTypesPage } from './pages/AdminAssetTypesPage';
import { AdminAssetTypeDetailPage } from './pages/AdminAssetTypeDetailPage';
import { AdminUsersPage } from './pages/AdminUsersPage';
import { RequireAdmin, RequirePermission } from './auth/RouteGuards';
import { AuthGate } from './auth/AuthGate';
import { AuthProvider } from './auth/AuthProvider';
import { AssetTypesProvider } from './lib/asset-types-context';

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
      {
        path: 'admin/asset-types',
        element: (
          <RequirePermission permission="ASSET_TYPE_MANAGE">
            <AdminAssetTypesPage />
          </RequirePermission>
        ),
      },
      {
        path: 'admin/asset-types/:id',
        element: (
          <RequirePermission permission="ASSET_TYPE_MANAGE">
            <AdminAssetTypeDetailPage />
          </RequirePermission>
        ),
      },
    ],
  },
]);

export function App() {
  return (
    <AuthProvider>
      <AuthGate>
        <AssetTypesProvider>
          <RouterProvider router={router} />
        </AssetTypesProvider>
      </AuthGate>
    </AuthProvider>
  );
}
