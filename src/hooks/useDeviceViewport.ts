'use client';

import { useEffect, useState } from 'react';

export type DeviceType = 'mobile' | 'tablet' | 'desktop';

export interface DeviceViewportInfo {
  width: number;
  height: number;
  device: DeviceType;
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  isLandscape: boolean;
}

const DEFAULT_VIEWPORT: DeviceViewportInfo = {
  width: 1024,
  height: 768,
  device: 'desktop',
  isMobile: false,
  isTablet: false,
  isDesktop: true,
  isLandscape: true,
};

export function useDeviceViewport(): DeviceViewportInfo {
  const [info, setInfo] = useState<DeviceViewportInfo>(DEFAULT_VIEWPORT);

  useEffect(() => {
    let rafId: number | null = null;

    const update = () => {
      rafId = null;
      const w = Math.round(window.visualViewport?.width ?? window.innerWidth);
      const h = Math.round(window.visualViewport?.height ?? window.innerHeight);

      let device: DeviceType = 'desktop';
      if (w < 640) {
        device = 'mobile';
      } else if (w < 1024) {
        device = 'tablet';
      }

      const next: DeviceViewportInfo = {
        width: w,
        height: h,
        device,
        isMobile: device === 'mobile',
        isTablet: device === 'tablet',
        isDesktop: device === 'desktop',
        isLandscape: w > h,
      };

      setInfo((prev) =>
        prev.width === next.width &&
        prev.height === next.height &&
        prev.device === next.device &&
        prev.isLandscape === next.isLandscape
          ? prev
          : next
      );
    };

    const scheduleUpdate = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('resize', scheduleUpdate, { passive: true });
    window.visualViewport?.addEventListener('resize', scheduleUpdate, { passive: true });

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', scheduleUpdate);
      window.visualViewport?.removeEventListener('resize', scheduleUpdate);
    };
  }, []);

  return info;
}