import { safariShowsAppBanner } from './app-links';

const SAFARI_IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const SAFARI_IPAD =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';
const CHROME_IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1';
const INSTAGRAM_IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22B83 Instagram 357.0.0.25.101';
const ANDROID_CHROME =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

describe('safariShowsAppBanner', () => {
  it('is Safari on iPhone and on iPad (which says Macintosh, but has touch)', () => {
    expect(safariShowsAppBanner(SAFARI_IPHONE, true)).toBeTrue();
    expect(safariShowsAppBanner(SAFARI_IPAD, true)).toBeTrue();
  });

  it('is not the other iOS browsers, apps that open links inside, Android or a Mac', () => {
    expect(safariShowsAppBanner(CHROME_IPHONE, true)).toBeFalse();
    expect(safariShowsAppBanner(INSTAGRAM_IPHONE, true)).toBeFalse();
    expect(safariShowsAppBanner(ANDROID_CHROME, true)).toBeFalse();
    expect(safariShowsAppBanner(SAFARI_IPAD, false)).toBeFalse();
  });
});
