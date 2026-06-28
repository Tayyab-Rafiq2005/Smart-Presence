// Face comparison utilities using cosine similarity

interface FaceEncoding {
  encoding: number[];
  landmarks: {
    leftEye: number[];
    rightEye: number[];
    nose: number[];
    mouth: number[];
    jawline?: number[];
  };
  confidence: number;
  detectionMethod?: string;
}

// Calculate cosine similarity between two vectors
export const cosineSimilarity = (a: number[], b: number[]): number => {
  if (a.length !== b.length) {
    // If lengths don't match, pad the shorter array
    const maxLen = Math.max(a.length, b.length);
    a = [...a, ...new Array(maxLen - a.length).fill(0)];
    b = [...b, ...new Array(maxLen - b.length).fill(0)];
  }

  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  const denominator = Math.sqrt(normA) * Math.sqrt(normB);
  if (denominator === 0) return 0;

  return dotProduct / denominator;
};

// Calculate Euclidean distance between two vectors
export const euclideanDistance = (a: number[], b: number[]): number => {
  if (a.length !== b.length) {
    const maxLen = Math.max(a.length, b.length);
    a = [...a, ...new Array(maxLen - a.length).fill(0)];
    b = [...b, ...new Array(maxLen - b.length).fill(0)];
  }

  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const diff = a[i] - b[i];
    sum += diff * diff;
  }

  return Math.sqrt(sum);
};

// Compare landmark positions
export const compareLandmarks = (
  landmarks1: FaceEncoding['landmarks'],
  landmarks2: FaceEncoding['landmarks']
): number => {
  const keys = ['leftEye', 'rightEye', 'nose', 'mouth'] as const;
  let totalDistance = 0;
  let count = 0;

  for (const key of keys) {
    if (landmarks1[key] && landmarks2[key]) {
      const dx = landmarks1[key][0] - landmarks2[key][0];
      const dy = landmarks1[key][1] - landmarks2[key][1];
      totalDistance += Math.sqrt(dx * dx + dy * dy);
      count++;
    }
  }

  // Return similarity score (lower distance = higher similarity)
  // Normalize to 0-1 range where 1 is identical
  const avgDistance = count > 0 ? totalDistance / count : 1;
  return Math.max(0, 1 - avgDistance * 2); // Scale factor for normalization
};

// Main face comparison function
export const compareFaces = (
  capturedFace: FaceEncoding,
  enrolledFace: FaceEncoding
): { match: boolean; confidence: number; details: string } => {
  // Compare encodings using cosine similarity
  const encodingSimilarity = cosineSimilarity(
    capturedFace.encoding,
    enrolledFace.encoding
  );

  // Compare landmarks
  const landmarkSimilarity = compareLandmarks(
    capturedFace.landmarks,
    enrolledFace.landmarks
  );

  // Combined confidence score (weighted average)
  const combinedConfidence = encodingSimilarity * 0.7 + landmarkSimilarity * 0.3;

  // Threshold for face match (adjustable based on security requirements)
  const MATCH_THRESHOLD = 0.65;

  const match = combinedConfidence >= MATCH_THRESHOLD;
  const confidencePercentage = Math.round(combinedConfidence * 100);

  let details = '';
  if (match) {
    if (confidencePercentage >= 90) {
      details = 'Excellent match - high confidence';
    } else if (confidencePercentage >= 80) {
      details = 'Good match - confident verification';
    } else if (confidencePercentage >= 70) {
      details = 'Acceptable match - verified';
    } else {
      details = 'Marginal match - please try again if issues persist';
    }
  } else {
    details = `Face not recognized. Similarity: ${confidencePercentage}%`;
  }

  return {
    match,
    confidence: combinedConfidence,
    details,
  };
};

// Validate face data structure
export const isValidFaceData = (data: any): data is FaceEncoding => {
  return (
    data &&
    Array.isArray(data.encoding) &&
    data.landmarks &&
    typeof data.confidence === 'number'
  );
};
