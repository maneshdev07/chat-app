const mongoose = require('mongoose');

const callSchema = new mongoose.Schema(
  {
    callId: { type: String, default: '' },
    callType: { type: String, enum: ['audio', 'video'], default: 'audio' },
    isGroup: { type: Boolean, default: false },
    participants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    initiator: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    callStatus: {
      type: String,
      enum: ['connecting', 'ringing', 'active', 'ended', 'failed'],
      default: 'connecting',
    },
    startedAt: { type: Date, default: Date.now },
    endedAt: { type: Date, default: null },

    caller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: false },
    callee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: false },
    type: { type: String, enum: ['voice', 'video'], default: 'voice' },
    status: {
      type: String,
      enum: ['connecting', 'active', 'ended', 'failed'],
      default: 'connecting',
    },
  },
  { timestamps: true }
);

callSchema.pre('save', function (next) {
  try {
    if (!this.callId) {
      this.callId = this._id.toString();
    }

    if (!this.initiator && this.caller) {
      this.initiator = this.caller;
    }

    if ((!this.participants || this.participants.length === 0) && this.caller && this.callee) {
      this.participants = [this.caller, this.callee];
      this.isGroup = false;
    }

    if (this.type === 'video') {
      this.callType = 'video';
    }

    if (this.callType === 'audio') {
      this.type = 'voice';
    } else if (this.callType === 'video') {
      this.type = 'video';
    }

    if (this.callStatus && !this.status) {
      if (this.callStatus === 'ringing') this.status = 'connecting';
      else this.status = this.callStatus;
    }

    if (this.status && !this.callStatus) {
      this.callStatus = this.status;
    }

    next();
  } catch (e) {
    next(e);
  }
});

callSchema.index({ initiator: 1, createdAt: -1 });
callSchema.index({ participants: 1, createdAt: -1 });
callSchema.index({ caller: 1, callee: 1, createdAt: -1 });

module.exports = mongoose.model('Call', callSchema);
