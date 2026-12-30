import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import type { OwnerType, Team } from '@abritek/toast-shared';

import { useAuth } from '@/features/auth';
import { useAssignees } from '@/features/tasks';
import { deleteTeam, updateTeam } from '@/shared/api/api';
import { usePageTitle } from '@/shared/hooks';
import { OWNER_TYPE_OPTIONS } from '@/shared/labels';
import { Combobox } from '@/shared/ui/Combobox';
import { useConfirm } from '@/shared/ui/confirm-context';
import { Field } from '@/shared/ui/Field';
import { useToast } from '@/shared/ui/toast-context';

import { useManagedTeams, useTeams } from './teams-context';

export function AdminTeamDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { teams, pending } = useManagedTeams();
  const team = teams.find((t) => t.id === id);
  usePageTitle(team?.name ?? 'Équipe');

  if (!team && pending) {
    return (
      <div className="empty">
        <span className="spinner" />
      </div>
    );
  }

  if (!team) {
    return (
      <>
        <div className="page-header">
          <div className="page-header__title">
            <h1>Équipe introuvable</h1>
            <p>Cette équipe n’existe pas, ou vous n’en êtes pas le gestionnaire.</p>
          </div>
        </div>
        <Link to="/admin/teams" className="btn btn--secondary">
          ← Retour à la liste
        </Link>
      </>
    );
  }

  return (
    <>
      <div className="page-header">
        <div className="page-header__title">
          <h1>{team.name}</h1>
          <p>
            <Link to="/admin/teams">← Toutes les équipes</Link>
          </p>
        </div>
      </div>
      {user?.isAdmin ? (
        <TeamSettingsForm key={team.id} team={team} />
      ) : (
        <TeamMembersForm key={team.id} team={team} />
      )}
    </>
  );
}

