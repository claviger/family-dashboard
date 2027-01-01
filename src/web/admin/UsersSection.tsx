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

/** The narrowest the table can show and still fit the edit fields beside the buttons, in px. */
const EDIT_IN_ROW_WIDTH = 800;

/**
 * Everyone, with a form to add someone. A row being edited holds its fields in one cell, since they
 * don't fit the columns, and Save and Cancel in the Status cell, exactly where Edit and Deactivate
 * were: the columns keep the widths they had when Edit was pressed (`columns`). Where the table is
 * too narrow for that, on phones, the fields stack across the whole row with the buttons under them.
 * Everything in the form, the role included, is saved by Save; in the list, the role changes as
 * soon as it's picked.
 * `todoist` is the connections query when Todoist is configured, else null (and the column is hidden).
 */
export function UsersSection({ users, todoist }: { users: AdminUser[]; todoist: ConnectionsState | null }) {
  const qc = useQueryClient();
  const me = useMe();
  const [error, setError] = useState<string | null>(null);
  // Things a change did that the admin should know about, e.g. a Todoist link that a deactivation couldn't disconnect.
  const [warnings, setWarnings] = useState<string[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  /** Each column's width while a row is edited in place, or null when its form is stacked. */
  const [columns, setColumns] = useState<number[] | null>(null);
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

  function startEdit(u: AdminUser, button: HTMLElement) {
    const wrap = button.closest<HTMLElement>('.table-wrap')!;
    setColumns(wrap.clientWidth >= EDIT_IN_ROW_WIDTH ? [...wrap.querySelectorAll('thead th')].map((th) => th.getBoundingClientRect().width) : null);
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

  const headings = ['Name', 'Email', 'Role', 'Last sign-in', ...(todoist ? ['Todoist'] : []), 'Status'];
  const held = editingId === null ? null : columns;
  const editFormId = 'user-edit-form';

  return (
    <section className="admin-section">
      <h2>Users</h2>
      {error && <p className="error" role="alert">{error}</p>}
      {warnings.map((w) => <p key={w} className="error notice" role="alert">{w}</p>)}
      <div className="table-wrap">
        <table className={held ? 'columns-held' : undefined}>
          <thead>
            <tr>{headings.map((h, i) => <th key={h} style={held ? { width: held[i] } : undefined}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const busy = pendingId === u.id;
              if (editingId === u.id) {
                const actions = (
                  <span className="user-actions">
                    <button type="submit" form={editFormId} className="primary" disabled={busy}>Save</button>
                    <button type="button" disabled={busy} onClick={() => setEditingId(null)}>Cancel</button>
                  </span>
                );
                return (
                  <tr key={u.id}>
                    <td colSpan={held ? headings.length - 1 : headings.length}>
                      <form id={editFormId} className={held ? 'user-edit' : 'form-row user-edit-stacked'} aria-label={`Edit ${u.displayName}`} onSubmit={(e) => { e.preventDefault(); saveEdit(u); }}>
                        <label>
                          {!held && 'Display name'}
                          <input
                            aria-label={`Display name for ${u.displayName}`}
                            required
                            maxLength={60}
                            value={draft.displayName}
                            onChange={(e) => setDraft({ ...draft, displayName: e.target.value })}
                          />
                        </label>
                        <label>
                          {!held && 'Email'}
                          <input
                            type="email"
                            required
                            aria-label={`Email for ${u.displayName}`}
                            value={draft.email}
                            onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                          />
                        </label>
                        <label>
                          {!held && 'Color'}
                          <input
                            type="color"
                            aria-label={`Color for ${u.displayName}`}
                            value={draft.color}
                            onChange={(e) => setDraft({ ...draft, color: e.target.value })}
                          />
                        </label>
                        <label>
                          {!held && 'Role'}
                          <RoleSelect name={u.displayName} value={draft.role} disabled={busy} onChange={(role) => setDraft({ ...draft, role })} />
                        </label>
                        {!held && actions}
                      </form>
                    </td>
                    {held && <td>{actions}</td>}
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
                    <span className="user-actions">
                      <button type="button" disabled={busy} onClick={(e) => startEdit(u, e.currentTarget)}>Edit</button>
                      <button type="button" disabled={busy} onClick={() => toggleActive(u)}>
                        {u.active ? 'Deactivate' : 'Reactivate'}
                      </button>
                    </span>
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
