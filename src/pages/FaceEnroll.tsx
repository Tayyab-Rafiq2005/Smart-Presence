import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import Navbar from '@/components/layout/Navbar';
import GlassCard from '@/components/ui/GlassCard';
import FaceCamera from '@/components/FaceCamera';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import confetti from 'canvas-confetti';
import { CheckCircle, Scan } from 'lucide-react';

const FaceEnroll = () => {
  const { user, setHasFaceEnrolled } = useAuth();
  const [isProcessing, setIsProcessing] = useState(false);
  const [enrolled, setEnrolled] = useState(false);
  const navigate = useNavigate();

  const handleCapture = async (imageData: string, faceData: any) => {
    if (!user) return;
    
    setIsProcessing(true);
    
    try {
      const { error } = await supabase
        .from('face_encodings')
        .upsert({
          user_id: user.id,
          encoding: faceData,
          image_url: imageData.substring(0, 100), // Store truncated for demo
        });

      if (error) throw error;

      setEnrolled(true);
      setHasFaceEnrolled(true);
      
      // Trigger confetti
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#00f3ff', '#ff00aa', '#a855f7']
      });
      
      toast.success('Face enrolled successfully!');
      
      setTimeout(() => navigate('/student'), 2000);
    } catch (error: any) {
      toast.error(error.message || 'Failed to enroll face');
    } finally {
      setIsProcessing(false);
    }
  };

  if (enrolled) {
    return (
      <div className="min-h-screen">
        <Navbar />
        <div className="pt-32 pb-12 px-4">
          <div className="container mx-auto max-w-lg">
            <GlassCard className="text-center animate-scale-in">
              <div className="w-24 h-24 mx-auto mb-6 rounded-full bg-success/20 flex items-center justify-center">
                <CheckCircle className="w-12 h-12 text-success" />
              </div>
              <h1 className="text-3xl font-display font-bold text-success mb-4">Enrollment Complete!</h1>
              <p className="text-muted-foreground">Redirecting to your dashboard...</p>
            </GlassCard>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <Navbar />
      
      <div className="pt-24 pb-12 px-4">
        <div className="container mx-auto max-w-xl">
          <div className="text-center mb-8 animate-fade-in">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-primary/20 flex items-center justify-center">
              <Scan className="w-8 h-8 text-primary" />
            </div>
            <h1 className="text-3xl font-display font-bold neon-text mb-2">Face Enrollment</h1>
            <p className="text-muted-foreground">Complete your registration by enrolling your face</p>
          </div>

          <FaceCamera onCapture={handleCapture} mode="enroll" isProcessing={isProcessing} />
        </div>
      </div>
    </div>
  );
};

export default FaceEnroll;
