import { countWords, SUMMARY_WORDS, type Category } from '@kort-nyhet/shared/schema';
import { strings } from '@kort-nyhet/shared/strings';
import { LIMITS, type FieldErrors, type FieldName, type FormValues } from '../editor/form';
import { ImageField } from './ImageField';

const t = strings.admin.editor;

type Props = {
  values: FormValues;
  errors: FieldErrors;
  categories: Category[];
  set: (name: FieldName, value: string) => void;
};

type TextProps = Props & { name: FieldName; label: string; hint?: string; multiline?: boolean; optional?: boolean; url?: boolean };

function TextField({ values, errors, set, name, label, hint, multiline, optional, url }: TextProps) {
  const max = LIMITS[name as keyof typeof LIMITS];
  const value = values[name];
  const err = errors[name];
  const id = `f-${name}`;
  const words = name === 'summary' ? countWords(value) : -1;
  const fewWords = words > 0 && words < SUMMARY_WORDS.min && !err;
  const describedBy =
    [hint && `${id}-hint`, err && `${id}-err`, fewWords && `${id}-warn`].filter(Boolean).join(' ') || undefined;
  const common = {
    id,
    name,
    value,
    'aria-invalid': err ? true : undefined,
    'aria-describedby': describedBy,
    onInput: (e: Event) => set(name, (e.currentTarget as HTMLInputElement).value),
  };
  return (
    <div class={`ffield${err ? ' has-error' : ''}`}>
      <div class="ffield-head">
        <label for={id}>
          {label} {optional && <span class="muted">({t.optional})</span>}
        </label>
        {max && <span class={`counter${value.length > max ? ' over' : ''}`}>{value.length}/{max}</span>}
        {words >= 0 && (
          <span class={`counter${words > SUMMARY_WORDS.max ? ' over' : fewWords ? ' warn' : ''}`} aria-live="polite">
            {t.words(words)} / {SUMMARY_WORDS.max}
          </span>
        )}
      </div>
      {multiline ? <textarea rows={6} {...common} /> : url ? <input type="url" inputMode="url" {...common} /> : <input type="text" {...common} />}
      {hint && <p id={`${id}-hint`} class="hint">{hint}</p>}
      {err && <p id={`${id}-err`} class="ferror">{t.err[err]}</p>}
      {fewWords && <p id={`${id}-warn`} class="fwarn">{t.fewWords}</p>}
    </div>
  );
}

/** All card fields; counters for limited text, errors from the shared zod schema. */
export function CardFormFields(props: Props) {
  const { values, errors, categories, set } = props;
  const catErr = errors.category_id;
  return (
    <div class="form-fields">
      <div class={`ffield${catErr ? ' has-error' : ''}`}>
        <label for="f-category_id">{t.category}</label>
        <select
          id="f-category_id"
          value={values.category_id}
          aria-invalid={catErr ? true : undefined}
          onChange={(e) => set('category_id', e.currentTarget.value)}
        >
          <option value="">{t.chooseCategory}</option>
          {categories.map((c) => (
            <option key={c.id} value={String(c.id)}>{c.name}</option>
          ))}
        </select>
        {catErr && <p class="ferror">{t.err[catErr]}</p>}
      </div>
      <TextField {...props} name="headline" label={t.headline} />
      <TextField {...props} name="summary" label={t.summary} hint={t.summaryHint} multiline />
      <ImageField imageKey={values.image_key} onChange={(k) => set('image_key', k)} />
      {values.image_key && <TextField {...props} name="image_alt" label={t.imageAlt} hint={t.imageAltHint} />}
      <TextField {...props} name="source_name" label={t.sourceName} hint={t.sourceNameHint} />
      <TextField {...props} name="source_url" label={t.sourceUrl} url />
      <TextField {...props} name="teaser" label={t.teaser} hint={t.teaserHint} optional />
      <TextField {...props} name="author" label={t.author} optional />
    </div>
  );
}
