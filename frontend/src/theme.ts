export const theme = {
  color: {
    bg: "#0b0d12",
    panel: "#141822",
    panelBorder: "#232838",
    text: "#e6e9f0",
    textMuted: "#8b93a7",
    accent: "#6d8bff",
    danger: "#ff6b6b",
    dangerBg: "#2a1418",
    success: "#4fd18b",
    warn: "#f5b942",
  },
  env: {
    dev: "#4fd18b",
    staging: "#f5b942",
    prod: "#ff6b6b",
  },
  radius: "10px",
  font: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
} as const;

export type Theme = typeof theme;
