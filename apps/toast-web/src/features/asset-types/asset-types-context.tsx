import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { listAssetTypes } from '@/shared/api/api';
import type { AssetType } from '@abritek/toast-shared';

type Status = 'idle' | 'loading' | 'loaded' | 'error';

type AssetTypesContextValue = {
  types: AssetType[];
  byId: Map<string, AssetType>;
  /** Lookup by stable internal key (e.g. "MONITOR") — used to resolve legacy history rows. */
  byKey: Map<string, AssetType>;
  status: Status;
  error: string | null;
  refresh: () => Promise<void>;
};

const AssetTypesContext = createContext<AssetTypesContextValue | null>(null);

export function useAssetTypes(): AssetTypesContextValue {
  const ctx = useContext(AssetTypesContext);
  if (!ctx) throw new Error('useAssetTypes must be used within AssetTypesProvider');
  return ctx;
}

export function AssetTypesProvider({ children }: { children: ReactNode }) {
  const [types, setTypes] = useState<AssetType[]>([]);
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setStatus('loading');
    setError(null);
    try {
      const list = await listAssetTypes();
      list.sort((a, b) => a.order - b.order || a.label.localeCompare(b.label));
      setTypes(list);
      setStatus('loaded');
    } catch (e) {
      setError((e as Error).message);
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const value = useMemo<AssetTypesContextValue>(() => {
    return {
      types,
      byId: new Map(types.map((t) => [t.id, t])),
      byKey: new Map(types.map((t) => [t.key, t])),
      status,
      error,
      refresh,
    };
  }, [types, status, error, refresh]);

  return (
    <AssetTypesContext.Provider value={value}>{children}</AssetTypesContext.Provider>
  );
}
