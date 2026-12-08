# AutoAI

Local-first AI web operations, built for Windows and other Node.js desktops. No TinyFish account or paid API is required.

## Features in v0.1

- Visible Chromium browser with an isolated persistent profile and manual login.
- Local Ollama model plans one action at a time; no arbitrary model-generated code execution.
- Human approval for every click or fill; stop control and step limits.
- Local dashboard with execution logs and minimal persistent run history.
- Loopback-only server with origin and session-token validation.
- Built-in sandbox profile form and automated policy/agent tests.

## Windows quick start

Install Node.js 22.13+ and Ollama (https://ollama.com/download). In PowerShell:

    git clone https://github.com/gosbertreonsi-ux/AutoAI.git
    cd AutoAI
    ollama pull qwen2.5:3b
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\START-AUTOAI.ps1

If Ollama is not running, open another terminal and run ollama serve. Open http://127.0.0.1:4780/ in your normal browser. The default sandbox is http://127.0.0.1:4781/.

Click Open browser, then Run task. Approve the proposed headline fill and save actions. Confirm the sandbox page displays the new headline. AI completion is a report, not proof; inspect the visible browser. No credentials are required for this test.

## Commands

    npm.cmd install
    npm.cmd run setup
    npm.cmd test
    npm.cmd start

With the server running, in another terminal:

    npm.cmd run test:browser

To change the model:

    $env:AUTOAI_MODEL = "qwen2.5:7b"
    npm.cmd start

Use a model that you have pulled. 3B is a small starting point; reliability varies by model and site.

## Real accounts

Open the exact website URL, log in manually in the separate Chromium window, and return to the original authorized origin. Enter a narrowly scoped goal. Inspect and approve each action. Handle password, MFA and CAPTCHA yourself. Do not grant unrelated permissions or approve unexpected changes. Some websites prohibit or restrict automation; use supported APIs or manual interaction where required. Do not assume any task succeeded until you verify it.

The dedicated profile stays in .autoai/browser-profile; never commit, share or upload it. Close browser before deleting the folder to remove saved sessions. To stop the app, press Ctrl+C.

See [architecture](docs/ARCHITECTURE.md) for the scope, limitations and roadmap. This is an MVP: no production authentication, multi-user cloud service, MCP server, scheduler, credentials vault or native social media API integrations yet.
