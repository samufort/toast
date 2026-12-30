import { createBrowserRouter, RouterProvider } from 'react-router-dom';

import {
  AdminAssetTypeDetailPage,
  AdminAssetTypesPage,
  AssetTypesProvider,
} from '@/features/asset-types';
import { AssetFormPage, AssetsListPage } from '@/features/assets';
import { AuthGate, AuthProvider, RequireAdmin, RequirePermission } from '@/features/auth';
import { DashboardPage } from '@/features/dashboard';
import { SoftwareFormPage, SoftwareListPage } from '@/features/software';
import { AssigneesProvider, RequireTaskAccess, TasksPage } from '@/features/tasks';
import {
  AdminTeamDetailPage,
  AdminTeamsPage,
  RequireTeamManager,
  TeamsProvider,
} from '@/features/teams';
import { AdminUsersPage } from '@/features/users';
import { ConfirmProvider } from '@/shared/ui/confirm-context';
import { ToastProvider } from '@/shared/ui/toast-context';

import { AppShell } from './AppShell';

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
          <RequireTaskAccess>
            <TasksPage />
          </RequireTaskAccess>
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
          <RequireTeamManager>
            <AdminTeamsPage />
          </RequireTeamManager>
        ),
      },
      {
        path: 'admin/teams/:id',
        element: (
          <RequireTeamManager>
            <AdminTeamDetailPage />
          </RequireTeamManager>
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
