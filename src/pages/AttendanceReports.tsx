import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import Navbar from "@/components/layout/Navbar";
import GlassCard from "@/components/ui/GlassCard";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { format, subDays, startOfMonth, endOfMonth } from "date-fns";
import { CalendarIcon, BarChart3, TrendingUp, Users, BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import { DateRange } from "react-day-picker";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { toast } from "sonner";

interface Course {
  id: string;
  name: string;
  code: string;
}

interface AttendanceData {
  date: string;
  present: number;
  absent: number;
  late: number;
  total: number;
  rate: number;
}

interface CourseAttendance {
  name: string;
  code: string;
  rate: number;
  present: number;
  total: number;
}

interface StudentAttendance {
  name: string;
  studentId: string;
  rate: number;
  present: number;
  total: number;
}

const COLORS = ["hsl(var(--chart-1))", "hsl(var(--chart-2))", "hsl(var(--chart-3))", "hsl(var(--chart-4))"];

export default function AttendanceReports() {
  const { user, role, loading } = useAuth();
  const navigate = useNavigate();
  
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<string>("all");
  const [dateRange, setDateRange] = useState<DateRange | undefined>({
    from: startOfMonth(new Date()),
    to: endOfMonth(new Date()),
  });
  const [viewMode, setViewMode] = useState<"daily" | "course" | "student">("daily");
  
  const [dailyData, setDailyData] = useState<AttendanceData[]>([]);
  const [courseData, setCourseData] = useState<CourseAttendance[]>([]);
  const [studentData, setStudentData] = useState<StudentAttendance[]>([]);
  const [statusDistribution, setStatusDistribution] = useState<{ name: string; value: number }[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!loading && !user) {
      navigate("/login");
    } else if (!loading && role === "student") {
      navigate("/student");
    }
  }, [user, role, loading, navigate]);

  useEffect(() => {
    fetchCourses();
  }, []);

  useEffect(() => {
    if (dateRange?.from && dateRange?.to) {
      fetchAttendanceData();
    }
  }, [selectedCourse, dateRange, viewMode]);

  const fetchCourses = async () => {
    const { data, error } = await supabase
      .from("courses")
      .select("id, name, code")
      .order("name");

    if (error) {
      toast.error("Failed to load courses");
      return;
    }
    setCourses(data || []);
  };

  const fetchAttendanceData = async () => {
    setIsLoading(true);
    
    try {
      let query = supabase
        .from("attendance_records")
        .select(`
          id,
          status,
          marked_at,
          student_id,
          session_id,
          attendance_sessions!inner (
            id,
            date,
            course_id,
            courses!inner (
              id,
              name,
              code
            )
          )
        `)
        .gte("marked_at", dateRange?.from?.toISOString() || "")
        .lte("marked_at", dateRange?.to?.toISOString() || "");

      if (selectedCourse !== "all") {
        query = query.eq("attendance_sessions.course_id", selectedCourse);
      }

      const { data: records, error } = await query;

      if (error) {
        console.error("Error fetching attendance:", error);
        toast.error("Failed to load attendance data");
        setIsLoading(false);
        return;
      }

      // Process daily data
      const dailyMap = new Map<string, { present: number; absent: number; late: number; total: number }>();
      const courseMap = new Map<string, { name: string; code: string; present: number; total: number }>();
      const studentMap = new Map<string, { present: number; total: number }>();
      let totalPresent = 0, totalAbsent = 0, totalLate = 0;

      records?.forEach((record: any) => {
        const date = format(new Date(record.marked_at), "MMM dd");
        const courseId = record.attendance_sessions.course_id;
        const courseName = record.attendance_sessions.courses.name;
        const courseCode = record.attendance_sessions.courses.code;
        
        // Daily aggregation
        if (!dailyMap.has(date)) {
          dailyMap.set(date, { present: 0, absent: 0, late: 0, total: 0 });
        }
        const daily = dailyMap.get(date)!;
        daily.total++;
        if (record.status === "present") {
          daily.present++;
          totalPresent++;
        } else if (record.status === "absent") {
          daily.absent++;
          totalAbsent++;
        } else if (record.status === "late") {
          daily.late++;
          totalLate++;
        }

        // Course aggregation
        if (!courseMap.has(courseId)) {
          courseMap.set(courseId, { name: courseName, code: courseCode, present: 0, total: 0 });
        }
        const course = courseMap.get(courseId)!;
        course.total++;
        if (record.status === "present" || record.status === "late") {
          course.present++;
        }

        // Student aggregation
        if (!studentMap.has(record.student_id)) {
          studentMap.set(record.student_id, { present: 0, total: 0 });
        }
        const student = studentMap.get(record.student_id)!;
        student.total++;
        if (record.status === "present" || record.status === "late") {
          student.present++;
        }
      });

      // Convert to arrays
      const dailyArray = Array.from(dailyMap.entries())
        .map(([date, data]) => ({
          date,
          ...data,
          rate: data.total > 0 ? Math.round((data.present / data.total) * 100) : 0,
        }))
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

      const courseArray = Array.from(courseMap.entries())
        .map(([_, data]) => ({
          ...data,
          rate: data.total > 0 ? Math.round((data.present / data.total) * 100) : 0,
        }))
        .sort((a, b) => b.rate - a.rate);

      // Fetch student profiles for names
      const studentIds = Array.from(studentMap.keys());
      let studentArray: StudentAttendance[] = [];
      
      if (studentIds.length > 0) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("user_id, full_name, student_id")
          .in("user_id", studentIds);

        studentArray = Array.from(studentMap.entries())
          .map(([userId, data]) => {
            const profile = profiles?.find(p => p.user_id === userId);
            return {
              name: profile?.full_name || "Unknown",
              studentId: profile?.student_id || userId.slice(0, 8),
              ...data,
              rate: data.total > 0 ? Math.round((data.present / data.total) * 100) : 0,
            };
          })
          .sort((a, b) => b.rate - a.rate);
      }

      setDailyData(dailyArray);
      setCourseData(courseArray);
      setStudentData(studentArray);
      setStatusDistribution([
        { name: "Present", value: totalPresent },
        { name: "Absent", value: totalAbsent },
        { name: "Late", value: totalLate },
      ].filter(d => d.value > 0));

    } catch (error) {
      console.error("Error processing attendance:", error);
      toast.error("Failed to process attendance data");
    }
    
    setIsLoading(false);
  };

  const overallRate = dailyData.length > 0
    ? Math.round(dailyData.reduce((sum, d) => sum + d.present, 0) / dailyData.reduce((sum, d) => sum + d.total, 0) * 100)
    : 0;

  const totalRecords = dailyData.reduce((sum, d) => sum + d.total, 0);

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
      
      <main className="container mx-auto px-4 py-8">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-foreground flex items-center gap-2">
              <BarChart3 className="h-8 w-8 text-primary" />
              Attendance Reports
            </h1>
            <p className="text-muted-foreground mt-1">
              Analyze attendance trends and patterns
            </p>
          </div>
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
              <label className="text-sm font-medium text-foreground">Date Range</label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-[280px] justify-start text-left font-normal",
                      !dateRange && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {dateRange?.from ? (
                      dateRange.to ? (
                        <>
                          {format(dateRange.from, "LLL dd, y")} -{" "}
                          {format(dateRange.to, "LLL dd, y")}
                        </>
                      ) : (
                        format(dateRange.from, "LLL dd, y")
                      )
                    ) : (
                      <span>Pick a date range</span>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    initialFocus
                    mode="range"
                    defaultMonth={dateRange?.from}
                    selected={dateRange}
                    onSelect={setDateRange}
                    numberOfMonths={2}
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">View By</label>
              <Select value={viewMode} onValueChange={(v: "daily" | "course" | "student") => setViewMode(v)}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">Daily Trend</SelectItem>
                  <SelectItem value="course">By Course</SelectItem>
                  <SelectItem value="student">By Student</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDateRange({ from: subDays(new Date(), 7), to: new Date() })}
              >
                Last 7 Days
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDateRange({ from: subDays(new Date(), 30), to: new Date() })}
              >
                Last 30 Days
              </Button>
            </div>
          </div>
        </GlassCard>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <GlassCard className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/20">
                <TrendingUp className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Overall Rate</p>
                <p className="text-2xl font-bold text-foreground">{overallRate}%</p>
              </div>
            </div>
          </GlassCard>

          <GlassCard className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-chart-1/20">
                <Users className="h-5 w-5 text-chart-1" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Records</p>
                <p className="text-2xl font-bold text-foreground">{totalRecords}</p>
              </div>
            </div>
          </GlassCard>

          <GlassCard className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-chart-2/20">
                <BookOpen className="h-5 w-5 text-chart-2" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Courses</p>
                <p className="text-2xl font-bold text-foreground">{courseData.length}</p>
              </div>
            </div>
          </GlassCard>

          <GlassCard className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-chart-3/20">
                <Users className="h-5 w-5 text-chart-3" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Students</p>
                <p className="text-2xl font-bold text-foreground">{studentData.length}</p>
              </div>
            </div>
          </GlassCard>
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Chart */}
          <GlassCard className="p-6 lg:col-span-2">
            <h3 className="text-lg font-semibold text-foreground mb-4">
              {viewMode === "daily" && "Daily Attendance Trend"}
              {viewMode === "course" && "Attendance by Course"}
              {viewMode === "student" && "Top Students by Attendance"}
            </h3>
            
            {isLoading ? (
              <div className="h-[300px] flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            ) : (
              <div className="h-[300px]">
                {viewMode === "daily" && dailyData.length > 0 && (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={dailyData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                      <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "hsl(var(--card))",
                          border: "1px solid hsl(var(--border))",
                          borderRadius: "8px",
                        }}
                      />
                      <Legend />
                      <Line
                        type="monotone"
                        dataKey="present"
                        stroke="hsl(var(--chart-1))"
                        strokeWidth={2}
                        dot={{ fill: "hsl(var(--chart-1))" }}
                        name="Present"
                      />
                      <Line
                        type="monotone"
                        dataKey="absent"
                        stroke="hsl(var(--chart-2))"
                        strokeWidth={2}
                        dot={{ fill: "hsl(var(--chart-2))" }}
                        name="Absent"
                      />
                      <Line
                        type="monotone"
                        dataKey="late"
                        stroke="hsl(var(--chart-3))"
                        strokeWidth={2}
                        dot={{ fill: "hsl(var(--chart-3))" }}
                        name="Late"
                      />
                    </LineChart>
                  </ResponsiveContainer>
                )}

                {viewMode === "course" && courseData.length > 0 && (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={courseData.slice(0, 10)} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis type="number" domain={[0, 100]} stroke="hsl(var(--muted-foreground))" fontSize={12} />
                      <YAxis dataKey="code" type="category" stroke="hsl(var(--muted-foreground))" fontSize={12} width={80} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "hsl(var(--card))",
                          border: "1px solid hsl(var(--border))",
                          borderRadius: "8px",
                        }}
                        formatter={(value: number) => [`${value}%`, "Attendance Rate"]}
                      />
                      <Bar dataKey="rate" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}

                {viewMode === "student" && studentData.length > 0 && (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={studentData.slice(0, 10)} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis type="number" domain={[0, 100]} stroke="hsl(var(--muted-foreground))" fontSize={12} />
                      <YAxis dataKey="name" type="category" stroke="hsl(var(--muted-foreground))" fontSize={12} width={100} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "hsl(var(--card))",
                          border: "1px solid hsl(var(--border))",
                          borderRadius: "8px",
                        }}
                        formatter={(value: number) => [`${value}%`, "Attendance Rate"]}
                      />
                      <Bar dataKey="rate" fill="hsl(var(--chart-1))" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}

                {((viewMode === "daily" && dailyData.length === 0) ||
                  (viewMode === "course" && courseData.length === 0) ||
                  (viewMode === "student" && studentData.length === 0)) && (
                  <div className="h-full flex items-center justify-center text-muted-foreground">
                    No data available for selected filters
                  </div>
                )}
              </div>
            )}
          </GlassCard>

          {/* Pie Chart */}
          <GlassCard className="p-6">
            <h3 className="text-lg font-semibold text-foreground mb-4">Status Distribution</h3>
            
            {isLoading ? (
              <div className="h-[300px] flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            ) : statusDistribution.length > 0 ? (
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusDistribution}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {statusDistribution.map((_, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "8px",
                      }}
                    />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                No data available
              </div>
            )}
          </GlassCard>
        </div>

        {/* Data Table */}
        <GlassCard className="p-6 mt-6">
          <h3 className="text-lg font-semibold text-foreground mb-4">
            {viewMode === "daily" && "Daily Breakdown"}
            {viewMode === "course" && "Course Details"}
            {viewMode === "student" && "Student Details"}
          </h3>
          
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  {viewMode === "daily" && (
                    <>
                      <th className="text-left py-3 px-4 text-muted-foreground font-medium">Date</th>
                      <th className="text-left py-3 px-4 text-muted-foreground font-medium">Present</th>
                      <th className="text-left py-3 px-4 text-muted-foreground font-medium">Absent</th>
                      <th className="text-left py-3 px-4 text-muted-foreground font-medium">Late</th>
                      <th className="text-left py-3 px-4 text-muted-foreground font-medium">Total</th>
                      <th className="text-left py-3 px-4 text-muted-foreground font-medium">Rate</th>
                    </>
                  )}
                  {viewMode === "course" && (
                    <>
                      <th className="text-left py-3 px-4 text-muted-foreground font-medium">Code</th>
                      <th className="text-left py-3 px-4 text-muted-foreground font-medium">Course</th>
                      <th className="text-left py-3 px-4 text-muted-foreground font-medium">Present</th>
                      <th className="text-left py-3 px-4 text-muted-foreground font-medium">Total</th>
                      <th className="text-left py-3 px-4 text-muted-foreground font-medium">Rate</th>
                    </>
                  )}
                  {viewMode === "student" && (
                    <>
                      <th className="text-left py-3 px-4 text-muted-foreground font-medium">Student ID</th>
                      <th className="text-left py-3 px-4 text-muted-foreground font-medium">Name</th>
                      <th className="text-left py-3 px-4 text-muted-foreground font-medium">Present</th>
                      <th className="text-left py-3 px-4 text-muted-foreground font-medium">Total</th>
                      <th className="text-left py-3 px-4 text-muted-foreground font-medium">Rate</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {viewMode === "daily" && dailyData.map((row, i) => (
                  <tr key={i} className="border-b border-border/50 hover:bg-muted/20">
                    <td className="py-3 px-4 text-foreground">{row.date}</td>
                    <td className="py-3 px-4 text-chart-1">{row.present}</td>
                    <td className="py-3 px-4 text-chart-2">{row.absent}</td>
                    <td className="py-3 px-4 text-chart-3">{row.late}</td>
                    <td className="py-3 px-4 text-foreground">{row.total}</td>
                    <td className="py-3 px-4">
                      <span className={cn(
                        "px-2 py-1 rounded-full text-xs font-medium",
                        row.rate >= 80 ? "bg-green-500/20 text-green-400" :
                        row.rate >= 60 ? "bg-yellow-500/20 text-yellow-400" :
                        "bg-red-500/20 text-red-400"
                      )}>
                        {row.rate}%
                      </span>
                    </td>
                  </tr>
                ))}
                {viewMode === "course" && courseData.map((row, i) => (
                  <tr key={i} className="border-b border-border/50 hover:bg-muted/20">
                    <td className="py-3 px-4 text-foreground font-mono">{row.code}</td>
                    <td className="py-3 px-4 text-foreground">{row.name}</td>
                    <td className="py-3 px-4 text-chart-1">{row.present}</td>
                    <td className="py-3 px-4 text-foreground">{row.total}</td>
                    <td className="py-3 px-4">
                      <span className={cn(
                        "px-2 py-1 rounded-full text-xs font-medium",
                        row.rate >= 80 ? "bg-green-500/20 text-green-400" :
                        row.rate >= 60 ? "bg-yellow-500/20 text-yellow-400" :
                        "bg-red-500/20 text-red-400"
                      )}>
                        {row.rate}%
                      </span>
                    </td>
                  </tr>
                ))}
                {viewMode === "student" && studentData.map((row, i) => (
                  <tr key={i} className="border-b border-border/50 hover:bg-muted/20">
                    <td className="py-3 px-4 text-foreground font-mono">{row.studentId}</td>
                    <td className="py-3 px-4 text-foreground">{row.name}</td>
                    <td className="py-3 px-4 text-chart-1">{row.present}</td>
                    <td className="py-3 px-4 text-foreground">{row.total}</td>
                    <td className="py-3 px-4">
                      <span className={cn(
                        "px-2 py-1 rounded-full text-xs font-medium",
                        row.rate >= 80 ? "bg-green-500/20 text-green-400" :
                        row.rate >= 60 ? "bg-yellow-500/20 text-yellow-400" :
                        "bg-red-500/20 text-red-400"
                      )}>
                        {row.rate}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            
            {((viewMode === "daily" && dailyData.length === 0) ||
              (viewMode === "course" && courseData.length === 0) ||
              (viewMode === "student" && studentData.length === 0)) && !isLoading && (
              <div className="py-8 text-center text-muted-foreground">
                No data available for selected filters
              </div>
            )}
          </div>
        </GlassCard>
      </main>
    </div>
  );
}
