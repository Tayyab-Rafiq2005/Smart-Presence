import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import Navbar from '@/components/layout/Navbar';
import GlassCard from '@/components/ui/GlassCard';
import NeonButton from '@/components/ui/NeonButton';
import StatsCard from '@/components/StatsCard';
import { Users, GraduationCap, BookOpen, Shield, UserPlus, BarChart3, Settings } from 'lucide-react';

const AdminDashboard = () => {
  const { user } = useAuth();

  return (
    <div className="min-h-screen">
      <Navbar />
      
      <div className="pt-24 pb-12 px-4">
        <div className="container mx-auto max-w-6xl">
          <div className="mb-8 animate-fade-in">
            <h1 className="text-3xl font-display font-bold mb-2">
              Admin <span className="gradient-text">Control Center</span>
            </h1>
            <p className="text-muted-foreground">Full system management and analytics</p>
          </div>

          <div className="grid md:grid-cols-4 gap-6 mb-8">
            <StatsCard title="Total Users" value="1,247" icon={Users} variant="primary" />
            <StatsCard title="Students" value="1,089" icon={GraduationCap} variant="success" />
            <StatsCard title="Professors" value="142" icon={BookOpen} variant="secondary" />
            <StatsCard title="Admins" value="16" icon={Shield} variant="warning" />
          </div>

          <div className="grid lg:grid-cols-4 gap-6 mb-8">
            <Link to="/courses">
              <GlassCard hover className="cursor-pointer h-full">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-lg bg-primary/20 flex items-center justify-center">
                    <BookOpen className="w-7 h-7 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-display font-semibold text-lg">Courses</h3>
                    <p className="text-sm text-muted-foreground">Manage courses</p>
                  </div>
                </div>
              </GlassCard>
            </Link>

            <GlassCard hover className="cursor-pointer">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-lg bg-secondary/20 flex items-center justify-center">
                  <UserPlus className="w-7 h-7 text-secondary" />
                </div>
                <div>
                  <h3 className="font-display font-semibold text-lg">Add Users</h3>
                  <p className="text-sm text-muted-foreground">Bulk import via CSV</p>
                </div>
              </div>
            </GlassCard>

            <Link to="/reports">
              <GlassCard hover className="cursor-pointer h-full">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-lg bg-accent/20 flex items-center justify-center">
                    <BarChart3 className="w-7 h-7 text-accent" />
                  </div>
                  <div>
                    <h3 className="font-display font-semibold text-lg">Reports</h3>
                    <p className="text-sm text-muted-foreground">Attendance analytics</p>
                  </div>
                </div>
              </GlassCard>
            </Link>

            <GlassCard hover className="cursor-pointer">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-lg bg-warning/20 flex items-center justify-center">
                  <Settings className="w-7 h-7 text-warning" />
                </div>
                <div>
                  <h3 className="font-display font-semibold text-lg">Settings</h3>
                  <p className="text-sm text-muted-foreground">System configuration</p>
                </div>
              </div>
            </GlassCard>
          </div>

          <GlassCard>
            <h2 className="text-xl font-display font-semibold mb-6">Recent Activity</h2>
            <div className="space-y-4">
              {[
                { action: 'New student enrolled', user: 'John Doe', time: '2 min ago' },
                { action: 'Attendance session started', user: 'Prof. Smith', time: '15 min ago' },
                { action: 'Course created', user: 'Admin', time: '1 hour ago' },
                { action: 'Report exported', user: 'Admin', time: '3 hours ago' },
              ].map((activity, i) => (
                <div key={i} className="flex items-center justify-between p-4 rounded-lg bg-muted/20 border border-border/30">
                  <div>
                    <p className="font-medium">{activity.action}</p>
                    <p className="text-sm text-muted-foreground">by {activity.user}</p>
                  </div>
                  <span className="text-sm text-muted-foreground">{activity.time}</span>
                </div>
              ))}
            </div>
          </GlassCard>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
