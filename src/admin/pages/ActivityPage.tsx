import { useEffect, useMemo, useState } from 'preact/hooks';
import type { AuditEntry } from '../../shared/admin-schema';
import { strings } from '../../shared/strings';
import { api } from '../api';
import { AdminOnly } from '../components/AdminOnly';
import { describeAction } from '../manage';
import { useSession } from '../session';
import { formatOslo } from '../status';

const t = strings.admin;
const ta = t.activity;

/** /admin/aktivitet: the last 200 audit rows with Oslo time, who, what, and a link to the card. */
function Activity() {
  const { categories } = useSession();
  const [items, setItems] = useState<AuditEntry[] | null>(null);
  const catName = useMemo(() => {
    const m = new Map(categories.map((c) => [c.id, c.name]));
    return (id: number) => m.get(id);
  }, [categories]);

  useEffect(() => {
    api<{ items: AuditEntry[] }>('/audit').then((r) => setItems(r.items)).catch(() => setItems([]));
  }, []);

  return (
    <section>
      <div class="page-head">
        <h1>{ta.title}</h1>
      </div>
      <p class="page-hint">{ta.hint}</p>
      <div class="table-wrap">
        <table class="cards manage">
          <thead>
            <tr>
              <th>{ta.time}</th>
              <th>{ta.who}</th>
              <th>{ta.action}</th>
              <th>{ta.card}</th>
            </tr>
          </thead>
          <tbody>
            {(items ?? []).map((a) => {
              const { label, detail } = describeAction(a.action, catName);
              return (
                <tr key={a.id}>
                  <td class="nowrap">{formatOslo(a.at)}</td>
                  <td class="nowrap">{a.email}</td>
                  <td>
                    {label}
                    {detail && <span class="muted"> {detail}</span>}
                  </td>
                  <td class="col-headline">
                    {a.card_id &&
                      (a.headline ? (
                        <a href={`/admin/kort/${a.card_id}`}>{a.headline}</a>
                      ) : (
                        <span class="muted">{ta.deletedCard}</span>
                      ))}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!items && <p class="empty">{t.loading}</p>}
        {items?.length === 0 && <p class="empty">{ta.empty}</p>}
      </div>
    </section>
  );
}

export const ActivityPage = () => (
  <AdminOnly>
    <Activity />
  </AdminOnly>
);
