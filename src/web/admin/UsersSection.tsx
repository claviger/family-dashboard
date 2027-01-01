import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import type { AdminUser, CreateUserInput, Role, UpdateUserInput, UpdateUserResponse } from '../../shared/api.js';
import { PANEL_IDS, PANEL_TITLES, type PanelId } from '../../shared/panels.js';
import { api } from '../api.js';
import { Avatar } from '../shell/Avatar.js';
import { useMe } from '../shell/useMe.js';
import { todoistLabel, type ConnectionsState } from './labels.js';

function RoleSelect({ name, value, disabled, onChange }: { name: string; value: Role; disabled: boolean; onChange: (role: Role) => void }) {
  return (
    <select aria-label={`Role for ${name}`} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value as Role)}>
      <option value="member">Member</option>
      <option value="admin">Admin</option>
    </select>
  );
}

/**
 * Everyone, with a form to add someone. A row being edited is one cell across the table, holding a
 * form that wraps to what shows: its fields don't fit the columns, and a password manager can add
 * an element to the row, which would push every cell after it over a column. Everything in the form,
 * the role included, is saved by Save; in the list, the role changes as soon as it's picked.
 * `todoist` is the connections query when Todoist is configured, else null (and the column is hidden).
 */
export function UsersSection({ users, todoist }: { users: AdminUser[]; todoist: ConnectionsState | null }) {
  const qc = useQueryClient();
  const me = useMe();
  const [error, setError] = useState<string | null>(null);
  // Things a change did that the admin should know about, e.g. a Todoist link that a deactivation couldn't disconnect.
  const [warnings, setWarnings] = useState<string[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState<{ displayName: string; email: string; color: string; role: Role }>({ displayName: '', email: '', color: '#000000', role: 'member' });
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ['admin', 'users'] }), qc.invalidateQueries({ queryKey: ['me'] })]);

  const create = useMutation({
    mutationFn: (input: CreateUserInput) => api('/api/admin/users', { method: 'POST', body: input }),
    onSuccess: refresh,
    onError: (e: Error) => setError(e.message),
  });
  const update = useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: UpdateUserInput }) =>
      api<UpdateUserResponse | undefined>(`/api/admin/users/${id}`, { method: 'PATCH', body: patch }),
    onMutate: () => setWarnings([]),
    onSuccess: (res) => {
      setWarnings(res?.warnings ?? []);
      return refresh();
    },
    onError: (e: Error) => setError(e.message),
  });
  const pendingId = update.isPending ? update.variables.id : null;

  function startEdit(u: AdminUser) {
    setError(null);
    setDraft({ displayName: u.displayName, email: u.email, color: u.color, role: u.role });
    setEditingId(u.id);
  }

  function saveEdit(u: AdminUser) {
    const patch: UpdateUserInput = {};
    if (draft.displayName !== u.displayName) patch.displayName = draft.displayName;
    // Compared the way the server stores it: only a real change unbinds the Google account.
    const emailChanged = draft.email.trim().toLowerCase() !== u.email;
    if (emailChanged) patch.email = draft.email;
    if (draft.color.toLowerCase() !== u.color.toLowerCase()) patch.color = draft.color;
    if (draft.role !== u.role) patch.role = draft.role;
    if (Object.keys(patch).length === 0) {
      setEditingId(null);
      return;
    }
    if (emailChanged) {
      const question =
        u.id === me.data?.user.id
          ? "Change your email? You'll stay signed in here, but your other sessions will end, and next time you'll need to sign in with the Google account for the new address."
          : `Change ${u.displayName}'s email? They'll be signed out, and they'll need to sign in with the Google account for the new address.`;
      if (!window.confirm(question)) return;
    }
    setError(null);
    update.mutate({ id: u.id, patch }, { onSuccess: () => setEditingId(null) });
  }

  function toggleActive(u: AdminUser) {
    if (u.active && !window.confirm(`Deactivate ${u.displayName}? They'll be signed out.`)) return;
    setError(null);
    update.mutate({ id: u.id, patch: { active: !u.active } });
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    create.mutate(
      {
        email: String(form.get('email')),
        displayName: String(form.get('displayName')),
        color: String(form.get('color')),
        role: String(form.get('role')) as Role,
        panels: PANEL_IDS.filter((p) => form.get(`panel-${p}`) === 'on') as PanelId[],
      },
      { onSuccess: () => formEl.reset() },
    );
  }

  return (
    <section className="admin-section">
      <h2>Users</h2>
      {error && <p className="error" role="alert">{error}</p>}
      {warnings.map((w) => <p key={w} className="error notice" role="alert">{w}</p>)}
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Name</th><th>Email</th><th>Role</th><th>Last sign-in</th>{todoist && <th>Todoist</th>}<th>Status</th></tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const busy = pendingId === u.id;
              if (editingId === u.id) {
                return (
                  <tr key={u.id}>
                    <td colSpan={todoist ? 6 : 5}>
                      <form className="form-row user-edit" aria-label={`Edit ${u.displayName}`} onSubmit={(e) => { e.preventDefault(); saveEdit(u); }}>
                        <label>
                          Display name
                          <input
                            aria-label={`Display name for ${u.displayName}`}
                            required
                            maxLength={60}
                            value={draft.displayName}
                            onChange={(e) => setDraft({ ...draft, displayName: e.target.value })}
                          />
                        </label>
                        <label>
                          Email
                          <input
                            type="email"
                            required
                            aria-label={`Email for ${u.displayName}`}
                            value={draft.email}
                            onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                          />
                        </label>
                        <label>
                          Color
                          <input
                            type="color"
                            aria-label={`Color for ${u.displayName}`}
                            value={draft.color}
                            onChange={(e) => setDraft({ ...draft, color: e.target.value })}
                          />
                        </label>
                        <label>
                          Role
                          <RoleSelect name={u.displayName} value={draft.role} disabled={busy} onChange={(role) => setDraft({ ...draft, role })} />
                        </label>
                        <span className="user-edit-actions">
                          <button type="submit" className="primary" disabled={busy}>Save</button>
                          <button type="button" disabled={busy} onClick={() => setEditingId(null)}>Cancel</button>
                        </span>
                      </form>
                    </td>
                  </tr>
                );
              }
              return (
                <tr key={u.id}>
                  <td><span className="user-name"><Avatar person={u} />{u.displayName}</span></td>
                  <td>{u.email}</td>
                  <td>
                    <RoleSelect name={u.displayName} value={u.role} disabled={busy} onChange={(role) => { setError(null); update.mutate({ id: u.id, patch: { role } }); }} />
                  </td>
                  <td>{u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : 'Never'}</td>
                  {todoist && <td>{todoistLabel(todoist, u.id, Date.now())}</td>}
                  <td>
                    <button type="button" disabled={busy} onClick={() => startEdit(u)}>Edit</button>{' '}
                    <button type="button" disabled={busy} onClick={() => toggleActive(u)}>
                      {u.active ? 'Deactivate' : 'Reactivate'}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <form className="form-row" onSubmit={onSubmit}>
        <label>Email<input name="email" type="email" required placeholder="name@example.com" /></label>
        <label>Display name<input name="displayName" required maxLength={60} /></label>
        <label>Color<input name="color" type="color" defaultValue="#1D9E75" /></label>
        <label>
          Role
          <select name="role" defaultValue="member">
            <option value="member">Member</option>
            <option value="admin">Admin</option>
          </select>
        </label>
        <fieldset className="panel-picks">
          <legend>Initial panels</legend>
          {PANEL_IDS.map((p) => (
            <label key={p} className="inline-check">
              <input type="checkbox" name={`panel-${p}`} aria-label={`Initial access: ${PANEL_TITLES[p]}`} />
              {PANEL_TITLES[p]}
            </label>
          ))}
        </fieldset>
        <button type="submit" className="primary" disabled={create.isPending}>Add user</button>
      </form>
    </section>
  );
}
