import React from 'react';

interface LoadingScreenProps {
  message?: string;
}

const LoadingScreen: React.FC<LoadingScreenProps> = ({ message = "Loading..." }) => {
  return (
    <div 
      className="loading-screen"
      role="status"
      aria-live="polite"
      aria-label="Content is loading"
    >
      <div className="loading-content">
        <div className="loading-spinner" aria-hidden="true">
          <div className="spinner-ring"></div>
        </div>
        <h2 className="loading-message">{message}</h2>
        <p className="loading-subtitle">Please wait while we prepare your experience</p>
      </div>
    </div>
  );
};

export default LoadingScreen;