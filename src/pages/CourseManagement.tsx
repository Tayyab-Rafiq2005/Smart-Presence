import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import Navbar from '@/components/layout/Navbar';
import GlassCard from '@/components/ui/GlassCard';
import NeonButton from '@/components/ui/NeonButton';
import NeonInput from '@/components/ui/NeonInput';
import { 
  BookOpen, Plus, Users, UserPlus, Calendar, 
  Loader2, Trash2, Edit2, Save, X, GraduationCap 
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface Course {
  id: string;
  name: string;
  code: string;
  description: string | null;
  professor_id: string | null;
  schedule: any;
  created_at: string;
  professor_name?: string;
  enrolled_count?: number;
}

interface Professor {
  user_id: string;
  full_name: string | null;
  email: string;
}

interface Student {
  user_id: string;
  full_name: string | null;
  email: string;
  student_id: string | null;
}

interface Enrollment {
  id: string;
  course_id: string;
  student_id: string;
  enrolled_at: string;
  student_name?: string;
  student_email?: string;
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

const CourseManagement = () => {
  const { user } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [professors, setProfessors] = useState<Professor[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [enrollDialogOpen, setEnrollDialogOpen] = useState(false);
  
  // Form state
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    description: '',
    professor_id: '',
    schedule: {
      days: [] as string[],
      startTime: '09:00',
      endTime: '10:30',
      room: ''
    }
  });

  // Fetch data
  useEffect(() => {
    fetchCourses();
    fetchProfessors();
    fetchStudents();
  }, []);

  const fetchCourses = async () => {
    try {
      const { data, error } = await supabase
        .from('courses')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Fetch professor names and enrollment counts
      const coursesWithDetails = await Promise.all(
        (data || []).map(async (course) => {
          let professor_name = 'Unassigned';
          if (course.professor_id) {
            const { data: prof } = await supabase
              .from('profiles')
              .select('full_name')
              .eq('user_id', course.professor_id)
              .maybeSingle();
            professor_name = prof?.full_name || 'Unknown';
          }

          const { count } = await supabase
            .from('course_enrollments')
            .select('*', { count: 'exact', head: true })
            .eq('course_id', course.id);

          return { ...course, professor_name, enrolled_count: count || 0 };
        })
      );

      setCourses(coursesWithDetails);
    } catch (error: any) {
      console.error('Error fetching courses:', error);
      toast.error('Failed to load courses');
    } finally {
      setLoading(false);
    }
  };

  const fetchProfessors = async () => {
    try {
      const { data: roles } = await supabase
        .from('user_roles')
        .select('user_id')
        .eq('role', 'professor');

      if (roles && roles.length > 0) {
        const userIds = roles.map(r => r.user_id);
        const { data: profiles } = await supabase
          .from('profiles')
          .select('user_id, full_name, email')
          .in('user_id', userIds);

        setProfessors(profiles || []);
      }
    } catch (error) {
      console.error('Error fetching professors:', error);
    }
  };

  const fetchStudents = async () => {
    try {
      const { data: roles } = await supabase
        .from('user_roles')
        .select('user_id')
        .eq('role', 'student');

      if (roles && roles.length > 0) {
        const userIds = roles.map(r => r.user_id);
        const { data: profiles } = await supabase
          .from('profiles')
          .select('user_id, full_name, email, student_id')
          .in('user_id', userIds);

        setStudents(profiles || []);
      }
    } catch (error) {
      console.error('Error fetching students:', error);
    }
  };

  const fetchEnrollments = async (courseId: string) => {
    try {
      const { data, error } = await supabase
        .from('course_enrollments')
        .select('*')
        .eq('course_id', courseId);

      if (error) throw error;

      // Get student details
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
      toast.error('Please fill in required fields');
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
          professor_id: formData.professor_id || null,
          schedule: formData.schedule
        });

      if (error) throw error;

      toast.success('Course created successfully!');
      setCreateDialogOpen(false);
      setFormData({
        name: '',
        code: '',
        description: '',
        professor_id: '',
        schedule: { days: [], startTime: '09:00', endTime: '10:30', room: '' }
      });
      fetchCourses();
    } catch (error: any) {
      console.error('Error creating course:', error);
      toast.error(error.message || 'Failed to create course');
    } finally {
      setIsCreating(false);
    }
  };

  const handleDeleteCourse = async (courseId: string) => {
    if (!confirm('Are you sure you want to delete this course?')) return;

    try {
      const { error } = await supabase
        .from('courses')
        .delete()
        .eq('id', courseId);

      if (error) throw error;

      toast.success('Course deleted');
      fetchCourses();
    } catch (error: any) {
      toast.error(error.message || 'Failed to delete course');
    }
  };

  const handleEnrollStudent = async (studentId: string) => {
    if (!selectedCourse) return;

    try {
      const { error } = await supabase
        .from('course_enrollments')
        .insert({
          course_id: selectedCourse.id,
          student_id: studentId
        });

      if (error) {
        if (error.code === '23505') {
          toast.error('Student already enrolled');
          return;
        }
        throw error;
      }

      toast.success('Student enrolled successfully!');
      fetchEnrollments(selectedCourse.id);
      fetchCourses();
    } catch (error: any) {
      toast.error(error.message || 'Failed to enroll student');
    }
  };

  const handleUnenrollStudent = async (enrollmentId: string) => {
    try {
      const { error } = await supabase
        .from('course_enrollments')
        .delete()
        .eq('id', enrollmentId);

      if (error) throw error;

      toast.success('Student unenrolled');
      if (selectedCourse) {
        fetchEnrollments(selectedCourse.id);
        fetchCourses();
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to unenroll student');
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
          <div className="flex items-center justify-between mb-8 animate-fade-in">
            <div>
              <h1 className="text-3xl font-display font-bold mb-2">
                Course <span className="neon-text">Management</span>
              </h1>
              <p className="text-muted-foreground">Create courses, assign professors, and manage enrollments</p>
            </div>
            
            <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
              <DialogTrigger asChild>
                <NeonButton variant="primary">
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
                    <label className="text-sm font-medium text-foreground">Assign Professor</label>
                    <Select 
                      value={formData.professor_id} 
                      onValueChange={(value) => setFormData(prev => ({ ...prev, professor_id: value }))}
                    >
                      <SelectTrigger className="bg-background/50 border-border">
                        <SelectValue placeholder="Select a professor" />
                      </SelectTrigger>
                      <SelectContent>
                        {professors.map(prof => (
                          <SelectItem key={prof.user_id} value={prof.user_id}>
                            {prof.full_name || prof.email}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  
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
                              ? 'bg-primary text-primary-foreground'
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
                      variant="secondary" 
                      className="flex-1"
                      onClick={() => setCreateDialogOpen(false)}
                    >
                      Cancel
                    </NeonButton>
                    <NeonButton 
                      variant="primary" 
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
                <p className="text-muted-foreground">No courses created yet</p>
                <NeonButton 
                  variant="primary" 
                  className="mt-4"
                  onClick={() => setCreateDialogOpen(true)}
                >
                  <Plus className="w-4 h-4" />
                  Create First Course
                </NeonButton>
              </GlassCard>
            ) : (
              courses.map(course => (
                <GlassCard key={course.id} hover className="relative">
                  <div className="absolute top-4 right-4 flex gap-2">
                    <button
                      onClick={() => handleDeleteCourse(course.id)}
                      className="p-2 rounded-lg bg-destructive/10 text-destructive hover:bg-destructive/20 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  
                  <div className="mb-4">
                    <span className="inline-block px-2 py-1 rounded text-xs font-mono bg-primary/20 text-primary mb-2">
                      {course.code}
                    </span>
                    <h3 className="text-lg font-display font-semibold">{course.name}</h3>
                    {course.description && (
                      <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{course.description}</p>
                    )}
                  </div>
                  
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <GraduationCap className="w-4 h-4" />
                      <span>{course.professor_name}</span>
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Users className="w-4 h-4" />
                      <span>{course.enrolled_count} students enrolled</span>
                    </div>
                    {course.schedule?.days?.length > 0 && (
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Calendar className="w-4 h-4" />
                        <span>
                          {course.schedule.days.map((d: string) => d.slice(0, 3)).join(', ')} 
                          {course.schedule.startTime && ` · ${course.schedule.startTime}`}
                        </span>
                      </div>
                    )}
                  </div>
                  
                  <div className="mt-4 pt-4 border-t border-border/30">
                    <Dialog open={enrollDialogOpen && selectedCourse?.id === course.id} onOpenChange={(open) => {
                      setEnrollDialogOpen(open);
                      if (open) {
                        setSelectedCourse(course);
                        fetchEnrollments(course.id);
                      }
                    }}>
                      <DialogTrigger asChild>
                        <NeonButton variant="secondary" size="sm" className="w-full">
                          <UserPlus className="w-4 h-4" />
                          Manage Enrollments
                        </NeonButton>
                      </DialogTrigger>
                      <DialogContent className="max-w-2xl max-h-[80vh] overflow-auto">
                        <DialogHeader>
                          <DialogTitle>Manage Enrollments - {course.code}</DialogTitle>
                          <DialogDescription>{course.name}</DialogDescription>
                        </DialogHeader>
                        
                        <Tabs defaultValue="enrolled" className="mt-4">
                          <TabsList className="grid w-full grid-cols-2">
                            <TabsTrigger value="enrolled">Enrolled ({enrollments.length})</TabsTrigger>
                            <TabsTrigger value="add">Add Students</TabsTrigger>
                          </TabsList>
                          
                          <TabsContent value="enrolled" className="space-y-2 mt-4">
                            {enrollments.length === 0 ? (
                              <p className="text-center text-muted-foreground py-8">No students enrolled</p>
                            ) : (
                              enrollments.map(enrollment => (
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
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                </div>
                              ))
                            )}
                          </TabsContent>
                          
                          <TabsContent value="add" className="space-y-2 mt-4">
                            {students.filter(s => !enrollments.some(e => e.student_id === s.user_id)).length === 0 ? (
                              <p className="text-center text-muted-foreground py-8">All students are enrolled</p>
                            ) : (
                              students
                                .filter(s => !enrollments.some(e => e.student_id === s.user_id))
                                .map(student => (
                                  <div 
                                    key={student.user_id}
                                    className="flex items-center justify-between p-3 rounded-lg bg-muted/20 border border-border/30"
                                  >
                                    <div>
                                      <p className="font-medium">{student.full_name || student.email}</p>
                                      <p className="text-sm text-muted-foreground">
                                        {student.student_id && `ID: ${student.student_id} · `}{student.email}
                                      </p>
                                    </div>
                                    <NeonButton
                                      variant="primary"
                                      size="sm"
                                      onClick={() => handleEnrollStudent(student.user_id)}
                                    >
                                      <UserPlus className="w-4 h-4" />
                                      Enroll
                                    </NeonButton>
                                  </div>
                                ))
                            )}
                          </TabsContent>
                        </Tabs>
                      </DialogContent>
                    </Dialog>
                  </div>
                </GlassCard>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CourseManagement;
