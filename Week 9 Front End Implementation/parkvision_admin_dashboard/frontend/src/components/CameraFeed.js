import React, { useEffect, useState } from 'react';
import VideocamOffOutlined from '@mui/icons-material/VideocamOffOutlined';

// Live picture from a gate camera.
// No stream address yet, or the stream cannot be reached → "Camera disconnected".
// The stream is shown with <img>, which works for the MJPEG streams that
// ESP32-CAM style cameras send. A different camera may need <video> instead.
// `picker` is the camera dropdown shown above the picture.
const CameraFeed = ({ camera, picker }) => {
  const [failed, setFailed] = useState(false);

  // Try again whenever another camera or stream address is chosen.
  useEffect(() => setFailed(false), [camera?.id, camera?.streamUrl]);

  const connected = Boolean(camera?.streamUrl) && !failed;

  return (
    <div className="camera">
      <div className="camera-head">
        {picker}
        {camera && (
          <span className={`camera-status ${connected ? 'on' : 'off'}`}>
            <span className="camera-dot" /> {connected ? 'Connected' : 'Disconnected'}
          </span>
        )}
      </div>

      <div className="camera-view">
        {connected ? (
          <img src={camera.streamUrl} alt="Live view from the selected gate camera" onError={() => setFailed(true)} />
        ) : (
          <div className="camera-off">
            <VideocamOffOutlined />
            <strong>{camera ? 'Camera disconnected' : 'No camera at this location'}</strong>
            <span>
              {!camera
                ? 'Gate cameras will be listed here once they are added.'
                : camera.streamUrl
                ? 'Could not reach the camera stream. Check that the camera is on and on the same network.'
                : 'The live picture will appear here when the camera is connected.'}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

export default CameraFeed;
