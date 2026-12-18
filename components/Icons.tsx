import React from 'react';

export const ModernSparkle = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M12 2C12 7.52285 16.4772 12 22 12C16.4772 12 12 16.4772 12 22C12 16.4772 7.52285 12 2 12C7.52285 12 12 7.52285 12 2Z" fill="currentColor"/>
    <path d="M19 4C19 5.65685 20.3431 7 22 7C20.3431 7 19 8.34315 19 10C19 8.34315 17.6569 7 16 7C17.6569 7 19 5.65685 19 4Z" fill="currentColor"/>
    <path d="M6 17C6 18.1046 6.89543 19 8 19C6.89543 19 6 19.8954 6 21C6 19.8954 5.10457 19 4 19C5.10457 19 6 18.1046 6 17Z" fill="currentColor"/>
  </svg>
);

export const CustomPlayIcon = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2"/>
    <path d="M10 8L16 12L10 16V8Z" fill="currentColor"/>
  </svg>
);
