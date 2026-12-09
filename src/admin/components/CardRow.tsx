import type { Card } from '../../shared/schema';
import { strings } from '../../shared/strings';
import { displayStatus, formatOslo } from '../status';

const t = strings.admin;

type Props = {
  card: Card;
  categoryName: string;
  canDelete: boolean;
  busy: boolean;
  onPublish: () => void;
  onUnpublish: () => void;
  onDelete: () => void;
};

export function CardRow({ card, categoryName, canDelete, busy, onPublish, onUnpublish, onDelete }: Props) {
  const status = displayStatus(card);
  const live = card.status === 'published';
  return (
    <tr>
      <td class="col-headline">
        <a href={`/admin/kort/${card.id}`}>{card.headline}</a>
      </td>
      <td>{categoryName}</td>
      <td>
        <span class={`badge badge-${status}`}>{t.status[status]}</span>
      </td>
      <td class="nowrap">{formatOslo(card.status === 'draft' ? null : card.published_at)}</td>
      <td class="col-author nowrap">{card.author ?? '–'}</td>
      <td class="actions">
        <a class="btn btn-sm" href={`/admin/kort/${card.id}`}>{t.edit}</a>
        {live ? (
          <button type="button" class="btn btn-sm" disabled={busy} onClick={onUnpublish}>{t.unpublish}</button>
        ) : (
          <button type="button" class="btn btn-sm btn-primary" disabled={busy} onClick={onPublish}>{t.publish}</button>
        )}
        {canDelete && (
          <button type="button" class="btn btn-sm btn-danger-ghost" disabled={busy} onClick={onDelete}>{t.delete}</button>
        )}
      </td>
    </tr>
  );
}
