# CAMPUS CLOUD — Motion & Micro-Interaction System

## 1. Principles
- GPU-composited properties only (`transform`, `opacity`) — never animate `width`, `height`, `top`, `left` continuously.
- Crisp easing curves: `cubic-bezier(0.16, 1, 0.3, 1)` for entrances (`180–260ms`), `120ms` for tactile button/tab presses.
- **Zero interference** with Monaco Editor text selection or `xterm.js` terminal input.
- Full support for `prefers-reduced-motion` and an explicit user **Performance Mode** toggle in Settings.

## 2. Interactive Signatures
- **Navigation Rail:** Animated active pill indicator + smooth collapsible expansion.
- **Magnetic Action Buttons:** Subtle 3–4px magnetic pull on primary hero/deploy CTAs (disabled in Studio code editor & reduced motion).
- **Page & Panel Transitions:** Staggered subtle fade-slide entrances (`fadeSlideIn`).
- **Deployment Timeline:** Live stage progression pulses only while a build is actively running.

