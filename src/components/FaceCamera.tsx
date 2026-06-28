import React, { useRef, useEffect, useState, useCallback } from 'react';
import { Camera, CheckCircle, AlertCircle, Eye, EyeOff } from 'lucide-react';
import NeonButton from '@/components/ui/NeonButton';
import GlassCard from '@/components/ui/GlassCard';
import { FaceMesh, Results } from '@mediapipe/face_mesh';
import { Camera as MediaPipeCamera } from '@mediapipe/camera_utils';

interface FaceCameraProps {
  onCapture: (imageData: string, faceData: any) => void;
  mode: 'enroll' | 'verify';
  isProcessing?: boolean;
}

// Eye landmark indices for blink detection
const LEFT_EYE_UPPER = [159, 145];
const LEFT_EYE_LOWER = [145, 159];
const RIGHT_EYE_UPPER = [386, 374];
const RIGHT_EYE_LOWER = [374, 386];

// Calculate Eye Aspect Ratio (EAR) for blink detection
const calculateEAR = (landmarks: any[], upperIndices: number[], lowerIndices: number[]): number => {
  const upper = landmarks[upperIndices[0]];
  const lower = landmarks[lowerIndices[0]];
  return Math.abs(upper.y - lower.y);
};

const FaceCamera: React.FC<FaceCameraProps> = ({ onCapture, mode, isProcessing = false }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const faceMeshRef = useRef<FaceMesh | null>(null);
  const cameraRef = useRef<MediaPipeCamera | null>(null);
  const lastLandmarksRef = useRef<any[] | null>(null);
  
  const [isStreaming, setIsStreaming] = useState(false);
  const [faceDetected, setFaceDetected] = useState(false);
  const [blinkCount, setBlinkCount] = useState(0);
  const [livenessVerified, setLivenessVerified] = useState(false);
  const [instruction, setInstruction] = useState('Loading face detection...');
  const [eyesClosed, setEyesClosed] = useState(false);
  const [isModelLoading, setIsModelLoading] = useState(true);
  
  const blinkThreshold = mode === 'enroll' ? 2 : 1;
  const eyesClosedRef = useRef(false);
  const blinkCountRef = useRef(0);
  const livenessVerifiedRef = useRef(false);

  // Initialize MediaPipe FaceMesh
  useEffect(() => {
    const initFaceMesh = async () => {
      try {
        const faceMesh = new FaceMesh({
          locateFile: (file) => {
            return `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`;
          },
        });

        faceMesh.setOptions({
          maxNumFaces: 1,
          refineLandmarks: true,
          minDetectionConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });

        faceMesh.onResults((results: Results) => {
          handleFaceResults(results);
        });

        await faceMesh.initialize();
        faceMeshRef.current = faceMesh;
        setIsModelLoading(false);
        setInstruction('Starting camera...');
      } catch (error) {
        console.error('Error initializing FaceMesh:', error);
        setInstruction('Failed to load face detection. Please refresh.');
      }
    };

    initFaceMesh();

    return () => {
      if (faceMeshRef.current) {
        faceMeshRef.current.close();
      }
    };
  }, []);

  // Handle face detection results
  const handleFaceResults = useCallback((results: Results) => {
    if (results.multiFaceLandmarks && results.multiFaceLandmarks.length > 0) {
      const landmarks = results.multiFaceLandmarks[0];
      lastLandmarksRef.current = landmarks;
      setFaceDetected(true);

      // Calculate EAR for both eyes
      const leftEAR = calculateEAR(landmarks, LEFT_EYE_UPPER, LEFT_EYE_LOWER);
      const rightEAR = calculateEAR(landmarks, RIGHT_EYE_UPPER, RIGHT_EYE_LOWER);
      const avgEAR = (leftEAR + rightEAR) / 2;

      // Blink detection threshold
      const EAR_THRESHOLD = 0.015;
      const currentlyBlinking = avgEAR < EAR_THRESHOLD;

      if (currentlyBlinking && !eyesClosedRef.current) {
        eyesClosedRef.current = true;
        setEyesClosed(true);
      } else if (!currentlyBlinking && eyesClosedRef.current) {
        eyesClosedRef.current = false;
        setEyesClosed(false);
        
        if (!livenessVerifiedRef.current) {
          blinkCountRef.current += 1;
          setBlinkCount(blinkCountRef.current);
          
          if (blinkCountRef.current >= blinkThreshold) {
            livenessVerifiedRef.current = true;
            setLivenessVerified(true);
            setInstruction('Liveness verified! Click capture to proceed.');
          }
        }
      }

      if (!livenessVerifiedRef.current) {
        setInstruction(`Please blink ${blinkThreshold - blinkCountRef.current} more time(s)`);
      }
    } else {
      setFaceDetected(false);
      lastLandmarksRef.current = null;
      if (!livenessVerifiedRef.current) {
        setInstruction('Position your face in the frame');
      }
    }
  }, [blinkThreshold]);

  // Start camera with MediaPipe
  useEffect(() => {
    if (isModelLoading || !faceMeshRef.current || !videoRef.current) return;

    const isGetUserMediaSupported = (): boolean => {
      return (
        typeof navigator !== 'undefined' &&
        navigator.mediaDevices !== undefined &&
        typeof navigator.mediaDevices.getUserMedia === 'function'
      );
    };

    const startCamera = async () => {
      if (!isGetUserMediaSupported()) {
        console.error('getUserMedia is not available in this browser or context.');
        setInstruction(
          'Camera not supported. Open this page on HTTPS or localhost with camera access enabled.'
        );
        return;
      }

      try {
        const camera = new MediaPipeCamera(videoRef.current!, {
          onFrame: async () => {
            if (faceMeshRef.current && videoRef.current) {
              await faceMeshRef.current.send({ image: videoRef.current });
            }
          },
          width: 640,
          height: 480,
        });

        await camera.start();
        cameraRef.current = camera;
        setIsStreaming(true);
        setInstruction('Position your face in the frame');
      } catch (error) {
        console.error('Error starting camera:', error);
        setInstruction(
          'Camera access denied or not available. Ensure the browser has camera permission and the page is served securely.'
        );
      }
    };

    startCamera();

    return () => {
      if (cameraRef.current) {
        cameraRef.current.stop();
      }
    };
  }, [isModelLoading]);

  const captureImage = () => {
    if (!videoRef.current || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const video = videoRef.current;
    
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    ctx.drawImage(video, 0, 0);
    
    const imageData = canvas.toDataURL('image/jpeg', 0.9);
    
    // Generate face encoding from actual landmarks
    const landmarks = lastLandmarksRef.current;
    const faceData = landmarks ? {
      encoding: landmarks.slice(0, 128).map((lm: any) => lm.x + lm.y + lm.z),
      landmarks: {
        leftEye: [landmarks[33].x, landmarks[33].y],
        rightEye: [landmarks[263].x, landmarks[263].y],
        nose: [landmarks[1].x, landmarks[1].y],
        mouth: [landmarks[13].x, landmarks[13].y],
        jawline: [landmarks[152].x, landmarks[152].y]
      },
      confidence: 0.95,
      detectionMethod: 'mediapipe'
    } : null;

    onCapture(imageData, faceData);
  };

  return (
    <div className="space-y-6">
      <GlassCard className="relative overflow-hidden">
        <div className="relative aspect-[4/3] bg-background/50 rounded-lg overflow-hidden">
          {/* Scanning Grid Overlay */}
          <div className="absolute inset-0 scan-grid pointer-events-none z-10" />
          
          {/* Scan Line Effect */}
          {isStreaming && !livenessVerified && (
            <div className="scan-line z-20" />
          )}
          
          {/* Loading Overlay */}
          {isModelLoading && (
            <div className="absolute inset-0 flex items-center justify-center bg-background/80 z-30">
              <div className="text-center space-y-3">
                <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
                <p className="text-muted-foreground">Loading face detection...</p>
              </div>
            </div>
          )}
          
          {/* Video Feed */}
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover"
            style={{ transform: 'scaleX(-1)' }}
          />
          
          {/* Face Detection Frame */}
          <div className={`absolute inset-0 flex items-center justify-center pointer-events-none z-20`}>
            <div 
              className={`w-48 h-64 border-4 rounded-[50%] transition-all duration-300 ${
                faceDetected 
                  ? livenessVerified 
                    ? 'border-success shadow-glow' 
                    : 'border-primary animate-pulse' 
                  : 'border-muted-foreground'
              }`}
            />
          </div>

          {/* Status Indicators */}
          <div className="absolute top-4 left-4 flex items-center gap-2 z-30">
            <div className={`flex items-center gap-2 px-3 py-1 rounded-full glass-card text-sm ${
              isStreaming ? 'text-success' : 'text-muted-foreground'
            }`}>
              <div className={`w-2 h-2 rounded-full ${isStreaming ? 'bg-success animate-pulse' : 'bg-muted-foreground'}`} />
              {isStreaming ? 'Camera Active' : 'Camera Off'}
            </div>
          </div>

          {/* Face Detection Status */}
          <div className="absolute top-4 right-4 z-30">
            {faceDetected ? (
              <div className="flex items-center gap-2 px-3 py-1 rounded-full glass-card text-success text-sm">
                <CheckCircle className="w-4 h-4" />
                Face Detected
              </div>
            ) : (
              <div className="flex items-center gap-2 px-3 py-1 rounded-full glass-card text-warning text-sm">
                <AlertCircle className="w-4 h-4" />
                No Face
              </div>
            )}
          </div>

          {/* Blink Counter */}
          {mode === 'enroll' && (
            <div className="absolute bottom-4 left-4 z-30">
              <div className="flex items-center gap-2 px-3 py-1 rounded-full glass-card text-sm">
                {eyesClosed ? <EyeOff className="w-4 h-4 text-primary" /> : <Eye className="w-4 h-4 text-muted-foreground" />}
                <span className={livenessVerified ? 'text-success' : 'text-foreground'}>
                  Blinks: {blinkCount}/{blinkThreshold}
                </span>
              </div>
            </div>
          )}
        </div>

        <canvas ref={canvasRef} className="hidden" />
      </GlassCard>

      {/* Instructions */}
      <div className="text-center space-y-4">
        <p className={`font-body text-lg ${livenessVerified ? 'text-success' : 'text-foreground/80'}`}>
          {instruction}
        </p>
        
        <NeonButton
          variant={livenessVerified ? 'primary' : 'secondary'}
          size="lg"
          onClick={captureImage}
          disabled={!faceDetected || !livenessVerified || isProcessing}
          loading={isProcessing}
          className="w-full sm:w-auto"
        >
          <Camera className="w-5 h-5" />
          {mode === 'enroll' ? 'Enroll Face' : 'Verify Face'}
        </NeonButton>
      </div>
    </div>
  );
};

export default FaceCamera;
