import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import Navbar from "@/components/layout/Navbar";
import GlassCard from "@/components/ui/GlassCard";
import NeonButton from "@/components/ui/NeonButton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { 
  Clock, 
  Play, 
  Square, 
  Plus, 
  Users, 
  Calendar,
  CheckCircle2,
  XCircle,
  Loader2 
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface Course {
  id: string;
  name: string;
  code: string;
}

interface Session {
  id: string;
  course_id: string;
  date: string;
  start_time: string;
  end_time: string | null;
  status: string;
  created_by: string | null;
  courses: {
    name: string;
    code: string;
  };
  attendance_count?: number;
}

export default function SessionManagement() {
  const { user, role, loading } = useAuth();
  const navigate = useNavigate();
  
  const [courses, setCourses] = useState<Course[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [newSessionCourse, setNewSessionCourse] = useState<string>("");
  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      navigate("/login");
    } else if (!loading && role === "student") {
      navigate("/student");
    }
  }, [user, role, loading, navigate]);

  useEffect(() => {
    if (user) {
      fetchCourses();
      fetchSessions();
    }
  }, [user]);

  useEffect(() => {
    fetchSessions();
  }, [selectedCourse, statusFilter]);

  const fetchCourses = async () => {
    let query = supabase
      .from("courses")
      .select("id, name, code")
      .order("name");

    if (role === "professor") {
      query = query.eq("professor_id", user?.id);
    }

    const { data, error } = await query;

    if (error) {
      toast.error("Failed to load courses");
      return;
    }
    setCourses(data || []);
  };

  const fetchSessions = async () => {
    setIsLoading(true);
    
    try {
      let query = supabase
        .from("attendance_sessions")
        .select(`
          id,
          course_id,
          date,
          start_time,
          end_time,
          status,
          created_by,
          courses!inner (
            name,
            code
          )
        `)
        .order("start_time", { ascending: false });

      if (selectedCourse !== "all") {
        query = query.eq("course_id", selectedCourse);
      }

      if (statusFilter !== "all") {
        query = query.eq("status", statusFilter);
      }

      if (role === "professor") {
        query = query.eq("courses.professor_id", user?.id);
      }

      const { data, error } = await query;

      if (error) {
        console.error("Error fetching sessions:", error);
        toast.error("Failed to load sessions");
        setIsLoading(false);
        return;
      }

      // Get attendance counts for each session
      const sessionsWithCounts = await Promise.all(
        (data || []).map(async (session: any) => {
          const { count } = await supabase
            .from("attendance_records")
            .select("*", { count: "exact", head: true })
            .eq("session_id", session.id);

          return {
            ...session,
            attendance_count: count || 0,
          };
        })
      );

      setSessions(sessionsWithCounts);
    } catch (error) {
      console.error("Error processing sessions:", error);
      toast.error("Failed to process sessions");
    }
    
    setIsLoading(false);
  };

  const createSession = async () => {
    if (!newSessionCourse) {
      toast.error("Please select a course");
      return;
    }

    setIsCreating(true);

    const { data, error } = await supabase
      .from("attendance_sessions")
      .insert({
        course_id: newSessionCourse,
        created_by: user?.id,
        status: "active",
        date: new Date().toISOString().split("T")[0],
        start_time: new Date().toISOString(),
      })
      .select()
      .single();

    if (error) {
      console.error("Error creating session:", error);
      toast.error("Failed to create session");
      setIsCreating(false);
      return;
    }

    toast.success("Session created and started!");
    setDialogOpen(false);
    setNewSessionCourse("");
    setIsCreating(false);
    fetchSessions();
  };

  const startSession = async (sessionId: string) => {
    const { error } = await supabase
      .from("attendance_sessions")
      .update({
        status: "active",
        start_time: new Date().toISOString(),
      })
      .eq("id", sessionId);

    if (error) {
      toast.error("Failed to start session");
      return;
    }

    toast.success("Session started!");
    fetchSessions();
  };

  const endSession = async (sessionId: string) => {
    const { error } = await supabase
      .from("attendance_sessions")
      .update({
        status: "completed",
        end_time: new Date().toISOString(),
      })
      .eq("id", sessionId);

    if (error) {
      toast.error("Failed to end session");
      return;
    }

    toast.success("Session ended!");
    fetchSessions();
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return (
          <span className="flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-green-500/20 text-green-400">
            <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
            Active
          </span>
        );
      case "completed":
        return (
          <span className="flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-blue-500/20 text-blue-400">
            <CheckCircle2 className="w-3 h-3" />
            Completed
          </span>
        );
      case "scheduled":
        return (
          <span className="flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-yellow-500/20 text-yellow-400">
            <Clock className="w-3 h-3" />
            Scheduled
          </span>
        );
      default:
        return (
          <span className="flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-muted text-muted-foreground">
            {status}
          </span>
        );
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      <main className="container mx-auto px-4 py-8 pt-24">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-foreground flex items-center gap-2">
              <Clock className="h-8 w-8 text-primary" />
              Session Management
            </h1>
            <p className="text-muted-foreground mt-1">
              Create and manage attendance sessions
            </p>
          </div>

          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <NeonButton variant="primary">
                <Plus className="w-4 h-4 mr-2" />
                New Session
              </NeonButton>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Create New Session</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-foreground">
                    Select Course
                  </label>
                  <Select value={newSessionCourse} onValueChange={setNewSessionCourse}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose a course" />
                    </SelectTrigger>
                    <SelectContent>
                      {courses.map((course) => (
                        <SelectItem key={course.id} value={course.id}>
                          {course.code} - {course.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <p className="text-sm text-muted-foreground">
                  The session will start immediately when created.
                </p>
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setDialogOpen(false)}>
                    Cancel
                  </Button>
                  <NeonButton
                    variant="primary"
                    onClick={createSession}
                    disabled={isCreating || !newSessionCourse}
                  >
                    {isCreating ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Creating...
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4 mr-2" />
                        Create & Start
                      </>
                    )}
                  </NeonButton>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* Filters */}
        <GlassCard className="p-6 mb-6">
          <div className="flex flex-wrap gap-4 items-end">
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Course</label>
              <Select value={selectedCourse} onValueChange={setSelectedCourse}>
                <SelectTrigger className="w-[200px]">
                  <SelectValue placeholder="Select course" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Courses</SelectItem>
                  {courses.map((course) => (
                    <SelectItem key={course.id} value={course.id}>
                      {course.code} - {course.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Status</label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="scheduled">Scheduled</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </GlassCard>

        {/* Active Sessions */}
        {sessions.filter(s => s.status === "active").length > 0 && (
          <div className="mb-6">
            <h2 className="text-xl font-semibold text-foreground mb-4 flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-green-400 animate-pulse" />
              Active Sessions
            </h2>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {sessions
                .filter(s => s.status === "active")
                .map((session) => (
                  <GlassCard key={session.id} className="p-5">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <span className="font-mono text-sm text-primary">
                          {session.courses.code}
                        </span>
                        <h3 className="font-semibold text-foreground">
                          {session.courses.name}
                        </h3>
                      </div>
                      {getStatusBadge(session.status)}
                    </div>
                    
                    <div className="space-y-2 text-sm text-muted-foreground mb-4">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4" />
                        {format(new Date(session.date), "MMM dd, yyyy")}
                      </div>
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4" />
                        Started {format(new Date(session.start_time), "h:mm a")}
                      </div>
                      <div className="flex items-center gap-2">
                        <Users className="w-4 h-4" />
                        {session.attendance_count} students marked
                      </div>
                    </div>

                    <NeonButton
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={() => endSession(session.id)}
                    >
                      <Square className="w-4 h-4 mr-2" />
                      End Session
                    </NeonButton>
                  </GlassCard>
                ))}
            </div>
          </div>
        )}

        {/* Sessions Table */}
        <GlassCard className="p-6">
          <h2 className="text-xl font-semibold text-foreground mb-4">
            All Sessions
          </h2>
          
          {isLoading ? (
            <div className="py-12 flex items-center justify-center">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : sessions.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground">
              <Clock className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>No sessions found</p>
              <p className="text-sm mt-1">Create a new session to get started</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-3 px-4 text-muted-foreground font-medium">Course</th>
                    <th className="text-left py-3 px-4 text-muted-foreground font-medium">Date</th>
                    <th className="text-left py-3 px-4 text-muted-foreground font-medium">Start Time</th>
                    <th className="text-left py-3 px-4 text-muted-foreground font-medium">End Time</th>
                    <th className="text-left py-3 px-4 text-muted-foreground font-medium">Attendance</th>
                    <th className="text-left py-3 px-4 text-muted-foreground font-medium">Status</th>
                    <th className="text-left py-3 px-4 text-muted-foreground font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {sessions.map((session) => (
                    <tr 
                      key={session.id} 
                      className="border-b border-border/50 hover:bg-muted/20"
                    >
                      <td className="py-3 px-4">
                        <div>
                          <span className="font-mono text-sm text-primary">
                            {session.courses.code}
                          </span>
                          <p className="text-foreground">{session.courses.name}</p>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-foreground">
                        {format(new Date(session.date), "MMM dd, yyyy")}
                      </td>
                      <td className="py-3 px-4 text-foreground">
                        {format(new Date(session.start_time), "h:mm a")}
                      </td>
                      <td className="py-3 px-4 text-foreground">
                        {session.end_time 
                          ? format(new Date(session.end_time), "h:mm a")
                          : "—"
                        }
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <Users className="w-4 h-4 text-muted-foreground" />
                          <span className="text-foreground">{session.attendance_count}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        {getStatusBadge(session.status)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          {session.status === "scheduled" && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => startSession(session.id)}
                              className="text-green-400 border-green-400/30 hover:bg-green-400/10"
                            >
                              <Play className="w-4 h-4" />
                            </Button>
                          )}
                          {session.status === "active" && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => endSession(session.id)}
                              className="text-red-400 border-red-400/30 hover:bg-red-400/10"
                            >
                              <Square className="w-4 h-4" />
                            </Button>
                          )}
                          {session.status === "completed" && (
                            <span className="text-sm text-muted-foreground">—</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </GlassCard>
      </main>
    </div>
  );
}
