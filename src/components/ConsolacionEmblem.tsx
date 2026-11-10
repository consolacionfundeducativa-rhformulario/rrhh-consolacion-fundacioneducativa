import React from 'react';

interface ConsolacionEmblemProps {
  className?: string;
  size?: number;
}

/**
 * Emblema oficial e institucional de la Fundación Educativa Consolación.
 * Representa la Cruz de la Consolación con rayos y curvas acogedoras ("Consolad, consolad a mi pueblo"),
 * en tonalidades azul real, oro y destellos cálidos.
 */
export const ConsolacionEmblem: React.FC<ConsolacionEmblemProps> = ({
  className = 'w-8 h-8',
}) => {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Emblema de la Fundación Educativa Consolación"
    >
      <defs>
        {/* Gradiente dorado / ámbar de calidez y luz */}
        <linearGradient id="consolacionGold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="50%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>

        {/* Gradiente azul institucional */}
        <linearGradient id="consolacionBlue" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#60A5FA" />
          <stop offset="100%" stopColor="#1E40AF" />
        </linearGradient>

        {/* Halo resplandor suave */}
        <radialGradient id="consolacionHalo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.45" />
          <stop offset="70%" stopColor="#F59E0B" stopOpacity="0.15" />
          <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Halo de luz central */}
      <circle cx="24" cy="24" r="22" fill="url(#consolacionHalo)" />

      {/* Círculo contenedor exterior con filigrana dorada */}
      <circle
        cx="24"
        cy="24"
        r="20"
        stroke="url(#consolacionGold)"
        strokeWidth="1.5"
        strokeDasharray="1 3"
        opacity="0.75"
      />

      {/* Brazos curvos envolventes de consolación / abrazo pastoral (izq y der) */}
      <path
        d="M10 24C10 16 16 10 24 10C21 15 21 33 24 38C16 38 10 32 10 24Z"
        fill="url(#consolacionGold)"
        opacity="0.3"
      />
      <path
        d="M38 24C38 16 32 10 24 10C27 15 27 33 24 38C32 38 38 32 38 24Z"
        fill="url(#consolacionGold)"
        opacity="0.3"
      />

      {/* Cruz central estilizada de Santa María Rosa Molas (Consolación) */}
      {/* Vástago vertical */}
      <path
        d="M22 6C22 4.9 22.9 4 24 4C25.1 4 26 4.9 26 6V42C26 43.1 25.1 44 24 44C22.9 44 22 43.1 22 42V6Z"
        fill="url(#consolacionGold)"
      />

      {/* Travesaño horizontal con extremos acampanados/acogedores */}
      <path
        d="M8 20C8 18.9 8.9 18 10 18H38C39.1 18 40 18.9 40 20C40 21.1 39.1 22 38 22H10C8.9 22 8 21.1 8 20Z"
        fill="url(#consolacionGold)"
      />

      {/* Corazón / Núcleo de amor y consolación en la intersección */}
      <circle cx="24" cy="20" r="4.5" fill="#FFFFFF" />
      <circle cx="24" cy="20" r="3" fill="url(#consolacionGold)" />

      {/* Rayos luminosos sutiles */}
      <path
        d="M16 12L20 16M32 12L28 16M16 28L20 24M32 28L28 24"
        stroke="#FEF08A"
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.85"
      />

      {/* Destello central de estrella de cuatro puntas */}
      <path
        d="M24 18L24.6 19.4L26 20L24.6 20.6L24 22L23.4 20.6L22 20L23.4 19.4L24 18Z"
        fill="#FFFFFF"
      />
    </svg>
  );
};
