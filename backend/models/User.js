const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    minlength: 3,
    maxlength: 30
  },
  email: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true
  },
  password: {
    type: String,
    required: true,
    minlength: 6
  },
  avatar: {
    type: String,
    default: ''
  },
  banner: {
    type: String,
    default: ''
  },
  gender: {
    type: String,
    enum: ['male', 'female', 'other', 'prefer_not_to_say'],
    default: 'prefer_not_to_say'
  },
  dateOfBirth: {
    type: Date,
    default: null
  },
  address: {
    type: String,
    default: '',
    maxlength: 200
  },
  bio: {
    type: String,
    default: '',
    maxlength: 300
  },
  preferredLanguage: {
    type: String,
    enum: require('../utils/languages').LANGUAGE_CODES,
    default: 'en'
  },
  aiPrompt: {
    type: String,
    default: 'You are Ayrene ✦, the calm multilingual studio guide. Keep replies concise, kind, and translate to the recipient\'s preferred language.',
    maxlength: 600
  },
  autoTranslate: {
    type: Boolean,
    default: true
  },
  onlineStatus: {
    type: String,
    enum: ['online', 'offline', 'away'],
    default: 'offline'
  },
  lastSeen: {
    type: Date,
    default: Date.now
  },
  subscriptionTier: {
    type: String,
    enum: ['free', 'pro', 'team', 'enterprise'],
    default: 'free'
  },
  outreachCredits: {
    type: Number,
    default: 0
  },
  pushTokens: [
    {
      token: { type: String, required: true },
      platform: { type: String, enum: ['fcm', 'apns'], default: 'fcm' },
      createdAt: { type: Date, default: Date.now }
    }
  ],
  apiKeys: [
    {
      key: { type: String, required: true },
      createdAt: { type: Date, default: Date.now }
    }
  ],
  refreshToken: {
    type: String,
    default: null
  }
}, {
  timestamps: true
});

// Hash password before saving
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  
  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Compare password method
userSchema.methods.comparePassword = async function(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Remove sensitive data when converting to JSON
userSchema.methods.toJSON = function() {
  const user = this.toObject();
  delete user.password;
  delete user.refreshToken;
  return user;
};

module.exports = mongoose.model('User', userSchema);
