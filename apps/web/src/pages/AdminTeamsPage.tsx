import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { createTeam } from '../lib/api';
import { OWNER_TYPE_LABEL } from '../lib/labels';
import { useAuth } from '../auth/AuthProvider';
import { teamPeople, useManagedTeams, useTeams } from '../lib/teams-context';
import { useToast } from '../lib/toast-context';
import { usePageTitle } from '../lib/hooks';

export function AdminTeamsPage() {
  const { user } = useAuth();
  const { teams: allTeams, status, error: teamsError, refresh } = useTeams();
  const { teams } = useManagedTeams();
  usePageTitle('Équipes');
  const navigate = useNavigate();
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [adding, setAdding] = useState(false);

  const onAdd = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    if (allTeams.some((t) => t.name.toLowerCase() === trimmed.toLowerCase())) {
      setError(`Une équipe nommée « ${trimmed} » existe déjà.`);
      return;
    }
    setAdding(true);
    setError(null);
    try {
      const team = await createTeam({ name: trimmed });
      toast.success(`Équipe ${team.name} créée.`);
      await refresh();
      navigate(`/admin/teams/${team.id}`);
    } catch (e) {
      setError((e as Error).message);
      setAdding(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div className="page-header__title">
          <h1>Équipes</h1>
          <p>
            Les équipes à qui appartiennent les actifs et leurs tâches. Cliquez sur une
            équipe pour modifier {user?.isAdmin ? 'ses paramètres' : 'ses membres'}.
          </p>
        </div>
      </div>

      {(error || teamsError) && (
        <div className="banner banner--error">{error ?? teamsError}</div>
      )}

      <div className="card">
        {user?.isAdmin && (
          <div className="card__body">
            <form className="user-add" onSubmit={onAdd}>
              <input
                type="text"
                className="input"
                placeholder="Nom de l’équipe"
                aria-label="Nom de la nouvelle équipe"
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
        )}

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
            <table className="table table--clickable">
              <thead>
                <tr>
                  <th>Nom</th>
                  <th>Gestionnaire</th>
                  <th>Membres</th>
                  <th>Gestion des tâches</th>
                  <th>Calendrier</th>
                  <th>Propriétaire par défaut</th>
                </tr>
              </thead>
              <tbody>
                {teams.map((team) => (
                  <tr key={team.id} onClick={() => navigate(`/admin/teams/${team.id}`)}>
                    <td>
                      <strong>{team.name}</strong>
                    </td>
                    <td>{team.manager ? team.manager.displayName ?? team.manager.email : '—'}</td>
                    <td>{teamPeople(team).size}</td>
                    <td>{team.memberSelfAssign ? 'Tous les membres' : 'Selon les permissions'}</td>
                    <td>{team.showAssetInCalendar ? 'Actif et tâche' : 'Tâche seulement'}</td>
                    <td>{team.defaultOwnerType ? OWNER_TYPE_LABEL[team.defaultOwnerType] : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </>
  );
}
