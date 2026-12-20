/**
 * Presence Handler
 * Manages online/offline status and user availability
 */

const User = require('../../models/User');

const presenceHandler = (io, socket) => {
  // In-memory presence map (for single-server; use Redis for multi-server)
  const onlineUsers = new Map();

  /**
   * User joins (logs in)
   */
  socket.on('presence:join', async (userId) => {
    try {
      socket.userId = userId;
      onlineUsers.set(userId, {
        socketId: socket.id,
        joinedAt: new Date(),
        status: 'online',
      });

      // Update user in DB
      await User.findByIdAndUpdate(userId, {
        status: 'online',
        lastSeen: new Date(),
      });

      // Broadcast to all clients
      io.emit('presence:update', {
        userId,
        status: 'online',
        timestamp: new Date(),
      });

      // Send current online users to this client
      const onlineUsersList = Array.from(onlineUsers.keys());
      socket.emit('presence:list', { onlineUsers: onlineUsersList });

      console.log(`[PRESENCE] User ${userId} joined. Online: ${onlineUsers.size}`);
    } catch (error) {
      console.error('Error in presence:join handler:', error);
    }
  });

  /**
   * User leaves (logs out or disconnects)
   */
  socket.on('disconnect', async () => {
    try {
      if (socket.userId) {
        onlineUsers.delete(socket.userId);

        // Update user in DB
        await User.findByIdAndUpdate(socket.userId, {
          status: 'offline',
          lastSeen: new Date(),
        });

        // Broadcast to all clients
        io.emit('presence:update', {
          userId: socket.userId,
          status: 'offline',
          timestamp: new Date(),
        });

        console.log(
          `[PRESENCE] User ${socket.userId} left. Online: ${onlineUsers.size}`
        );
      }
    } catch (error) {
      console.error('Error in disconnect handler:', error);
    }
  });

  /**
   * Get current presence state
   */
  socket.on('presence:request', () => {
    try {
      const onlineUsersList = Array.from(onlineUsers.keys());
      socket.emit('presence:list', { onlineUsers: onlineUsersList });
    } catch (error) {
      console.error('Error in presence:request handler:', error);
    }
  });

  /**
   * Heartbeat (keep-alive)
   */
  socket.on('presence:heartbeat', async (userId) => {
    try {
      if (onlineUsers.has(userId)) {
        const user = onlineUsers.get(userId);
        user.lastHeartbeat = new Date();
      }
    } catch (error) {
      console.error('Error in presence:heartbeat handler:', error);
    }
  });
};

module.exports = presenceHandler;
