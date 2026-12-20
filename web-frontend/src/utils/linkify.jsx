import React from 'react';

// Matches http(s) URLs; blocks javascript:/data: etc. by only accepting http(s)
const URL_REGEX = /(https?:\/\/[^\s<>()"']+)/gi;

export const isSafeUrl = (url) => /^https?:\/\//i.test(url);

// Copy text to clipboard with a legacy fallback for non-secure contexts
export const copyToClipboard = async (text) => {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (e) { /* fall through to legacy path */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    return true;
  } catch (e) {
    return false;
  }
};

// Renders text with clickable http(s) links (safe: only http/https, new tab)
export const LinkifiedText = ({ text }) => {
  if (!text) return null;
  const parts = String(text).split(URL_REGEX);
  return (
    <>
      {parts.map((part, i) =>
        isSafeUrl(part) ? (
          <a
            key={i}
            href={part}
            target="_blank"
            rel="noopener noreferrer"
            className="chat-link"
            onClick={(e) => e.stopPropagation()}
          >
            {part}
          </a>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        )
      )}
    </>
  );
};
