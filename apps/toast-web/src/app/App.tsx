import {
  RouterProvider,
  createBrowserRouter,
} from 'react-router-dom';
import { AppShell } from './AppShell';
import { AssetsListPage } from '@/features/assets';
import { AssetFormPage } from '@/features/assets';
import { TasksPage } from '@/features/tasks';
import { SoftwareListPage } from '@/features/software';
import { SoftwareFormPage } from '@/features/software';
import { DashboardPage } from '@/features/dashboard';
import { AdminAssetTypesPage } from '@/features/asset-types';
import { AdminAssetTypeDetailPage } from '@/features/asset-types';
import { AdminTeamsPage } from '@/features/teams';
import { AdminUsersPage } from '@/features/users';
import { RequireAdmin, RequirePermission } from '@/features/auth';
import { AuthGate } from '@/features/auth';
import { AuthProvider } from '@/features/auth';
import { AssetTypesProvider } from '@/features/asset-types';
import { TeamsProvider } from '@/features/teams';
import { AssigneesProvider } from '@/features/tasks';
import { ToastProvider } from '@/shared/ui/toast-context';
import { ConfirmProvider } from '@/shared/ui/confirm-context';

const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    children: [
      { index: true, element: <DashboardPage /> },
      {
        path: 'assets',
        element: (
          <RequirePermission permission="PHYSICAL_ASSET_READ">
            <AssetsListPage />
          </RequirePermission>
        ),
      },
      {
        path: 'software',
        element: (
          <RequirePermission permission="SOFTWARE_ASSET_READ">
            <SoftwareListPage />
          </RequirePermission>
        ),
      },
      {
        path: 'software/new',
        element: (
          <RequirePermission permission="SOFTWARE_ASSET_MANAGE">
            <SoftwareFormPage />
          </RequirePermission>
        ),
      },
      {
        path: 'software/:id/edit',
        element: (
          <RequirePermission permission="SOFTWARE_ASSET_READ">
            <SoftwareFormPage />
          </RequirePermission>
        ),
      },
      {
        path: 'tasks',
        element: (
          <RequirePermission permission="TASK_READ_OWN">
            <TasksPage />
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
          <RequirePermission permission="PHYSICAL_ASSET_READ">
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
        path: 'admin/teams',
        element: (
          <RequireAdmin>
            <AdminTeamsPage />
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
          <TeamsProvider>
            <AssigneesProvider>
              <ToastProvider>
                <ConfirmProvider>
                  <RouterProvider router={router} />
                </ConfirmProvider>
              </ToastProvider>
            </AssigneesProvider>
          </TeamsProvider>
        </AssetTypesProvider>
      </AuthGate>
    </AuthProvider>
  );
}
