'use client';

import { useEffect, useState } from 'react';
import { voiceInputAvailable } from '@/lib/input/voiceInput';

/** Whether voice typing can work here; asked again when a device is plugged in or out. */
export function useVoiceInputAvailable(): boolean {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    let current = true;
    const check = () => {
      void voiceInputAvailable().then((ok) => { if (current) setAvailable(ok); });
    };
    check();
    const devices = navigator.mediaDevices as MediaDevices | undefined; // absent on http
    devices?.addEventListener?.('devicechange', check);
    return () => {
      current = false;
      devices?.removeEventListener?.('devicechange', check);
    };
  }, []);
  return available;
}
