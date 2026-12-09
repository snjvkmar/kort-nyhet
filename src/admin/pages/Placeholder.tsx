import { strings } from '../../shared/strings';

/** Pages built in later prompts (card editor, categories, editors, activity). */
export function Placeholder() {
  return <p class="muted">{strings.admin.comingSoon}</p>;
}
