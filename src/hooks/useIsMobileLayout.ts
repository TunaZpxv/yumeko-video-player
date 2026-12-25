import { useEffect, useState } from 'react';

function detectMobileLayout(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  return coarse || window.innerWidth < 768 || window.innerHeight < 520;
}

export function useIsMobileLayout(): boolean {
  const [isMobile, setIsMobile] = useState<boolean>(detectMobileLayout);

  useEffect(() => {
    const update = () => setIsMobile(detectMobileLayout());
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  return isMobile;
}
