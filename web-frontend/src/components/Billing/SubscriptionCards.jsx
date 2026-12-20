import React from 'react';
import { Card, Button, Row, Col } from 'react-bootstrap';
import { useAuth } from '../../contexts/AuthContext';
import { useSocket } from '../../contexts/SocketContext';

const TIERS = [
  { id: 'free', name: 'Free', price: '$0', accent: '#A5B4FC' },
  { id: 'pro', name: 'Pro', price: '$9', accent: '#FBCFE8' },
  { id: 'team', name: 'Team', price: '$29', accent: '#C7F9E5' },
  { id: 'enterprise', name: 'Enterprise', price: 'Contact', accent: '#FDE68A' },
];

const SubscriptionCards = () => {
  const { user } = useAuth();
  const { setBanner } = useSocket();

  return (
    <div className="p-3">
      <div className="text-center mb-3">
        <h5 style={{ color: 'var(--color-text-primary)' }}>Plans</h5>
        <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem' }}>
          Translation is free for all tiers during beta.
        </p>
      </div>
      <Row className="g-3">
        {TIERS.map((t) => {
          const isCurrent = (user?.subscriptionTier || 'free') === t.id;
          return (
            <Col key={t.id} xs={12} md={6} lg={3}>
              <Card className="h-100 subscription-card">
                <Card.Body>
                  <div className="d-flex align-items-center justify-content-between mb-2">
                    <h6 className="mb-0">{t.name}</h6>
                    {isCurrent && <span className="badge bg-primary">Current</span>}
                  </div>
                  <div className="display-6 mb-3" style={{ color: '#111' }}>{t.price}
                    <small className="ms-1" style={{ color: '#6B7280', fontSize: '0.9rem' }}>
                      {t.price === 'Contact' ? '' : '/mo'}
                    </small>
                  </div>
                  <ul className="list-unstyled small" style={{ color: '#6B7280' }}>
                    <li>• Secure messaging</li>
                    <li>• Realtime presence</li>
                    <li>• Translation included</li>
                  </ul>
                  <Button
                    variant={isCurrent ? 'outline-secondary' : 'primary'}
                    className="w-100 mt-2"
                    style={{ borderRadius: 12, backgroundColor: isCurrent ? 'transparent' : t.accent, borderColor: t.accent, color: isCurrent ? '#374151' : '#111' }}
                    onClick={() => setBanner({ title: isCurrent ? 'Already on this plan' : `Upgrade to ${t.name} (coming soon)`, preview: '', at: Date.now() })}
                  >
                    {isCurrent ? 'Selected' : 'Choose'}
                  </Button>
                </Card.Body>
              </Card>
            </Col>
          );
        })}
      </Row>
    </div>
  );
};

export default SubscriptionCards;
