const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Message = require('../models/Message');
const Conversation = require('../models/Conversation');
const { notifyUser, buildPreview } = require('../services/notificationService');
const Call = require('../models/Call');
const { sanitizeMediaItems } = require('../utils/upload');

const connectedUsers = new Map(); // userId -> socketId

const { translateWithGemini } = require('../utils/translate');

const socketHandler = (io) => {
  // Socket authentication middleware
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;
      if (!token) {
        return next(new Error('Authentication error'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.userId).select('-password -refreshToken');
      
      if (!user) {
        return next(new Error('User not found'));
      }

      socket.userId = user._id.toString();
      socket.user = user;
      next();
    } catch (error) {
      next(new Error('Authentication error'));
    }
  });

  io.on('connection', async (socket) => {
    console.log(`User ${socket.user.username} connected with socket ${socket.id}`);
    
    // Store user connection
    connectedUsers.set(socket.userId, socket.id);
    
    // Update user online status
    await User.findByIdAndUpdate(socket.userId, {
      onlineStatus: 'online'
    });

    // Join user to their personal room
    socket.join(socket.userId);

    // Send initial online users list to this socket
    try {
      const onlineUserIds = Array.from(connectedUsers.keys()).filter(
        (id) => id !== socket.userId
      );
      socket.emit('onlineUsers', { userIds: onlineUserIds });
    } catch (e) {
      // no-op
    }

    // Broadcast user online status to their contacts
    socket.broadcast.emit('userOnline', {
      userId: socket.userId,
      username: socket.user.username,
      onlineStatus: 'online'
    });

    // Handle sending messages
    socket.on('sendMessage', async (data) => {
      try {
        const {
          receiverId, content, messageType = 'text',
          media, fileUrl, fileName, fileSize, fileMimeType, clientMessageId
        } = data;

        if (!receiverId || (!content && messageType === 'text' && !fileUrl && !(media && media.length))) {
          socket.emit('error', { message: 'Invalid message data' });
          return;
        }

        // Dedupe: ignore retries carrying an already-saved clientMessageId
        if (clientMessageId) {
          const existing = await Message.findOne({ clientMessageId, sender: socket.userId });
          if (existing) {
            socket.emit('messageSent', { message: existing });
            return;
          }
        }

        // Fetch receiver to check auto-translate setting
        const receiver = await User.findById(receiverId).select('preferredLanguage autoTranslate aiPrompt');
        const sender = await User.findById(socket.userId).select('aiPrompt');

        // Create message
        const message = new Message({
          sender: socket.userId,
          receiver: receiverId,
          content,
          messageType,
          media: sanitizeMediaItems(media),
          fileUrl: fileUrl || null,
          fileName: fileName || null,
          fileSize: fileSize || null,
          fileMimeType: fileMimeType || null,
          clientMessageId: clientMessageId || undefined,
          deliveryChannel: 'unknown',
          routingStatus: 'queued'
        });

        // Auto-translate if receiver has auto-translate enabled and message is text
        if (receiver?.autoTranslate && messageType === 'text') {
          try {
            const targetLang = receiver.preferredLanguage || 'en';
            const translatedText = await translateWithGemini(
              content,
              targetLang,
              sender?.aiPrompt
            );
            
            message.translatedMessages.push({
              language: targetLang,
              text: translatedText,
              translatedAt: new Date()
            });
          } catch (translationError) {
            console.error('Auto-translation failed:', translationError);
          }
        }

        await message.save();
        await message.populate('sender', 'username avatar');
        await message.populate('receiver', 'username avatar');

        // Update or create conversation
        let conversation = await Conversation.findOne({
          participants: { $all: [socket.userId, receiverId] }
        });

        const isNewConversation = !conversation;
        if (!conversation) {
          conversation = new Conversation({
            participants: [socket.userId, receiverId]
          });
        }

        conversation.lastMessage = message._id;
        conversation.lastMessageAt = message.createdAt;
        
        // Update unread count for receiver
        const rcKey = receiverId.toString();
        const currentUnreadCount = conversation.unreadCount.get(rcKey) || 0;
        conversation.unreadCount.set(rcKey, currentUnreadCount + 1);
        
        await conversation.save();

        // Emit to sender (confirmation)
        socket.emit('messageSent', { message });

        if (isNewConversation) {
          try {
            await User.findByIdAndUpdate(socket.userId, { $inc: { outreachCredits: 1 } });
            socket.emit('outreachCreditEarned', { amount: 1, reason: 'New conversation started' });
          } catch (e) {
            // no-op
          }
        }

        const receiverSocketId = connectedUsers.get(receiverId);
        if (receiverSocketId) {
          io.to(receiverSocketId).emit('messageReceived', { message });
          message.status = 'delivered';
          message.deliveredAt = new Date();
          message.deliveryChannel = 'socket';
          message.routingStatus = 'delivered';
          await message.save();

          // Notify sender about delivery
          socket.emit('messageDelivered', {
            messageId: message._id,
            deliveredAt: message.deliveredAt
          });
        } else {
          try {
            const receiverFull = await User.findById(receiverId).select('pushTokens username');
            const translated = (message.translatedMessages || []).find(() => true);
            message.notificationPreview = translated?.text || buildPreview(message);
            message.deliveryChannel = 'push';
            message.routingStatus = 'attempting';
            await message.save();

            const result = await notifyUser(receiverFull, message);
            message.routingStatus = result.ok ? 'delivered' : 'failed';
            await message.save();

            socket.emit('externalDelivery', {
              messageId: message._id,
              channel: 'push',
              status: message.routingStatus
            });
          } catch (notifyErr) {
          }
        }

      } catch (error) {
        console.error('Send message error:', error);
        socket.emit('error', { message: 'Failed to send message' });
      }
    });

    // Handle message delivery confirmation
    socket.on('messageDelivered', async (data) => {
      try {
        const { messageId } = data;
        
        const message = await Message.findById(messageId);
        if (message && message.receiver.toString() === socket.userId) {
          message.status = 'delivered';
          message.deliveredAt = new Date();
          await message.save();

          // Notify sender
          const senderSocketId = connectedUsers.get(message.sender.toString());
          if (senderSocketId) {
            io.to(senderSocketId).emit('messageDelivered', {
              messageId: message._id,
              deliveredAt: message.deliveredAt
            });
          }
        }
      } catch (error) {
        console.error('Message delivered error:', error);
      }
    });

    // Handle message read confirmation
    socket.on('messageRead', async (data) => {
      try {
        const { messageId } = data;
        
        const message = await Message.findById(messageId);
        if (message && message.receiver.toString() === socket.userId) {
          message.status = 'read';
          message.readAt = new Date();
          await message.save();

          // Notify sender
          const senderSocketId = connectedUsers.get(message.sender.toString());
          if (senderSocketId) {
            io.to(senderSocketId).emit('messageRead', {
              messageId: message._id,
              readAt: message.readAt
            });
          }
        }
      } catch (error) {
        console.error('Message read error:', error);
      }
    });

    // Handle typing indicators
    socket.on('typing', (data) => {
      const { receiverId, isTyping } = data;
      const receiverSocketId = connectedUsers.get(receiverId);
      
      if (receiverSocketId) {
        io.to(receiverSocketId).emit('userTyping', {
          userId: socket.userId,
          username: socket.user.username,
          isTyping
        });
      }
    });

    socket.on('startCall', async (data) => {
      try {
        const { calleeId, type = 'voice' } = data;
        if (!calleeId) return;
        const call = await Call.create({ caller: socket.userId, callee: calleeId, type, status: 'connecting' });
        const calleeSocketId = connectedUsers.get(calleeId);
        if (calleeSocketId) {
          io.to(calleeSocketId).emit('incomingCall', {
            callId: call._id,
            type,
            from: { _id: socket.user._id, username: socket.user.username }
          });
        }
        socket.emit('callStatus', { callId: call._id, status: 'connecting' });
      } catch (error) {
        console.error('Start call error:', error);
      }
    });

    socket.on('acceptCall', async (data) => {
      try {
        const { callId } = data;
        const call = await Call.findById(callId);
        if (!call) return;
        call.status = 'active';
        await call.save();
        const callerSocketId = connectedUsers.get(call.caller.toString());
        const calleeSocketId = connectedUsers.get(call.callee.toString());
        if (callerSocketId) io.to(callerSocketId).emit('callStatus', { callId: call._id, status: 'active' });
        if (calleeSocketId) io.to(calleeSocketId).emit('callStatus', { callId: call._id, status: 'active' });
      } catch (error) {
        console.error('Accept call error:', error);
      }
    });

    socket.on('endCall', async (data) => {
      try {
        const { callId, reason = 'ended' } = data;
        const call = await Call.findById(callId);
        if (!call) return;
        call.status = reason === 'failed' ? 'failed' : 'ended';
        call.endedAt = new Date();
        await call.save();
        const callerSocketId = connectedUsers.get(call.caller.toString());
        const calleeSocketId = connectedUsers.get(call.callee.toString());
        if (callerSocketId) io.to(callerSocketId).emit('callStatus', { callId: call._id, status: call.status });
        if (calleeSocketId) io.to(calleeSocketId).emit('callStatus', { callId: call._id, status: call.status });
      } catch (error) {
        console.error('End call error:', error);
      }
    });

    // Handle reactions add
    socket.on('addReaction', async (data) => {
      try {
        const { messageId, emoji } = data;
        if (!messageId || !emoji) return;

        const message = await Message.findById(messageId);
        if (!message) return;

        // Only participants can react
        const isParticipant =
          message.sender.toString() === socket.userId ||
          message.receiver.toString() === socket.userId;
        if (!isParticipant) return;

        // Remove any existing reaction from this user
        message.reactions = message.reactions.filter(
          (r) => r.user.toString() !== socket.userId
        );

        // Add new reaction
        message.reactions.push({ user: socket.userId, emoji, createdAt: new Date() });
        await message.save();

        const payload = {
          messageId: message._id,
          reactions: message.reactions
        };

        // Notify both participants
        const otherUserId =
          message.sender.toString() === socket.userId
            ? message.receiver.toString()
            : message.sender.toString();
        const otherSocketId = connectedUsers.get(otherUserId);

        socket.emit('reactionUpdated', payload);
        if (otherSocketId) io.to(otherSocketId).emit('reactionUpdated', payload);
      } catch (error) {
        console.error('Add reaction error:', error);
      }
    });

    // Handle reactions remove
    socket.on('removeReaction', async (data) => {
      try {
        const { messageId } = data;
        if (!messageId) return;

        const message = await Message.findById(messageId);
        if (!message) return;

        // Only participants can remove their reaction
        const isParticipant =
          message.sender.toString() === socket.userId ||
          message.receiver.toString() === socket.userId;
        if (!isParticipant) return;

        const before = message.reactions.length;
        message.reactions = message.reactions.filter(
          (r) => r.user.toString() !== socket.userId
        );

        if (message.reactions.length !== before) {
          await message.save();
          const payload = {
            messageId: message._id,
            reactions: message.reactions
          };
          const otherUserId =
            message.sender.toString() === socket.userId
              ? message.receiver.toString()
              : message.sender.toString();
          const otherSocketId = connectedUsers.get(otherUserId);

          socket.emit('reactionUpdated', payload);
          if (otherSocketId) io.to(otherSocketId).emit('reactionUpdated', payload);
        }
      } catch (error) {
        console.error('Remove reaction error:', error);
      }
    });

    // Handle user status updates
    socket.on('updateStatus', async (data) => {
      try {
        const { status } = data;
        
        await User.findByIdAndUpdate(socket.userId, {
          onlineStatus: status,
          lastSeen: status === 'offline' ? new Date() : undefined
        });

        // Broadcast status change
        socket.broadcast.emit('userStatusChanged', {
          userId: socket.userId,
          onlineStatus: status,
          lastSeen: status === 'offline' ? new Date() : null
        });
      } catch (error) {
        console.error('Update status error:', error);
      }
    });

    // Handle disconnection
    socket.on('disconnect', async () => {
      console.log(`User ${socket.user.username} disconnected`);
      
      // Remove from connected users
      connectedUsers.delete(socket.userId);
      
      // Update user offline status
      await User.findByIdAndUpdate(socket.userId, {
        onlineStatus: 'offline',
        lastSeen: new Date()
      });

      // Broadcast user offline status
      socket.broadcast.emit('userOffline', {
        userId: socket.userId,
        username: socket.user.username,
        onlineStatus: 'offline',
        lastSeen: new Date()
      });
    });
  });
};

module.exports = socketHandler;
