import { useRef, useState, useCallback, useEffect } from 'react';
import Webcam from 'react-webcam';
import { uploadFile } from 'zite-file-upload-sdk';
import { adminSetLiveStatus, getLiveStatus } from 'zite-endpoints-sdk';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Radio, Square, Video, Clock, AlertCircle, CheckCircle2 } from 'lucide-react';

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60).toString().padStart(2, '0');
  const s = (seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

export default function LiveStreamPanel() {
  const webcamRef = useRef<Webcam>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const thumbnailUrlRef = useRef('');
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [camReady, setCamReady] = useState(false);
  const [savedVideoUrl, setSavedVideoUrl] = useState('');
  const [currentLiveStatus, setCurrentLiveStatus] = useState(false);

  // Sync status on load
  useEffect(() => {
    getLiveStatus({}).then(s => {
      setCurrentLiveStatus(s.isLive);
      if (s.liveVideoUrl) setSavedVideoUrl(s.liveVideoUrl);
    }).catch(() => {});
  }, []);

  const handleStart = useCallback(async () => {
    const stream = webcamRef.current?.stream;
    if (!stream) { toast.error('Camera not ready. Please allow camera access.'); return; }

    try {
      // Capture thumbnail
      const screenshotBase64 = webcamRef.current?.getScreenshot();
      if (screenshotBase64) {
        const res = await fetch(screenshotBase64);
        const blob = await res.blob();
        const { fileUrl } = await uploadFile({ data: blob, filename: `live-thumb-${Date.now()}.jpg` });
        thumbnailUrlRef.current = fileUrl;
      }

      // Detect supported MIME type
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : MediaRecorder.isTypeSupported('video/webm')
        ? 'video/webm'
        : '';

      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      mediaRecorderRef.current = recorder;
      recorder.start(1000);

      await adminSetLiveStatus({ action: 'start' });
      setIsRecording(true);
      setCurrentLiveStatus(true);
      setRecordingTime(0);
      timerRef.current = setInterval(() => setRecordingTime(t => t + 1), 1000);
      toast.success('🔴 Live session started! Viewers can see the LIVE banner on the home page.');
    } catch (err) {
      toast.error('Failed to start recording');
    }
  }, []);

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
      toast.info('Uploading recording to Gallery…');
      const { fileUrl } = await uploadFile({ data: blob, filename: `live-${Date.now()}.${ext}` });
      await adminSetLiveStatus({
        action: 'stop',
        videoUrl: fileUrl,
        thumbnailUrl: thumbnailUrlRef.current,
        title,
      });
      setSavedVideoUrl(fileUrl);
      toast.success('✅ Recording saved to "Live Event Videos" folder in Gallery!');
    } catch {
      toast.error('Upload failed. Marking session as ended.');
      await adminSetLiveStatus({ action: 'stop' });
    }

    setIsRecording(false);
    setCurrentLiveStatus(false);
    setIsProcessing(false);
    thumbnailUrlRef.current = '';
  }, []);

  // Cleanup on unmount
  useEffect(() => () => { if (timerRef.current) clearInterval(timerRef.current); }, []);

  return (
    <div className="space-y-6">
      {/* Status header */}
      <div className="flex flex-wrap items-center gap-3">
        {isRecording ? (
          <Badge variant="destructive" className="flex items-center gap-1.5 px-3 py-1 text-sm animate-pulse">
            <span className="w-2 h-2 rounded-full bg-white inline-block" />
            LIVE — {formatTime(recordingTime)}
          </Badge>
        ) : currentLiveStatus ? (
          <Badge variant="destructive" className="flex items-center gap-1.5 px-3 py-1 text-sm">
            <Radio size={13} /> Another session is live
          </Badge>
        ) : (
          <Badge variant="outline" className="flex items-center gap-1.5 px-3 py-1 text-sm">
            <Video size={13} /> Ready to go live
          </Badge>
        )}
      </div>

      {/* Info box */}
      <div className="flex gap-2 p-3 bg-muted rounded-lg text-sm text-muted-foreground">
        <AlertCircle size={16} className="shrink-0 mt-0.5" />
        <p>
          When you start recording, a <strong>🔴 LIVE NOW</strong> banner appears on the Home page.
          When you stop, the video is automatically saved to the <strong>Live Event Videos</strong> folder in Gallery and the last recording is shown on the Home page.
          Max recording size: 25 MB (~5–10 min at normal quality).
        </p>
      </div>

      {/* Webcam preview */}
      <div className="relative rounded-xl overflow-hidden bg-black aspect-video max-w-2xl w-full">
        <Webcam
          ref={webcamRef}
          audio
          muted
          screenshotFormat="image/jpeg"
          className="w-full h-full object-cover"
          onUserMedia={() => setCamReady(true)}
          onUserMediaError={() => { setCamReady(false); toast.error('Camera access denied'); }}
          videoConstraints={{ facingMode: 'user' }}
        />
        {isRecording && (
          <div className="absolute top-3 left-3 flex items-center gap-1.5 bg-destructive/90 text-white text-xs font-bold px-2 py-1 rounded-full">
            <span className="w-2 h-2 rounded-full bg-white animate-ping inline-block" />
            REC {formatTime(recordingTime)}
          </div>
        )}
        {!camReady && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/70 text-white text-sm">
            <div className="text-center">
              <Video size={32} className="mx-auto mb-2 opacity-50" />
              <p>Waiting for camera access…</p>
            </div>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="flex flex-wrap gap-3">
        {!isRecording ? (
          <Button
            onClick={handleStart}
            disabled={!camReady || isProcessing}
            className="bg-destructive hover:bg-destructive/90 text-white gap-2"
            size="lg"
          >
            <Radio size={16} /> Start Live Recording
          </Button>
        ) : (
          <Button
            onClick={handleStop}
            disabled={isProcessing}
            variant="outline"
            size="lg"
            className="gap-2 border-destructive text-destructive hover:bg-destructive/10"
          >
            <Square size={16} fill="currentColor" />
            {isProcessing ? 'Saving…' : 'Stop & Save to Gallery'}
          </Button>
        )}
      </div>

      {/* Last saved video */}
      {savedVideoUrl && !isRecording && (
        <div className="mt-4">
          <div className="flex items-center gap-2 mb-2 text-sm font-medium text-muted-foreground">
            <CheckCircle2 size={15} className="text-green-500" />
            Last saved recording
          </div>
          <video
            src={savedVideoUrl}
            controls
            className="rounded-xl w-full max-w-2xl border border-border"
          />
        </div>
      )}
    </div>
  );
}
