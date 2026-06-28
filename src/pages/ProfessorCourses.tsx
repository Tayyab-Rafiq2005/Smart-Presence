import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import Navbar from '@/components/layout/Navbar';
import GlassCard from '@/components/ui/GlassCard';
import NeonButton from '@/components/ui/NeonButton';
import NeonInput from '@/components/ui/NeonInput';
import { 
  BookOpen, Plus, Users, Calendar, 
  Loader2, Trash2, Save, UserMinus, Clock, UserPlus, Search, BarChart3, TrendingUp,
  Play, Square, CalendarPlus, Download, FileText
} from 'lucide-react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";

interface ScheduleType {
  days?: string[];
  startTime?: string;
  endTime?: string;
  room?: string;
}

interface Course {
  id: string;
  name: string;
  code: string;
  description: string | null;
  schedule: ScheduleType | null;
  created_at: string;
  enrolled_count?: number;
}

interface Enrollment {
  id: string;
  course_id: string;
  student_id: string;
  enrolled_at: string;
  student_name?: string;
  student_email?: string;
}

interface StudentProfile {
  user_id: string;
  full_name: string | null;
  email: string;
}

interface AttendanceStats {
  student_id: string;
  student_name: string;
  student_email: string;
  total_sessions: number;
  present_count: number;
  late_count: number;
  absent_count: number;
  attendance_rate: number;
}

interface CourseStats {
  total_sessions: number;
  total_students: number;
  average_attendance_rate: number;
  student_stats: AttendanceStats[];
}

interface AttendanceSession {
  id: string;
  course_id: string;
  date: string;
  start_time: string;
  end_time: string | null;
  status: string;
  created_by: string | null;
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

const ProfessorCourses = () => {
  const { user } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [enrollDialogOpen, setEnrollDialogOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<StudentProfile[]>([]);
  const [searching, setSearching] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);
  const [courseStats, setCourseStats] = useState<CourseStats | null>(null);
  const [loadingStats, setLoadingStats] = useState(false);
  const [sessions, setSessions] = useState<AttendanceSession[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [creatingSession, setCreatingSession] = useState(false);
  
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    description: '',
    schedule: {
      days: [] as string[],
      startTime: '09:00',
      endTime: '10:30',
      room: ''
    }
  });

  useEffect(() => {
    if (user) {
      fetchMyCourses();
    }
  }, [user]);

  const fetchMyCourses = async () => {
    try {
      const { data, error } = await supabase
        .from('courses')
        .select('*')
        .eq('professor_id', user?.id)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const coursesWithCount = await Promise.all(
        (data || []).map(async (course) => {
          const { count } = await supabase
            .from('course_enrollments')
            .select('*', { count: 'exact', head: true })
            .eq('course_id', course.id);

          return { 
            ...course, 
            schedule: course.schedule as ScheduleType | null,
            enrolled_count: count || 0 
          };
        })
      );

      setCourses(coursesWithCount);
    } catch (error: any) {
      console.error('Error fetching courses:', error);
      toast.error('Failed to load your courses');
    } finally {
      setLoading(false);
    }
  };

  const fetchEnrollments = async (courseId: string) => {
    try {
      const { data, error } = await supabase
        .from('course_enrollments')
        .select('*')
        .eq('course_id', courseId);

      if (error) throw error;

      const enrollmentsWithDetails = await Promise.all(
        (data || []).map(async (enrollment) => {
          const { data: profile } = await supabase
            .from('profiles')
            .select('full_name, email')
            .eq('user_id', enrollment.student_id)
            .maybeSingle();

          return {
            ...enrollment,
            student_name: profile?.full_name || 'Unknown',
            student_email: profile?.email || ''
          };
        })
      );

      setEnrollments(enrollmentsWithDetails);
    } catch (error) {
      console.error('Error fetching enrollments:', error);
    }
  };

