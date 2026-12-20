let fetchFn = typeof fetch === 'function' ? fetch : null;
try {
  if (!fetchFn) {
    fetchFn = require('node-fetch');
  }
} catch (e) {
  fetchFn = null;
}

async function sendFCM(token, title, body, data = {}) {
  const serverKey = process.env.FCM_SERVER_KEY;
  if (!serverKey) return { ok: false, reason: 'FCM not configured' };

  if (!fetchFn) return { ok: false, reason: 'fetch not available' };

  try {
    const res = await fetchFn('https://fcm.googleapis.com/fcm/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `key=${serverKey}`,
      },
      body: JSON.stringify({
        to: token,
        notification: { title, body },
        data,
        priority: 'high',
      }),
    });
    const json = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, json };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

async function sendAPNs(/* token, title, body, data */) {
  return { ok: false, reason: 'APNs not configured' };
}

function buildPreview(message) {
  if (!message) return '';
  if (message.notificationPreview) return message.notificationPreview.slice(0, 120);
  const text = (message.content || '').trim();
  const media = message.media || [];
  const mediaLabel = (() => {
    if (media.length === 0 && message.fileUrl) {
      const t = message.messageType;
      if (t === 'image') return '📷 Photo';
      if (t === 'video') return '🎬 Video';
      if (t === 'audio') return '🎵 Audio';
      return '📎 File';
    }
    if (media.length > 0) {
      const types = new Set(media.map(m => m.type));
      if (types.size === 1 && types.has('image')) return '📷 Photo';
      if (types.size === 1 && types.has('video')) return '🎬 Video';
      if (types.has('image') || types.has('video')) return '🖼️ Media';
      return '📎 File';
    }
    return '';
  })();
  if (text && mediaLabel) return `${mediaLabel} — ${text}`.slice(0, 120);
  if (text) return text.length > 120 ? `${text.slice(0, 117)}...` : text;
  return mediaLabel;
}

async function notifyUser(user, message) {
  if (!user || !Array.isArray(user.pushTokens) || user.pushTokens.length === 0) {
    return { ok: false, reason: 'No push tokens' };
  }

  const title = `New message from ${message?.sender?.username || 'Someone'}`;
  const body = buildPreview(message);
  const data = {
    messageId: String(message?._id || ''),
    senderId: String(message?.sender?._id || message?.sender || ''),
    preview: body,
  };

  let sentAny = false;
  const results = [];
  for (const t of user.pushTokens) {
    if (t.platform === 'fcm') {
      const r = await sendFCM(t.token, title, body, data);
      results.push(r);
      if (r.ok) sentAny = true;
    } else if (t.platform === 'apns') {
      const r = await sendAPNs(t.token, title, body, data);
      results.push(r);
      if (r.ok) sentAny = true;
    }
  }

  return { ok: sentAny, results };
}

module.exports = {
  notifyUser,
  buildPreview,
};
