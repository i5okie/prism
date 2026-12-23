/**
 * @jest-environment jsdom
 */
import { voiceInputAvailable } from '../voiceInput';

const CHROME = 'Mozilla/5.0 (Linux; Android 12; Tablet) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0 Safari/537.36';
const WEBVIEW = 'Mozilla/5.0 (Linux; Android 12; Tablet Build/X; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/128.0 Safari/537.36';

function browser({ secure = true, speech = true, ua = CHROME, enumerate = async () => [{ kind: 'audioinput' }] }: {
  secure?: boolean; speech?: boolean; ua?: string; enumerate?: () => Promise<{ kind: string }[]>;
} = {}) {
  Object.defineProperty(window, 'isSecureContext', { value: secure, configurable: true });
  Object.defineProperty(navigator, 'userAgent', { value: ua, configurable: true });
  Object.defineProperty(navigator, 'mediaDevices', { value: { enumerateDevices: enumerate }, configurable: true });
  if (speech) (window as unknown as Record<string, unknown>).webkitSpeechRecognition = class {};
  else delete (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
}

describe('voiceInputAvailable', () => {
  it('is available with https, speech recognition and a microphone', async () => {
    browser();
    expect(await voiceInputAvailable()).toBe(true);
  });

  it.each([
    ['an http page', { secure: false }],
    ['a browser with no speech recognition', { speech: false }],
    ['an Android WebView, even one listing a microphone', { ua: WEBVIEW }],
    ['a device with no microphone', { enumerate: async () => [{ kind: 'audiooutput' }, { kind: 'videoinput' }] }],
  ])('is not available on %s', async (_, env) => {
    browser(env);
    expect(await voiceInputAvailable()).toBe(false);
  });

  it('is assumed available when the browser refuses to list devices', async () => {
    browser({ enumerate: async () => { throw new Error('denied'); } });
    expect(await voiceInputAvailable()).toBe(true);
  });
});
