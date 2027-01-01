# Security Policy

## Supported versions

| Version | Supported |
|---|---|
| 1.x | Yes |

## What this plugin does

`opencode-file-attach` runs inside the OpenCode TUI. It:

- spawns the platform-native file picker
- writes selected paths temporarily to the system clipboard
- dispatches OpenCode's `prompt.paste` action
- restores the previous clipboard when it is still safe to do so
- stores temporary picker output and clipboard text under the OS temp directory

It does not make network requests, run background services, or modify OpenCode configuration.

## Reporting a vulnerability

Open a private security advisory at:

https://github.com/Shivaay20005/opencode-file-attach/security/advisories/new

Include the affected version, OS, reproduction steps, and impact. Please do not publish a working exploit before a fix is available.

If GitHub private advisories are unavailable, open a minimal issue asking for a private contact channel and do not include exploit details.
