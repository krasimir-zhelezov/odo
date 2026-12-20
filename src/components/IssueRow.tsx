import { router } from 'expo-router';
import React from 'react';
import { Row } from '@/components/ui';
import { t as tr } from '@/lib/i18n';
import { issueStatus, urgencyLabel } from '@/lib/issues';
import { useTheme } from '@/lib/theme';
import type { Issue } from '@/lib/types';

/** One problem or upgrade in a list; colored by urgency while open. */
export function IssueRow({ issue: i }: { issue: Issue }) {
  const t = useTheme();
  const closed = !!i.closedAt;
  const look = closed
    ? { icon: 'checkmark-circle' as const, color: t.gray }
    : i.kind === 'upgrade'
      ? { icon: 'sparkles' as const, color: t.purple }
      : i.urgency === 'stop'
        ? { icon: 'warning' as const, color: t.red }
        : i.urgency === 'watch'
          ? { icon: 'eye' as const, color: t.teal }
          : { icon: 'alert-circle' as const, color: t.orange };
  return (
    <Row
      icon={look.icon}
      iconColor={look.color}
      title={i.title}
      subtitle={`${closed ? issueStatus(i) : urgencyLabel(i)} · ${tr(i.category)}`}
      valueColor={look.color}
      onPress={() => router.push({ pathname: '/issue', params: { id: i.id } })}
    />
  );
}
