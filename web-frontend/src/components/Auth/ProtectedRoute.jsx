import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { Spinner, Container } from 'react-bootstrap';

const ProtectedRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <Container className="d-flex justify-content-center align-items-center min-vh-100">
        <div className="text-center">
          <Spinner 
            animation="border" 
            style={{ color: 'var(--color-primary)' }}
          />
          <p className="mt-3 text-muted">Loading...</p>
        </div>
      </Container>
    );
  }

  return user ? children : <Navigate to="/login" replace />;
};

export default ProtectedRoute;
