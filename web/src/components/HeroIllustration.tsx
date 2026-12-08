import React from 'react';

export function HeroIllustration() {
  return (
    <div className="relative md:w-[210px] lg:w-[220px] xl:w-[260px] h-[135px] xl:h-[145px] shrink-0 select-none pointer-events-none hidden md:flex items-center justify-center">
      <svg
        viewBox="0 0 320 190"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="heroArchGrad" x1="160" y1="15" x2="210" y2="175" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFA97A" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#FF5C35" stopOpacity="0.88" />
          </linearGradient>
          <linearGradient id="heroScreenGrad" x1="108" y1="42" x2="225" y2="132" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFB084" />
            <stop offset="55%" stopColor="#FF7A45" />
            <stop offset="100%" stopColor="#FF5C35" />
          </linearGradient>
          <linearGradient id="heroFolderBack" x1="66" y1="88" x2="108" y2="148" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFD2B0" />
            <stop offset="100%" stopColor="#FFB884" />
          </linearGradient>
          <linearGradient id="heroFolderFront" x1="70" y1="98" x2="112" y2="152" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFE1C8" />
            <stop offset="100%" stopColor="#FFC193" />
          </linearGradient>
          <filter id="heroSoftShadow" x="-15%" y="-15%" width="130%" height="140%">
            <feDropShadow dx="0" dy="8" stdDeviation="8" floodColor="#7C2D12" floodOpacity="0.14" />
          </filter>
          <filter id="heroCardShadow" x="-20%" y="-20%" width="140%" height="145%">
            <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#7C2D12" floodOpacity="0.12" />
          </filter>
        </defs>

        {/* Decorative subtle dots */}
        {[0, 1, 2, 3].map((col) =>
          [0, 1, 2].map((row) => (
            <circle
              key={`${col}-${row}`}
              cx={52 + col * 11}
              cy={34 + row * 11}
              r="2"
              fill="#FDBA8C"
              fillOpacity="0.55"
            />
          ))
        )}

        {/* Warm orange dome backdrop */}
        <path
          d="M95 162C95 98 134 32 192 32C244 32 266 90 266 162H95Z"
          fill="url(#heroArchGrad)"
        />

        {/* Subtle left folder */}
        <g transform="rotate(-6 90 128)" filter="url(#heroSoftShadow)">
          <path
            d="M66 94C66 90.6863 68.6863 88 72 88H84.5C86.6 88 88.5 89.1 89.6 90.9L91.5 94H106C109.314 94 112 96.6863 112 100V142C112 145.314 109.314 148 106 148H72C68.6863 148 66 145.314 66 142V94Z"
            fill="url(#heroFolderBack)"
          />
          <rect x="70" y="96" width="38" height="10" rx="3" fill="#FFFDFB" fillOpacity="0.92" />
          <rect x="66" y="102" width="46" height="46" rx="6" fill="url(#heroFolderFront)" />
        </g>

        {/* Laptop body */}
        <g filter="url(#heroSoftShadow)">
          {/* Lid outer frame */}
          <rect x="96" y="42" width="144" height="98" rx="9" fill="#CBD5E1" />
          <rect x="98.5" y="44.5" width="139" height="93" rx="7" fill="#1E293B" />

          {/* Screen */}
          <rect x="103" y="49" width="130" height="84" rx="4" fill="url(#heroScreenGrad)" />

          {/* Subtle screen highlights */}
          <circle cx="168" cy="86" r="24" fill="#FFFFFF" fillOpacity="0.18" />
          <circle cx="168" cy="86" r="18" fill="#FFF8F3" />
          <path
            d="M164 78.5L176.5 86L164 93.5V78.5Z"
            fill="#FF5C35"
          />

          {/* Video progress bar */}
          <rect x="115" y="121" width="106" height="4" rx="2" fill="#FFFFFF" fillOpacity="0.45" />
          <rect x="115" y="121" width="48" height="4" rx="2" fill="#FFFFFF" />
          <circle cx="163" cy="123" r="3.8" fill="#FFFFFF" />

          {/* Laptop keyboard base */}
          <path
            d="M84 141C84 139.343 85.3431 138 87 138H249C250.657 138 252 139.343 252 141V144.5C252 148.642 248.642 152 244.5 152H91.5C87.3579 152 84 148.642 84 144.5V141Z"
            fill="#E2E8F0"
          />
          <rect x="84" y="138" width="168" height="3.5" rx="1.5" fill="#F8FAFC" />
          <rect x="150" y="140" width="36" height="3" rx="1.5" fill="#94A3B8" fillOpacity="0.55" />
        </g>

        {/* Floating Checklist Card */}
        <g transform="rotate(8 242 56)" filter="url(#heroCardShadow)">
          <rect x="206" y="16" width="76" height="82" rx="12" fill="#FFFDFB" fillOpacity="0.96" stroke="#FFEDD5" strokeWidth="1.5" />

          {/* Row 1 */}
          <rect x="218" y="29" width="12" height="12" rx="3.5" fill="#FFEDD5" />
          <path d="M221.5 35L223.4 37L227 33" stroke="#FF5C35" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="235" y="32" width="35" height="5" rx="2.5" fill="#FDBA8C" fillOpacity="0.65" />

          {/* Row 2 */}
          <rect x="218" y="49" width="12" height="12" rx="3.5" fill="#FFEDD5" />
          <path d="M221.5 55L223.4 57L227 53" stroke="#FF5C35" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="235" y="52" width="29" height="5" rx="2.5" fill="#FDBA8C" fillOpacity="0.55" />

          {/* Row 3 */}
          <rect x="218" y="69" width="12" height="12" rx="3.5" fill="#FFEDD5" />
          <path d="M221.5 75L223.4 77L227 73" stroke="#FF5C35" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="235" y="72" width="33" height="5" rx="2.5" fill="#FDBA8C" fillOpacity="0.55" />
        </g>
      </svg>
    </div>
  );
}

