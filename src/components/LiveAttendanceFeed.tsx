import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import StatusBadge from '@/components/StatusBadge';
import { User, Wifi } from 'lucide-react';

type AttendanceStatus = 'present' | 'late' | 'absent' | 'excused';

interface AttendanceRecord {
  id: string;
  student_id: string;
  status: AttendanceStatus;
  marked_at: string;
  face_match_confidence: number | null;
  profile?: {
    full_name: string | null;
    email: string;
  } | null;
}

const LiveAttendanceFeed: React.FC = () => {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [newRecordId, setNewRecordId] = useState<string | null>(null);

  useEffect(() => {
    // Fetch today's records
    const fetchTodaysRecords = async () => {
      const today = new Date().toISOString().split('T')[0];
      
      const { data, error } = await supabase
        .from('attendance_records')
        .select('*')
        .gte('marked_at', `${today}T00:00:00`)
        .order('marked_at', { ascending: false })
        .limit(20);

      if (!error && data) {
        // Fetch profiles for each record
        const recordsWithProfiles = await Promise.all(
          data.map(async (record) => {
            const { data: profile } = await supabase
              .from('profiles')
              .select('full_name, email')
              .eq('user_id', record.student_id)
              .single();
            
            return { 
              ...record, 
              status: record.status as AttendanceStatus,
              profile 
            };
          })
        );
        
        setRecords(recordsWithProfiles);
      }
    };

    fetchTodaysRecords();

    // Set up real-time subscription
    console.log('Setting up live attendance feed subscription');
    
    const channel = supabase
      .channel('live-attendance-feed')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'attendance_records',
        },
        async (payload) => {
          console.log('🔴 New attendance received:', payload);
          
          const newRecord = payload.new as any;
          
          // Fetch profile for the new record
          const { data: profile } = await supabase
            .from('profiles')
            .select('full_name, email')
            .eq('user_id', newRecord.student_id)
            .single();
          
          const recordWithProfile: AttendanceRecord = { 
            ...newRecord, 
            status: newRecord.status as AttendanceStatus,
            profile 
          };
          
          // Add to the beginning of the list with animation
          setNewRecordId(newRecord.id);
          setRecords(prev => [recordWithProfile, ...prev.slice(0, 19)]);
          
          // Clear the new record highlight after animation
          setTimeout(() => setNewRecordId(null), 2000);
        }
      )
      .subscribe((status) => {
        console.log('Live feed subscription status:', status);
        setIsConnected(status === 'SUBSCRIBED');
      });

    return () => {
      console.log('Cleaning up live feed subscription');
      supabase.removeChannel(channel);
    };
  }, []);

  const formatTime = (dateString: string) => {
    return new Date(dateString).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  return (
    <div className="space-y-4">
      {/* Connection Status */}
      <div className="flex items-center justify-between">
        <h3 className="font-display font-semibold text-lg">Live Feed</h3>
        <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-sm ${
          isConnected ? 'bg-success/20 text-success' : 'bg-warning/20 text-warning'
        }`}>
          <Wifi className="w-4 h-4" />
          <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-success animate-pulse' : 'bg-warning'}`} />
          {isConnected ? 'Connected' : 'Connecting...'}
        </div>
      </div>

      {/* Records List */}
      <div className="space-y-2 max-h-[400px] overflow-y-auto">
        {records.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <User className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>Waiting for students to mark attendance...</p>
          </div>
        ) : (
          records.map((record) => (
            <div
              key={record.id}
              className={`flex items-center justify-between p-4 rounded-lg border transition-all duration-500 ${
                record.id === newRecordId
                  ? 'bg-primary/20 border-primary shadow-glow animate-scale-in'
                  : 'bg-muted/20 border-border/30'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                  record.id === newRecordId ? 'bg-primary/30' : 'bg-primary/20'
                }`}>
                  <span className="font-display font-bold text-primary">
                    {record.profile?.full_name?.[0] || record.profile?.email?.[0]?.toUpperCase() || '?'}
                  </span>
                </div>
                <div>
                  <p className="font-medium">
                    {record.profile?.full_name || record.profile?.email?.split('@')[0] || 'Unknown Student'}
                  </p>
                  <p className="text-sm text-muted-foreground">{formatTime(record.marked_at)}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                {record.face_match_confidence && (
                  <span className="text-xs text-muted-foreground">
                    {Math.round(record.face_match_confidence * 100)}% match
                  </span>
                )}
                <StatusBadge status={record.status} size="sm" />
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default LiveAttendanceFeed;
