
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Container, Row, Col, Card, Form, Button, Alert, Spinner } from 'react-bootstrap';
import { useAuth } from '../../contexts/AuthContext';

const Register = () => {
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    confirmPassword: ''
  });

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { register } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters long');
      return;
    }

    if (formData.username.trim().length < 3) {
      setError('Username must be at least 3 characters long');
      return;
    }

    setLoading(true);

    try {
      await register(
        formData.username,
        formData.email,
        formData.password
      );
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="register-page">
      <style>{`
        .register-page {
          min-height: 100vh;
          display: flex;
          align-items: center;
          padding: 35px 15px;
          position: relative;
          overflow: hidden;
          background: #0B1120;
          font-family: 'Inter', 'Segoe UI', sans-serif;
        }

        .register-orb {
          position: absolute;
          border-radius: 50%;
          pointer-events: none;
          animation: registerFloat 8s ease-in-out infinite;
        }

        .register-orb-one {
          width: 280px;
          height: 280px;
          top: -110px;
          left: -90px;
          background: rgba(59, 130, 246, 0.10);
        }

        .register-orb-two {
          width: 320px;
          height: 320px;
          bottom: -130px;
          right: -100px;
          background: rgba(212, 175, 55, 0.09);
          animation-delay: 2s;
        }

        .register-container {
          position: relative;
          z-index: 2;
        }

        .register-card {
          max-width: 440px;
          margin: auto;
          border: 1px solid var(--color-border-solid) !important;
          border-radius: 20px !important;
          background: var(--color-surface) !important;
          box-shadow: 0 18px 50px rgba(0, 0, 0, 0.4) !important;
          overflow: hidden;
          animation: registerEntrance 0.7s ease both;
        }

        .register-card-body {
          padding: 34px 32px !important;
        }

        .register-logo {
          width: 55px;
          height: 55px;
          display: flex;
          align-items: center;
          justify-content: center;
          margin: 0 auto 13px;
          border-radius: 16px;
          background: linear-gradient(135deg, #F5D76E, #D4AF37);
          color: var(--color-surface);
          font-size: 28px;
          font-weight: 800;
          box-shadow: 0 8px 20px rgba(212, 175, 55, 0.30);
        }

        .register-brand {
          color: var(--color-text-primary);
          font-size: 24px;
          font-weight: 800;
          letter-spacing: -0.5px;
          margin-bottom: 3px;
        }

        .register-tagline {
          color: var(--color-text-secondary);
          font-size: 13px;
          margin-bottom: 24px;
        }

        .register-heading {
          color: var(--color-text-primary);
          font-size: 26px;
          font-weight: 750;
          margin-bottom: 7px;
        }

        .register-subtitle {
          color: var(--color-text-secondary);
          font-size: 14px;
          margin-bottom: 24px;
        }

        .register-label {
          color: var(--color-text-secondary);
          font-size: 14px;
          font-weight: 600;
          margin-bottom: 8px;
        }

        .register-input {
          min-height: 46px;
          border: 1px solid var(--color-border-solid) !important;
          border-radius: 10px !important;
          padding: 10px 13px !important;
          color: var(--color-text-primary) !important;
          font-size: 15px !important;
          background: var(--color-surface) !important;
          transition: all 0.25s ease;
          box-shadow: none !important;
        }

        .register-input::placeholder {
          color: var(--color-text-muted) !important;
          opacity: 1;
        }

        .register-input:focus {
          border-color: #D4AF37 !important;
          box-shadow: 0 0 0 3px rgba(212, 175, 55, 0.20) !important;
        }

        .register-button {
          width: 100%;
          min-height: 47px;
          border: none !important;
          border-radius: 10px !important;
          background: linear-gradient(135deg, #F5D76E, #D4AF37) !important;
          color: var(--color-surface) !important;
          font-size: 15px !important;
          font-weight: 700 !important;
          box-shadow: 0 7px 17px rgba(212, 175, 55, 0.28);
          transition: all 0.25s ease;
        }

        .register-button:hover:not(:disabled) {
          transform: translateY(-2px);
          background: linear-gradient(135deg, #D4AF37, #B8912A) !important;
          box-shadow: 0 10px 22px rgba(212, 175, 55, 0.40);
        }

        .register-button:disabled {
          opacity: 0.75;
        }

        .register-error {
          font-size: 14px;
          border-radius: 10px;
        }

        .register-login-text {
          color: var(--color-text-secondary);
          font-size: 13px;
          margin-bottom: 0;
        }

        .register-login-link {
          color: #F5D76E;
          font-weight: 700;
          text-decoration: none;
          margin-left: 4px;
          transition: color 0.2s ease;
        }

        .register-login-link:hover {
          color: #F5D76E;
          text-decoration: underline;
        }

        .register-footer {
          color: var(--color-text-muted);
          font-size: 12px;
          margin-top: 23px;
          margin-bottom: 0;
        }

        @keyframes registerEntrance {
          from {
            opacity: 0;
            transform: translateY(22px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes registerFloat {
          0%, 100% {
            transform: translateY(0);
          }
          50% {
            transform: translateY(-20px);
          }
        }

        @media (max-width: 576px) {
          .register-card {
            max-width: 100%;
            border-radius: 17px !important;
          }

          .register-card-body {
            padding: 27px 21px !important;
          }

          .register-heading {
            font-size: 23px;
          }

          .register-brand {
            font-size: 22px;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .register-card,
          .register-orb {
            animation: none;
          }

          .register-button,
          .register-input {
            transition: none;
          }
        }
      `}</style>

      <div className="register-orb register-orb-one"></div>
      <div className="register-orb register-orb-two"></div>

      <Container className="register-container">
        <Row className="justify-content-center">
          <Col xs={12} sm={10} md={8} lg={6} xl={5}>
            <Card className="register-card">
              <Card.Body className="register-card-body">

                <div className="text-center mb-4">
                  <div className="register-logo">C</div>

                  <h2 className="register-brand">
                    Chat Post
                  </h2>

                  <p className="register-tagline">
                    Connect. Share. Communicate.
                  </p>

                  <h3 className="register-heading">
                    Create Account
                  </h3>

                  <p className="register-subtitle">
                    Join our community and start connecting with people.
                  </p>
                </div>

                {error && (
                  <Alert variant="danger" className="register-error">
                    {error}
                  </Alert>
                )}

                <Form onSubmit={handleSubmit}>
                  <Form.Group className="mb-3">
                    <Form.Label className="register-label">
                      Username
                    </Form.Label>

                    <Form.Control
                      className="register-input"
                      type="text"
                      name="username"
                      value={formData.username}
                      onChange={handleChange}
                      placeholder="Choose a username"
                      required
                      minLength={3}
                      maxLength={30}
                    />
                  </Form.Group>

                  <Form.Group className="mb-3">
                    <Form.Label className="register-label">
                      Email Address
                    </Form.Label>

                    <Form.Control
                      className="register-input"
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      placeholder="Enter your email"
                      required
                    />
                  </Form.Group>

                  <Form.Group className="mb-3">
                    <Form.Label className="register-label">
                      Password
                    </Form.Label>

                    <Form.Control
                      className="register-input"
                      type="password"
                      name="password"
                      value={formData.password}
                      onChange={handleChange}
                      placeholder="Create a password"
                      required
                      minLength={6}
                    />
                  </Form.Group>

                  <Form.Group className="mb-4">
                    <Form.Label className="register-label">
                      Confirm Password
                    </Form.Label>

                    <Form.Control
                      className="register-input"
                      type="password"
                      name="confirmPassword"
                      value={formData.confirmPassword}
                      onChange={handleChange}
                      placeholder="Confirm your password"
                      required
                    />
                  </Form.Group>

                  <Button
                    type="submit"
                    className="register-button mb-3"
                    disabled={loading}
                  >
                    {loading ? (
                      <>
                        <Spinner
                          size="sm"
                          animation="border"
                          className="me-2"
                        />
                        Creating Account...
                      </>
                    ) : (
                      'Create Account'
                    )}
                  </Button>
                </Form>

                <div className="text-center">
                  <p className="register-login-text">
                    Already have an account?{' '}
                    <Link
                      to="/login"
                      className="register-login-link"
                    >
                      Sign In
                    </Link>
                  </p>
                </div>

                <p className="register-footer text-center">
                  © {new Date().getFullYear()} Chat Post. All rights reserved.
                </p>

              </Card.Body>
            </Card>
          </Col>
        </Row>
      </Container>
    </div>
  );
};

export default Register;
