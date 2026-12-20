import React, { createContext, useContext, useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const ThemeContext = createContext();

// Route-to-theme mapping with ambient light shifts
const AMBIENT_THEMES = {
  '/': { name: 'home', bg: '#0B1120', accent: '#151F32' },
  '/chat': { name: 'chat', bg: '#0E1A30', accent: '#151F32' },
  '/chats': { name: 'chat', bg: '#0E1A30', accent: '#151F32' },
  '/profile': { name: 'profile', bg: '#0C1B26', accent: '#151F32' },
  '/posts': { name: 'posts', bg: '#0B1120', accent: '#151F32' },
  '/settings': { name: 'settings', bg: '#0B1120', accent: '#151F32' },
};

export const ThemeProvider = ({ children }) => {
  const location = useLocation();

  useEffect(() => {
    // Get theme for current route, fallback to home
    const theme = AMBIENT_THEMES[location.pathname] || AMBIENT_THEMES['/'];

    // Set CSS variables
    document.documentElement.style.setProperty('--bg-primary', theme.bg);
    document.documentElement.style.setProperty('--bg-accent', theme.accent);

    // Smooth transition on body background
    document.body.style.background = theme.bg;
    document.body.style.transition = 'background 0.8s cubic-bezier(0.4, 0, 0.2, 1)';
  }, [location.pathname]);

  return (
    <ThemeContext.Provider value={{ themes: AMBIENT_THEMES }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return context;
};
