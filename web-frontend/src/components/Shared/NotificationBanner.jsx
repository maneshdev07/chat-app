import React, { useEffect } from 'react';
import { useSocket } from '../../contexts/SocketContext';

const NotificationBanner = ({ onOpen }) => {
  const { banner, setBanner } = useSocket();

  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanner(null), 3000);
    return () => clearTimeout(t);
  }, [banner, setBanner]);

  if (!banner) return null;

  return (
    <div
      className={`reward-banner ${banner.credit ? 'credit' : ''}`}
      onClick={() => {
        const sender = banner.sender;
        setBanner(null);
        if (onOpen && sender) onOpen(sender);
      }}
      role="button"
      aria-label="notification"
    >
      <div className="reward-banner-inner">
        <div className="reward-banner-title">{banner.title}</div>
        {banner.preview && (
          <div className="reward-banner-preview">{banner.preview}</div>
        )}
      </div>
    </div>
  );
};

export default NotificationBanner;
