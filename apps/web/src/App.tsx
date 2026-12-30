import {
  RouterProvider,
  createBrowserRouter,
} from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { AssetsListPage } from './pages/AssetsListPage';
import { AssetFormPage } from './pages/AssetFormPage';
import { TasksPage } from './pages/TasksPage';
import { SoftwareListPage } from './pages/SoftwareListPage';
import { SoftwareFormPage } from './pages/SoftwareFormPage';
import { DashboardPage } from './pages/DashboardPage';
import { AdminAssetTypesPage } from './pages/AdminAssetTypesPage';
import { AdminAssetTypeDetailPage } from './pages/AdminAssetTypeDetailPage';
import { AdminTeamsPage } from './pages/AdminTeamsPage';
import { AdminTeamDetailPage } from './pages/AdminTeamDetailPage';
import { AdminUsersPage } from './pages/AdminUsersPage';
import { RequireAdmin, RequirePermission, RequireTaskAccess, RequireTeamManager } from './auth/RouteGuards';
import { AuthGate } from './auth/AuthGate';
import { AuthProvider } from './auth/AuthProvider';
import { AssetTypesProvider } from './lib/asset-types-context';
import { TeamsProvider } from './lib/teams-context';
import { AssigneesProvider } from './lib/assignees-context';
import { ToastProvider } from './lib/toast-context';
import { ConfirmProvider } from './lib/confirm-context';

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
