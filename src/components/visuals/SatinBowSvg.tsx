import React from 'react';

interface SatinBowSvgProps {
  className?: string;
  title?: string;
}

export const SatinBowSvg: React.FC<SatinBowSvgProps> = ({
  className = 'w-4 h-4',
  title = 'Coquette satin bow accent',
}) => {
  return (
    <svg
      viewBox="0 0 36 26"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
      aria-label={title || undefined}
    >
      {/* Left Ribbon Loop */}
      <path
        d="M16.4 11.2C11.8 4.4 3.4 3.2 2.4 8.6C1.6 12.9 7.8 14.8 15.8 12.6"
        fill="currentColor"
        fillOpacity="0.22"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Right Ribbon Loop */}
      <path
        d="M19.6 11.2C24.2 4.4 32.6 3.2 33.6 8.6C34.4 12.9 28.2 14.8 20.2 12.6"
        fill="currentColor"
        fillOpacity="0.22"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Inner Fold Highlights */}
      <path
        d="M6.4 8.5C9.2 8.2 12.2 9.4 15.2 11.4M29.6 8.5C26.8 8.2 23.8 9.4 20.8 11.4"
        stroke="currentColor"
        strokeWidth="1.15"
        strokeOpacity="0.65"
        strokeLinecap="round"
      />
      {/* Left Tail */}
      <path
        d="M16.2 13.4C13.6 17.4 10.6 21.1 7.8 23.6L11.4 22.8L12.8 24.4C14.7 21.3 16.4 17.7 17.5 13.8"
        fill="currentColor"
        fillOpacity="0.16"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Right Tail */}
      <path
        d="M19.8 13.4C22.4 17.4 25.4 21.1 28.2 23.6L24.6 22.8L23.2 24.4C21.3 21.3 19.6 17.7 18.5 13.8"
        fill="currentColor"
        fillOpacity="0.16"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Satin Knot Center */}
      <ellipse
        cx="18"
        cy="11.9"
        rx="2.6"
        ry="2.3"
        fill="currentColor"
        fillOpacity="0.35"
        stroke="currentColor"
        strokeWidth="1.6"
      />
    </svg>
  );
};