  const handleCreateCourse = async () => {
    if (!formData.name || !formData.code) {
      toast.error('Please fill in course name and code');
      return;
    }

    setIsCreating(true);
    try {
      const { error } = await supabase
        .from('courses')
        .insert({
          name: formData.name,
          code: formData.code.toUpperCase(),
          description: formData.description || null,
          professor_id: user?.id,
          schedule: formData.schedule
        });

      if (error) throw error;

      toast.success('Course created successfully!');
      setCreateDialogOpen(false);
      setFormData({
        name: '',
        code: '',
        description: '',
        schedule: { days: [], startTime: '09:00', endTime: '10:30', room: '' }
      });
      fetchMyCourses();
    } catch (error: any) {
      console.error('Error creating course:', error);
      toast.error(error.message || 'Failed to create course');
    } finally {
      setIsCreating(false);
    }
  };

  const handleUnenrollStudent = async (enrollmentId: string) => {
    try {
      const { error } = await supabase
        .from('course_enrollments')
        .delete()
        .eq('id', enrollmentId);

      if (error) throw error;

      toast.success('Student removed from course');
      if (selectedCourse) {
        fetchEnrollments(selectedCourse.id);
        fetchMyCourses();
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to remove student');
    }
  };

  const toggleDay = (day: string) => {
    setFormData(prev => ({
      ...prev,
      schedule: {
        ...prev.schedule,
        days: prev.schedule.days.includes(day)
          ? prev.schedule.days.filter(d => d !== day)
          : [...prev.schedule.days, day]
      }
    }));
  };

  const openManageEnrollments = (course: Course) => {
    setSelectedCourse(course);
    fetchEnrollments(course.id);
    fetchCourseStats(course.id);
    fetchSessions(course.id);
    setSearchQuery('');
    setSearchResults([]);
    setCourseStats(null);
    setSessions([]);
    setEnrollDialogOpen(true);
  };

  const fetchSessions = async (courseId: string) => {
    setLoadingSessions(true);
    try {
      const { data, error } = await supabase
        .from('attendance_sessions')
        .select('*')
        .eq('course_id', courseId)
        .order('date', { ascending: false })
        .order('start_time', { ascending: false });

      if (error) throw error;
      setSessions(data || []);
    } catch (error) {
      console.error('Error fetching sessions:', error);
      toast.error('Failed to load sessions');
    } finally {
      setLoadingSessions(false);
    }
  };

  const handleCreateSession = async () => {
    if (!selectedCourse || !user) return;
    
    setCreatingSession(true);
    try {
      const { error } = await supabase
        .from('attendance_sessions')
        .insert({
          course_id: selectedCourse.id,
          created_by: user.id,
          status: 'active'
        });

      if (error) throw error;

      toast.success('Session created! Students can now mark attendance.');
      fetchSessions(selectedCourse.id);
      fetchCourseStats(selectedCourse.id);
    } catch (error: any) {
      console.error('Error creating session:', error);
      toast.error(error.message || 'Failed to create session');
    } finally {
      setCreatingSession(false);
    }
  };

  const handleEndSession = async (sessionId: string) => {
    try {
      const { error } = await supabase
        .from('attendance_sessions')
        .update({ 
          status: 'completed',
          end_time: new Date().toISOString()
        })
        .eq('id', sessionId);

      if (error) throw error;

      toast.success('Session ended');
      if (selectedCourse) {
        fetchSessions(selectedCourse.id);
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to end session');
    }
  };

  const formatSessionDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { 
      weekday: 'short', 
      month: 'short', 
      day: 'numeric' 
    });
  };

