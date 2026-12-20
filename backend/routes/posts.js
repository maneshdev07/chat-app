const express = require('express');
const fs = require('fs');
const router = express.Router();
const Post = require('../models/Post');
const auth = require('../middleware/auth');
const { postUpload, sanitizeFilename, mediaTypeFromMime, resolveUploadPath, validateFileSizes, deleteUploadedFiles } = require('../utils/upload');

// Get all posts
router.get('/', auth, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const posts = await Post.find({ status: 'active' })
      .populate('author', 'username avatar')
      .populate('likes.user', 'username')
      .populate('comments.user', 'username avatar')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Post.countDocuments({ status: 'active' });

    console.log('✅ Posts fetched successfully:', {
      count: posts.length,
      total,
      page,
      requestedBy: req.user.username
    });

    res.json({
      success: true,
      posts,
      pagination: {
        current: page,
        total: Math.ceil(total / limit),
        hasNext: page < Math.ceil(total / limit),
        hasPrev: page > 1
      }
    });
  } catch (error) {
    console.error('❌ Get posts error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Get user's posts
router.get('/my-posts', auth, async (req, res) => {
  try {
    const posts = await Post.find({ author: req.user.id, status: 'active' })
      .populate('author', 'username avatar')
      .populate('likes.user', 'username')
      .populate('comments.user', 'username avatar')
      .sort({ createdAt: -1 });

    res.json({ success: true, posts });
  } catch (error) {
    console.error('Get user posts error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Get posts by a specific user (public profile view)
router.get('/user/:userId', auth, async (req, res) => {
  try {
    const { page = 1, limit = 12 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const posts = await Post.find({
      author: req.params.userId,
      status: 'active'
    })
      .populate('author', 'username avatar bio')
      .populate('likes.user', 'username')
      .populate('comments.user', 'username avatar')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Post.countDocuments({ author: req.params.userId, status: 'active' });

    res.json({
      success: true,
      posts,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / parseInt(limit)),
        totalPosts: total
      }
    });
  } catch (error) {
    console.error('Get user posts error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Create a new post (supports JSON text posts and multipart media posts)
router.post('/', auth, postUpload.array('media', 10), async (req, res) => {
  try {
    const { title, description, content } = req.body;
    const files = req.files || [];

    // Support both formats: content-only or title+description
    const postContent = (content || description || '').trim();

    if (!postContent && files.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Post content or media is required'
      });
    }

    // Per-kind size validation (multer only enforces the global ceiling)
    const sizeCheck = validateFileSizes(files);
    if (!sizeCheck.ok) {
      deleteUploadedFiles(files);
      return res.status(413).json({ success: false, message: sizeCheck.error });
    }

    const postData = {
      author: req.user.id
    };

    if (postContent) {
      postData.content = postContent;
    }

    // Add title if provided
    if (title && title.trim().length > 0) {
      postData.title = title.trim();
    }

    // Add description if provided and different from content
    if (description && description.trim().length > 0 && description !== content) {
      postData.description = description.trim();
    }

    // Attach uploaded media metadata
    if (files.length > 0) {
      postData.media = files.map(file => ({
        url: `/uploads/posts/${file.filename}`,
        type: mediaTypeFromMime(file.mimetype, file.originalname),
        originalName: sanitizeFilename(file.originalname),
        fileSize: file.size,
        mimeType: file.mimetype,
        uploadedAt: new Date()
      }));
    }

    const post = new Post(postData);

    await post.save();
    await post.populate('author', 'username avatar');

    console.log('✅ Post created successfully:', {
      id: post._id,
      author: post.author.username,
      content: post.content.substring(0, 50) + '...',
      hasTitle: !!post.title
    });

    res.status(201).json({ success: true, post });
  } catch (error) {
    console.error('❌ Create post error:', error);
    deleteUploadedFiles(req.files);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Multer error handler for media uploads (file type / size / count violations)
router.use((err, req, res, next) => {
  if (err && (err.name === 'MulterError' || err.message)) {
    const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    return res.status(status).json({
      success: false,
      message: err.code === 'LIMIT_FILE_SIZE'
        ? 'File too large. Check upload size limits.'
        : (err.message || 'File upload failed')
    });
  }
  next(err);
});

// Update a post
router.put('/:id', auth, async (req, res) => {
  try {
    const { title, description, content } = req.body;
    const post = await Post.findById(req.params.id);

    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    if (post.author.toString() !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    // Update content (priority: content > description)
    if (content && content.trim().length > 0) {
      post.content = content.trim();
    } else if (description && description.trim().length > 0) {
      post.content = description.trim();
    }

    // Update title if provided
    if (title !== undefined) {
      post.title = title.trim();
    }

    // Update description if provided and different from content
    if (description && description.trim().length > 0 && description !== content) {
      post.description = description.trim();
    }

    await post.save();
    await post.populate('author', 'username avatar');

    console.log('✅ Post updated successfully:', {
      id: post._id,
      author: post.author.username,
      content: post.content.substring(0, 50) + '...'
    });

    res.json({ success: true, post });
  } catch (error) {
    console.error('❌ Update post error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Delete a post
router.delete('/:id', auth, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);

    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    if (post.author.toString() !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    post.status = 'deleted';
    await post.save();

    // Remove associated media files from disk
    for (const item of post.media || []) {
      const filePath = resolveUploadPath(item.url);
      if (filePath && fs.existsSync(filePath)) {
        try { fs.unlinkSync(filePath); } catch (e) { /* ignore */ }
      }
    }

    res.json({ success: true, message: 'Post deleted successfully' });
  } catch (error) {
    console.error('Delete post error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Like/Unlike a post
router.post('/:id/like', auth, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);

    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    const existingLike = post.likes.find(like => like.user.toString() === req.user.id);
    const action = existingLike ? 'unliked' : 'liked';

    if (existingLike) {
      // Unlike
      post.likes = post.likes.filter(like => like.user.toString() !== req.user.id);
    } else {
      // Like
      post.likes.push({ user: req.user.id });
    }

    await post.save();
    await post.populate('likes.user', 'username');
    await post.populate('author', 'username');

    console.log(`✅ Post ${action} successfully:`, {
      postId: post._id,
      postAuthor: post.author.username,
      actionBy: req.user.username,
      totalLikes: post.likes.length
    });

    res.json({ success: true, post, likes: post.likes });
  } catch (error) {
    console.error('❌ Like post error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Add comment to post
router.post('/:id/comment', auth, async (req, res) => {
  try {
    const { text } = req.body;
    const post = await Post.findById(req.params.id);

    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    if (!text || text.trim().length === 0) {
      return res.status(400).json({ success: false, message: 'Comment text is required' });
    }

    post.comments.push({
      user: req.user.id,
      text: text.trim()
    });

    await post.save();
    await post.populate('comments.user', 'username avatar');

    res.json({ success: true, comments: post.comments });
  } catch (error) {
    console.error('Add comment error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Delete comment
router.delete('/:postId/comment/:commentId', auth, async (req, res) => {
  try {
    const post = await Post.findById(req.params.postId);

    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    const comment = post.comments.id(req.params.commentId);

    if (!comment) {
      return res.status(404).json({ success: false, message: 'Comment not found' });
    }

    if (comment.user.toString() !== req.user.id && post.author.toString() !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    post.comments.pull(req.params.commentId);
    await post.save();

    res.json({ success: true, message: 'Comment deleted successfully' });
  } catch (error) {
    console.error('Delete comment error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Download a media file attached to a post (original file, meaningful filename)
router.get('/:id/media/:mediaIndex/download', auth, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post || post.status !== 'active') {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    const index = parseInt(req.params.mediaIndex, 10);
    const item = post.media && post.media[index];
    if (!item) {
      return res.status(404).json({ success: false, message: 'Media not found' });
    }

    const filePath = resolveUploadPath(item.url);
    if (!filePath || !fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, message: 'File not found on server' });
    }

    const fallbackName = item.url.split('/').pop();
    res.download(filePath, item.originalName || fallbackName);
  } catch (error) {
    console.error('Media download error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
