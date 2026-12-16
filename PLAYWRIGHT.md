# Local browser diagnostics (Playwright)

These checks launch the Vite game in Chromium, capture the scene before and after **ENTER THE WORLD**, and collect browser errors, failed network requests, BMW GLB response status, speed/gear readouts, screenshots, trace, and video.

## One-time setup (Windows PowerShell)

```powershell
npm install
npm install --save-dev @playwright/test
npx playwright install chromium
```

## Run

```powershell
npx playwright test
```

Artifacts are written to:
- `test-results/01-before-start.png`
- `test-results/02-after-start.png`
- `test-results/` attachments, trace and video when applicable
- `playwright-report/index.html`

Open the report:

```powershell
npx playwright show-report
```

The test deliberately does not auto-press the accelerator. It checks the first five seconds after entering so a spawn/physics launch can be isolated from player input. Chromium uses SwiftShader WebGL so it can run on machines without a dedicated GPU; for a hardware-GPU comparison, remove the `launchOptions.args` from `playwright.config.ts`.
