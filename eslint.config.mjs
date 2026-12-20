// Kit de qualidade — ESLint (flat config). Só dev; não vai para o painel.
export default [
  { ignores: ["node_modules/**", "test-results/**", ".lighthouseci/**", "playwright-report/**"] },
  {
    files: ["**/*.js"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "script",
      globals: {
        window: "readonly", document: "readonly", navigator: "readonly", location: "readonly",
        localStorage: "readonly", sessionStorage: "readonly", console: "readonly", fetch: "readonly",
        setTimeout: "readonly", clearTimeout: "readonly", setInterval: "readonly", clearInterval: "readonly",
        requestAnimationFrame: "readonly", cancelAnimationFrame: "readonly", URL: "readonly", Blob: "readonly",
        FileReader: "readonly", CustomEvent: "readonly", Event: "readonly", IntersectionObserver: "readonly",
        ResizeObserver: "readonly", matchMedia: "readonly", caches: "readonly", self: "readonly",
        history: "readonly", HTMLElement: "readonly", Node: "readonly", DOMParser: "readonly",
        KeyboardEvent: "readonly", MouseEvent: "readonly", PointerEvent: "readonly", WheelEvent: "readonly",
        TextEncoder: "readonly", devicePixelRatio: "readonly", performance: "readonly", alert: "readonly",
        URLSearchParams: "readonly", getComputedStyle: "readonly", Element: "readonly", HTMLCanvasElement: "readonly"
      }
    },
    rules: {
      "no-unused-vars": "warn",
      "no-undef": "error",
      "eqeqeq": ["warn", "smart"],
      "no-var": "warn",
      "prefer-const": "warn",
      "no-eval": "error",
      "no-implied-eval": "error",
      "no-new-func": "error"
    }
  },
  {
    files: ["**/*.mjs"],
    languageOptions: { ecmaVersion: "latest", sourceType: "module" },
    rules: { "no-undef": "off" }
  }
];
