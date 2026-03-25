import { useCallback, useEffect, useRef, useState } from 'react';
import Webcam from 'react-webcam';
import 'barcode-detector/pure';

declare global {
  class BarcodeDetector {
    constructor(options?: { formats: string[] });
    static getSupportedFormats(): Promise<string[]>;
    detect(image: ImageBitmapSource): Promise<{ rawValue: string; format: string }[]>;
  }
  interface MediaTrackConstraintSet {
    focusMode?: 'none' | 'manual' | 'single-shot' | 'continuous';
  }
}

type ScannerProps = {
  onScan: (value: string, format: string) => void;
  confirmations?: number;
};

export default function BarcodeScanner({ onScan, confirmations = 2 }: ScannerProps) {
  const webcamRef = useRef<Webcam>(null);
  const detectorRef = useRef<BarcodeDetector>();
  const [error, setError] = useState<string>();

  const onScanRef = useRef(onScan);
  const confirmationsRef = useRef(confirmations);
  useEffect(() => {
    onScanRef.current = onScan;
    confirmationsRef.current = confirmations;
  });

  useEffect(() => {
    BarcodeDetector.getSupportedFormats()
      .then(supported => {
        const toUse = ['qr_code'].filter(f => supported.includes(f));
        if (!toUse.length) {
          setError('QR code scanning is not supported in this browser.');
          return;
        }
        detectorRef.current = new BarcodeDetector({ formats: [...toUse] });
      })
      .catch(() => setError('Barcode detection not supported in this browser'));
  }, []);

  const handleUserMedia = useCallback((stream: MediaStream) => {
    const track = stream.getVideoTracks()[0];
    track?.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
  }, []);

  useEffect(() => {
    let stopped = false;
    let busy = false;
    let lastValue: string | undefined;
    let matchCount = 0;
    let rafId = 0;

    const tick = async () => {
      const video = webcamRef.current?.video;
      if (video && detectorRef.current && !busy && video.readyState >= 2 && video.videoWidth > 0) {
        busy = true;
        try {
          const [hit] = await detectorRef.current.detect(video);
          if (stopped) return;
          if (hit) {
            if (hit.rawValue === lastValue) {
              matchCount += 1;
            } else {
              lastValue = hit.rawValue;
              matchCount = 1;
            }
            if (matchCount >= confirmationsRef.current) {
              stopped = true;
              navigator.vibrate?.(50);
              onScanRef.current(hit.rawValue, hit.format);
              return;
            }
          } else {
            lastValue = undefined;
            matchCount = 0;
          }
        } catch {
          // transient frame error
        } finally {
          busy = false;
        }
      }
      if (!stopped) rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => { stopped = true; cancelAnimationFrame(rafId); };
  }, []);

  if (error) return <div className="text-destructive text-sm text-center py-4">{error}</div>;

  return (
    <Webcam
      ref={webcamRef}
      audio={false}
      onUserMedia={handleUserMedia}
      videoConstraints={{
        facingMode: { ideal: 'environment' },
        width: { ideal: 1920 },
        height: { ideal: 1080 },
      }}
      className="w-full rounded-lg"
    />
  );
}
