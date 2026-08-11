import { useRef, useState, useCallback, useEffect } from 'react';
import Webcam from 'react-webcam';
import { uploadFile } from 'zitejs/upload';
import { adminSetLiveStatus, adminAddLiveChunk, getLiveStatus } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Badge } from '@project/components/ui/badge';
import { Separator } from '@project/components/ui/separator';
import { toast } from 'sonner';
import { Radio, Square, Video, AlertCircle, CheckCircle2 } from 'lucide-react';
import LiveVideosManager from '@/components/admin/LiveVideosManager';

function formatTime(s: number) {
  const m = Math.floor(s / 60).toString().padStart(2, '0');
  return `${m}:${(s % 60).toString().padStart(2, '0')}`;
}

function getSupportedMimeType() {
  const types = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
    'video/mp4',
  ];
  return types.find(t => MediaRecorder.isTypeSupported(t)) ?? '';
}

export default function LiveStreamPanel() {
  const webcamRef = useRef<Webcam>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);          // full video assembly
  const chunkIndexRef = useRef(0);               // streaming chunk counter
  const thumbnailUrlRef = useRef('');
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [camReady, setCamReady] = useState(false);
  const [savedVideoUrl, setSavedVideoUrl] = useState('');
  const [videosRefreshKey, setVideosRefreshKey] = useState(0);

  useEffect(() => {
    getLiveStatus({}).then(s => { if (s.liveVideoUrl) setSavedVideoUrl(s.liveVideoUrl); }).catch(() => {});
  }, []);

  /** Upload one chunk blob and push its URL to the DB for home-page streaming */
  const uploadChunk = useCallback(async (blob: Blob, index: number) => {
    try {
      const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
      const { fileUrl } = await uploadFile({ data: blob, filename: `chunk-${index}.${ext}` });
      await adminAddLiveChunk({ chunkIndex: index, chunkUrl: fileUrl });
    } catch {
      // silently skip failed chunks — stream continues
    }
  }, []);

  const handleStart = useCallback(async () => {
    const stream = webcamRef.current?.stream;
    if (!stream) { toast.error('Camera not ready. Please allow camera access.'); return; }

    try {
      // Capture thumbnail (poster for the saved video)
      const screenshot = webcamRef.current?.getScreenshot();
      if (screenshot) {
        const res = await fetch(screenshot);
        const blob = await res.blob();
        const { fileUrl } = await uploadFile({ data: blob, filename: `live-thumb-${Date.now()}.jpg` });
        thumbnailUrlRef.current = fileUrl;
      }

      const mimeType = getSupportedMimeType();
      // Tell the backend a new session is starting (clears old chunks)
      await adminSetLiveStatus({ action: 'start', mimeType });

      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];
      chunkIndexRef.current = 0;

      recorder.ondataavailable = (e) => {
        if (e.data.size < 100) return; // skip empty/tiny blobs
        chunksRef.current.push(e.data);                     // for full-video assembly
        const idx = chunkIndexRef.current++;
        uploadChunk(e.data, idx);                           // for live streaming
      };

      mediaRecorderRef.current = recorder;
      recorder.start(3000); // 3-second chunks

      setIsRecording(true);
      setRecordingTime(0);
      timerRef.current = setInterval(() => setRecordingTime(t => t + 1), 1000);
      toast.success('🔴 Live! Home page viewers now see your video feed in real-time.');
    } catch {
      toast.error('Failed to start recording');
    }
  }, [uploadChunk]);

  const handleStop = useCallback(async () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder) return;

    setIsProcessing(true);
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }

    recorder.stop();
    await new Promise<void>(resolve => { recorder.onstop = () => resolve(); });

    const mimeType = chunksRef.current[0]?.type || 'video/webm';
    const blob = new Blob(chunksRef.current, { type: mimeType });
    const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
    const title = `Live Event — ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}`;

    try {
      toast.info('Uploading full recording to Gallery…');
      const { fileUrl } = await uploadFile({ data: blob, filename: `live-full-${Date.now()}.${ext}` });
      await adminSetLiveStatus({
        action: 'stop',
        videoUrl: fileUrl,
        thumbnailUrl: thumbnailUrlRef.current,
        title,
      });
      setSavedVideoUrl(fileUrl);
      setVideosRefreshKey(k => k + 1);
      toast.success('✅ Recording saved to "Live Event Videos" in Gallery!');
    } catch {
      toast.error('Upload failed. Ending session.');
      await adminSetLiveStatus({ action: 'stop' });
    }

    setIsRecording(false);
    setIsProcessing(false);
    thumbnailUrlRef.current = '';
  }, []);

  useEffect(() => () => { if (timerRef.current) clearInterval(timerRef.current); }, []);

  return (
    <div className="space-y-8">
      {/* Status */}
      <div className="flex flex-wrap items-center gap-3">
        {isRecording ? (
          <Badge variant="destructive" className="flex items-center gap-1.5 px-3 py-1 text-sm">
            <span className="w-2 h-2 rounded-full bg-white animate-ping inline-block" />
            LIVE — {formatTime(recordingTime)}
          </Badge>
        ) : (
          <Badge variant="outline" className="flex items-center gap-1.5 px-3 py-1 text-sm">
            <Video size={13} /> Ready to go live
          </Badge>
        )}
        {isRecording && (
          <span className="text-xs text-muted-foreground">
            Home page viewers see your video feed (3 s latency)
          </span>
        )}
      </div>

      {/* Info */}
      <div className="flex gap-2 p-3 bg-muted rounded-lg text-sm text-muted-foreground">
        <AlertCircle size={16} className="shrink-0 mt-0.5" />
        <p>
          Your live webcam video streams to the <strong>Home page</strong> with ~3–6 s latency via
          chunked streaming. When you stop, the full recording is automatically saved to the{' '}
          <strong>Live Event Videos</strong> folder in Gallery. Max full-video size: 25 MB.
        </p>
      </div>

      {/* Webcam preview */}
      <div className="relative rounded-xl overflow-hidden bg-black aspect-video max-w-2xl w-full shadow-lg">
        <Webcam
          ref={webcamRef}
          audio
          muted
          screenshotFormat="image/jpeg"
          screenshotQuality={0.7}
          className="w-full h-full object-cover"
          onUserMedia={() => setCamReady(true)}
          onUserMediaError={() => { setCamReady(false); toast.error('Camera access denied'); }}
          videoConstraints={{ width: 1280, height: 720, facingMode: 'user' }}
        />
        {isRecording && (
          <div className="absolute top-3 left-3 flex items-center gap-1.5 bg-destructive/90 text-white text-xs font-bold px-3 py-1.5 rounded-full shadow">
            <span className="w-2 h-2 rounded-full bg-white animate-ping inline-block" />
            REC {formatTime(recordingTime)}
          </div>
        )}
        {!camReady && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/80 text-white">
            <div className="text-center">
              <Video size={36} className="mx-auto mb-3 opacity-40" />
              <p className="text-sm">Waiting for camera access…</p>
            </div>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="flex flex-wrap gap-3">
        {!isRecording ? (
          <Button onClick={handleStart} disabled={!camReady || isProcessing} size="lg"
            className="bg-destructive hover:bg-destructive/90 text-destructive-foreground gap-2">
            <Radio size={16} /> Start Live Recording
          </Button>
        ) : (
          <Button onClick={handleStop} disabled={isProcessing} variant="outline" size="lg"
            className="gap-2 border-destructive text-destructive hover:bg-destructive/10">
            <Square size={16} fill="currentColor" />
            {isProcessing ? 'Saving to Gallery…' : 'Stop & Save to Gallery'}
          </Button>
        )}
      </div>

      {/* Last saved preview */}
      {savedVideoUrl && !isRecording && (
        <div>
          <div className="flex items-center gap-2 mb-2 text-sm font-medium text-muted-foreground">
            <CheckCircle2 size={15} className="text-green-500" /> Last saved recording
          </div>
          <video src={savedVideoUrl} controls className="rounded-xl w-full max-w-2xl border border-border" />
        </div>
      )}

      <Separator />

      {/* Past recordings manager */}
      <div>
        <h3 className="font-semibold text-base mb-1">Past Live Recordings</h3>
        <p className="text-sm text-muted-foreground mb-4">Play or permanently delete recordings from the Gallery.</p>
        <LiveVideosManager refreshKey={videosRefreshKey} />
      </div>
    </div>
  );
}
