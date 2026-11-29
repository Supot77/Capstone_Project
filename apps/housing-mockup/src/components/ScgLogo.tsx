import React from 'react';

interface ScgLogoProps {
  subtitle?: string;
  title?: string;
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
}

/**
 * Official SCG SVG logo always presented on a crisp white surface for full visual clarity.
 */
export const ScgLogo: React.FC<ScgLogoProps> = ({
  title = 'ระบบบริหารที่พักอาศัยพนักงาน',
  subtitle = 'บริษัท ปูนซีเมนต์ไทย (ทุ่งสง) จำกัด',
  size = 'md',
  showText = true
}) => {
  const imgHeight = size === 'lg' ? 'h-11 sm:h-12' : size === 'sm' ? 'h-7 sm:h-8' : 'h-7 sm:h-9';

  return (
    <div className="inline-flex items-center gap-3 select-none">
      <div className="bg-white rounded-lg px-2 py-1 border border-slate-200/80 shadow-2xs shrink-0 flex items-center">
        <img
          src="./assets/scg-logo.svg"
          alt="SCG — บริษัท ปูนซีเมนต์ไทย (ทุ่งสง) จำกัด"
          className={`${imgHeight} w-auto block`}
        />
      </div>
      {showText && (
        <div className="hidden sm:block leading-tight text-left">
          <div className="font-bold text-slate-900 text-sm md:text-base">{title}</div>
          <div className="text-xs text-slate-600">{subtitle}</div>
        </div>
      )}
    </div>
  );
};
