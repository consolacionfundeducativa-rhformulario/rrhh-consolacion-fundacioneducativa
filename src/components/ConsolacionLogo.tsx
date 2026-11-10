import React from 'react';

/**
 * Logotipo oficial del sistema para la Fundación Educativa Colegios Consolación.
 * Representa el emblema y la identidad institucional de la Fundación Consolación.
 */

export const CONSOLACION_LOGO_SVG_RAW = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0a2540" />
      <stop offset="60%" stop-color="#0f3b73" />
      <stop offset="100%" stop-color="#071a2f" />
    </linearGradient>
    <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#ffe259" />
      <stop offset="50%" stop-color="#f59e0b" />
      <stop offset="100%" stop-color="#d97706" />
    </linearGradient>
    <radialGradient id="sunGlow" cx="50%" cy="45%" r="45%">
      <stop offset="0%" stop-color="#fff8db" stop-opacity="0.9" />
      <stop offset="40%" stop-color="#f59e0b" stop-opacity="0.4" />
      <stop offset="100%" stop-color="#0f3b73" stop-opacity="0" />
    </radialGradient>
    <filter id="dropShadow" x="-10%" y="-10%" width="120%" height="120%">
      <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#000" flood-opacity="0.35" />
    </filter>
  </defs>

  <rect x="4" y="4" width="152" height="152" rx="34" fill="url(#bgGrad)" stroke="#f59e0b" stroke-width="2.5" />
  
  <circle cx="80" cy="72" r="54" fill="none" stroke="#ffe259" stroke-width="1" stroke-dasharray="2 3" opacity="0.6" />
  <circle cx="80" cy="70" r="50" fill="url(#sunGlow)" />

  <g stroke="url(#goldGrad)" stroke-width="1.8" stroke-linecap="round" opacity="0.85">
    <line x1="80" y1="28" x2="80" y2="38" />
    <line x1="80" y1="102" x2="80" y2="112" />
    <line x1="40" y1="70" x2="50" y2="70" />
    <line x1="110" y1="70" x2="120" y2="70" />
    <line x1="52" y1="42" x2="60" y2="50" />
    <line x1="108" y1="42" x2="100" y2="50" />
    <line x1="52" y1="98" x2="60" y2="90" />
    <line x1="108" y1="98" x2="100" y2="90" />
  </g>

  <path d="M44 70 C44 50, 60 38, 80 38 C72 50, 72 90, 80 102 C60 102, 44 90, 44 70 Z" fill="url(#goldGrad)" opacity="0.35" />
  <path d="M116 70 C116 50, 100 38, 80 38 C88 50, 88 90, 80 102 C100 102, 116 90, 116 70 Z" fill="url(#goldGrad)" opacity="0.35" />

  <g filter="url(#dropShadow)">
    <path d="M75 24 C75 21.8, 77.2 20, 80 20 C82.8 20, 85 21.8, 85 24 V116 C85 118.2, 82.8 120, 80 120 C77.2 120, 75 118.2, 75 116 Z" fill="url(#goldGrad)" />
    <path d="M36 65 C36 62.8, 38 61, 41 61 H119 C122 61, 124 62.8, 124 65 C124 67.2, 122 69, 119 69 H41 C38 69, 36 67.2, 36 65 Z" fill="url(#goldGrad)" stroke="#fff" stroke-width="0.5" />
    <circle cx="80" cy="65" r="9" fill="#ffffff" stroke="#f59e0b" stroke-width="2" />
    <circle cx="80" cy="65" r="5" fill="url(#goldGrad)" />
    <path d="M80 61 L81.2 63.8 L84 65 L81.2 66.2 L80 69 L78.8 66.2 L76 65 L78.8 63.8 Z" fill="#ffffff" />
  </g>

  <rect x="14" y="128" width="132" height="22" rx="6" fill="#071728" stroke="#f59e0b" stroke-width="1" />
  <text x="80" y="141" font-family="system-ui, -apple-system, sans-serif" font-size="8.5" font-weight="900" fill="#ffffff" text-anchor="middle" letter-spacing="1.5">CONSOLACIÓN</text>
  <text x="80" y="147.5" font-family="system-ui, -apple-system, sans-serif" font-size="4.8" font-weight="700" fill="#f59e0b" text-anchor="middle" letter-spacing="0.8">FUNDACIÓN EDUCATIVA</text>
</svg>`;

export const DEFAULT_SYSTEM_LOGO_URL = `data:image/svg+xml;utf8,${encodeURIComponent(CONSOLACION_LOGO_SVG_RAW)}`;

interface ConsolacionLogoProps {
  className?: string;
  alt?: string;
}

export const ConsolacionLogo: React.FC<ConsolacionLogoProps> = ({
  className = 'w-10 h-10',
  alt = 'Logo Oficial Fundación Educativa Consolación'
}) => {
  return (
    <img
      src={DEFAULT_SYSTEM_LOGO_URL}
      alt={alt}
      className={`object-contain ${className}`}
    />
  );
};
