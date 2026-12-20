import axios from 'axios';

export const API_BASE = 'https://chat-app-api-kqk7.onrender.com';

// Resolve a stored upload path (/uploads/...) to an absolute URL
export const mediaUrl = (url) => {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return `${API_BASE}${url}`;
};

// Normalize a message's media: prefer the media[] array, fall back to legacy single-file fields
export const getMessageMedia = (message) => {
  if (!message) return [];
  if (Array.isArray(message.media) && message.media.length > 0) {
    return message.media;
  }
  if (message.fileUrl) {
    const type = message.messageType === 'video' ? 'video'
      : message.messageType === 'image' ? 'image'
      : message.messageType === 'audio' ? 'audio'
      : 'document';
    return [{
      url: message.fileUrl,
      type,
      originalName: message.fileName || '',
      fileSize: message.fileSize || 0,
      mimeType: message.fileMimeType || ''
    }];
  }
  return [];
};

export const getPostMedia = (post) => (Array.isArray(post?.media) ? post.media : []);

export const formatBytes = (bytes) => {
  if (!bytes || bytes <= 0) return '';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
};

export const isImageFile = (file) => file && file.type && file.type.startsWith('image/');
export const isVideoFile = (file) => file && file.type && file.type.startsWith('video/');

export const DOCUMENT_EXTENSIONS = ['.pdf', '.txt', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx'];
export const DOCUMENT_MIMES = [
  'application/pdf', 'text/plain',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation'
];

export const isDocumentFile = (file) => {
  if (!file) return false;
  if (file.type && DOCUMENT_MIMES.includes(file.type)) return true;
  const ext = (file.name.match(/\.[^.]+$/) || [''])[0].toLowerCase();
  return DOCUMENT_EXTENSIONS.includes(ext);
};

export const getFileKind = (file) => {
  if (isImageFile(file)) return 'image';
  if (isVideoFile(file)) return 'video';
  if (isDocumentFile(file)) return 'document';
  return 'other';
};

// Chat attachments: images, videos (incl. mov/m4v), and common documents
export const ACCEPTED_MEDIA = [
  'image/jpeg', 'image/png', 'image/webp',
  'video/mp4', 'video/webm', 'video/quicktime', '.mov', '.m4v',
  ...DOCUMENT_MIMES, ...DOCUMENT_EXTENSIONS, '.txt'
].join(',');

export const fileKindIcon = (kindOrName) => {
  const k = typeof kindOrName === 'string' && kindOrName.includes('.')
    ? (kindOrName.split('.').pop() || '').toLowerCase()
    : kindOrName;
  if (k === 'pdf') return '📕';
  if (['doc', 'docx'].includes(k)) return '📘';
  if (['xls', 'xlsx'].includes(k)) return '📗';
  if (['ppt', 'pptx'].includes(k)) return '📙';
  if (k === 'txt' || k === 'text') return '📝';
  if (k === 'video' || ['mp4', 'webm', 'mov', 'm4v', 'mkv'].includes(k)) return '🎬';
  if (k === 'image') return '🖼️';
  if (k === 'audio') return '🎵';
  return '📎';
};

// Download an authenticated backend file as a blob and trigger a browser download
export const downloadFile = async (apiPath, fallbackName) => {
  try {
    const response = await axios.get(`${API_BASE}${apiPath}`, {
      responseType: 'blob',
      headers: { Accept: 'application/octet-stream' }
    });

    // Prefer the filename from Content-Disposition if present
    const disposition = response.headers['content-disposition'] || '';
    const match = disposition.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i);
    const filename = match ? decodeURIComponent(match[1]) : (fallbackName || 'download');

    const blob = new Blob([response.data]);
    const objectUrl = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(objectUrl);
    return { success: true, filename };
  } catch (error) {
    console.error('Download failed:', error);
    return { success: false, message: error.response?.data?.message || 'Download failed' };
  }
};
