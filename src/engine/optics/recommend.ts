// Ranks the shop's IN-STOCK frames for one face: shape match first, then size fit.
import type { FaceShape, Frame, FrameShape } from '../../types';
import { frameWidthMM } from '../../types';

// Classic stylist pairings: which frame shapes flatter each face shape (best first).
export const GOOD_FOR: Record<FaceShape, FrameShape[]> = {
  oval: ['rectangle', 'square', 'aviator', 'geometric', 'round', 'cat-eye', 'browline', 'oval', 'oversized', 'rimless'],
  round: ['rectangle', 'square', 'geometric', 'browline', 'cat-eye'],
  square: ['round', 'oval', 'cat-eye', 'aviator', 'rimless'],
  heart: ['oval', 'round', 'aviator', 'rimless', 'browline'],
  long: ['oversized', 'square', 'aviator', 'round', 'geometric'],
  diamond: ['cat-eye', 'oval', 'browline', 'rimless', 'round'],
};
export const AVOID: Record<FaceShape, FrameShape[]> = {
  oval: [], round: ['round', 'oval'], square: ['square', 'rectangle', 'geometric'], heart: ['oversized', 'cat-eye'],
  long: ['rimless'], diamond: ['rectangle', 'square'],
};

export interface Scored { frame: Frame; score: number; shapeFit: 'great' | 'good' | 'ok' | 'avoid'; sizeFit: 'right' | 'small' | 'large'; widthMM: number }

export function recommend(frames: Frame[], face: FaceShape, idealWidthMM: number | null): Scored[] {
  const good = GOOD_FOR[face], bad = AVOID[face];
  return frames.filter(f => f.inStock).map(frame => {
    const i = good.indexOf(frame.shape);
    const shapeScore = i === -1 ? (bad.includes(frame.shape) ? -40 : 10) : 60 - i * 6;
    const shapeFit: Scored['shapeFit'] = i === -1 ? (bad.includes(frame.shape) ? 'avoid' : 'ok') : i < 2 ? 'great' : 'good';
    const widthMM = frameWidthMM(frame);
    let sizeScore = 0, sizeFit: Scored['sizeFit'] = 'right';
    if (idealWidthMM) {
      const diff = widthMM - idealWidthMM;
      sizeScore = 30 - Math.min(30, Math.abs(diff) * 3);
      sizeFit = diff < -5 ? 'small' : diff > 5 ? 'large' : 'right';
    }
    return { frame, score: shapeScore + sizeScore, shapeFit, sizeFit, widthMM };
  }).sort((a, b) => b.score - a.score);
}
