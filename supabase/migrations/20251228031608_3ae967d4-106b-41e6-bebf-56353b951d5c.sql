-- Allow students to enroll themselves in courses
CREATE POLICY "Students can enroll themselves in courses"
ON public.course_enrollments
FOR INSERT
WITH CHECK (auth.uid() = student_id);

-- Allow students to unenroll from courses
CREATE POLICY "Students can unenroll from courses"
ON public.course_enrollments
FOR DELETE
USING (auth.uid() = student_id);