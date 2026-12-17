# CAMPUS CLOUD — Setup & Prerequisites (Windows 11)

## Required Tools

1. **Python 3.12+** (Detected: `3.13.5`)
2. **Node.js 20+ & npm** (Detected: `Node v24.4.1`, `npm 11.4.2`)
3. **Git** (Detected: `2.50.1.windows.1`)
4. **Rust & Cargo + MSVC Build Tools** (Required for Tauri 2 Desktop App)
   - Install via `winget install Rustlang.Rustup` or https://rustup.rs/
   - Ensure Microsoft C++ Build Tools (Desktop development with C++) and Edge WebView2 Runtime are installed.
5. **WSL2 + Docker Engine / Docker Desktop** (Required for Phase 2+ Containers, Builds, and PostgreSQL)
   - Enable WSL2 (Admin PowerShell): `wsl --install` (reboot required)
   - Install Docker Desktop for Windows (with WSL2 backend enabled) or Docker Engine inside WSL2.
   - Verify with: `docker --version` and `docker info`

