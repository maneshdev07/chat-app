const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const Post = require('../models/Post');
const auth = require('../middleware/auth');
const { LANGUAGE_CODES } = require('../utils/languages');

const router = express.Router();

// Configure multer for avatar uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '..', 'uploads', 'avatars');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, req.user._id + '-' + uniqueSuffix + '.' + file.originalname.split('.').pop());
  }
});

// Configure multer for banner uploads (JPG/PNG/WebP, 8MB)
const bannerStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '..', 'uploads', 'banners');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = (file.originalname.split('.').pop() || 'jpg').toLowerCase();
    cb(null, req.user._id + '-' + uniqueSuffix + '.' + ext);
  }
});

const BANNER_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const bannerUpload = multer({
  storage: bannerStorage,
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (BANNER_MIMES.has((file.mimetype || '').toLowerCase())) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG and WebP images are allowed for banners'));
    }
  }
});

// API Keys: list
router.get('/api-keys', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('apiKeys');
    const keys = (user.apiKeys || []).map((k) => ({
      keyMasked: `${k.key.slice(0, 4)}...${k.key.slice(-4)}`,
      createdAt: k.createdAt,
    }));
    res.json({ keys });
  } catch (error) {
    console.error('List API keys error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// API Keys: create
router.post('/api-keys', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    const raw = crypto.randomBytes(24).toString('hex');
    const key = `sk_live_${raw}`;
    user.apiKeys = user.apiKeys || [];
    user.apiKeys.push({ key });
    await user.save();
    res.status(201).json({ key });
  } catch (error) {
    console.error('Create API key error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// API Keys: revoke
router.delete('/api-keys/:key', auth, async (req, res) => {
  try {
    const keyParam = req.params.key;
    const user = await User.findById(req.user._id);
    user.apiKeys = (user.apiKeys || []).filter((k) => k.key !== keyParam);
    await user.save();
    res.json({ success: true });
  } catch (error) {
    console.error('Revoke API key error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  }
});

// Get all users (for user search/discovery)
router.get('/', auth, async (req, res) => {
  try {
    const { search } = req.query;
    let query = { _id: { $ne: req.user._id } }; // Exclude current user

    if (search) {
      query.$or = [
        { username: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }

    const users = await User.find(query)
      .select('username email avatar banner bio onlineStatus lastSeen autoTranslate preferredLanguage subscriptionTier outreachCredits')
      .limit(20);

    res.json({ users });
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Public profile — safe fields only (no email, address, tokens, etc.)
router.get('/public/:userId', auth, async (req, res) => {
  try {
    const user = await User.findById(req.params.userId)
      .select('username avatar banner bio gender onlineStatus lastSeen createdAt subscriptionTier');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const postCount = await Post.countDocuments({ author: user._id, status: 'active' });

    res.json({
      profile: {
        _id: user._id,
        username: user.username,
        avatar: user.avatar,
        banner: user.banner || '',
        bio: user.bio || '',
        gender: user.gender,
        onlineStatus: user.onlineStatus,
        lastSeen: user.lastSeen,
        memberSince: user.createdAt,
        postCount,
        subscriptionTier: user.subscriptionTier
      }
    });
  } catch (error) {
    console.error('Get public profile error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get user by ID
router.get('/:userId', auth, async (req, res) => {
  try {
    const user = await User.findById(req.params.userId)
      .select('username email avatar banner bio onlineStatus lastSeen autoTranslate preferredLanguage subscriptionTier outreachCredits');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({ user });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Update user profile
router.put('/profile', auth, [
  body('username').optional().isLength({ min: 3, max: 30 }).trim(),
  body('gender').optional().isIn(['male', 'female', 'other', 'prefer_not_to_say']),
  body('dateOfBirth').optional({ nullable: true }).isISO8601().toDate(),
  body('address').optional().isLength({ max: 200 }).trim(),
  body('preferredLanguage').optional().isIn(LANGUAGE_CODES),
  body('bio').optional().isLength({ max: 300 }).trim(),
  body('aiPrompt').optional().isLength({ max: 600 }).trim(),
  body('autoTranslate').optional().isBoolean()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { username, gender, dateOfBirth, address, bio, preferredLanguage, aiPrompt, autoTranslate } = req.body;
    const user = await User.findById(req.user._id);

    if (username && username !== user.username) {
      // Check if username is already taken
      const existingUser = await User.findOne({ username });
      if (existingUser) {
        return res.status(400).json({ message: 'Username already taken' });
      }
      user.username = username;
    }

    // Update profile fields
    if (gender !== undefined) user.gender = gender;
    if (dateOfBirth !== undefined) user.dateOfBirth = dateOfBirth;
    if (address !== undefined) user.address = address;
    if (bio !== undefined) user.bio = bio;
    if (preferredLanguage !== undefined) user.preferredLanguage = preferredLanguage;
    if (aiPrompt !== undefined) user.aiPrompt = aiPrompt;
    if (autoTranslate !== undefined) user.autoTranslate = autoTranslate;

    await user.save();
    res.json({ message: 'Profile updated successfully', user: user.toJSON() });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Upload avatar
router.post('/avatar', auth, upload.single('avatar'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    const user = await User.findById(req.user._id);
    user.avatar = `/uploads/avatars/${req.file.filename}`;
    await user.save();

    // Broadcast avatar change so all connected clients update their UIs
    const io = req.app.get('io');
    if (io) {
      io.emit('userAvatarUpdated', {
        userId: user._id.toString(),
        avatar: user.avatar
      });
    }

    res.json({
      message: 'Avatar uploaded successfully',
      avatar: user.avatar
    });
  } catch (error) {
    console.error('Avatar upload error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Upload profile banner
router.post('/banner', auth, (req, res, next) => {
  bannerUpload.single('banner')(req, res, (err) => {
    if (err) {
      return res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400)
        .json({ message: err.message || 'Banner upload failed' });
    }
    next();
  });
}, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    const user = await User.findById(req.user._id);
    user.banner = `/uploads/banners/${req.file.filename}`;
    await user.save();

    const io = req.app.get('io');
    if (io) {
      io.emit('userBannerUpdated', {
        userId: user._id.toString(),
        banner: user.banner
      });
    }

    res.json({
      message: 'Banner uploaded successfully',
      banner: user.banner
    });
  } catch (error) {
    console.error('Banner upload error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Remove profile banner
router.delete('/banner', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    user.banner = '';
    await user.save();

    const io = req.app.get('io');
    if (io) {
      io.emit('userBannerUpdated', {
        userId: user._id.toString(),
        banner: ''
      });
    }

    res.json({ message: 'Banner removed', banner: '' });
  } catch (error) {
    console.error('Banner remove error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Update online status
router.put('/status', auth, [
  body('status').isIn(['online', 'offline', 'away'])
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { status } = req.body;
    const user = await User.findById(req.user._id);
    
    user.onlineStatus = status;
    if (status === 'offline') {
      user.lastSeen = new Date();
    }
    
    await user.save();

    res.json({ message: 'Status updated successfully', status });
  } catch (error) {
    console.error('Update status error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Register push token
router.post('/push-token', auth, async (req, res) => {
  try {
    const { token, platform = 'fcm' } = req.body;
    if (!token) {
      return res.status(400).json({ message: 'Token is required' });
    }

    const user = await User.findById(req.user._id);
    const exists = (user.pushTokens || []).some((t) => t.token === token);
    if (!exists) {
      user.pushTokens = user.pushTokens || [];
      user.pushTokens.push({ token, platform });
      await user.save();
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Register push token error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Remove push token
router.delete('/push-token', auth, async (req, res) => {
  try {
    const { token } = req.body;
    if (!token) {
      return res.status(400).json({ message: 'Token is required' });
    }

    const user = await User.findById(req.user._id);
    user.pushTokens = (user.pushTokens || []).filter((t) => t.token !== token);
    await user.save();
    res.json({ success: true });
  } catch (error) {
    console.error('Remove push token error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
