const express = require('express');
const fs = require('fs');
const mongoose = require('mongoose');
const Message = require('../models/Message');
const Conversation = require('../models/Conversation');
const User = require('../models/User');
const auth = require('../middleware/auth');
const { notifyUser, buildPreview } = require('../services/notificationService');
const { chatUpload, sanitizeFilename, mediaTypeFromMime, detectKind, validateFileSizes, deleteUploadedFiles, resolveUploadPath, sanitizeMediaItems } = require('../utils/upload');

const router = express.Router();

// Upload middleware for chat media (images, videos; audio/docs for backward compat)
const uploadFiles = chatUpload.array('files', 10);

// Get conversations for current user
router.get('/conversations', auth, async (req, res) => {
  try {
    const conversations = await Conversation.find({
      participants: req.user._id
    })
    .populate('participants', 'username avatar onlineStatus lastSeen')
    .populate('lastMessage')
    .sort({ lastMessageAt: -1 });

    res.json({ conversations });
  } catch (error) {
    console.error('Get conversations error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get messages for a conversation
router.get('/conversation/:userId', auth, async (req, res) => {
  try {
    const { userId } = req.params;
    const { page = 1, limit = 50 } = req.query;

    // Find or create conversation
    let conversation = await Conversation.findOne({
      participants: { $all: [req.user._id, userId] }
    });

    if (!conversation) {
      conversation = new Conversation({
        participants: [req.user._id, userId]
      });
      await conversation.save();
    }

    // Messages hidden for the current user by "clear chat"
    const clearedAt = conversation.clearedAt?.get(req.user._id.toString());

    // Get messages
    const messageQuery = {
      $or: [
        { sender: req.user._id, receiver: userId },
        { sender: userId, receiver: req.user._id }
      ],
      isDeleted: false
    };
    if (clearedAt) {
      messageQuery.createdAt = { $gt: clearedAt };
    }

    const messages = await Message.find(messageQuery)
    .populate('sender', 'username avatar')
    .populate('receiver', 'username avatar')
    .sort({ createdAt: -1 })
    .limit(limit * 1)
    .skip((page - 1) * limit);

    // Mark messages as delivered if they were sent to current user
    await Message.updateMany({
      sender: userId,
      receiver: req.user._id,
      status: 'sent'
    }, {
      status: 'delivered',
      deliveredAt: new Date()
    });

    res.json({
      messages: messages.reverse(),
      conversation: conversation._id
    });
  } catch (error) {
    console.error('Get messages error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Send message
router.post('/send', auth, async (req, res) => {
  try {
    const { receiverId, content, messageType = 'text', media, fileUrl, fileName, fileSize, fileMimeType, clientMessageId } = req.body;

    if (!receiverId) {
      return res.status(400).json({ message: 'Receiver ID is required' });
    }

    if (!content && !fileUrl && !(Array.isArray(media) && media.length) && messageType === 'text') {
      return res.status(400).json({ message: 'Message content is required' });
    }

    // Check if receiver exists
    const receiver = await User.findById(receiverId);
    if (!receiver) {
      return res.status(404).json({ message: 'Receiver not found' });
    }

    if (clientMessageId) {
      const dup = await Message.findOne({ clientMessageId, sender: req.user._id });
      if (dup) return res.status(201).json({ message: dup });
    }

    // Create message
    const message = new Message({
      sender: req.user._id,
      receiver: receiverId,
      content,
      messageType,
      media: sanitizeMediaItems(media),
      fileUrl: fileUrl || null,
      fileName: fileName || null,
      fileSize: fileSize || null,
      fileMimeType: fileMimeType || null,
      clientMessageId: clientMessageId || undefined,
      deliveryChannel: 'push',
      routingStatus: 'attempting',
      notificationPreview: (content || '').slice(0, 120) || buildPreview({ messageType, content, media, fileUrl })
    });

    await message.save();
    await message.populate('sender', 'username avatar');
    await message.populate('receiver', 'username avatar');

    // Update or create conversation
    let conversation = await Conversation.findOne({
      participants: { $all: [req.user._id, receiverId] }
    });

    const isNewConversation = !conversation;
    if (!conversation) {
      conversation = new Conversation({
        participants: [req.user._id, receiverId]
      });
    }

    conversation.lastMessage = message._id;
    conversation.lastMessageAt = message.createdAt;
    
    // Update unread count for receiver
    const rcKey = receiverId.toString();
    const currentUnreadCount = conversation.unreadCount.get(rcKey) || 0;
    conversation.unreadCount.set(rcKey, currentUnreadCount + 1);
    
    await conversation.save();

    if (isNewConversation) {
      try { await User.findByIdAndUpdate(req.user._id, { $inc: { outreachCredits: 1 } }); } catch (e) {}
    }

    try {
      const receiverFull = await User.findById(receiverId).select('pushTokens username');
      message.notificationPreview = buildPreview(message);
      await message.save();
      const result = await notifyUser(receiverFull, message);
      message.routingStatus = result.ok ? 'delivered' : 'failed';
      await message.save();
    } catch (e) {
      // ignore
    }

    res.status(201).json({ message });
  } catch (error) {
    console.error('Send message error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Upload file(s) and send message (supports multiple files + optional text)
router.post('/send-file', auth, (req, res, next) => {
  uploadFiles(req, res, (err) => {
    if (err) {
      const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
      return res.status(status).json({
        message: err.code === 'LIMIT_FILE_SIZE'
          ? 'File too large. Check upload size limits.'
          : (err.message || 'File upload failed')
      });
    }
    next();
  });
}, async (req, res) => {
  try {
    const { receiverId, content } = req.body;
    const files = req.files || [];

    if (!receiverId) {
      return res.status(400).json({ message: 'Receiver ID is required' });
    }

    if (files.length === 0) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    // Per-kind size validation (multer only enforces the global ceiling)
    const sizeCheck = validateFileSizes(files);
    if (!sizeCheck.ok) {
      deleteUploadedFiles(files);
      return res.status(413).json({ message: sizeCheck.error });
    }

    // Check if receiver exists
    const receiver = await User.findById(receiverId);
    if (!receiver) {
      deleteUploadedFiles(files);
      return res.status(404).json({ message: 'Receiver not found' });
    }

    // Build media metadata array
    const mediaItems = files.map(file => ({
      url: `/uploads/files/${file.filename}`,
      type: mediaTypeFromMime(file.mimetype, file.originalname),
      originalName: sanitizeFilename(file.originalname),
      fileSize: file.size,
      mimeType: file.mimetype,
      uploadedAt: new Date()
    }));

    // Determine message type: image / video / mixed / document
    const types = new Set(mediaItems.map(m => m.type));
    let messageType = 'document';
    if (types.size === 1) {
      messageType = [...types][0];
    } else if (types.has('image') || types.has('video')) {
      messageType = 'mixed';
    }

    // Keep legacy single-file fields pointing at the first file for backward compatibility
    const first = mediaItems[0];

    // Create message with file(s)
    const message = new Message({
      sender: req.user._id,
      receiver: receiverId,
      content: (content || '').trim() || undefined,
      messageType,
      media: mediaItems,
      fileUrl: first.url,
      fileName: first.originalName,
      fileSize: first.fileSize,
      fileMimeType: first.mimeType,
      deliveryChannel: 'socket',
      routingStatus: 'queued',
      notificationPreview: buildPreview({ messageType, content, media: mediaItems })
    });

    await message.save();
    await message.populate('sender', 'username avatar');
    await message.populate('receiver', 'username avatar');

    // Update or create conversation
    let conversation = await Conversation.findOne({
      participants: { $all: [req.user._id, receiverId] }
    });

    const isNewConversation = !conversation;
    if (!conversation) {
      conversation = new Conversation({
        participants: [req.user._id, receiverId]
      });
    }

    conversation.lastMessage = message._id;
    conversation.lastMessageAt = message.createdAt;

    const currentUnreadCount = conversation.unreadCount.get(receiverId.toString()) || 0;
    conversation.unreadCount.set(receiverId.toString(), currentUnreadCount + 1);

    await conversation.save();

    if (isNewConversation) {
      try { await User.findByIdAndUpdate(req.user._id, { $inc: { outreachCredits: 1 } }); } catch (e) {}
    }

    // Real-time delivery via Socket.IO (rooms are keyed by userId)
    const io = req.app.get('io');
    if (io) {
      io.to(receiverId.toString()).emit('messageReceived', { message });
      io.to(req.user._id.toString()).emit('messageSent', { message });
      message.status = 'delivered';
      message.deliveredAt = new Date();
      await message.save();
      io.to(req.user._id.toString()).emit('messageDelivered', {
        messageId: message._id,
        deliveredAt: message.deliveredAt
      });
    }

    // Push notification fallback when the receiver appears offline
    if (receiver.onlineStatus !== 'online') {
      try {
        const receiverFull = await User.findById(receiverId).select('pushTokens username');
        await notifyUser(receiverFull, message);
      } catch (e) { /* ignore */ }
    }

    res.status(201).json({ message });
  } catch (error) {
    console.error('Send file error:', error);
    // Don't leave orphaned uploads behind on failure
    deleteUploadedFiles(req.files);
    const isValidation = error.name === 'ValidationError';
    res.status(isValidation ? 400 : 500).json({
      message: isValidation ? 'Invalid message data' : 'Failed to send media. Please try again.'
    });
  }
});

// Clear chat history for the CURRENT user only (other participant keeps their copy)
router.delete('/clear/:userId', auth, async (req, res) => {
  try {
    const otherUserId = req.params.userId;

    const conversation = await Conversation.findOne({
      participants: { $all: [req.user._id, otherUserId] }
    });

    if (conversation) {
      conversation.clearedAt = conversation.clearedAt || new Map();
      conversation.clearedAt.set(req.user._id.toString(), new Date());
      conversation.unreadCount.set(req.user._id.toString(), 0);
      await conversation.save();
    }

    // Tell only the clearer to wipe their local view of this conversation
    const io = req.app.get('io');
    if (io) {
      io.to(req.user._id.toString()).emit('chatCleared', { userId: otherUserId });
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Clear chat error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Delete a single message (sender only — removes it for everyone)
router.delete('/:messageId', auth, async (req, res) => {
  try {
    const message = await Message.findById(req.params.messageId);
    if (!message || message.isDeleted) {
      return res.status(404).json({ message: 'Message not found' });
    }
    if (message.sender.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'You can only delete your own messages' });
    }

    message.isDeleted = true;
    message.deletedAt = new Date();
    await message.save();

    // Real-time removal for both participants
    const io = req.app.get('io');
    if (io) {
      const payload = { messageId: message._id };
      io.to(message.sender.toString()).emit('messageDeleted', payload);
      io.to(message.receiver.toString()).emit('messageDeleted', payload);
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Delete message error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Mark messages as read
router.put('/mark-read/:conversationUserId', auth, async (req, res) => {
  try {
    const { conversationUserId } = req.params;

    // Mark messages as read
    await Message.updateMany({
      sender: conversationUserId,
      receiver: req.user._id,
      status: { $in: ['sent', 'delivered'] }
    }, {
      status: 'read',
      readAt: new Date()
    });

    // Reset unread count in conversation
    const conversation = await Conversation.findOne({
      participants: { $all: [req.user._id, conversationUserId] }
    });

    if (conversation) {
      conversation.unreadCount.set(req.user._id.toString(), 0);
      await conversation.save();
    }

    res.json({ message: 'Messages marked as read' });
  } catch (error) {
    console.error('Mark read error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Search messages (and lightweight conversations by last message)
router.get('/search', auth, async (req, res) => {
  try {
    const { q, userId, limit = 50 } = req.query;

    if (!q || typeof q !== 'string' || q.trim().length === 0) {
      return res.status(400).json({ message: 'Query parameter q is required' });
    }

    const sanitizedQ = q.trim();

    // Build filter to search within user's messages, optionally with a specific user
    const participantFilter = userId
      ? {
          $or: [
            { sender: req.user._id, receiver: userId },
            { sender: userId, receiver: req.user._id }
          ]
        }
      : {
          $or: [
            { sender: req.user._id },
            { receiver: req.user._id }
          ]
        };

    // Prefer text index search; fallback to regex if needed
    let textQuery = { $text: { $search: sanitizedQ } };

    let messages;
    try {
      messages = await Message.find({ ...participantFilter, ...textQuery })
        .sort({ createdAt: -1 })
        .limit(parseInt(limit, 10))
        .populate('sender', 'username avatar')
        .populate('receiver', 'username avatar');
    } catch (e) {
      // If text index not available, fallback to regex
      messages = await Message.find({
        ...participantFilter,
        content: { $regex: sanitizedQ, $options: 'i' }
      })
        .sort({ createdAt: -1 })
        .limit(parseInt(limit, 10))
        .populate('sender', 'username avatar')
        .populate('receiver', 'username avatar');
    }

    // Lightweight conversation search by last message content
    const conversations = await Conversation.find({ participants: req.user._id })
      .populate({ path: 'participants', select: 'username avatar' })
      .populate({ path: 'lastMessage', select: 'content createdAt' })
      .sort({ lastMessageAt: -1 })
      .limit(50);

    const conversationHits = conversations
      .filter(c =>
        (c.lastMessage?.content || '')
          .toLowerCase()
          .includes(sanitizedQ.toLowerCase())
      )
      .map(c => ({
        _id: c._id,
        participants: c.participants,
        lastMessage: c.lastMessage,
        lastMessageAt: c.lastMessageAt,
      }));

    res.json({
      query: sanitizedQ,
      messages,
      conversations: conversationHits
    });
  } catch (error) {
    console.error('Search error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Download a media file attached to a message (participants only, original file)
router.get('/media/:messageId/:mediaIndex/download', auth, async (req, res) => {
  try {
    const message = await Message.findById(req.params.messageId);
    if (!message || message.isDeleted) {
      return res.status(404).json({ message: 'Message not found' });
    }

    const isParticipant =
      message.sender.toString() === req.user._id.toString() ||
      message.receiver.toString() === req.user._id.toString();
    if (!isParticipant) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const index = parseInt(req.params.mediaIndex, 10);
    let url = null;
    let originalName = null;

    if (message.media && message.media[index]) {
      url = message.media[index].url;
      originalName = message.media[index].originalName;
    } else if (index === 0 && message.fileUrl) {
      // Legacy single-file messages
      url = message.fileUrl;
      originalName = message.fileName;
    }

    if (!url) {
      return res.status(404).json({ message: 'Media not found' });
    }

    const filePath = resolveUploadPath(url);
    if (!filePath || !fs.existsSync(filePath)) {
      return res.status(404).json({ message: 'File not found on server' });
    }

    const fallbackName = url.split('/').pop();
    res.download(filePath, originalName || fallbackName);
  } catch (error) {
    console.error('Media download error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Deliver an already-created message: conversation update, socket emit, push fallback
async function deliverMessage(req, message, receiverId) {
  const io = req.app.get('io');

  let conversation = await Conversation.findOne({
    participants: { $all: [req.user._id, receiverId] }
  });

  const isNewConversation = !conversation;
  if (!conversation) {
    conversation = new Conversation({
      participants: [req.user._id, receiverId]
    });
  }

  conversation.lastMessage = message._id;
  conversation.lastMessageAt = message.createdAt;
  const count = conversation.unreadCount.get(receiverId.toString()) || 0;
  conversation.unreadCount.set(receiverId.toString(), count + 1);
  await conversation.save();

  if (isNewConversation) {
    try { await User.findByIdAndUpdate(req.user._id, { $inc: { outreachCredits: 1 } }); } catch (e) {}
  }

  if (io) {
    io.to(receiverId.toString()).emit('messageReceived', { message });
    io.to(req.user._id.toString()).emit('messageSent', { message });
    message.status = 'delivered';
    message.deliveredAt = new Date();
    await message.save();
    io.to(req.user._id.toString()).emit('messageDelivered', {
      messageId: message._id,
      deliveredAt: message.deliveredAt
    });
  }

  try {
    const receiverFull = await User.findById(receiverId).select('pushTokens username');
    if (receiverFull && receiverFull.onlineStatus !== 'online') {
      await notifyUser(receiverFull, message);
    }
  } catch (e) { /* ignore */ }
}

// Forward a message (text/media) to one or more users — media is referenced, not re-uploaded
router.post('/forward', auth, async (req, res) => {
  try {
    const { messageId, receiverIds } = req.body;

    if (!messageId || !Array.isArray(receiverIds) || receiverIds.length === 0) {
      return res.status(400).json({ message: 'messageId and receiverIds are required' });
    }

    const original = await Message.findById(messageId);
    if (!original || original.isDeleted) {
      return res.status(404).json({ message: 'Message not found' });
    }

    const isParticipant =
      original.sender.toString() === req.user._id.toString() ||
      original.receiver.toString() === req.user._id.toString();
    if (!isParticipant) {
      return res.status(403).json({ message: 'You can only forward messages you are part of' });
    }

    const originalSender = await User.findById(original.sender).select('username');

    // Dedupe + exclude the forwarder themselves
    const targets = [...new Set(receiverIds.map(String))]
      .filter(id => id !== req.user._id.toString());

    if (targets.length === 0) {
      return res.status(400).json({ message: 'No valid recipients selected' });
    }

    const users = await User.find({ _id: { $in: targets } }).select('_id');
    const validIds = users.map(u => u._id.toString());

    const sent = [];
    for (const rid of validIds) {
      const message = new Message({
        sender: req.user._id,
        receiver: rid,
        content: original.content,
        messageType: original.messageType,
        media: original.media || [],
        fileUrl: original.fileUrl || null,
        fileName: original.fileName || null,
        fileSize: original.fileSize || null,
        fileMimeType: original.fileMimeType || null,
        isForwarded: true,
        forwardedFrom: {
          userId: original.sender,
          username: originalSender?.username || ''
        },
        sharedPost: original.sharedPost || undefined,
        notificationPreview: original.notificationPreview || buildPreview(original)
      });
      await message.save();
      await message.populate('sender', 'username avatar');
      await message.populate('receiver', 'username avatar');
      await deliverMessage(req, message, rid);
      sent.push(message);
    }

    res.status(201).json({ success: true, sentCount: sent.length, messages: sent });
  } catch (error) {
    console.error('Forward message error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
