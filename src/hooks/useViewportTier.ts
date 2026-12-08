import { useEffect, useState } from 'react';

export type ViewportTier = 'mobile' | 'tablet' | 'desktop';

function getViewportTier(): ViewportTier {
  if (typeof window === 'undefined') return 'desktop';
  if (window.innerWidth >= 1024) return 'desktop';
  if (window.innerWidth >= 768) return 'tablet';
  return 'mobile';
}

export function useViewportTier(): ViewportTier {
  const [tier, setTier] = useState<ViewportTier>(getViewportTier);

  useEffect(() => {
    const tabletMq = window.matchMedia('(min-width: 768px)');
    const desktopMq = window.matchMedia('(min-width: 1024px)');

    const update = () => setTier(getViewportTier());
    update();

    tabletMq.addEventListener('change', update);
    desktopMq.addEventListener('change', update);
    return () => {
      tabletMq.removeEventListener('change', update);
      desktopMq.removeEventListener('change', update);
    };
  }, []);

  return tier;
}
