import React from 'react';
import { useLocation } from 'wouter';

interface ErrorScreenProps {
  error: string;
  onRetry?: () => void;
}

const ErrorScreen: React.FC<ErrorScreenProps> = ({ error, onRetry }) => {
  const [, setLocation] = useLocation();

  const handleGoHome = () => {
    setLocation('/');
  };

  const handleRetry = () => {
    if (onRetry) {
      onRetry();
    } else {
      window.location.reload();
    }
  };

  return (
    <div 
      className="error-screen"
      role="alert"
      aria-live="assertive"
    >
      <div className="error-content">
        <div className="error-icon" aria-hidden="true">⚠️</div>
        <h2 className="error-title">Something went wrong</h2>
        <p className="error-message">{error}</p>
        
        <div className="error-actions">
          <button 
            className="btn btn-primary"
            onClick={handleRetry}
            aria-describedby="retry-description"
          >
            Try Again
          </button>
          <button 
            className="btn btn-secondary"
            onClick={handleGoHome}
            aria-describedby="home-description"
          >
            Go Home
          </button>
        </div>
        
        <div className="sr-only">
          <div id="retry-description">Retry the last action</div>
          <div id="home-description">Return to the home screen</div>
        </div>
      </div>
    </div>
  );
};

export default ErrorScreen;