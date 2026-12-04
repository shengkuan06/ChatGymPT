import { useState } from 'react';
import { toRecordingJSON, type RecFrame } from './recording';

/** Dev-only: downloads the session's raw landmarks as JSON (no images). Loaded only when import.meta.env.DEV. */
export default function LandmarkRecorder({ frames }: { frames: RecFrame[] }) {
  const [count, setCount] = useState(0);
  function download() {
    const url = URL.createObjectURL(new Blob([toRecordingJSON(frames)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `landmarks-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setCount(frames.length);
  }
  return (
    <button className="dev-recorder" onClick={download}>
      ⬇ Download landmarks (dev){count ? `: ${count} frames saved` : ''}
    </button>
  );
}
