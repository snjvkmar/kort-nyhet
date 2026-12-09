import { useState } from 'preact/hooks';
import { strings } from '@kort-nyhet/shared/strings';
import { loadPrefs, savePrefs, type Prefs } from '../prefs';

type Option<T> = { value: T; label: string };

function Choice<T extends string>(props: {
  name: string;
  legend: string;
  value: T;
  options: Option<T>[];
  onChange: (v: T) => void;
}) {
  return (
    <fieldset class="segmented">
      <legend>{props.legend}</legend>
      <div class="segmented-row">
        {props.options.map((o) => (
          <label key={o.value} class="segment">
            <input
              type="radio"
              name={props.name}
              value={o.value}
              checked={props.value === o.value}
              onChange={() => props.onChange(o.value)}
            />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function MorePage() {
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs);
  const update = (p: Partial<Prefs>) => {
    const next = { ...prefs, ...p };
    setPrefs(next);
    savePrefs(next);
  };

  return (
    <main class="page more">
      <h1 class="page-title">{strings.moreTitle}</h1>
      <section class="panel">
        <Choice
          name="theme"
          legend={strings.themeLabel}
          value={prefs.theme}
          onChange={(theme) => update({ theme })}
          options={[
            { value: 'system', label: strings.themeSystem },
            { value: 'light', label: strings.themeLight },
            { value: 'dark', label: strings.themeDark },
          ]}
        />
        <Choice
          name="text"
          legend={strings.textSizeLabel}
          value={prefs.text}
          onChange={(text) => update({ text })}
          options={[
            { value: 'normal', label: strings.textNormal },
            { value: 'large', label: strings.textLarge },
          ]}
        />
      </section>
      <section class="panel">
        <h2>{strings.aboutTitle}</h2>
        <p>{strings.aboutBody}</p>
      </section>
      <section class="panel">
        <h2>{strings.installTitle}</h2>
        <ol>
          {strings.installSteps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>
      <p class="wordmark more-mark">{strings.appName}</p>
    </main>
  );
}
