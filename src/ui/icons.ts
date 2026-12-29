const paths: Record<string, string> = {
  play: "M6 4 20 12 6 20Z",
  gear: "M9 3 9.8 1.8H14L15 5 18 6 21 6 23 10 20 12 20 15 21 18 18 21 15 20 12 22 8 21 7 18 4 17 2 14 4 11 3 7 6 5 8 6ZM16 12A4 4 0 1 1 8 12 4 4 0 1 1 16 12Z",
  controls:
    "M2 5H22V19H2ZM5 9H6M9 9H10M13 9H14M17 9H18M5 12H6M9 12H10M13 12H14M17 12H18M8 15H16",
  credits: "M12 2 15 9 22 10 17 15 18 22 12 18 6 22 7 15 2 10 9 9Z",
  sound: "M3 9H7L13 4V20L7 15H3ZM16 9Q19 12 16 15M19 5Q26 12 19 19",
  mute: "M3 9H7L13 4V20L7 15H3ZM17 9L23 15M17 15L23 9",
  back: "M21 12H3L10 5M3 12L10 19",
  next: "M5 5L12 12L5 19M13 5L20 12L13 19",
  restart: "M3 10A9 9 0 1 1 6 19M3 3V10H10",
  blade: "M3 21L8 16M4 12L12 20M7 15L18 3L22 2L21 7L10 18",
  heart: "M12 21 3 12Q-1 2 8 4L12 7 16 4Q25 2 21 12Z",
  bolt: "M14 1 4 14H11L10 23 20 9H13Z",
  gem: "M12 2 20 12 12 22 4 12ZM12 2V22",
  ring: "M20 12A8 8 0 1 1 4 12 8 8 0 1 1 20 12M12 1V6M12 18V23M1 12H6M18 12H23",
  wing: "M2 17 7 7 22 4 18 9 9 11M16 12 12 16 6 17",
  hook: "M3 21 16 8M8 4 20 4 20 16M6 10 14 18",
  pause: "M8 5V19M16 5V19",
  cross: "M5 5 19 19M5 19 19 5",
};
export const icon = (name: string) =>
  '<svg viewBox="0 0 24 24" fill="' +
  (name === "play" ? "currentColor" : "none") +
  '" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="' +
  paths[name] +
  '"/></svg>';
