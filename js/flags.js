// Windows shows country flag emoji as two letters ("UA"). There we load a
// small local font with the flags (Twemoji Country Flags, CC BY 4.0; see
// fonts/LICENSE-TwemojiCountryFlags.md). Other systems keep their own flags.
const EMOJI_FONTS = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
export const FLAG_FONT_URL = 'fonts/TwemojiCountryFlags.woff2';

// A colour emoji gives the same pixel on white and black text; letters don't.
function rendersInColour(text) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return true;
  ctx.textBaseline = 'top';
  ctx.font = `100px ${EMOJI_FONTS}`;
  ctx.scale(0.01, 0.01);
  const pixel = (colour) => {
    ctx.clearRect(0, 0, 100, 100);
    ctx.fillStyle = colour;
    ctx.fillText(text, 0, 0);
    return ctx.getImageData(0, 0, 1, 1).data.join(',');
  };
  const white = pixel('#fff');
  return white === pixel('#000') && !white.startsWith('0,0,0,');
}

// Windows never draws flag emoji, so it gets the font even if the check
// is unsure; elsewhere only when colour emoji work but flags don't.
export function setupFlags() {
  const windows = /Windows/i.test(navigator.userAgent);
  try {
    if (!windows && (!rendersInColour('😊') || rendersInColour('🇺🇦'))) return;
  } catch {
    if (!windows) return;
  }
  const style = document.createElement('style');
  style.textContent = `@font-face {
  font-family: "Twemoji Country Flags";
  unicode-range: U+1F1E6-1F1FF, U+1F3F4, U+E0062-E0063, U+E0065, U+E0067, U+E006C, U+E006E, U+E0073-E0074, U+E0077, U+E007F;
  src: url('${FLAG_FONT_URL}') format('woff2');
  font-display: swap;
}`;
  document.head.append(style);
  document.documentElement.classList.add('flag-font');
}
