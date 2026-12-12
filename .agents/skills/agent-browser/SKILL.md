---
name: agent-browser
description: Browser automation for website inspection, screenshots, interaction, extraction, QA, and web-app testing. Use for exploratory website reviews and reverse-engineering workflows.
allowed-tools: Bash(agent-browser:*)
---

# agent-browser

Use the Vercel Labs agent-browser CLI for browser-driven website inspection and testing.

Install:
```bash
npm i -g agent-browser
agent-browser install
```

Before using it, load the current version's workflow:
```bash
agent-browser skills get core
```

For focused tasks, load the matching specialized workflow:
```bash
agent-browser skills get dogfood
agent-browser skills get derive-client
agent-browser skills get modern-web-guidance
```

- Use `dogfood` for structured exploratory testing, UX review, and bug hunting.
- Use `derive-client` only when authorized to inspect a site's network/API behavior. Do not bypass authentication, access controls, paywalls, or private data.
- Use `modern-web-guidance` to check layout stability, reduced motion, color scheme, and dialog focus.
- Inspect websites as references. Learn interaction patterns and information architecture; do not copy proprietary source code, branding, or assets.