  const formatSessionTime = (timeStr: string) => {
    const date = new Date(timeStr);
    return date.toLocaleTimeString('en-US', { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  };

  const exportToCSV = () => {
    if (!courseStats || !selectedCourse) return;

    const headers = ['Student Name', 'Email', 'Present', 'Late', 'Absent', 'Total Sessions', 'Attendance Rate (%)'];
    const rows = courseStats.student_stats.map(stat => [
      stat.student_name,
      stat.student_email,
      stat.present_count,
      stat.late_count,
      stat.absent_count,
      stat.total_sessions,
      stat.attendance_rate
    ]);

    const csvContent = [
      `Attendance Report: ${selectedCourse.code} - ${selectedCourse.name}`,
      `Generated: ${new Date().toLocaleDateString()}`,
      `Total Sessions: ${courseStats.total_sessions}`,
      `Total Students: ${courseStats.total_students}`,
      `Average Attendance Rate: ${courseStats.average_attendance_rate}%`,
      '',
      headers.join(','),
      ...rows.map(row => row.join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${selectedCourse.code}_attendance_report_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
    toast.success('CSV report downloaded');
  };

  const exportToPDF = () => {
    if (!courseStats || !selectedCourse) return;

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      toast.error('Please allow popups to download PDF');
      return;
    }

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Attendance Report - ${selectedCourse.code}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 40px; color: #333; }
          h1 { color: #1a1a2e; border-bottom: 2px solid #16213e; padding-bottom: 10px; }
          .summary { display: flex; gap: 30px; margin: 20px 0; }
          .stat { background: #f5f5f5; padding: 15px 25px; border-radius: 8px; text-align: center; }
          .stat-value { font-size: 24px; font-weight: bold; color: #16213e; }
          .stat-label { font-size: 12px; color: #666; }
          table { width: 100%; border-collapse: collapse; margin-top: 20px; }
          th, td { padding: 12px; text-align: left; border-bottom: 1px solid #ddd; }
          th { background: #16213e; color: white; }
          tr:nth-child(even) { background: #f9f9f9; }
          .rate-good { color: #22c55e; font-weight: bold; }
          .rate-warning { color: #eab308; font-weight: bold; }
          .rate-bad { color: #ef4444; font-weight: bold; }
          .footer { margin-top: 30px; font-size: 12px; color: #888; }
          @media print { body { print-color-adjust: exact; -webkit-print-color-adjust: exact; } }
        </style>
      </head>
      <body>
        <h1>Attendance Report: ${selectedCourse.code} - ${selectedCourse.name}</h1>
        <p>Generated on ${new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
        
        <div class="summary">
          <div class="stat">
            <div class="stat-value">${courseStats.total_sessions}</div>
            <div class="stat-label">Total Sessions</div>
          </div>
          <div class="stat">
            <div class="stat-value">${courseStats.total_students}</div>
            <div class="stat-label">Total Students</div>
          </div>
          <div class="stat">
            <div class="stat-value">${courseStats.average_attendance_rate}%</div>
            <div class="stat-label">Average Attendance</div>
          </div>
        </div>
        
        <table>
          <thead>
            <tr>
              <th>Student Name</th>
              <th>Email</th>
              <th>Present</th>
              <th>Late</th>
              <th>Absent</th>
              <th>Attendance Rate</th>
            </tr>
          </thead>
          <tbody>
            ${courseStats.student_stats.map(stat => `
              <tr>
                <td>${stat.student_name}</td>
                <td>${stat.student_email}</td>
                <td>${stat.present_count}</td>
                <td>${stat.late_count}</td>
                <td>${stat.absent_count}</td>
                <td class="${stat.attendance_rate >= 80 ? 'rate-good' : stat.attendance_rate >= 60 ? 'rate-warning' : 'rate-bad'}">${stat.attendance_rate}%</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        
        <div class="footer">
          <p>This report was generated automatically by the Face Attendance System.</p>
        </div>
        
        <script>
          window.onload = function() { window.print(); }
        </script>
      </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
    toast.success('PDF report ready for download');
  };

  const fetchCourseStats = async (courseId: string) => {
    setLoadingStats(true);
    try {
      // Get all sessions for this course
      const { data: sessions, error: sessionsError } = await supabase
        .from('attendance_sessions')
        .select('id')
        .eq('course_id', courseId);

      if (sessionsError) throw sessionsError;

      const sessionIds = sessions?.map(s => s.id) || [];
      const totalSessions = sessionIds.length;

      // Get all enrollments for this course
      const { data: courseEnrollments, error: enrollError } = await supabase
        .from('course_enrollments')
        .select('student_id')
        .eq('course_id', courseId);

      if (enrollError) throw enrollError;

      const studentIds = courseEnrollments?.map(e => e.student_id) || [];

      if (studentIds.length === 0 || totalSessions === 0) {
        setCourseStats({
          total_sessions: totalSessions,
          total_students: studentIds.length,
          average_attendance_rate: 0,
          student_stats: []
        });
        return;
      }

      // Get all attendance records for these sessions
      const { data: records, error: recordsError } = await supabase
        .from('attendance_records')
        .select('student_id, status')
        .in('session_id', sessionIds);

      if (recordsError) throw recordsError;

      // Get student profiles
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('user_id, full_name, email')
        .in('user_id', studentIds);

      if (profilesError) throw profilesError;

      // Calculate stats per student
      const studentStatsMap = new Map<string, AttendanceStats>();

      for (const studentId of studentIds) {
        const profile = profiles?.find(p => p.user_id === studentId);
        const studentRecords = records?.filter(r => r.student_id === studentId) || [];
        
        const presentCount = studentRecords.filter(r => r.status === 'present').length;
        const lateCount = studentRecords.filter(r => r.status === 'late').length;
        const absentCount = totalSessions - presentCount - lateCount;
        const attendanceRate = totalSessions > 0 
          ? Math.round(((presentCount + lateCount) / totalSessions) * 100) 
          : 0;

        studentStatsMap.set(studentId, {
          student_id: studentId,
          student_name: profile?.full_name || 'Unknown',
          student_email: profile?.email || '',
          total_sessions: totalSessions,
          present_count: presentCount,
          late_count: lateCount,
          absent_count: absentCount,
          attendance_rate: attendanceRate
        });
      }

      const studentStats = Array.from(studentStatsMap.values());
      const avgRate = studentStats.length > 0
        ? Math.round(studentStats.reduce((sum, s) => sum + s.attendance_rate, 0) / studentStats.length)
        : 0;

      setCourseStats({
        total_sessions: totalSessions,
        total_students: studentIds.length,
        average_attendance_rate: avgRate,
        student_stats: studentStats.sort((a, b) => b.attendance_rate - a.attendance_rate)
      });
    } catch (error) {
      console.error('Error fetching course stats:', error);
      toast.error('Failed to load attendance stats');
    } finally {
      setLoadingStats(false);
    }
  };

  const searchStudents = async () => {
    if (!searchQuery.trim() || !selectedCourse) return;
    
    setSearching(true);
    try {
      // Get all students (users with student role)
      const { data: studentRoles, error: rolesError } = await supabase
        .from('user_roles')
        .select('user_id')
        .eq('role', 'student');

      if (rolesError) throw rolesError;

      const studentUserIds = studentRoles?.map(r => r.user_id) || [];

      // Get already enrolled student IDs
      const enrolledIds = enrollments.map(e => e.student_id);

      // Search profiles by name or email
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('user_id, full_name, email')
        .in('user_id', studentUserIds)
        .or(`full_name.ilike.%${searchQuery}%,email.ilike.%${searchQuery}%`)
        .limit(10);

      if (profilesError) throw profilesError;

      // Filter out already enrolled students
      const available = (profiles || []).filter(p => !enrolledIds.includes(p.user_id));
      setSearchResults(available);
    } catch (error) {
      console.error('Error searching students:', error);
      toast.error('Failed to search students');
    } finally {
      setSearching(false);
    }
  };

  const handleAddStudent = async (studentId: string) => {
    if (!selectedCourse) return;
    
    setAdding(studentId);
    try {
      const { error } = await supabase
        .from('course_enrollments')
        .insert({
          course_id: selectedCourse.id,
          student_id: studentId
        });

      if (error) throw error;

      toast.success('Student added to course');
      fetchEnrollments(selectedCourse.id);
      fetchMyCourses();
      setSearchResults(prev => prev.filter(s => s.user_id !== studentId));
    } catch (error: any) {
      toast.error(error.message || 'Failed to add student');
    } finally {
      setAdding(null);
    }
  };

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
          {/* Header */}
          <div className="flex items-center justify-between mb-8 animate-fade-in">
            <div>
              <h1 className="text-3xl font-display font-bold mb-2">
                My <span className="neon-text-secondary">Courses</span>
              </h1>
              <p className="text-muted-foreground">Create and manage your courses</p>
            </div>
            
            <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
              <DialogTrigger asChild>
                <NeonButton variant="secondary">
                  <Plus className="w-4 h-4" />
                  Create Course
                </NeonButton>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle>Create New Course</DialogTitle>
                  <DialogDescription>Fill in the course details below</DialogDescription>
                </DialogHeader>
                
                <div className="space-y-4 mt-4">
                  <NeonInput
                    label="Course Name *"
                    value={formData.name}
                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="Introduction to Computer Science"
                  />
                  
                  <NeonInput
                    label="Course Code *"
                    value={formData.code}
                    onChange={(e) => setFormData(prev => ({ ...prev, code: e.target.value }))}
                    placeholder="CS101"
                  />
                  
                  <NeonInput
                    label="Description"
                    value={formData.description}
                    onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                    placeholder="Course description..."
                  />
                  
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-foreground">Schedule Days</label>
                    <div className="flex flex-wrap gap-2">
                      {DAYS.map(day => (
                        <button
                          key={day}
                          type="button"
                          onClick={() => toggleDay(day)}
                          className={`px-3 py-1 rounded-full text-sm transition-all ${
                            formData.schedule.days.includes(day)
                              ? 'bg-secondary text-secondary-foreground'
                              : 'bg-muted/30 text-muted-foreground hover:bg-muted/50'
                          }`}
                        >
                          {day.slice(0, 3)}
                        </button>
                      ))}
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <NeonInput
                      label="Start Time"
                      type="time"
                      value={formData.schedule.startTime}
                      onChange={(e) => setFormData(prev => ({ 
                        ...prev, 
                        schedule: { ...prev.schedule, startTime: e.target.value }
                      }))}
                    />
                    <NeonInput
                      label="End Time"
                      type="time"
                      value={formData.schedule.endTime}
                      onChange={(e) => setFormData(prev => ({ 
                        ...prev, 
                        schedule: { ...prev.schedule, endTime: e.target.value }
                      }))}
                    />
                  </div>
                  
                  <NeonInput
                    label="Room"
                    value={formData.schedule.room}
                    onChange={(e) => setFormData(prev => ({ 
                      ...prev, 
                      schedule: { ...prev.schedule, room: e.target.value }
                    }))}
                    placeholder="Room 101"
                  />
                  
                  <div className="flex gap-3 pt-4">
                    <NeonButton 
                      variant="outline" 
                      className="flex-1"
                      onClick={() => setCreateDialogOpen(false)}
                    >
                      Cancel
                    </NeonButton>
                    <NeonButton 
                      variant="secondary" 
                      className="flex-1"
                      onClick={handleCreateCourse}
                      loading={isCreating}
                    >
                      <Save className="w-4 h-4" />
                      Create Course
                    </NeonButton>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          {/* Courses Grid */}
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {courses.length === 0 ? (
              <GlassCard className="col-span-full text-center py-12">
                <BookOpen className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground mb-4">You haven't created any courses yet</p>
                <NeonButton 
                  variant="secondary" 
                  onClick={() => setCreateDialogOpen(true)}
                >
                  <Plus className="w-4 h-4" />
                  Create Your First Course
                </NeonButton>
              </GlassCard>
            ) : (
              courses.map(course => (
                <GlassCard key={course.id} hover className="relative">
                  <div className="flex items-start gap-4 mb-4">
                    <div className="w-12 h-12 rounded-lg bg-secondary/20 flex items-center justify-center shrink-0">
                      <BookOpen className="w-6 h-6 text-secondary" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-lg font-display font-semibold truncate">{course.code}</p>
                      <p className="text-muted-foreground truncate">{course.name}</p>
                    </div>
                  </div>
                  
                  {course.description && (
                    <p className="text-sm text-muted-foreground mb-4 line-clamp-2">{course.description}</p>
                  )}
                  
                  {course.schedule && (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
                      <Clock className="w-4 h-4" />
                      <span>
                        {course.schedule.days?.join(', ') || 'No schedule'} 
                        {course.schedule.startTime && ` • ${course.schedule.startTime}`}
                        {course.schedule.room && ` • ${course.schedule.room}`}
                      </span>
                    </div>
                  )}
                  
                  <div className="flex items-center justify-between pt-4 border-t border-border/30">
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-muted-foreground" />
                      <span className="text-sm">{course.enrolled_count} students</span>
                    </div>
                    <NeonButton
                      variant="outline"
                      size="sm"
                      onClick={() => openManageEnrollments(course)}
                    >
                      <Users className="w-4 h-4" />
                      Manage
                    </NeonButton>
                  </div>
                </GlassCard>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Manage Enrollments Dialog */}
      <Dialog open={enrollDialogOpen} onOpenChange={setEnrollDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {selectedCourse?.code} - {selectedCourse?.name}
            </DialogTitle>
            <DialogDescription>Manage student enrollments and view attendance</DialogDescription>
          </DialogHeader>
          
          <Tabs defaultValue="sessions" className="mt-4">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="sessions">Sessions</TabsTrigger>
              <TabsTrigger value="enrolled">Students</TabsTrigger>
              <TabsTrigger value="add">Add</TabsTrigger>
              <TabsTrigger value="stats">Stats</TabsTrigger>
            </TabsList>
            
            <TabsContent value="enrolled" className="mt-4">
              {enrollments.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">
                  No students enrolled yet.
                </p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {enrollments.map(enrollment => (
                    <div 
                      key={enrollment.id}
                      className="flex items-center justify-between p-3 rounded-lg bg-muted/20 border border-border/30"
                    >
                      <div>
                        <p className="font-medium">{enrollment.student_name}</p>
                        <p className="text-sm text-muted-foreground">{enrollment.student_email}</p>
                      </div>
                      <button
                        onClick={() => handleUnenrollStudent(enrollment.id)}
                        className="p-2 rounded-lg text-destructive hover:bg-destructive/10 transition-colors"
                        title="Remove student"
                      >
                        <UserMinus className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>
            
            <TabsContent value="add" className="mt-4 space-y-4">
              <div className="flex gap-2">
                <NeonInput
                  placeholder="Search by name or email..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && searchStudents()}
                  className="flex-1"
                />
                <NeonButton 
                  variant="outline" 
                  onClick={searchStudents}
                  loading={searching}
                >
                  <Search className="w-4 h-4" />
                </NeonButton>
              </div>
              
              {searchResults.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">
                  {searchQuery ? 'No students found' : 'Search for students to add'}
                </p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {searchResults.map(student => (
                    <div 
                      key={student.user_id}
                      className="flex items-center justify-between p-3 rounded-lg bg-muted/20 border border-border/30"
                    >
                      <div>
                        <p className="font-medium">{student.full_name || 'Unknown'}</p>
                        <p className="text-sm text-muted-foreground">{student.email}</p>
                      </div>
                      <NeonButton
                        variant="secondary"
                        size="sm"
                        onClick={() => handleAddStudent(student.user_id)}
                        loading={adding === student.user_id}
                      >
                        <UserPlus className="w-4 h-4" />
                        Add
                      </NeonButton>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>
            
            <TabsContent value="stats" className="mt-4 space-y-4">
              {loadingStats ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin text-secondary" />
                </div>
              ) : courseStats ? (
                <>
                  {/* Export Buttons */}
                  <div className="flex gap-2 justify-end">
                    <NeonButton
                      variant="outline"
                      size="sm"
                      onClick={exportToCSV}
                      disabled={courseStats.student_stats.length === 0}
                    >
                      <Download className="w-4 h-4" />
                      CSV
                    </NeonButton>
                    <NeonButton
                      variant="outline"
                      size="sm"
                      onClick={exportToPDF}
                      disabled={courseStats.student_stats.length === 0}
                    >
                      <FileText className="w-4 h-4" />
                      PDF
                    </NeonButton>
                  </div>
                  
                  {/* Summary Stats */}
                  <div className="grid grid-cols-3 gap-3">
                    <div className="p-3 rounded-lg bg-muted/20 border border-border/30 text-center">
                      <p className="text-2xl font-bold text-secondary">{courseStats.total_sessions}</p>
                      <p className="text-xs text-muted-foreground">Sessions</p>
                    </div>
                    <div className="p-3 rounded-lg bg-muted/20 border border-border/30 text-center">
                      <p className="text-2xl font-bold text-primary">{courseStats.total_students}</p>
                      <p className="text-xs text-muted-foreground">Students</p>
                    </div>
                    <div className="p-3 rounded-lg bg-muted/20 border border-border/30 text-center">
                      <p className="text-2xl font-bold text-accent">{courseStats.average_attendance_rate}%</p>
                      <p className="text-xs text-muted-foreground">Avg Rate</p>
                    </div>
                  </div>
                  
                  {/* Student Breakdown */}
                  {courseStats.student_stats.length === 0 ? (
                    <p className="text-sm text-muted-foreground py-4 text-center">
                      {courseStats.total_sessions === 0 
                        ? 'No attendance sessions yet. Create a session to start tracking.' 
                        : 'No students enrolled yet.'}
                    </p>
                  ) : (
                    <div className="space-y-3 max-h-48 overflow-y-auto">
                      <h4 className="text-sm font-medium flex items-center gap-2">
                        <TrendingUp className="w-4 h-4" />
                        Student Attendance Rates
                      </h4>
                      {courseStats.student_stats.map(stat => (
                        <div 
                          key={stat.student_id}
                          className="p-3 rounded-lg bg-muted/20 border border-border/30"
                        >
                          <div className="flex items-center justify-between mb-2">
                            <div>
                              <p className="font-medium text-sm">{stat.student_name}</p>
                              <p className="text-xs text-muted-foreground">{stat.student_email}</p>
                            </div>
                            <span className={`text-sm font-bold ${
                              stat.attendance_rate >= 80 ? 'text-green-400' :
                              stat.attendance_rate >= 60 ? 'text-yellow-400' :
                              'text-red-400'
                            }`}>
                              {stat.attendance_rate}%
                            </span>
                          </div>
                          <Progress 
                            value={stat.attendance_rate} 
                            className="h-2"
                          />
                          <div className="flex gap-3 mt-2 text-xs text-muted-foreground">
                            <span className="text-green-400">✓ {stat.present_count}</span>
                            <span className="text-yellow-400">⏱ {stat.late_count}</span>
                            <span className="text-red-400">✗ {stat.absent_count}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <p className="text-sm text-muted-foreground py-4 text-center">
                  Unable to load statistics
                </p>
              )}
            </TabsContent>
            
            <TabsContent value="sessions" className="mt-4 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-medium">Attendance Sessions</h4>
                <NeonButton
                  variant="secondary"
                  size="sm"
                  onClick={handleCreateSession}
                  loading={creatingSession}
                >
                  <CalendarPlus className="w-4 h-4" />
                  New Session
                </NeonButton>
              </div>
              
              {loadingSessions ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin text-secondary" />
                </div>
              ) : sessions.length === 0 ? (
                <div className="text-center py-8">
                  <Calendar className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
                  <p className="text-sm text-muted-foreground">No sessions yet</p>
                  <p className="text-xs text-muted-foreground mt-1">Create a session to start tracking attendance</p>
                </div>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {sessions.map(session => (
                    <div 
                      key={session.id}
                      className="flex items-center justify-between p-3 rounded-lg bg-muted/20 border border-border/30"
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-2 h-2 rounded-full ${
                          session.status === 'active' ? 'bg-green-400 animate-pulse' : 'bg-muted-foreground'
                        }`} />
                        <div>
                          <p className="font-medium text-sm">
                            {formatSessionDate(session.date)}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Started {formatSessionTime(session.start_time)}
                            {session.end_time && ` - Ended ${formatSessionTime(session.end_time)}`}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`text-xs px-2 py-1 rounded-full ${
                          session.status === 'active' 
                            ? 'bg-green-500/20 text-green-400' 
                            : 'bg-muted/30 text-muted-foreground'
                        }`}>
                          {session.status === 'active' ? 'Active' : 'Completed'}
                        </span>
                        {session.status === 'active' && (
                          <button
                            onClick={() => handleEndSession(session.id)}
                            className="p-2 rounded-lg text-red-400 hover:bg-red-500/10 transition-colors"
                            title="End session"
                          >
                            <Square className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ProfessorCourses;
