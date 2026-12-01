import { useState } from 'react';
import { Shield, CircleDot } from 'lucide-react';
import type { ProductType } from '../types';

interface ProductImageProps {
  src: string;
  alt: string;
  productType?: ProductType;
  className?: string;
}

export function ProductImage({
  src,
  alt,
  productType = 'jersey',
  className = 'w-full h-full object-cover',
}: ProductImageProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError || !src) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#0f172a] to-[#1e293b] text-slate-400 p-4 text-center">
        {productType === 'ball' ? (
          <CircleDot className="w-10 h-10 text-amber-400/70 mb-2" />
        ) : (
          <Shield className="w-10 h-10 text-amber-400/70 mb-2" />
        )}
        <span className="text-xs font-medium text-slate-300 line-clamp-2">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
