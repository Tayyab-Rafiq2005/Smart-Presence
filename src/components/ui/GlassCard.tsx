import React from 'react';
import { cn } from '@/lib/utils';

interface GlassCardProps {
  children: React.ReactNode;
  className?: string;
  hover?: boolean;
  glow?: boolean;
  style?: React.CSSProperties;
}

const GlassCard: React.FC<GlassCardProps> = ({
  children,
  className,
  hover = false,
  style,
  glow = false,
}) => {
  return (
    <div
      className={cn(
        hover ? 'glass-card-hover' : 'glass-card',
        glow && 'animate-glow',
        'p-6',
        className
      )}
      style={style}
    >
      {children}
    </div>
  );
};

export default GlassCard;
