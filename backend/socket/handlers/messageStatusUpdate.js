/**
 * Message Status Update Handler
 * Manages sent/delivered/read states and emits updates to clients
 */

const Message = require('../../models/Message');

const messageStatusUpdate = (io, socket) => {
  /**
   * Handle message send acknowledgement
   * Status: sending → sent
   */
  socket.on('message:send', async (payload, ack) => {
    try {
      const { id, from, to, text, conversationId } = payload;

      // Create message in DB
      const message = new Message({
        _id: id,
        sender: from,
        recipient: to,
        content: text,
        conversation: conversationId,
        status: 'sent',
        createdAt: new Date(),
      });

      await message.save();

      // Acknowledge to sender with 'sent' status
      if (ack) {
        ack({ status: 'sent', id, timestamp: new Date() });
      }

      // Emit to recipient if online
      const recipientSockets = io.sockets.sockets;
      for (let [, s] of recipientSockets) {
        if (s.userId === to) {
          io.to(s.id).emit('message:receive', {
            id,
            sender: from,
            content: text,
            conversationId,
            status: 'delivered',
            timestamp: new Date(),
          });

          // Emit delivered status back to sender
          socket.emit('message:status', {
            id,
            status: 'delivered',
            timestamp: new Date(),
          });
          break;
        }
      }
    } catch (error) {
      console.error('Error in message:send handler:', error);
      if (ack) ack({ error: error.message });
    }
  });

  /**
   * Handle message delivered acknowledgement
   */
  socket.on('message:delivered', async (payload) => {
    try {
      const { messageId, conversationId } = payload;

      // Update message status in DB
      await Message.findByIdAndUpdate(
        messageId,
        { status: 'delivered' },
        { new: true }
      );

      // Broadcast to all users in conversation
      io.emit('message:status', {
        id: messageId,
        status: 'delivered',
        conversationId,
        timestamp: new Date(),
      });
    } catch (error) {
      console.error('Error in message:delivered handler:', error);
    }
  });

  /**
   * Handle message read acknowledgement
   */
  socket.on('message:read', async (payload) => {
    try {
      const { messageIds, conversationId, readerId } = payload;

      // Bulk update status to 'read'
      await Message.updateMany(
        { _id: { $in: messageIds } },
        { status: 'read', readAt: new Date() }
      );

      // Broadcast read status to all users
      io.emit('message:status', {
        ids: messageIds,
        status: 'read',
        conversationId,
        readerId,
        timestamp: new Date(),
      });
    } catch (error) {
      console.error('Error in message:read handler:', error);
    }
  });

  /**
   * Handle typing indicator
   */
  socket.on('typing', (payload) => {
    const { conversationId, userId } = payload;
    socket.broadcast.emit('user:typing', {
      conversationId,
      userId,
      timestamp: new Date(),
    });
  });

  /**
   * Handle stop typing
   */
  socket.on('stop:typing', (payload) => {
    const { conversationId, userId } = payload;
    socket.broadcast.emit('user:stop:typing', {
      conversationId,
      userId,
    });
  });
};

module.exports = messageStatusUpdate;
