import { useEffect, useMemo, useState } from 'preact/hooks';
import { useLocation, useRoute } from 'preact-iso';
import type { Card } from '../../shared/schema';
import { strings } from '../../shared/strings';
import { api } from '../api';
import { CardFormFields } from '../components/CardFormFields';
import { CardPreview } from '../components/CardPreview';
import { emptyForm, fromCard, previewCard, sameValues, validate, type FieldErrors, type FieldName, type FormValues } from '../editor/form';
import { osloLocalToUtc, utcToOsloLocal } from '../editor/oslo';
import { useUnsavedGuard } from '../editor/useUnsavedGuard';
import { useSession } from '../session';
import { displayStatus, formatOslo } from '../status';
import { showToast } from '../toast';

const t = strings.admin;
const e = t.editor;

/** /admin/kort/ny and /admin/kort/:id: card form, save/publish/schedule, live preview. */
export function CardEditorPage() {
  const { categories } = useSession();
  const { params } = useRoute();
  const { route } = useLocation();
  const id = params.id && params.id !== 'ny' ? params.id : null;
  const firstActive = categories.find((c) => c.is_active)?.id;

  const [card, setCard] = useState<Card | null>(null);
  const [loading, setLoading] = useState(!!id);
  const [values, setValues] = useState<FormValues>(() => emptyForm(firstActive));
  const [baseline, setBaseline] = useState<FormValues>(values);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [scheduleAt, setScheduleAt] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id) return;
    api<Card>(`/cards/${id}`)
      .then((c) => {
        const v = fromCard(c);
        setCard(c);
        setValues(v);
        setBaseline(v);
        if (displayStatus(c) === 'scheduled' && c.published_at) setScheduleAt(utcToOsloLocal(c.published_at));
      })
      .catch(() => route('/admin/kort', true))
      .finally(() => setLoading(false));
  }, [id]);

  const dirty = !sameValues(values, baseline);
  useUnsavedGuard(dirty);

  // Active categories, plus the card's own one if it has since been deactivated.
  const options = useMemo(
    () => categories.filter((c) => c.is_active || String(c.id) === values.category_id),
    [categories, values.category_id],
  );
  const category = categories.find((c) => String(c.id) === values.category_id);

  function set(name: FieldName, value: string) {
    setValues((v) => ({ ...v, [name]: value }));
    if (errors[name]) setErrors((x) => ({ ...x, [name]: undefined }));
  }

  /** Validate, then create or update. Resolves to the saved card, or null if invalid or failed. */
  async function save(): Promise<Card | null> {
    const res = validate(values);
    if (!res.ok) {
      setErrors(res.errors);
      showToast(e.fixErrors, 'error');
      const first = Object.keys(res.errors)[0];
      requestAnimationFrame(() => document.getElementById(`f-${first}`)?.focus());
      return null;
    }
    const saved = card
      ? await api<Card>(`/cards/${card.id}`, { method: 'PUT', body: res.data })
      : await api<Card>('/cards', { method: 'POST', body: res.data });
    setCard(saved);
    setBaseline(values);
    return saved;
  }

  async function run(action: 'save' | 'publish' | 'schedule') {
    let at: string | null = null;
    if (action === 'schedule') {
      at = osloLocalToUtc(scheduleAt);
      if (!at || Date.parse(at) <= Date.now()) return showToast(e.scheduleInPast, 'error');
    }
    setBusy(true);
    try {
      let saved = await save();
      if (!saved) return;
      if (action !== 'save') {
        const body = at ? { published_at: at } : {};
        saved = await api<Card>(`/cards/${saved.id}/publish`, { method: 'POST', body });
        setCard(saved);
      }
      showToast(action === 'save' ? e.saved : action === 'publish' ? t.published : e.scheduled(formatOslo(at)));
      if (!id) route(`/admin/kort/${saved.id}`, true);
    } catch {
      // API errors already showed a toast.
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p class="muted">{t.loading}</p>;

  const status = card ? displayStatus(card) : 'draft';
  const preview = previewCard(values, osloLocalToUtc(scheduleAt) ?? card?.published_at ?? null, card ?? undefined);

  return (
    <section class="editor">
      <div class="editor-main">
        <a class="back" href="/admin/kort">← {e.back}</a>
        <div class="page-head">
          <h1>{card ? e.editTitle : e.newTitle}</h1>
          <span class="editor-status">
            {dirty && <span class="unsaved">{e.unsaved}</span>}
            <span class={`badge badge-${status}`}>{t.status[status]}</span>
            {card && status !== 'draft' && <span class="muted"> {formatOslo(card.published_at)}</span>}
          </span>
        </div>
        <form onSubmit={(ev) => (ev.preventDefault(), run('save'))} noValidate>
          <CardFormFields values={values} errors={errors} categories={options} set={set} />
          <div class="editor-actions">
            <button type="submit" class="btn" disabled={busy}>
              {card && card.status !== 'draft' ? e.saveChanges : e.saveDraft}
            </button>
            <button type="button" class="btn btn-primary" disabled={busy} onClick={() => run('publish')}>
              {e.publishNow}
            </button>
            <div class="schedule">
              <label for="schedule-at">{e.scheduleAt}</label>
              <div class="row">
                <input
                  id="schedule-at"
                  type="datetime-local"
                  value={scheduleAt}
                  min={utcToOsloLocal(Date.now())}
                  onInput={(ev) => setScheduleAt(ev.currentTarget.value)}
                />
                <button type="button" class="btn" disabled={busy || !scheduleAt} onClick={() => run('schedule')}>
                  {e.schedule}
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>
      <CardPreview card={preview} category={category} />
    </section>
  );
}
