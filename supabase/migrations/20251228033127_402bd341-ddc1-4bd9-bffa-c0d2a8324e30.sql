-- Allow professors to insert courses (they can only insert with themselves as professor)
CREATE POLICY "Professors can create their own courses"
ON public.courses
FOR INSERT
TO authenticated
WITH CHECK (
  has_role(auth.uid(), 'professor'::app_role) AND professor_id = auth.uid()
);

-- Allow professors to delete their own courses
CREATE POLICY "Professors can delete their own courses"
ON public.courses
FOR DELETE
TO authenticated
USING (
  has_role(auth.uid(), 'professor'::app_role) AND professor_id = auth.uid()
);

-- Allow professors to manage enrollments for their courses
CREATE POLICY "Professors can manage enrollments for their courses"
ON public.course_enrollments
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM courses
    WHERE courses.id = course_enrollments.course_id
    AND courses.professor_id = auth.uid()
  )
);
