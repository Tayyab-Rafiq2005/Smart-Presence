import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import Navbar from '@/components/layout/Navbar';
import GlassCard from '@/components/ui/GlassCard';
import StatsCard from '@/components/StatsCard';
import StatusBadge from '@/components/StatusBadge';
import LiveAttendanceFeed from '@/components/LiveAttendanceFeed';
import { Users, CheckCircle, Clock, X, BookOpen, Loader2, Radio } from 'lucide-react';

interface AttendanceStats {
  present: number;
  late: number;
  absent: number;
  total: number;
}

const ProfessorDashboard = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState<AttendanceStats>({ present: 0, late: 0, absent: 0, total: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      const today = new Date().toISOString().split('T')[0];
      
      // Fetch today's attendance records
      const { data, error } = await supabase
        .from('attendance_records')
        .select('status')
        .gte('marked_at', `${today}T00:00:00`);

      if (!error && data) {
        const presentCount = data.filter(r => r.status === 'present').length;
        const lateCount = data.filter(r => r.status === 'late').length;
        const absentCount = data.filter(r => r.status === 'absent').length;

        setStats({
          present: presentCount,
          late: lateCount,
          absent: absentCount,
          total: data.length,
        });
      }
      
      setLoading(false);
    };

    fetchStats();

    // Set up real-time updates for stats
    const channel = supabase
      .channel('professor-stats')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'attendance_records',
        },
        (payload) => {
          const newRecord = payload.new as { status: string };
          setStats(prev => ({
            ...prev,
            total: prev.total + 1,
            [newRecord.status]: (prev[newRecord.status as keyof AttendanceStats] || 0) + 1,
          }));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-secondary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <Navbar />
      
      <div className="pt-24 pb-12 px-4">
        <div className="container mx-auto max-w-6xl">
          <div className="mb-8 animate-fade-in">
            <h1 className="text-3xl font-display font-bold mb-2">
              Professor <span className="neon-text-secondary">Dashboard</span>
            </h1>
            <p className="text-muted-foreground">Real-time attendance monitoring</p>
          </div>

          {/* Live Indicator */}
          <div className="flex items-center gap-2 mb-6">
            <div className="flex items-center gap-2 px-4 py-2 rounded-full glass-card">
              <Radio className="w-4 h-4 text-destructive animate-pulse" />
              <span className="text-sm font-medium">Live Monitoring Active</span>
            </div>
          </div>

          {/* Stats - Now updates in real-time */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6 mb-8">
            <StatsCard 
              title="Total Today" 
              value={stats.total} 
              icon={Users} 
              variant="primary" 
            />
            <StatsCard 
              title="Present" 
              value={stats.present} 
              icon={CheckCircle} 
              variant="success" 
            />
            <StatsCard 
              title="Late" 
              value={stats.late} 
              icon={Clock} 
              variant="warning" 
            />
            <StatsCard 
              title="Absent" 
              value={stats.absent} 
              icon={X} 
              variant="destructive" 
            />
          </div>

          <div className="grid lg:grid-cols-2 gap-8">
            {/* Live Attendance Feed */}
            <GlassCard className="lg:col-span-1">
              <LiveAttendanceFeed />
            </GlassCard>

            {/* Courses Overview */}
            <GlassCard>
              <h2 className="text-xl font-display font-semibold mb-6">Your Courses</h2>
              <div className="space-y-4">
                {[
                  { code: 'CS301', name: 'Data Structures', students: 45, attending: stats.present },
                  { code: 'CS401', name: 'Algorithms', students: 38, attending: Math.floor(stats.present * 0.8) },
                  { code: 'CS201', name: 'OOP Concepts', students: 52, attending: Math.floor(stats.present * 0.6) },
                ].map((course, i) => (
                  <div key={i} className="p-4 rounded-lg bg-muted/20 border border-border/30 hover:border-secondary/50 transition-colors cursor-pointer group">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-lg bg-secondary/20 flex items-center justify-center group-hover:bg-secondary/30 transition-colors">
                        <BookOpen className="w-6 h-6 text-secondary" />
                      </div>
                      <div className="flex-1">
                        <p className="font-display font-semibold">{course.code}</p>
                        <p className="text-sm text-muted-foreground">{course.name}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-2xl font-display font-bold text-secondary">
                          {course.attending}/{course.students}
                        </p>
                        <p className="text-xs text-muted-foreground">attending</p>
                      </div>
                    </div>
                    
                    {/* Progress bar */}
                    <div className="mt-3 h-2 bg-muted/30 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-gradient-to-r from-secondary to-primary transition-all duration-500"
                        style={{ width: `${(course.attending / course.students) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </GlassCard>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfessorDashboard;
