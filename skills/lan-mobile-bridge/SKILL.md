---
name: lan-mobile-bridge
description: Check status, LAN URL, and auth configuration for the LAN Mobile Bridge intranet plugin.
---

# LAN Mobile Bridge

When the user asks for the intranet mobile URL, auth mode (`none` / `code` / `token`), 6-digit code, or token of **LAN Mobile Bridge**:

1. Check `~/.gemini/config/plugins/lan-mobile-bridge/sidecars/web-bridge/auth.json` (which stores `mode`, `code`, and `token`) and the active LAN IPv4 address (e.g. `ipconfig getifaddr en0` on macOS).
2. Check whether port `18440` is listening (e.g. `lsof -nP -iTCP:18440 -sTCP:LISTEN`).
3. Present the matching access URL (`http://<lan-ip>:18440/` for `none`, `/?code=<code>` for `code`, or `/?token=<token>` for `token`), and remind the user they can switch auth modes anytime in the UI or via `[LAN Mobile Bridge](customization://lan-mobile-bridge)`.
