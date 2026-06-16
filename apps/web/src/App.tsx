import {
  Navigate,
  RouterProvider,
  createBrowserRouter,
} from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { AssetsListPage } from './pages/AssetsListPage';
import { AssetFormPage } from './pages/AssetFormPage';

const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    children: [
      { index: true, element: <Navigate to="/assets" replace /> },
      { path: 'assets', element: <AssetsListPage /> },
      { path: 'assets/new', element: <AssetFormPage /> },
      { path: 'assets/:id/edit', element: <AssetFormPage /> },
    ],
  },
]);

export function App() {
  return <RouterProvider router={router} />;
}