function TeamSettingsForm({ team }: { team: Team }) {
  const { refresh } = useTeams();
  const { options: userOptions } = useAssignees();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const toast = useToast();
  const [name, setName] = useState(team.name);
  const [managerId, setManagerId] = useState(team.managerId ?? '');
  const [memberIds, setMemberIds] = useState(team.memberIds);
  const [memberSelfAssign, setMemberSelfAssign] = useState(team.memberSelfAssign);
  const [showAssetInCalendar, setShowAssetInCalendar] = useState(team.showAssetInCalendar);
  const [defaultOwnerType, setDefaultOwnerType] = useState<OwnerType | ''>(
    team.defaultOwnerType ?? '',
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const updated = await updateTeam(team.id, {
        name: name.trim(),
        managerId: managerId || null,
        memberIds,
        memberSelfAssign,
        showAssetInCalendar,
        defaultOwnerType: defaultOwnerType || null,
      });
      toast.success(`Équipe ${updated.name} enregistrée.`);
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const onDelete = async () => {
    const ok = await confirm({
      title: `Supprimer l’équipe « ${team.name} » ?`,
      message: 'Refusé si des actifs, des tâches ou des modèles de tâches y font encore référence.',
    });
    if (!ok) return;
    setBusy(true);
    setError(null);
    try {
      await deleteTeam(team.id);
      toast.success(`Équipe ${team.name} supprimée.`);
      void navigate('/admin/teams');
      await refresh();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={onSubmit}>
      {error && <div className="banner banner--error">{error}</div>}
      <div className="card">
        <div className="card__body">
          <section className="form-section">
            <div className="form-section__title">Équipe</div>
            <div className="field-row">
              <Field label="Nom" required>
                <input
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={64}
                  required
                />
              </Field>
              <Field
                label="Gestionnaire"
                hint="Membre d’office. Gère les tâches et les membres de l’équipe, et reçoit les courriels de « Suivi rapide »."
              >
                <Combobox<string>
                  value={managerId}
                  onChange={setManagerId}
                  options={userOptions}
                  placeholder="Aucun gestionnaire"
                  emptyText="Aucun utilisateur"
                />
              </Field>
            </div>
            <MembersField
              memberIds={memberIds}
              managerId={managerId || null}
              onChange={setMemberIds}
            />
          </section>

          <section className="form-section">
            <div className="form-section__title">Tâches</div>
            <SettingCheckbox
              label="Autoriser la gestion des tâches pour tout le monde"
              hint="Les membres voient les tâches de l’équipe, s’assignent celles qui sont libres et les effectuent sans attendre une assignation. Décoché : selon les permissions de chacun."
              checked={memberSelfAssign}
              onChange={setMemberSelfAssign}
            />
            <SettingCheckbox
              label="Mettre le nom de l’actif dans le calendrier"
              hint="Le libellé de l’actif (ou son identifiant s’il n’en a pas) précède le nom de la tâche."
              checked={showAssetInCalendar}
              onChange={setShowAssetInCalendar}
            />
          </section>

          <section className="form-section">
            <div className="form-section__title">Actifs</div>
            <div className="field-row">
              <Field
                label="Type de propriétaire par défaut"
                hint="Présélectionné à la création d’un actif physique de l’équipe."
              >
                <Combobox<OwnerType>
                  value={defaultOwnerType}
                  onChange={setDefaultOwnerType}
                  options={OWNER_TYPE_OPTIONS}
                  placeholder="Aucun"
                />
              </Field>
            </div>
          </section>

          <div className="form-actions">
            <button
              type="button"
              className="btn btn--danger"
              disabled={busy}
              onClick={() => void onDelete()}
            >
              Supprimer l’équipe
            </button>
            <div className="form-actions__right">
              <button type="submit" className="btn btn--primary" disabled={busy}>
                {busy ? 'Enregistrement…' : 'Enregistrer'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}

/** What a manager may change on their own team; the other settings are for admins. */
function TeamMembersForm({ team }: { team: Team }) {
  const { refresh } = useTeams();
  const toast = useToast();
  const [memberIds, setMemberIds] = useState(team.memberIds);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await updateTeam(team.id, { memberIds });
      toast.success(`Membres de l’équipe ${team.name} enregistrés.`);
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={onSubmit}>
      {error && <div className="banner banner--error">{error}</div>}
      <div className="card">
        <div className="card__body">
          <section className="form-section">
            <MembersField
              memberIds={memberIds}
              managerId={team.managerId}
              onChange={setMemberIds}
              hint="Pour ajouter une personne qui n’est pas dans la liste, un administrateur doit d’abord lui donner accès à Toast."
            />
          </section>
          <div className="form-actions">
            <div className="form-actions__right">
              <button type="submit" className="btn btn--primary" disabled={busy}>
                {busy ? 'Enregistrement…' : 'Enregistrer'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}

function MembersField({
  memberIds,
  managerId,
  onChange,
  hint,
}: {
  memberIds: string[];
  /** Listed first without a remove button: the manager is a member by default. */
  managerId: string | null;
  onChange: (memberIds: string[]) => void;
  hint?: string;
}) {
  const { options, byId, refresh } = useAssignees();

  // The cached list may predate a user admitted during this session.
  useEffect(() => {
    void refresh();
  }, [refresh]);

  const nameOf = (id: string) => {
    const u = byId.get(id);
    return u ? (u.displayName ?? u.email) : '…';
  };
  const others = memberIds
    .filter((id) => id !== managerId)
    .map((id) => ({ id, name: nameOf(id) }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <>
      <Field label="Membres" hint={hint}>
        <Combobox<string>
          value=""
          onChange={(v) => v && onChange([...memberIds, v])}
          options={options.filter((o) => o.value !== managerId && !memberIds.includes(o.value))}
          placeholder="Ajouter un membre…"
          emptyText="Aucun autre utilisateur"
        />
      </Field>
      {(managerId || others.length > 0) && (
        <ul className="member-list" aria-label="Membres de l’équipe">
          {managerId && (
            <li className="member-list__manager">{nameOf(managerId)} (gestionnaire)</li>
          )}
          {others.map((m) => (
            <li key={m.id}>
              {m.name}
              <button
                type="button"
                aria-label={`Retirer ${m.name}`}
                onClick={() => onChange(memberIds.filter((id) => id !== m.id))}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function SettingCheckbox({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="check check--setting">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        {label}
        <span className="field__hint">{hint}</span>
      </span>
    </label>
  );
}
