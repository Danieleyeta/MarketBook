// ============================================================
// MarketBook — Status Badge Component
// ============================================================

import { Clock, Check, Edit3, AlertTriangle } from 'lucide-react';
import type { LedgerEntry } from '../../types';
import './StatusBadge.css';

interface StatusBadgeProps {
  status: LedgerEntry['status'];
  size?: 'sm' | 'md';
}

const STATUS_CONFIG = {
  pending: {
    label: 'Pending',
    icon: Clock,
    className: 'status-badge--pending',
  },
  confirmed: {
    label: 'Confirmed',
    icon: Check,
    className: 'status-badge--confirmed',
  },
  corrected: {
    label: 'Corrected',
    icon: Edit3,
    className: 'status-badge--corrected',
  },
  rejected: {
    label: 'Rejected',
    icon: AlertTriangle,
    className: 'status-badge--rejected',
  },
} as const;

export default function StatusBadge({ status, size = 'sm' }: StatusBadgeProps) {
  const config = STATUS_CONFIG[status];
  const Icon = config.icon;
  const iconSize = size === 'sm' ? 12 : 14;

  return (
    <span className={`status-badge ${config.className} status-badge--${size}`}>
      <Icon size={iconSize} />
      <span>{config.label}</span>
    </span>
  );
}
