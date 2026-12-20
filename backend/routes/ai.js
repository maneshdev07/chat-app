const express = require('express');
const auth = require('../middleware/auth');
const Message = require('../models/Message');
const User = require('../models/User');

const router = express.Router();

// Get AI-ready conversation context between current user and target user
// Returns the latest N messages with minimal fields for an assistant to consume
router.get('/context/:userId', auth, async (req, res) => {
  try {
    const { userId } = req.params;
    const limit = Math.min(parseInt(req.query.limit || '30', 10), 100);

    const [me, other] = await Promise.all([
      User.findById(req.user._id).select('username preferredLanguage aiPrompt'),
      User.findById(userId).select('username preferredLanguage aiPrompt')
    ]);

    if (!other) {
      return res.status(404).json({ message: 'User not found' });
    }

    const messages = await Message.find({
      $or: [
        { sender: req.user._id, receiver: userId },
        { sender: userId, receiver: req.user._id }
      ]
    })
      .sort({ createdAt: -1 })
      .limit(limit)
      .select('sender receiver content messageType createdAt translatedMessages');

    // Return newest last for easier consumption
    const ordered = messages.reverse();

    res.json({
      me: {
        id: me._id,
        username: me.username,
        preferredLanguage: me.preferredLanguage,
        aiPrompt: me.aiPrompt,
      },
      other: {
        id: other._id,
        username: other.username,
        preferredLanguage: other.preferredLanguage,
        aiPrompt: other.aiPrompt,
      },
      messages: ordered.map(m => ({
        id: m._id,
        from: m.sender.toString(),
        to: m.receiver.toString(),
        text: m.content,
        type: m.messageType,
        translated: m.translatedMessages?.[0]?.text || null,
        createdAt: m.createdAt,
      }))
    });
  } catch (error) {
    console.error('AI context error:', error);
    res.status(500).json({ message: 'Failed to get AI context' });
  }
});

module.exports = router;
