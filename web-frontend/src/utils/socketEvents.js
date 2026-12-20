/**
 * Socket Event Manager
 * Centralized socket event handling for chat features
 */

export const initializeSocketEvents = (socket, userId, handlers) => {
  // Presence events
  socket.emit('presence:join', userId);

  socket.on('presence:update', (data) => {
    if (handlers.onPresenceUpdate) {
      handlers.onPresenceUpdate(data);
    }
  });

  socket.on('presence:list', (data) => {
    if (handlers.onPresenceList) {
      handlers.onPresenceList(data.onlineUsers);
    }
  });

  // Message events
  socket.on('message:receive', (data) => {
    if (handlers.onMessageReceive) {
      handlers.onMessageReceive(data);
    }
  });

  socket.on('message:status', (data) => {
    if (handlers.onMessageStatus) {
      handlers.onMessageStatus(data);
    }
  });

  // Typing events
  socket.on('user:typing', (data) => {
    if (handlers.onUserTyping) {
      handlers.onUserTyping(data);
    }
  });

  socket.on('user:stop:typing', (data) => {
    if (handlers.onUserStopTyping) {
      handlers.onUserStopTyping(data);
    }
  });
};

/**
 * Send message through socket
 */
export const sendMessageViaSocket = (socket, messageData) => {
  return new Promise((resolve, reject) => {
    socket.emit('message:send', messageData, (response) => {
      if (response.error) {
        reject(new Error(response.error));
      } else {
        resolve(response);
      }
    });
  });
};

/**
 * Mark messages as delivered
 */
export const markAsDelivered = (socket, messageId, conversationId) => {
  socket.emit('message:delivered', { messageId, conversationId });
};

/**
 * Mark messages as read
 */
export const markAsRead = (socket, messageIds, conversationId, userId) => {
  socket.emit('message:read', {
    messageIds,
    conversationId,
    readerId: userId,
  });
};

/**
 * Emit typing indicator
 */
export const emitTyping = (socket, conversationId, userId) => {
  socket.emit('typing', { conversationId, userId });
};

/**
 * Emit stop typing
 */
export const emitStopTyping = (socket, conversationId, userId) => {
  socket.emit('stop:typing', { conversationId, userId });
};

/**
 * Request current online users
 */
export const requestPresenceList = (socket) => {
  socket.emit('presence:request');
};

/**
 * Send heartbeat to keep presence alive
 */
export const sendPresenceHeartbeat = (socket, userId) => {
  socket.emit('presence:heartbeat', userId);
};
