import React from 'react';
import { cn } from '@/lib/utils';
import { GraduationCap, BookOpen, Shield } from 'lucide-react';

interface RoleCardProps {
  role: 'student' | 'professor' | 'admin';
  selected: boolean;
  onClick: () => void;
}

const roleConfig = {
  student: {
    icon: GraduationCap,
    title: 'Student',
    description: 'Enroll your face and mark attendance via face scan',
    color: 'primary',
  },
  professor: {
    icon: BookOpen,
    title: 'Professor',
    description: 'View live attendance and manage your courses',
    color: 'secondary',
  },
  admin: {
    icon: Shield,
    title: 'Admin',
    description: 'Full system access, user management, and reports',
    color: 'accent',
  },
};

const RoleCard: React.FC<RoleCardProps> = ({ role, selected, onClick }) => {
  const config = roleConfig[role];
  const Icon = config.icon;

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'role-card w-full text-left group',
        selected && 'selected'
      )}
    >
      <div className="flex items-start gap-4">
        <div className={cn(
          'p-3 rounded-lg transition-all duration-300',
          selected 
            ? 'bg-primary/20 shadow-glow' 
            : 'bg-muted group-hover:bg-primary/10'
        )}>
          <Icon className={cn(
            'w-6 h-6 transition-colors duration-300',
            selected ? 'text-primary' : 'text-muted-foreground group-hover:text-primary'
          )} />
        </div>
        <div>
          <h3 className={cn(
            'font-display font-semibold text-lg transition-colors duration-300',
            selected ? 'text-primary' : 'text-foreground group-hover:text-primary'
          )}>
            {config.title}
          </h3>
          <p className="text-sm text-muted-foreground mt-1">
            {config.description}
          </p>
        </div>
      </div>
    </button>
  );
};

export default RoleCard;
