import { fmtDate } from './format';
import { t } from './i18n';
import type { Issue } from './types';

/** "Fixed 12 Jan 2027", "Went away …", "Won't fix · …" for a closed item; empty for an open one. */
export function issueStatus(i: Issue) {
  if (!i.closedAt) return '';
  const date = fmtDate(i.closedAt);
  switch (i.resolution) {
    case 'gone':
      return t('Went away {date}', { date });
    case 'dropped':
      return t(i.kind === 'problem' ? 'Won’t fix · {date}' : 'Won’t do · {date}', { date });
    default:
      return t(i.kind === 'problem' ? 'Fixed {date}' : 'Done {date}', { date });
  }
}

/** Short label for how urgent an open problem is. */
export function urgencyLabel(i: Issue) {
  if (i.kind !== 'problem') return t('Upgrade');
  return i.urgency === 'stop' ? t('Don’t drive') : i.urgency === 'watch' ? t('Watch') : t('Fix soon');
}
