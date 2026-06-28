import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import Navbar from '@/components/layout/Navbar';
import NeonButton from '@/components/ui/NeonButton';
import NeonInput from '@/components/ui/NeonInput';
import GlassCard from '@/components/ui/GlassCard';
import RoleCard from '@/components/RoleCard';
import { Mail, Lock, User, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';

const Signup = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<'student' | 'professor' | 'admin'>('student');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { signUp } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    if (!email || !password || !fullName) {
      setError('Please fill in all fields');
      setLoading(false);
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      setLoading(false);
      return;
    }

    const { error } = await signUp(email, password, role, fullName);
    
    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }

    toast.success('Account created successfully!');
    
    if (role === 'student') {
      navigate('/enroll');
    } else {
      navigate(role === 'admin' ? '/admin' : '/professor');
    }
  };

  return (
    <div className="min-h-screen">
      <Navbar />
      
      <div className="pt-24 pb-12 px-4">
        <div className="container mx-auto max-w-lg">
          <GlassCard className="animate-fade-in">
            <div className="text-center mb-8">
              <h1 className="text-3xl font-display font-bold neon-text mb-2">Create Account</h1>
              <p className="text-muted-foreground">Join Smart Presence today</p>
            </div>

            {error && (
              <div className="mb-6 p-4 rounded-lg bg-destructive/10 border border-destructive/30 flex items-center gap-3">
                <AlertCircle className="w-5 h-5 text-destructive" />
                <p className="text-destructive text-sm">{error}</p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              <NeonInput
                label="Full Name"
                type="text"
                placeholder="John Doe"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                icon={<User className="w-5 h-5" />}
              />

              <NeonInput
                label="Email"
                type="email"
                placeholder="you@university.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                icon={<Mail className="w-5 h-5" />}
              />

              <NeonInput
                label="Password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                icon={<Lock className="w-5 h-5" />}
              />

              <div className="space-y-3">
                <label className="block text-sm font-medium text-foreground/80">Select Role</label>
                <div className="space-y-3">
                  <RoleCard role="student" selected={role === 'student'} onClick={() => setRole('student')} />
                  <RoleCard role="professor" selected={role === 'professor'} onClick={() => setRole('professor')} />
                  <RoleCard role="admin" selected={role === 'admin'} onClick={() => setRole('admin')} />
                </div>
              </div>

              <NeonButton type="submit" variant="primary" size="lg" className="w-full" loading={loading}>
                Create Account
              </NeonButton>
            </form>

            <p className="mt-6 text-center text-muted-foreground">
              Already have an account?{' '}
              <Link to="/login" className="text-primary hover:underline">Sign in</Link>
            </p>
          </GlassCard>
        </div>
      </div>
    </div>
  );
};

export default Signup;
