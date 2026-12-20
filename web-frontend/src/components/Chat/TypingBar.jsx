import React, { useState, useRef } from 'react';
import '../styles/animations.css';

const TypingBar = ({ onSendMessage, onTyping = null }) => {
  const [text, setText] = useState('');
  const [isActive, setIsActive] = useState(false);
  const inputRef = useRef(null);

  const handleChange = (e) => {
    const value = e.target.value;
    setText(value);
    const hasText = value.trim().length > 0;
    setIsActive(hasText);
    if (onTyping) {
      onTyping(hasText);
    }
  };

  const handleSend = () => {
    if (text.trim()) {
      onSendMessage(text);
      setText('');
      setIsActive(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className={`typing-bar ${isActive ? 'active' : ''}`}>
      <input
        ref={inputRef}
        type="text"
        value={text}
        onChange={handleChange}
        onKeyPress={handleKeyPress}
        placeholder="Write a message..."
        className="typing-input"
      />
      <button
        onClick={handleSend}
        disabled={!text.trim()}
        className="send-btn"
      >
        Send
      </button>
    </div>
  );
};

export default TypingBar;
