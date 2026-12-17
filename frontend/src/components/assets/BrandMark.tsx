interface BrandMarkProps {
  size?: number;
  className?: string;
  /** primary: untuk latar terang. light: untuk latar gelap/ungu. */
  variant?: 'primary' | 'light';
}

const COLORS = {
  primary: {
    drop: '#4338CA',
    ring: '#16A34A',
    plus: '#F5B301',
    letter: '#FFFFFF',
  },
  light: {
    drop: '#FFFFFF',
    ring: '#86EFAC',
    plus: '#FDE68A',
    letter: '#4338CA',
  },
} as const;

/** Logo vektor Glukain: tetesan (darah) + cincin + plus + huruf G. */
export default function BrandMark({
  size = 36,
  className = '',
  variant = 'primary',
}: BrandMarkProps) {
  const c = COLORS[variant];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="Glukain"
    >
      {/* Cincin hijau */}
      <circle
        cx="32"
        cy="36"
        r="20"
        stroke={c.ring}
        strokeWidth="6"
        fill="none"
      />

      {/* Tetesan ungu/putih */}
      <path
        d="M32 6 C32 6 16 22 16 34 C16 43 23 50 32 50 C41 50 48 43 48 34 C48 22 32 6 32 6 Z"
        fill={c.drop}
      />

      {/* Plus tanda kuning */}
      <g stroke={c.plus} strokeWidth="3" strokeLinecap="round">
        <path d="M12 14 h6 M15 11 v6" />
        <path d="M50 16 h6 M53 13 v6" />
        <path d="M10 46 h6 M13 43 v6" />
        <path d="M48 48 h6 M51 45 v6" />
        <path d="M30 8 h6 M33 5 v6" />
      </g>

      {/* Huruf G */}
      <text
        x="32"
        y="40"
        textAnchor="middle"
        fontFamily="Plus Jakarta Sans, Inter, sans-serif"
        fontSize="18"
        fontWeight="800"
        fill={c.letter}
      >
        G
      </text>
    </svg>
  );
}