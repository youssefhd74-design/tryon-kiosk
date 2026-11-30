// Loads Google MediaPipe face / hand tracking once and shares it across the app.
// Runs fully on the device: no API key, no per-scan cost.
import { FaceLandmarker, FilesetResolver, HandLandmarker, type NormalizedLandmark } from '@mediapipe/tasks-vision';

const WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm';
const FACE = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
const HAND = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

export type Lm = NormalizedLandmark[];
let fileset: Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>> | null = null;
let face: Promise<FaceLandmarker> | null = null;
let hand: Promise<HandLandmarker> | null = null;

async function files() { return (fileset ||= await FilesetResolver.forVisionTasks(WASM)) }
async function make<T>(create: (delegate: 'GPU' | 'CPU') => Promise<T>) {
  try { return await create('GPU') } catch { return await create('CPU') }
}
export function loadFace() {
  return (face ||= files().then(fs => make(delegate => FaceLandmarker.createFromOptions(fs, {
    baseOptions: { modelAssetPath: FACE, delegate }, runningMode: 'VIDEO', numFaces: 1,
  }))));
}
export function loadHand() {
  return (hand ||= files().then(fs => make(delegate => HandLandmarker.createFromOptions(fs, {
    baseOptions: { modelAssetPath: HAND, delegate }, runningMode: 'VIDEO', numHands: 2,
  }))));
}

/** Front camera, 720p. Throws a readable message. */
export async function openCamera(video: HTMLVideoElement) {
  if (!/^(https:|file:)$/.test(location.protocol) && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname))
    throw new Error('The camera only works on an https:// link.');
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser cannot open the camera. Use Chrome, Edge or Safari.');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } }, audio: false });
    video.srcObject = stream; video.muted = true; video.playsInline = true; await video.play();
    return stream;
  } catch (e) {
    const n = (e as Error)?.name;
    if (n === 'NotAllowedError') throw new Error('Camera permission was blocked. Allow the camera for this site and reload.');
    if (n === 'NotFoundError') throw new Error('No camera found on this device.');
    throw e;
  }
}
export function closeCamera(video: HTMLVideoElement | null) {
  const s = video?.srcObject as MediaStream | null; s?.getTracks().forEach(t => t.stop()); if (video) video.srcObject = null;
}
