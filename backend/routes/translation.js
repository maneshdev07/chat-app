const express = require('express');
const { body, validationResult } = require('express-validator');
const auth = require('../middleware/auth');
const Message = require('../models/Message');
const User = require('../models/User');

const router = express.Router();

const { LANGUAGE_CODES } = require('../utils/languages');
const { translateWithGemini } = require('../utils/translate');

router.post('/translate-message', auth, [
  body('messageId').isMongoId(),
  body('targetLanguage').isIn(LANGUAGE_CODES)
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { messageId, targetLanguage } = req.body;
    const message = await Message.findById(messageId);

    if (!message) {
      return res.status(404).json({ message: 'Message not found' });
    }

    const isParticipant =
      message.sender.toString() === req.user._id.toString() ||
      message.receiver.toString() === req.user._id.toString();
    if (!isParticipant) {
      return res.status(403).json({ message: 'Not authorized to translate this message' });
    }

    if (!message.content) {
      return res.status(400).json({ message: 'This message has no text to translate' });
    }

    const sender = await User.findById(message.sender);

    // Return a cached translation when we already have one for this language
    const cached = message.translatedMessages.find(t => t.language === targetLanguage);
    if (cached) {
      return res.json({ messageId, targetLanguage, translatedText: cached.text });
    }

    const translatedText = await translateWithGemini(
      message.content,
      targetLanguage,
      sender?.aiPrompt
    );

    message.translatedMessages.push({
      language: targetLanguage,
      text: translatedText,
      translatedAt: new Date()
    });
    await message.save();

    res.json({ messageId, targetLanguage, translatedText });
  } catch (error) {
    console.error('Translate message error:', error);
    res.status(error.status || 500).json({ message: error.message || 'Translation failed' });
  }
});

router.post('/translate-text', auth, [
  body('text').notEmpty().trim(),
  body('targetLanguage').isIn(LANGUAGE_CODES)
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { text, targetLanguage } = req.body;
    const user = await User.findById(req.user._id);

    const translatedText = await translateWithGemini(text, targetLanguage, user?.aiPrompt);

    res.json({
      originalText: text,
      targetLanguage,
      translatedText
    });
  } catch (error) {
    console.error('Translate text error:', error);
    res.status(error.status || 500).json({ message: error.message || 'Translation failed' });
  }
});

module.exports = router;
