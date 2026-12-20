
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Container, Row, Col, Card, Form, Button, Alert
} from 'react-bootstrap';
import { useAuth } from '../../contexts/AuthContext';

const Login = () => {
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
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
    setLoading(true);

    try {
      await login(formData.email, formData.password);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <style>{`
        .login-page {
          min-height: 100vh;
          display: flex;
          align-items: center;
          padding: 40px 0;
          position: relative;
          overflow: hidden;
          background: #0B1120;
          background-image:
            radial-gradient(circle at 10% 15%, rgba(212,175,55,.10), transparent 30%),
            radial-gradient(circle at 90% 85%, rgba(59,130,246,.10), transparent 30%);
        }

        .login-orb {
          position: absolute;
          border-radius: 50%;
          pointer-events: none;
          filter: blur(2px);
          animation: floatOrb 8s ease-in-out infinite;
        }

        .orb-one {
          width: 180px;
          height: 180px;
          background: rgba(212,175,55,.08);
          top: 8%;
          left: 5%;
        }

        .orb-two {
          width: 230px;
          height: 230px;
          background: rgba(59,130,246,.09);
          bottom: 5%;
          right: 5%;
          animation-delay: 2s;
        }

        .login-card {
          position: relative;
          z-index: 1;
          border: none;
          border-radius: 18px;
          background: var(--color-surface);
          box-shadow: 0 12px 45px rgba(0,0,0,.35);
          animation: cardEntrance .7s ease-out both;
          transition: box-shadow .3s ease;
        }

        .login-card:hover {
          box-shadow: 0 18px 55px rgba(0,0,0,.5);
        }

        .login-logo {
          width: 62px;
          height: 62px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 18px;
          background: linear-gradient(135deg,#F5D76E,#D4AF37);
          color: var(--color-surface);
          font-size: 30px;
          font-weight: 800;
          box-shadow: 0 7px 18px rgba(212,175,55,.30);
          animation: logoEntrance .8s ease-out both;
        }

        .brand-title {
          color: var(--color-text-primary);
          font-size: 28px;
          font-weight: 800;
          letter-spacing: -.8px;
        }

        .brand-subtitle {
          color: var(--color-text-muted);
          font-size: 13px;
        }

        .welcome-title {
          color: var(--color-text-primary);
          font-weight: 700;
        }

        .welcome-text {
          color: var(--color-text-muted);
          font-size: 13px;
        }

        .login-label {
          color: var(--color-text-secondary);
          font-size: 13px;
          font-weight: 600;
          margin-bottom: 8px;
        }

        .login-input {
          padding: 12px 14px;
          border: 1px solid var(--color-border-solid);
          border-radius: 9px;
          background: var(--color-background);
          font-size: 14px;
          transition: all .25s ease;
        }

        .login-input:focus {
          background: var(--color-surface);
          border-color: #D4AF37;
          box-shadow: 0 0 0 4px rgba(212,175,55,.18);
        }

        .login-button {
          padding: 13px;
          border-radius: 9px;
          color: #1A1405;
          background: linear-gradient(110deg,#F5D76E,#D4AF37);
          font-size: 15px;
          font-weight: 700;
          box-shadow: 0 5px 14px rgba(212,175,55,.28);
          transition: all .25s ease;
        }

        .login-button:hover:not(:disabled) {
          background: linear-gradient(110deg,#D4AF37,#B8912A);
          transform: translateY(-2px);
          box-shadow: 0 8px 20px rgba(212,175,55,.38);
        }

        .login-button:active {
          transform: scale(.98);
        }

        .register-text {
          color: var(--color-text-secondary);
          font-size: 13px;
        }

        .register-link {
          color: #D4AF37;
          font-weight: 700;
          text-decoration: none;
          transition: color .2s ease;
        }

        .register-link:hover {
          color: #F5D76E;
          text-decoration: underline;
        }

        .login-footer {
          margin-top: 25px;
          padding-top: 18px;
          border-top: 1px solid var(--color-border-solid);
          text-align: center;
          color: var(--color-text-muted);
          font-size: 11px;
        }

        @keyframes cardEntrance {
          from {
            opacity: 0;
            transform: translateY(25px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes logoEntrance {
          from {
            opacity: 0;
            transform: scale(.7);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }

        @keyframes floatOrb {
          0%, 100% {
            transform: translateY(0) translateX(0);
          }
          50% {
            transform: translateY(-25px) translateX(12px);
          }
        }

        @media (max-width: 576px) {
          .login-card {
            border-radius: 14px;
          }

          .login-page {
            padding: 25px 0;
          }

          .login-orb {
            opacity: .5;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .login-card,
          .login-logo,
          .login-orb {
            animation: none;
          }

          .login-card,
          .login-input,
          .login-button,
          .register-link {
            transition: none;
          }
        }
      `}</style>

      <div className="login-page">

        {/* Animated Background */}
        <div className="login-orb orb-one" />
        <div className="login-orb orb-two" />

        <Container className="position-relative">
          <Row className="justify-content-center">
            <Col md={6} lg={4}>

              <Card className="login-card">
                <Card.Body className="p-4 p-md-5">

                  {/* Branding */}
                  <div className="text-center mb-4">

                    <div className="login-logo mx-auto mb-3">
                      C
                    </div>

                    <h2 className="brand-title mb-1">
                      Chat Post
                    </h2>

                    <p className="brand-subtitle">
                      Connect. Share. Discover.
                    </p>

                    <div className="mt-4">
                      <h4 className="welcome-title">
                        Welcome Back!
                      </h4>

                      <p className="welcome-text">
                        Sign in to continue to your account
                      </p>
                    </div>

                  </div>

                  {/* Error Message */}
                  {error && (
                    <Alert variant="danger" className="slide-in">
                      {error}
                    </Alert>
                  )}

                  {/* Login Form */}
                  <Form onSubmit={handleSubmit}>

                    <Form.Group className="mb-3">
                      <Form.Label className="login-label">
                        Email Address
                      </Form.Label>

                      <Form.Control
                        type="email"
                        name="email"
                        value={formData.email}
                        onChange={handleChange}
                        placeholder="Enter your email"
                        required
                        className="login-input"
                      />
                    </Form.Group>

                    <Form.Group className="mb-4">
                      <Form.Label className="login-label">
                        Password
                      </Form.Label>

                      <Form.Control
                        type="password"
                        name="password"
                        value={formData.password}
                        onChange={handleChange}
                        placeholder="Enter your password"
                        required
                        className="login-input"
                      />
                    </Form.Group>

                    <Button
                      type="submit"
                      disabled={loading}
                      className="login-button w-100 border-0"
                    >
                      {loading ? 'Signing In...' : 'Sign In →'}
                    </Button>

                  </Form>

                  {/* Register Link */}
                  <div className="text-center mt-4">
                    <p className="register-text mb-0">
                      Don't have an account?{' '}

                      <Link
                        to="/register"
                        className="register-link"
                      >
                        Sign up
                      </Link>
                    </p>
                  </div>

                  {/* Footer */}
                  <div className="login-footer">
                    © {new Date().getFullYear()} Chat Post.
                    All rights reserved.
                  </div>

                </Card.Body>
              </Card>

            </Col>
          </Row>
        </Container>
      </div>
    </>
  );
};

export default Login;
