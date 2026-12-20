import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { useAuth } from '../../contexts/AuthContext';
import { mediaUrl } from '../../utils/media';
import { API_BASE } from '../../utils/media';
import { Forward, X } from 'lucide-react';

// Recipient picker for forwarding chat messages (text, media, files).
const ForwardModal = ({ messageId, preview, onClose, onDone }) => {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(new Set());
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const res = await axios.get(`${API_BASE}/api/users`);
        setUsers((res.data.users || []).filter(u => u._id !== currentUser?._id));
      } catch (e) {
        setError('Failed to load users.');
      } finally {
        setLoadingUsers(false);
      }
    };
    fetchUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(u =>
      (u.username || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q)
    );
  }, [users, search]);

  const allSelected = filtered.length > 0 && filtered.every(u => selected.has(u._id));

  const toggleUser = (id) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    setSelected(prev => {
      const next = new Set(prev);
      if (allSelected) filtered.forEach(u => next.delete(u._id));
      else filtered.forEach(u => next.add(u._id));
      return next;
    });
  };

  const handleSend = async () => {
    if (selected.size === 0 || sending) return;
    setSending(true);
    setError('');
    try {
      const res = await axios.post(`${API_BASE}/api/messages/forward`, {
        messageId,
        receiverIds: [...selected]
      });
      onDone?.(res.data.sentCount ?? selected.size);
    } catch (e) {
      setError(e.response?.data?.message || 'Failed to send. Please try again.');
      setSending(false);
    }
  };

  return (
    <div
      className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center"
      style={{ backgroundColor: 'rgba(0,0,0,0.45)', zIndex: 2100 }}
      onClick={() => !sending && onClose()}
    >
      <div
        className="forward-modal-card rounded-4 d-flex flex-column"
        style={{
          backgroundColor: 'var(--color-card-background)',
          width: '100%',
          maxWidth: '420px',
          maxHeight: '80vh',
          boxShadow: '0 10px 40px rgba(0,0,0,0.2)'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="d-flex align-items-center justify-content-between p-3 border-bottom" style={{ borderColor: 'var(--color-border)' }}>
          <h6 className="mb-0 d-flex align-items-center gap-2" style={{ color: 'var(--color-text-primary)' }}>
            <Forward size={16} style={{ color: 'var(--color-primary)' }} /> Forward to
          </h6>
          <button className="btn btn-sm btn-link p-0" onClick={onClose} disabled={sending} style={{ color: 'var(--color-text-muted)' }} aria-label="Close"><X size={18} /></button>
        </div>

        {preview && (
          <div className="px-3 pt-3">
            <div
              className="p-2 rounded-3"
              style={{
                backgroundColor: 'var(--color-background)',
                border: '1px solid var(--color-border)',
                fontSize: '0.85rem',
                color: 'var(--color-text-secondary)',
                maxHeight: '90px',
                overflow: 'hidden'
              }}
            >
              {preview}
            </div>
          </div>
        )}

        <div className="p-3 pb-2">
          <input
            type="text"
            className="form-control"
            placeholder="Search users…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ borderRadius: '10px', border: '1px solid var(--color-border)' }}
          />
        </div>

        <div className="px-3 pb-2 d-flex align-items-center justify-content-between">
          <button className="btn btn-sm btn-link p-0" onClick={toggleAll} style={{ color: 'var(--color-primary)', fontSize: '0.85rem' }}>
            {allSelected ? 'Deselect all' : 'Select all'}
          </button>
          <small style={{ color: 'var(--color-text-muted)' }}>{selected.size} selected</small>
        </div>

        <div className="forward-list flex-grow-1 overflow-auto px-2 pb-2">
          {loadingUsers ? (
            <div className="text-center py-4"><div className="spinner-border spinner-border-sm" style={{ color: 'var(--color-primary)' }} /></div>
          ) : filtered.length === 0 ? (
            <p className="text-center py-3 mb-0" style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem' }}>No users found</p>
          ) : (
            filtered.map(u => (
              <label
                key={u._id}
                className="d-flex align-items-center p-2 rounded-3 mb-1"
                style={{ cursor: 'pointer' }}
              >
                <input
                  type="checkbox"
                  className="me-3"
                  checked={selected.has(u._id)}
                  onChange={() => toggleUser(u._id)}
                />
                <div
                  className="rounded-circle d-flex align-items-center justify-content-center overflow-hidden me-3"
                  style={{
                    width: '36px', height: '36px',
                    backgroundColor: 'var(--color-accent)',
                    color: 'var(--color-text-primary)',
                    fontWeight: 'bold', flexShrink: 0
                  }}
                >
                  {u.avatar ? (
                    <img src={mediaUrl(u.avatar)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    (u.username || '?').charAt(0).toUpperCase()
                  )}
                </div>
                <span style={{ color: 'var(--color-text-primary)', fontSize: '0.9rem' }}>{u.username}</span>
              </label>
            ))
          )}
        </div>

        {error && <div className="px-3 pb-2"><small style={{ color:  'var(--color-danger)'  }}>⚠ {error}</small></div>}

        <div className="p-3 border-top d-flex justify-content-end gap-2" style={{ borderColor: 'var(--color-border)' }}>
          <button className="btn btn-outline-secondary btn-sm" onClick={onClose} disabled={sending}>Cancel</button>
          <button
            className="btn btn-sm"
            onClick={handleSend}
            disabled={sending || selected.size === 0}
            style={{ backgroundColor: 'var(--color-primary)', borderColor: 'var(--color-primary)', color: '#1A1405', fontWeight: 600 }}
          >
            {sending ? 'Sending…' : `Send to ${selected.size || ''} ${selected.size === 1 ? 'chat' : 'chats'}`}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ForwardModal;
