import { useEffect, useState } from 'preact/hooks';
import { EditorInput } from '@kort-nyhet/shared/admin-schema';
import { strings } from '@kort-nyhet/shared/strings';
import { api } from '../api';
import { AdminOnly } from '../components/AdminOnly';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useSession } from '../session';
import { formatOslo } from '../status';
import { showToast } from '../toast';

const t = strings.admin;
const te = t.editors;

type Role = 'editor' | 'admin';
type Editor = { email: string; role: Role; created_at: string };

const RoleOptions = () => (
  <>
    <option value="editor">{t.roleEditor}</option>
    <option value="admin">{t.roleAdmin}</option>
  </>
);

/** /redaktorer: add by email with a role, change role, remove. Your own row is locked (the API refuses too). */
function Editors() {
  const { me } = useSession();
  const [items, setItems] = useState<Editor[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('editor');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [toRemove, setToRemove] = useState<Editor | null>(null);
  const isMe = (e: Editor) => e.email.toLowerCase() === me.email.toLowerCase();

  const load = () => api<{ items: Editor[] }>('/editors').then((r) => setItems(r.items)).catch(() => setItems([]));
  useEffect(() => {
    load();
  }, []);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    try {
      await fn();
    } catch {
      // Toast already shown.
    } finally {
      setBusy(false);
    }
  }

  const add = (e: Event) => {
    e.preventDefault();
    const parsed = EditorInput.safeParse({ email, role });
    if (!parsed.success) return setEmailError(te.invalidEmail);
    setEmailError(null);
    run(async () => {
      await api('/editors', { method: 'POST', body: parsed.data });
      setEmail('');
      setRole('editor');
      showToast(te.addedToast);
      await load();
    });
  };

  const changeRole = (ed: Editor, next: Role) =>
    run(async () => {
      await api(`/editors/${encodeURIComponent(ed.email)}`, { method: 'PUT', body: { role: next } });
      setItems((list) => list!.map((x) => (x.email === ed.email ? { ...x, role: next } : x)));
      showToast(te.roleChanged);
    });

  const remove = (ed: Editor) =>
    run(async () => {
      await api(`/editors/${encodeURIComponent(ed.email)}`, { method: 'DELETE' });
      setItems((list) => list!.filter((x) => x.email !== ed.email));
      showToast(te.removed);
    });

  return (
    <section>
      <div class="page-head">
        <h1>{te.title}</h1>
      </div>
      <p class="page-hint">{te.hint}</p>
      <form class="add-form" onSubmit={add} noValidate>
        <label class={emailError ? 'field field-grow has-error' : 'field field-grow'}>
          {te.email}
          <input
            type="email"
            value={email}
            autocomplete="off"
            aria-invalid={emailError ? true : undefined}
            aria-describedby={emailError ? 'email-err' : undefined}
            onInput={(e) => setEmail(e.currentTarget.value)}
          />
          {emailError && <span id="email-err" class="ferror">{emailError}</span>}
        </label>
        <label class="field">
          {te.role}
          <select value={role} onChange={(e) => setRole(e.currentTarget.value as Role)}>
            <RoleOptions />
          </select>
        </label>
        <button type="submit" class="btn btn-primary" disabled={busy || !email.trim()}>{te.add}</button>
      </form>
      <div class="table-wrap">
        <table class="cards manage">
          <thead>
            <tr>
              <th>{te.email}</th>
              <th>{te.role}</th>
              <th class="col-author">{te.added}</th>
              <th class="actions"><span class="sr-only">{t.colActions}</span></th>
            </tr>
          </thead>
          <tbody>
            {(items ?? []).map((ed) => (
              <tr key={ed.email}>
                <td>
                  {ed.email}
                  {isMe(ed) && <span class="badge badge-you">{te.you}</span>}
                </td>
                <td>
                  <select
                    value={ed.role}
                    disabled={busy || isMe(ed)}
                    aria-label={`${te.role}: ${ed.email}`}
                    onChange={(e) => changeRole(ed, e.currentTarget.value as Role)}
                  >
                    <RoleOptions />
                  </select>
                </td>
                <td class="col-author nowrap">{formatOslo(ed.created_at)}</td>
                <td class="actions">
                  {!isMe(ed) && (
                    <button type="button" class="btn btn-sm btn-danger-ghost" disabled={busy} onClick={() => setToRemove(ed)}>
                      {te.remove}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!items && <p class="empty">{t.loading}</p>}
      </div>
      {toRemove && (
        <ConfirmDialog
          title={te.confirmTitle}
          body={te.confirmBody(toRemove.email)}
          confirmLabel={te.remove}
          onConfirm={() => remove(toRemove)}
          onClose={() => setToRemove(null)}
        />
      )}
    </section>
  );
}

export const EditorsPage = () => (
  <AdminOnly>
    <Editors />
  </AdminOnly>
);
