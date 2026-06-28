import React from 'react';
import { cn } from '@/lib/utils';
import { Check, Clock, X, AlertCircle } from 'lucide-react';

interface StatusBadgeProps {
  status: 'present' | 'late' | 'absent' | 'excused';
  size?: 'sm' | 'md' | 'lg';
}

const statusConfig = {
  present: {
    icon: Check,
    label: 'Present',
    className: 'status-present',
  },
  late: {
    icon: Clock,
    label: 'Late',
    className: 'status-late',
  },
  absent: {
    icon: X,
    label: 'Absent',
    className: 'status-absent',
  },
  excused: {
    icon: AlertCircle,
    label: 'Excused',
    className: 'bg-muted/20 text-muted-foreground border border-muted-foreground/30',
  },
};

const sizeConfig = {
  sm: 'px-2 py-0.5 text-xs',
  md: 'px-3 py-1 text-sm',
  lg: 'px-4 py-2 text-base',
};

const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'md' }) => {
  const config = statusConfig[status];
  const Icon = config.icon;

  return (
    <span className={cn(
      'inline-flex items-center gap-1.5 rounded-full font-medium',
      config.className,
      sizeConfig[size]
    )}>
      <Icon className={cn(
        size === 'sm' ? 'w-3 h-3' : size === 'md' ? 'w-4 h-4' : 'w-5 h-5'
      )} />
      {config.label}
    </span>
  );
};

export default StatusBadge;
