import { useEffect, useState, type FormEvent } from 'react';
import { createTeam, deleteTeam, updateTeam } from '@/shared/api/api';
import { useTeams } from './teams-context';
import type { Team } from '@abritek/toast-shared';
import { useConfirm } from '@/shared/ui/confirm-context';
import { usePageTitle } from '@/shared/hooks';

export function AdminTeamsPage() {
  const { teams, status, error: teamsError, refresh } = useTeams();
  usePageTitle('Équipes');
  const [error, setError] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [adding, setAdding] = useState(false);

  const onAdd = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    if (teams.some((t) => t.name.toLowerCase() === trimmed.toLowerCase())) {
      setError(`Une équipe nommée « ${trimmed} » existe déjà.`);
      return;
    }
    setAdding(true);
    setError(null);
    try {
      await createTeam({ name: trimmed });
      setNewName('');
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setAdding(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div className="page-header__title">
          <h1>Équipes</h1>
          <p>
            Gérer les équipes responsables des tâches sur les actifs. Une équipe
            référencée par un modèle ou une tâche active ne peut pas être supprimée.
          </p>
        </div>
      </div>

      {(error || teamsError) && (
        <div className="banner banner--error">{error ?? teamsError}</div>
      )}

      <div className="card">
        <div className="card__body">
          <form className="user-add" onSubmit={onAdd}>
            <input
              type="text"
              className="input"
              placeholder="Nom de l’équipe"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              maxLength={64}
              required
            />
            <button type="submit" className="btn btn--primary" disabled={adding}>
              {adding ? 'Ajout…' : 'Ajouter une équipe'}
            </button>
          </form>
        </div>

        <div className="table-wrap">
          {status === 'loading' && teams.length === 0 ? (
            <div className="empty">
              <span className="spinner" />
            </div>
          ) : teams.length === 0 ? (
            <div className="empty">
              <h3>Aucune équipe</h3>
              <p>Créez une première équipe via le formulaire ci-dessus.</p>
            </div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Nom</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {teams.map((team) => (
                  <TeamRow
                    key={team.id}
                    team={team}
                    onSaved={refresh}
                    onDeleted={refresh}
                    onError={setError}
                  />
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </>
  );
}

function TeamRow({
  team,
  onSaved,
  onDeleted,
  onError,
}: {
  team: Team;
  onSaved: () => Promise<void>;
  onDeleted: () => Promise<void>;
  onError: (msg: string) => void;
}) {
  const confirm = useConfirm();
  const [name, setName] = useState(team.name);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setName(team.name);
  }, [team]);

  const dirty = name !== team.name;

  const onSave = async () => {
    setBusy(true);
    try {
      await updateTeam(team.id, { name: name.trim() });
      await onSaved();
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const onDelete = async () => {
    const ok = await confirm({
      title: `Supprimer l’équipe « ${team.name} » ?`,
      message: 'Refusé si des modèles ou des tâches y font encore référence.',
    });
    if (!ok) return;
    setBusy(true);
    try {
      await deleteTeam(team.id);
      await onDeleted();
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <tr>
      <td>
        <input
          className="input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={64}
        />
      </td>
      <td>
        <div className="table__actions">
          <button
            type="button"
            className="btn btn--primary btn--sm"
            disabled={busy || !dirty}
            onClick={() => void onSave()}
          >
            Enregistrer
          </button>
          <button
            type="button"
            className="btn btn--danger btn--sm"
            disabled={busy}
            onClick={() => void onDelete()}
          >
            Supprimer
          </button>
        </div>
      </td>
    </tr>
  );
}

