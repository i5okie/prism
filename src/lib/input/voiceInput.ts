/**
 * Whether voice typing can work on this device, so the on-screen keyboard
 * only shows its microphone key where a tap can do something.
 *
 * It needs an https page (browsers block the microphone on http), a browser
 * with speech recognition, and a microphone. Android's WebView, which kiosk
 * apps such as Fully are built on, has the recognition API but nothing behind
 * it, and Android can list a default microphone on a device with none, so the
 * WebView is told by its name ("; wv" in the user agent).
 */
export async function voiceInputAvailable(): Promise<boolean> {
  if (typeof window === 'undefined' || !window.isSecureContext) return false;
  if (!('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)) return false;
  if (/; wv\)/.test(navigator.userAgent)) return false;
  try {
    // Without permission the names are blank, but each kind is still listed.
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices.some((d) => d.kind === 'audioinput');
  } catch {
    // The browser won't say: keep the key, whose tap explains any problem.
    return true;
  }
}
