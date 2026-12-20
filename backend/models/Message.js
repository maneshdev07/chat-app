const mongoose = require('mongoose');

const mediaItemSchema = new mongoose.Schema({
  url: {
    type: String,
    required: true
  },
  type: {
    type: String,
    enum: ['image', 'video', 'audio', 'document'],
    required: true
  },
  originalName: {
    type: String,
    default: ''
  },
  fileSize: {
    type: Number,
    default: 0
  },
  mimeType: {
    type: String,
    default: ''
  },
  external: {
    type: Boolean,
    default: false
  },
  uploadedAt: {
    type: Date,
    default: Date.now
  }
}, { _id: true });

const messageSchema = new mongoose.Schema({
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  receiver: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  content: {
    type: String,
    required: function() {
      return !this.fileUrl && !(this.media && this.media.length > 0); // Content is required if no file is attached
    }
  },
  messageType: {
    type: String,
    enum: ['text', 'image', 'document', 'audio', 'video', 'mixed'],
    default: 'text'
  },
  media: [mediaItemSchema],
  fileMimeType: {
    type: String,
    default: null
  },
  fileUrl: {
    type: String,
    default: null
  },
  fileName: {
    type: String,
    default: null
  },
  fileSize: {
    type: Number,
    default: null
  },
  status: {
    type: String,
    enum: ['sent', 'delivered', 'read'],
    default: 'sent'
  },
  deliveredAt: {
    type: Date,
    default: null
  },
  readAt: {
    type: Date,
    default: null
  },
  translatedMessages: [
    {
      language: {
        type: String
      },
      text: String,
      translatedAt: {
        type: Date,
        default: Date.now
      }
    }
  ],
  reactions: [
    {
      user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
      },
      emoji: {
        type: String,
        default: '❤️'
      },
      createdAt: {
        type: Date,
        default: Date.now
      }
    }
  ],
  // Routing & Notifications
  deliveryChannel: {
    type: String,
    enum: ['socket', 'push', 'email', 'sms', 'unknown'],
    default: 'unknown'
  },
  routingStatus: {
    type: String,
    enum: ['queued', 'attempting', 'delivered', 'failed'],
    default: 'queued'
  },
  notificationPreview: {
    type: String,
    default: ''
  },
  embedding: {
    type: [Number],
    default: []
  },
  clientMessageId: {
    type: String
  },
  // Forwarding metadata
  isForwarded: {
    type: Boolean,
    default: false
  },
  forwardedFrom: {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    username: { type: String, default: '' }
  },
  // Shared post reference
  sharedPost: {
    postId: { type: mongoose.Schema.Types.ObjectId, ref: 'Post', default: null },
    title: { type: String, default: '' },
    excerpt: { type: String, default: '' }
  },
  isDeleted: {
    type: Boolean,
    default: false
  },
  deletedAt: {
    type: Date,
    default: null
  }
}, {
  timestamps: true
});

// Index for efficient querying
messageSchema.index({ sender: 1, receiver: 1, createdAt: -1 });
messageSchema.index({ receiver: 1, status: 1 });
messageSchema.index({ content: 'text' });
messageSchema.index({ 'reactions.user': 1 });
// Only real client-supplied IDs are indexed — null/missing values are excluded
// so messages without a clientMessageId never collide.
messageSchema.index(
  { clientMessageId: 1 },
  { unique: true, partialFilterExpression: { clientMessageId: { $type: 'string' } } }
);

module.exports = mongoose.model('Message', messageSchema);
