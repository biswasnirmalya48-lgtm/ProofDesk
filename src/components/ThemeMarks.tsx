export function BrandMark({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      className={`${className} transition-transform duration-300 ease-out group-hover:-rotate-6`}
      aria-hidden="true"
    >
      <rect x="4" y="8" width="6" height="14" rx="3" transform="rotate(-24 4 8)" fill="#111111" />
      <rect x="11" y="5" width="6" height="18" rx="3" transform="rotate(-24 11 5)" fill="#111111" />
      <rect x="18" y="9" width="6" height="13" rx="3" transform="rotate(-24 18 9)" fill="#111111" />
    </svg>
  );
}

export function SparkDiamond({
  className = 'w-4 h-4',
  fill = '#F25C1F',
}: {
  className?: string;
  fill?: string;
}) {
  return (
    <svg viewBox="0 0 20 20" className={className} aria-hidden="true">
      <path
        d="M10 1.5C10.5 6.4 13.6 9.5 18.5 10C13.6 10.5 10.5 13.6 10 18.5C9.5 13.6 6.4 10.5 1.5 10C6.4 9.5 9.5 6.4 10 1.5Z"
        fill={fill}
        stroke="#111111"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function HeadlineDiscs() {
  return (
    <span
      className="group inline-flex items-center align-middle ml-2 -mt-2 anim-float cursor-default"
      aria-hidden="true"
    >
      <span className="w-9 h-9 md:w-11 md:h-11 rounded-full bg-[#F25C1F] border-[1.5px] border-[#111111] inline-block transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:-translate-x-1 group-hover:scale-105" />
      <span className="w-9 h-9 md:w-11 md:h-11 rounded-full bg-[#F4F899] border-[1.5px] border-[#111111] -ml-4 inline-flex items-center justify-center transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:translate-x-1 group-hover:scale-110">
        <SparkDiamond className="w-5 h-5 anim-spin-slow" fill="none" />
      </span>
    </span>
  );
}
