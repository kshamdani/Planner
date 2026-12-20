import { defineConfig } from "vite";

// Locks the built app down: no network requests, no outside scripts or styles.
const csp =
  "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; img-src 'self' data:; " +
  // Only the optional on-device AI contacts these hosts, to download model files. No user data is sent.
  "connect-src 'self' https://huggingface.co https://*.huggingface.co https://*.hf.co https://raw.githubusercontent.com; " +
  "worker-src 'self' blob:; base-uri 'none'; form-action 'none'; object-src 'none'";

export default defineConfig({
  base: "./",
  plugins: [
    {
      name: "inject-csp",
      apply: "build",
      transformIndexHtml: (html) =>
        html.replace("<!--CSP-->", `<meta http-equiv="Content-Security-Policy" content="${csp}">`),
    },
  ],
});
