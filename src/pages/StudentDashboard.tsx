import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import Navbar from '@/components/layout/Navbar';
import GlassCard from '@/components/ui/GlassCard';
import NeonButton from '@/components/ui/NeonButton';
import StatsCard from '@/components/StatsCard';
import StatusBadge from '@/components/StatusBadge';
import FaceCamera from '@/components/FaceCamera';
import { Scan, Calendar, CheckCircle, Clock, X, Loader2, ShieldCheck, ShieldX, BookOpen, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import confetti from 'canvas-confetti';
import { compareFaces, isValidFaceData } from '@/lib/faceComparison';

type AttendanceStatus = 'present' | 'late' | 'absent' | 'excused';

interface AttendanceRecord {
  id: string;
  status: AttendanceStatus;
  marked_at: string;
  session_id: string;
}

interface Course {
  id: string;
  name: string;
  code: string;
  description: string | null;
}

interface Enrollment {
  id: string;
  course_id: string;
  courses: Course;
}

const StudentDashboard = () => {
  const { user, hasFaceEnrolled } = useAuth();
  const [showCamera, setShowCamera] = useState(false);
  const [todayStatus, setTodayStatus] = useState<AttendanceStatus | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [attendanceHistory, setAttendanceHistory] = useState<AttendanceRecord[]>([]);
  const [stats, setStats] = useState({ present: 0, late: 0, absent: 0 });
  const [loading, setLoading] = useState(true);
  const [verificationStatus, setVerificationStatus] = useState<'idle' | 'verifying' | 'success' | 'failed'>('idle');
  const [verificationMessage, setVerificationMessage] = useState('');
  const [availableCourses, setAvailableCourses] = useState<Course[]>([]);
  const [enrolledCourses, setEnrolledCourses] = useState<Enrollment[]>([]);
  const [enrolling, setEnrolling] = useState<string | null>(null);

  // Fetch attendance history and courses
  useEffect(() => {
    const fetchData = async () => {
      if (!user) return;

      // Fetch attendance records
      const { data: attendanceData, error: attendanceError } = await supabase
        .from('attendance_records')
        .select('*')
        .eq('student_id', user.id)
        .order('marked_at', { ascending: false })
        .limit(10);

      if (attendanceError) {
        console.error('Error fetching attendance:', attendanceError);
      } else if (attendanceData) {
        const typedRecords: AttendanceRecord[] = attendanceData.map(record => ({
          ...record,
          status: record.status as AttendanceStatus,
        }));
        
        setAttendanceHistory(typedRecords);
        
        // Calculate stats
        const presentCount = typedRecords.filter(r => r.status === 'present').length;
        const lateCount = typedRecords.filter(r => r.status === 'late').length;
        const absentCount = typedRecords.filter(r => r.status === 'absent').length;
        
        setStats({ present: presentCount, late: lateCount, absent: absentCount });

        // Check if already marked today
        const today = new Date().toISOString().split('T')[0];
        const todayRecord = typedRecords.find(r => r.marked_at.startsWith(today));
        if (todayRecord) {
          setTodayStatus(todayRecord.status);
        }
      }

      // Fetch enrolled courses
      const { data: enrollments, error: enrollError } = await supabase
        .from('course_enrollments')
        .select('id, course_id, courses:course_id(id, name, code, description)')
        .eq('student_id', user.id);

      if (!enrollError && enrollments) {
        setEnrolledCourses(enrollments as unknown as Enrollment[]);
      }

      // Fetch all available courses
      const { data: courses, error: coursesError } = await supabase
        .from('courses')
        .select('id, name, code, description');

      if (!coursesError && courses) {
        setAvailableCourses(courses);
      }

      setLoading(false);
    };

    fetchData();
  }, [user]);

  const handleEnroll = async (courseId: string) => {
    if (!user) return;
    setEnrolling(courseId);
    
    try {
      const { error } = await supabase
        .from('course_enrollments')
        .insert({ course_id: courseId, student_id: user.id });

      if (error) {
        if (error.code === '23505') {
          toast.error('You are already enrolled in this course');
        } else {
          throw error;
        }
      } else {
        // Refetch enrollments
        const { data: enrollments } = await supabase
          .from('course_enrollments')
          .select('id, course_id, courses:course_id(id, name, code, description)')
          .eq('student_id', user.id);

        if (enrollments) {
          setEnrolledCourses(enrollments as unknown as Enrollment[]);
        }
        toast.success('Successfully enrolled in course!');
      }
    } catch (error: any) {
      console.error('Error enrolling:', error);
      toast.error('Failed to enroll in course');
    } finally {
      setEnrolling(null);
    }
  };

  const handleUnenroll = async (enrollmentId: string) => {
    try {
      const { error } = await supabase
        .from('course_enrollments')
        .delete()
        .eq('id', enrollmentId);

      if (error) throw error;

      setEnrolledCourses(prev => prev.filter(e => e.id !== enrollmentId));
      toast.success('Successfully unenrolled from course');
    } catch (error: any) {
      console.error('Error unenrolling:', error);
      toast.error('Failed to unenroll from course');
    }
  };

  const handleMarkAttendance = async (imageData: string, faceData: any) => {
    if (!user) return;
    
    setIsProcessing(true);
    setVerificationStatus('verifying');
    setVerificationMessage('Comparing face with enrolled data...');
    
    try {
      // Fetch enrolled face encoding
      const { data: enrolledData, error: fetchError } = await supabase
        .from('face_encodings')
        .select('encoding')
        .eq('user_id', user.id)
        .maybeSingle();

      if (fetchError) {
        throw new Error('Failed to fetch enrolled face data');
      }

      if (!enrolledData) {
        throw new Error('No enrolled face found. Please enroll your face first.');
      }

      // Validate face data
      const enrolledFace = enrolledData.encoding;
      if (!isValidFaceData(enrolledFace) || !isValidFaceData(faceData)) {
        throw new Error('Invalid face data format');
      }

      // Compare faces
      const comparison = compareFaces(faceData, enrolledFace);

      if (!comparison.match) {
        setVerificationStatus('failed');
        setVerificationMessage(comparison.details);
        toast.error('Face verification failed. Please try again.');
        setIsProcessing(false);
        return;
      }

      setVerificationStatus('success');
      setVerificationMessage(`Verified! ${comparison.details}`);

      // Find an active session for a course the student is enrolled in
      const { data: enrollments } = await supabase
        .from('course_enrollments')
        .select('course_id')
        .eq('student_id', user.id);

      if (!enrollments || enrollments.length === 0) {
        throw new Error('You are not enrolled in any courses.');
      }

      const courseIds = enrollments.map(e => e.course_id);

      const { data: activeSession, error: sessionError } = await supabase
        .from('attendance_sessions')
        .select('*')
        .in('course_id', courseIds)
        .eq('status', 'active')
        .order('start_time', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (sessionError) {
        throw new Error('Failed to check for active sessions.');
      }

      if (!activeSession) {
        throw new Error('No active attendance session found. Please ask your professor to start a session.');
      }

      // Determine status based on time
      const now = new Date();
      const sessionStart = new Date(activeSession.start_time);
      const minutesLate = Math.floor((now.getTime() - sessionStart.getTime()) / (1000 * 60));
      const status: AttendanceStatus = minutesLate <= 10 ? 'present' : 'late';

      // Insert attendance record with comparison confidence
      const { data: newRecord, error } = await supabase
        .from('attendance_records')
        .insert({
          session_id: activeSession.id,
          student_id: user.id,
          status: status,
          face_match_confidence: comparison.confidence,
          marked_by: 'face_scan',
        })
        .select()
        .single();

      if (error) {
        throw error;
      }
      
      setTodayStatus(status);
      
      // Add to history
      if (newRecord) {
        setAttendanceHistory(prev => [{ ...newRecord, status: newRecord.status as AttendanceStatus }, ...prev]);
      }
      
      // Delay hiding camera to show success state
      setTimeout(() => {
        setShowCamera(false);
        setVerificationStatus('idle');
      }, 1500);
      
      // Trigger confetti
      confetti({
        particleCount: 150,
        spread: 100,
        origin: { y: 0.6 },
        colors: ['#00f3ff', '#ff00aa', '#a855f7']
      });
      
      toast.success(`Attendance marked as ${status}! (${Math.round(comparison.confidence * 100)}% match)`);
      
      // Update stats
      setStats(prev => ({
        ...prev,
        [status]: prev[status as keyof typeof prev] + 1
      }));
    } catch (error: any) {
      console.error('Error marking attendance:', error);
      setVerificationStatus('failed');
      setVerificationMessage(error.message || 'Verification failed');
      toast.error(error.message || 'Failed to mark attendance');
    } finally {
      setIsProcessing(false);
    }
  };

  const attendancePercentage = stats.present + stats.late + stats.absent > 0
    ? Math.round(((stats.present + stats.late) / (stats.present + stats.late + stats.absent)) * 100)
    : 0;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <Navbar />
      
      <div className="pt-24 pb-12 px-4">
        <div className="container mx-auto max-w-6xl">
          {/* Header */}
          <div className="mb-8 animate-fade-in">
            <h1 className="text-3xl font-display font-bold mb-2">
              Welcome, <span className="neon-text">{user?.email?.split('@')[0]}</span>
            </h1>
            <p className="text-muted-foreground">Student Dashboard</p>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6 mb-8">
            <StatsCard title="Present" value={stats.present} icon={CheckCircle} variant="success" />
            <StatsCard title="Late" value={stats.late} icon={Clock} variant="warning" />
            <StatsCard title="Absent" value={stats.absent} icon={X} variant="destructive" />
            <StatsCard title="Attendance %" value={`${attendancePercentage}%`} icon={Calendar} variant="primary" />
          </div>

          {/* Mark Attendance Section */}
          <GlassCard className="mb-8">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-xl font-display font-semibold mb-1">Today's Attendance</h2>
                <p className="text-muted-foreground text-sm">
                  {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                </p>
              </div>
              {todayStatus && <StatusBadge status={todayStatus} size="lg" />}
            </div>

            {showCamera ? (
              <div className="space-y-4">
                <FaceCamera onCapture={handleMarkAttendance} mode="verify" isProcessing={isProcessing} />
                
                {/* Verification Status Display */}
                {verificationStatus !== 'idle' && (
                  <div className={`p-4 rounded-lg border ${
                    verificationStatus === 'verifying' ? 'bg-primary/10 border-primary/30' :
                    verificationStatus === 'success' ? 'bg-success/10 border-success/30' :
                    'bg-destructive/10 border-destructive/30'
                  }`}>
                    <div className="flex items-center gap-3">
                      {verificationStatus === 'verifying' && (
                        <Loader2 className="w-5 h-5 animate-spin text-primary" />
                      )}
                      {verificationStatus === 'success' && (
                        <ShieldCheck className="w-5 h-5 text-success" />
                      )}
                      {verificationStatus === 'failed' && (
                        <ShieldX className="w-5 h-5 text-destructive" />
                      )}
                      <span className={`font-medium ${
                        verificationStatus === 'verifying' ? 'text-primary' :
                        verificationStatus === 'success' ? 'text-success' :
                        'text-destructive'
                      }`}>
                        {verificationMessage}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-8">
                {todayStatus ? (
                  <div className="space-y-4">
                    <div className="w-20 h-20 mx-auto rounded-full bg-success/20 flex items-center justify-center">
                      <CheckCircle className="w-10 h-10 text-success" />
                    </div>
                    <p className="text-lg">Your attendance has been marked for today!</p>
                  </div>
                ) : hasFaceEnrolled ? (
                  <div className="space-y-4">
                    <div className="w-20 h-20 mx-auto rounded-full bg-primary/20 flex items-center justify-center animate-pulse">
                      <Scan className="w-10 h-10 text-primary" />
                    </div>
                    <p className="text-muted-foreground mb-4">Ready to mark your attendance</p>
                    <NeonButton variant="primary" size="lg" onClick={() => setShowCamera(true)}>
                      <Scan className="w-5 h-5" />
                      Mark Attendance
                    </NeonButton>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <p className="text-warning">Please enroll your face first to mark attendance.</p>
                    <NeonButton variant="secondary" onClick={() => window.location.href = '/enroll'}>
                      Enroll Face
                    </NeonButton>
                  </div>
                )}
              </div>
            )}
          </GlassCard>

          {/* Course Enrollment Section */}
          <GlassCard className="mb-8">
            <div className="flex items-center gap-3 mb-6">
              <BookOpen className="w-6 h-6 text-primary" />
              <h2 className="text-xl font-display font-semibold">My Courses</h2>
            </div>

            {/* Enrolled Courses */}
            {enrolledCourses.length > 0 ? (
              <div className="space-y-3 mb-6">
                {enrolledCourses.map((enrollment) => (
                  <div key={enrollment.id} className="flex items-center justify-between p-4 rounded-lg bg-success/10 border border-success/30">
                    <div>
                      <p className="font-medium">{enrollment.courses.name}</p>
                      <p className="text-sm text-muted-foreground">{enrollment.courses.code}</p>
                    </div>
                    <button
                      onClick={() => handleUnenroll(enrollment.id)}
                      className="p-2 rounded-lg hover:bg-destructive/20 text-destructive transition-colors"
                      title="Unenroll"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-center text-muted-foreground py-4 mb-6">You are not enrolled in any courses yet.</p>
            )}

            {/* Available Courses to Enroll */}
            <div className="border-t border-border/30 pt-6">
              <h3 className="text-lg font-medium mb-4">Available Courses</h3>
              {availableCourses.filter(c => !enrolledCourses.some(e => e.course_id === c.id)).length > 0 ? (
                <div className="grid gap-3 md:grid-cols-2">
                  {availableCourses
                    .filter(course => !enrolledCourses.some(e => e.course_id === course.id))
                    .map((course) => (
                      <div key={course.id} className="flex items-center justify-between p-4 rounded-lg bg-muted/20 border border-border/30">
                        <div>
                          <p className="font-medium">{course.name}</p>
                          <p className="text-sm text-muted-foreground">{course.code}</p>
                          {course.description && (
                            <p className="text-xs text-muted-foreground mt-1">{course.description}</p>
                          )}
                        </div>
                        <NeonButton
                          variant="secondary"
                          size="sm"
                          onClick={() => handleEnroll(course.id)}
                          disabled={enrolling === course.id}
                        >
                          {enrolling === course.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <>
                              <Plus className="w-4 h-4" />
                              Enroll
                            </>
                          )}
                        </NeonButton>
                      </div>
                    ))}
                </div>
              ) : (
                <p className="text-center text-muted-foreground py-4">No additional courses available.</p>
              )}
            </div>
          </GlassCard>

          {/* Recent Attendance */}
          <GlassCard>
            <h2 className="text-xl font-display font-semibold mb-6">Recent Attendance</h2>
            {attendanceHistory.length > 0 ? (
              <div className="space-y-3">
                {attendanceHistory.map((record) => (
                  <div key={record.id} className="flex items-center justify-between p-4 rounded-lg bg-muted/20 border border-border/30">
                    <div>
                      <p className="font-medium">Attendance Record</p>
                      <p className="text-sm text-muted-foreground">
                        {new Date(record.marked_at).toLocaleDateString('en-US', { 
                          weekday: 'short', 
                          month: 'short', 
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </p>
                    </div>
                    <StatusBadge status={record.status} />
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-center text-muted-foreground py-8">No attendance records yet</p>
            )}
          </GlassCard>
        </div>
      </div>
    </div>
  );
};

export default StudentDashboard;
