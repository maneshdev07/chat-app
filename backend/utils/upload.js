const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
const fs = require('fs');

const UPLOAD_ROOT = path.join(__dirname, '..', 'uploads');

// ---- Allowed types ----
const IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const VIDEO_MIMES = new Set([
  'video/mp4', 'video/webm', 'video/quicktime', 'video/x-m4v', 'video/m4v', 'video/x-matroska'
]);
const DOCUMENT_MIMES = new Set([
  'application/pdf',
  'text/plain',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation'
]);

const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const VIDEO_EXTENSIONS = new Set(['.mp4', '.webm', '.mov', '.m4v', '.mkv']);
const DOCUMENT_EXTENSIONS = new Set(['.pdf', '.txt', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx']);

// ---- Size limits (MB, configurable via env) ----
const MAX_IMAGE_SIZE_MB = parseInt(process.env.MAX_IMAGE_SIZE_MB || '15', 10);
const MAX_VIDEO_SIZE_MB = parseInt(process.env.MAX_VIDEO_SIZE_MB || '200', 10);
const MAX_DOCUMENT_SIZE_MB = parseInt(process.env.MAX_DOCUMENT_SIZE_MB || '25', 10);
const MAX_FILES_PER_UPLOAD = parseInt(process.env.MAX_FILES_PER_UPLOAD || '10', 10);

const SIZE_LIMITS = {
  image: MAX_IMAGE_SIZE_MB * 1024 * 1024,
  video: MAX_VIDEO_SIZE_MB * 1024 * 1024,
  audio: MAX_VIDEO_SIZE_MB * 1024 * 1024,
  document: MAX_DOCUMENT_SIZE_MB * 1024 * 1024
};

// Sanitize a user-provided filename: strip path components, keep safe chars
const sanitizeFilename = (name) => {
  const base = path.basename(String(name || 'file'));
  return base.replace(/[^\w.\- ()\[\]]+/g, '_').slice(-120) || 'file';
};

// Extension from validated mime type (never trust the client's extension alone)
const extFromMime = (mime) => {
  const map = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
    'video/mp4': '.mp4',
    'video/webm': '.webm',
    'video/quicktime': '.mov',
    'video/x-m4v': '.m4v',
    'video/m4v': '.m4v',
    'video/x-matroska': '.mkv',
    'application/pdf': '.pdf',
    'text/plain': '.txt',
    'application/msword': '.doc',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
    'application/vnd.ms-excel': '.xls',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
    'application/vnd.ms-powerpoint': '.ppt',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation': '.pptx'
  };
  return map[mime] || null;
};

// Detect the media kind of an uploaded file from MIME type, falling back to extension
const detectKind = (mime, originalname) => {
  const m = (mime || '').toLowerCase();
  const ext = path.extname(originalname || '').toLowerCase();

  if (IMAGE_MIMES.has(m) || (m.startsWith('image/') && IMAGE_EXTENSIONS.has(ext))) return 'image';
  if (VIDEO_MIMES.has(m) || VIDEO_EXTENSIONS.has(ext) || (m.startsWith('video/') && VIDEO_EXTENSIONS.has(ext))) return 'video';
  if (m.startsWith('audio/')) return 'audio';
  if (DOCUMENT_MIMES.has(m) || DOCUMENT_EXTENSIONS.has(ext) || m === 'application/octet-stream' && DOCUMENT_EXTENSIONS.has(ext)) return 'document';
  if (m.startsWith('video/')) return 'video';
  return 'document';
};

const mediaTypeFromMime = (mime, originalname) => detectKind(mime, originalname);

const makeStorage = (subdir) => multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(UPLOAD_ROOT, subdir);
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = extFromMime(file.mimetype) || path.extname(file.originalname).toLowerCase() || '';
    const unique = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}`;
    cb(null, `${unique}${ext}`);
  }
});

// fileFilter: validate that the file's kind is allowed for this endpoint
const makeFileFilter = (allowedKinds) => (req, file, cb) => {
  const mime = (file.mimetype || '').toLowerCase();
  const kind = detectKind(mime, file.originalname);

  const mimeRecognized =
    IMAGE_MIMES.has(mime) || VIDEO_MIMES.has(mime) || DOCUMENT_MIMES.has(mime) ||
    mime.startsWith('image/') || mime.startsWith('video/') || mime.startsWith('audio/') ||
    mime === 'application/octet-stream' || mime === 'text/plain';

  if (!mimeRecognized) {
    return cb(new Error(`Unsupported file type "${file.originalname}".`));
  }
  if (!allowedKinds.includes(kind)) {
    const allowed = allowedKinds.join(', ');
    return cb(new Error(`File type not allowed: ${file.originalname} (${kind}). Allowed: ${allowed}.`));
  }
  cb(null, true);
};

// Global multer ceiling = largest per-kind limit; per-kind enforcement happens post-upload
const GLOBAL_LIMIT = Math.max(...Object.values(SIZE_LIMITS));

// Chat uploads: images, videos (mp4/webm/mov/m4v), audio, documents
const chatUpload = multer({
  storage: makeStorage('files'),
  limits: { fileSize: GLOBAL_LIMIT, files: MAX_FILES_PER_UPLOAD },
  fileFilter: makeFileFilter(['image', 'video', 'audio', 'document'])
});

// Post uploads: images, videos, and audio (voice posts)
const postUpload = multer({
  storage: makeStorage('posts'),
  limits: { fileSize: GLOBAL_LIMIT, files: MAX_FILES_PER_UPLOAD },
  fileFilter: makeFileFilter(['image', 'video', 'audio'])
});

// Per-kind size check after multer has written the files.
// Returns { ok, error } — caller must delete req.files on failure.
const validateFileSizes = (files) => {
  for (const file of files || []) {
    const kind = detectKind(file.mimetype, file.originalname);
    const limit = SIZE_LIMITS[kind] || SIZE_LIMITS.document;
    if (file.size > limit) {
      const limitMb = Math.round(limit / (1024 * 1024));
      return {
        ok: false,
        error: `"${sanitizeFilename(file.originalname)}" exceeds the ${limitMb}MB limit for ${kind} files.`
      };
    }
  }
  return { ok: true };
};

const deleteUploadedFiles = (files) => {
  (files || []).forEach(f => {
    try { if (f.path && fs.existsSync(f.path)) fs.unlinkSync(f.path); } catch (e) { /* ignore */ }
  });
};

// Resolve a stored upload URL to an absolute path inside uploads/ (traversal-safe)
const resolveUploadPath = (urlPath) => {
  if (!urlPath || typeof urlPath !== 'string') return null;
  const rel = urlPath.replace(/^\/uploads\//, '').replace(/^uploads\//, '');
  const abs = path.join(UPLOAD_ROOT, rel);
  const normalized = path.normalize(abs);
  if (!normalized.startsWith(path.normalize(UPLOAD_ROOT))) return null;
  return normalized;
};

// Whitelist/sanitize client-supplied media metadata (incl. external URLs).
// Only http(s) external URLs are allowed; everything else must be an internal /uploads path.
const sanitizeMediaItems = (media) => {
  if (!Array.isArray(media)) return undefined;
  return media.slice(0, MAX_FILES_PER_UPLOAD).map(item => {
    const url = typeof item?.url === 'string' ? item.url : '';
    const isExternal = /^https?:\/\//i.test(url);
    const type = ['image', 'video', 'audio', 'document'].includes(item?.type) ? item.type : 'document';
    return {
      url,
      type,
      originalName: sanitizeFilename(item?.originalName || (isExternal ? url.split('/').pop() : '')),
      fileSize: Number(item?.fileSize) || 0,
      mimeType: typeof item?.mimeType === 'string' ? item.mimeType.slice(0, 100) : '',
      uploadedAt: new Date(),
      ...(isExternal ? { external: true } : {})
    };
  }).filter(item => item.url);
};

module.exports = {
  chatUpload,
  postUpload,
  sanitizeFilename,
  sanitizeMediaItems,
  mediaTypeFromMime,
  detectKind,
  validateFileSizes,
  deleteUploadedFiles,
  resolveUploadPath,
  MAX_IMAGE_SIZE_MB,
  MAX_VIDEO_SIZE_MB,
  MAX_DOCUMENT_SIZE_MB,
  MAX_FILES_PER_UPLOAD
};
