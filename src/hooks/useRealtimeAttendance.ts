import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

type AttendanceStatus = 'present' | 'late' | 'absent' | 'excused';

interface AttendanceRecord {
  id: string;
  session_id: string;
  student_id: string;
  status: AttendanceStatus;
  marked_at: string;
  face_match_confidence: number | null;
  marked_by: string | null;
  notes: string | null;
  profile?: {
    full_name: string | null;
    email: string;
    avatar_url: string | null;
  };
}

export const useRealtimeAttendance = (sessionId?: string) => {
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Fetch initial attendance records
  const fetchAttendance = async () => {
    if (!sessionId) {
      setLoading(false);
      return;
    }

    console.log('Fetching attendance for session:', sessionId);
    
    const { data, error } = await supabase
      .from('attendance_records')
      .select('*')
      .eq('session_id', sessionId)
      .order('marked_at', { ascending: false });

    if (error) {
      console.error('Error fetching attendance:', error);
    } else if (data) {
      // Fetch profiles separately
      const recordsWithProfiles = await Promise.all(
        data.map(async (record) => {
          const { data: profile } = await supabase
            .from('profiles')
            .select('full_name, email, avatar_url')
            .eq('user_id', record.student_id)
            .single();
          
          return {
            ...record,
            status: record.status as AttendanceStatus,
            profile: profile || undefined,
          };
        })
      );
      
      console.log('Fetched attendance records:', recordsWithProfiles);
      setAttendanceRecords(recordsWithProfiles);
    }
    setLoading(false);
  };

  // Fetch all today's attendance (for professors without specific session)
  const fetchTodaysAttendance = async () => {
    console.log("Fetching today's attendance");
    
    const today = new Date().toISOString().split('T')[0];
    
    const { data, error } = await supabase
      .from('attendance_records')
      .select('*')
      .gte('marked_at', `${today}T00:00:00`)
      .order('marked_at', { ascending: false })
      .limit(50);

    if (error) {
      console.error("Error fetching today's attendance:", error);
    } else if (data) {
      // Fetch profiles separately
      const recordsWithProfiles = await Promise.all(
        data.map(async (record) => {
          const { data: profile } = await supabase
            .from('profiles')
            .select('full_name, email, avatar_url')
            .eq('user_id', record.student_id)
            .single();
          
          return {
            ...record,
            status: record.status as AttendanceStatus,
            profile: profile || undefined,
          };
        })
      );
      
      console.log("Fetched today's attendance:", recordsWithProfiles);
      setAttendanceRecords(recordsWithProfiles);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (sessionId) {
      fetchAttendance();
    } else {
      fetchTodaysAttendance();
    }

    // Set up real-time subscription
    console.log('Setting up realtime subscription for attendance_records');
    
    const channel = supabase
      .channel('attendance-changes')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'attendance_records',
        },
        async (payload) => {
          console.log('New attendance record received:', payload);
          
          const newRecord = payload.new as any;
          
          // Fetch the profile for this student
          const { data: profileData } = await supabase
            .from('profiles')
            .select('full_name, email, avatar_url')
            .eq('user_id', newRecord.student_id)
            .single();
          
          const recordWithProfile: AttendanceRecord = {
            ...newRecord,
            status: newRecord.status as AttendanceStatus,
            profile: profileData || undefined,
          };
          
          setAttendanceRecords(prev => [recordWithProfile, ...prev]);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'attendance_records',
        },
        (payload) => {
          console.log('Attendance record updated:', payload);
          const updatedRecord = payload.new as any;
          
          setAttendanceRecords(prev => 
            prev.map(record => 
              record.id === updatedRecord.id 
                ? { ...record, ...updatedRecord, status: updatedRecord.status as AttendanceStatus } 
                : record
            )
          );
        }
      )
      .subscribe((status) => {
        console.log('Realtime subscription status:', status);
      });

    return () => {
      console.log('Cleaning up realtime subscription');
      supabase.removeChannel(channel);
    };
  }, [sessionId]);

  return { attendanceRecords, loading, refetch: sessionId ? fetchAttendance : fetchTodaysAttendance };
};
