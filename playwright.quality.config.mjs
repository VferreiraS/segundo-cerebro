// Playwright + axe (acessibilidade e testes de ponta a ponta). Usa Chrome do sistema se CHROME_PATH existir.
import { defineConfig } from "@playwright/test";

const port = 8765;
export default defineConfig({
  testDir: "./quality-tests",
  timeout: 30000,
  workers: 2,
  webServer: {
    command: `python3 -m http.server ${port} --bind 127.0.0.1`,
    url: `http://127.0.0.1:${port}/`,
    reuseExistingServer: true,
    timeout: 20000
  },
  use: {
    baseURL: process.env.QUALITY_BASE_URL || `http://127.0.0.1:${port}`,
    launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}
  }
});
