import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import NeonButton from '@/components/ui/NeonButton';
import { LogOut, User, Scan, BookOpen, BarChart3, Clock } from 'lucide-react';

const Navbar: React.FC = () => {
  const { user, role, signOut } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 glass-card border-b border-border/30 rounded-none">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          <Link to="/" className="flex items-center gap-3 group">
            <div className="relative w-10 h-10 flex items-center justify-center">
              <div className="absolute inset-0 bg-primary/20 rounded-lg blur-md group-hover:blur-lg transition-all duration-300" />
              <Scan className="w-6 h-6 text-primary relative z-10" />
            </div>
            <span className="text-xl font-display font-bold neon-text">
              Smart Presence
            </span>
          </Link>

          <div className="flex items-center gap-4">
            {user ? (
              <>
                <Link 
                  to={role === 'admin' ? '/admin' : role === 'professor' ? '/professor' : '/student'}
                  className="flex items-center gap-2 text-foreground/80 hover:text-primary transition-colors"
                >
                  <User className="w-5 h-5" />
                  <span className="font-body hidden sm:inline">Dashboard</span>
                </Link>
                {role === 'admin' && (
                  <Link 
                    to="/courses"
                    className="flex items-center gap-2 text-foreground/80 hover:text-primary transition-colors"
                  >
                    <BookOpen className="w-5 h-5" />
                    <span className="font-body hidden sm:inline">Courses</span>
                  </Link>
                )}
                {role === 'professor' && (
                  <Link 
                    to="/my-courses"
                    className="flex items-center gap-2 text-foreground/80 hover:text-secondary transition-colors"
                  >
                    <BookOpen className="w-5 h-5" />
                    <span className="font-body hidden sm:inline">My Courses</span>
                  </Link>
                )}
                {(role === 'admin' || role === 'professor') && (
                  <>
                    <Link
                      to="/sessions"
                      className="flex items-center gap-2 text-foreground/80 hover:text-primary transition-colors"
                    >
                      <Clock className="w-5 h-5" />
                      <span className="font-body hidden sm:inline">Sessions</span>
                    </Link>
                    <Link 
                      to="/reports"
                      className="flex items-center gap-2 text-foreground/80 hover:text-primary transition-colors"
                    >
                      <BarChart3 className="w-5 h-5" />
                      <span className="font-body hidden sm:inline">Reports</span>
                    </Link>
                  </>
                )}
                <NeonButton
                  variant="outline"
                  size="sm"
                  onClick={handleSignOut}
                >
                  <LogOut className="w-4 h-4" />
                  <span className="hidden sm:inline">Logout</span>
                </NeonButton>
              </>
            ) : (
              <div className="flex items-center gap-3">
                <Link to="/login">
                  <NeonButton variant="ghost" size="sm">
                    Login
                  </NeonButton>
                </Link>
                <Link to="/signup">
                  <NeonButton variant="primary" size="sm">
                    Sign Up
                  </NeonButton>
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
