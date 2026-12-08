// Geometric lattice drawn from the shanasheel window screens the product is named after.
export function Lattice({ className }: { className?: string }) {
  return (
    <svg className={className} aria-hidden="true">
      <defs>
        <pattern id="shn-lattice" width="56" height="56" patternUnits="userSpaceOnUse">
          <path
            d="M28 0 L56 28 L28 56 L0 28 Z M28 12 L44 28 L28 44 L12 28 Z M0 0 L12 0 L0 12 Z M56 0 L44 0 L56 12 Z M0 56 L12 56 L0 44 Z M56 56 L44 56 L56 44 Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.25"
          />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#shn-lattice)" />
    </svg>
  );
}
