import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  createUser,
  deleteUser,
  listUsers,
  updateUser,
  type ManagedUser,
} from '../lib/api';
import { PERMISSION_CATALOGUE, formatTimestampDay } from '../lib/labels';
import { useAuth } from '../auth/AuthProvider';
import type { Permission } from '../auth/permissions';
import { useConfirm } from '../lib/confirm-context';
import { usePageTitle } from '../lib/hooks';

export function AdminUsersPage() {
  const { user: me } = useAuth();
  const confirm = useConfirm();
  usePageTitle('Utilisateurs');
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [newEmail, setNewEmail] = useState('');
  const [adding, setAdding] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setUsers(await listUsers());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const onAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!newEmail.trim()) return;
    setAdding(true);
    setError(null);
    try {
      await createUser({ email: newEmail.trim().toLowerCase() });
      setNewEmail('');
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setAdding(false);
    }
  };

  const onPatch = async (id: string, patch: Parameters<typeof updateUser>[1]) => {
    setBusyId(id);
    setError(null);
    try {
      const updated = await updateUser(id, patch);
      setUsers((list) => list.map((u) => (u.id === id ? updated : u)));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const onDelete = async (id: string, email: string) => {
    const ok = await confirm({
      title: `Supprimer l’accès de ${email} ?`,
      message: 'La personne ne pourra plus se connecter. Ses actions passées restent dans l’historique.',
    });
    if (!ok) return;
    setBusyId(id);
    setError(null);
    try {
      await deleteUser(id);
      setUsers((list) => list.filter((u) => u.id !== id));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const togglePerm = (u: ManagedUser, perm: Permission) => {
    const has = u.permissions.includes(perm);
    const next = has
      ? u.permissions.filter((p) => p !== perm)
      : [...u.permissions, perm];
    void onPatch(u.id, { permissions: next });
  };

  return (
    <>
      <div className="page-header">
        <div className="page-header__title">
          <h1>Utilisateurs</h1>
          <p>Gérer les accès et les permissions des utilisateurs Toast.</p>
        </div>
      </div>

      {error && <div className="banner banner--error">{error}</div>}

      <div className="card">
        <div className="card__body">
          <form className="user-add" onSubmit={onAdd}>
            <input
              type="email"
              className="input"
              placeholder="courriel@exemple.com"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              required
            />
            <button type="submit" className="btn btn--primary" disabled={adding}>
              {adding ? 'Ajout…' : 'Ajouter un utilisateur'}
            </button>
          </form>
        </div>

        <div className="table-wrap">
          {loading ? (
            <div className="empty">
              <span className="spinner" />
            </div>
          ) : users.length === 0 ? (
            <div className="empty">
              <h3>Aucun utilisateur</h3>
              <p>Ajoutez un utilisateur ci-dessus.</p>
            </div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Courriel</th>
                  <th>Nom</th>
                  <th>Admin</th>
                  <th>Permissions</th>
                  <th>Dernière connexion</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const isSelf = me?.id === u.id;
                  const busy = busyId === u.id;
                  return (
                    <tr key={u.id}>
                      <td className="table__id">{u.email}</td>
                      <td>{u.displayName ?? '—'}</td>
                      <td>
                        <label className="check">
                          <input
                            type="checkbox"
                            checked={u.isAdmin}
                            disabled={isSelf || busy}
                            onChange={(e) =>
                              void onPatch(u.id, { isAdmin: e.target.checked })
                            }
                          />
                        </label>
                      </td>
                      <td>
                        {u.isAdmin ? (
                          <span className="muted">Toutes (admin)</span>
                        ) : (
                          <div className="perm-grid">
                            {PERMISSION_CATALOGUE.map((group) => (
                              <div key={group.key} className="perm-grid__group">
                                <div className="perm-grid__group-title">{group.label}</div>
                                {group.permissions.map((p) => (
                                  <label key={p.value} className="check">
                                    <input
                                      type="checkbox"
                                      checked={u.permissions.includes(p.value)}
                                      disabled={busy}
                                      onChange={() => togglePerm(u, p.value)}
                                    />
                                    {p.label}
                                  </label>
                                ))}
                              </div>
                            ))}
                          </div>
                        )}
                      </td>
                      <td>{u.lastLoginAt ? formatTimestampDay(u.lastLoginAt) : '—'}</td>
                      <td>
                        <div className="table__actions">
                          <button
                            type="button"
                            className="btn btn--danger btn--sm"
                            disabled={isSelf || busy}
                            onClick={() => void onDelete(u.id, u.email)}
                          >
                            Supprimer
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </>
  );
}
