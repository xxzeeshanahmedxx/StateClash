import { icon, brandMark } from "../icons.js";

export function renderAuth(app) {
  app.innerHTML = `<div class="auth-screen">
    <div class="title-block">
      <div class="logo">${brandMark(62)}<span class="logo-text">State<span>Clash</span></span></div>
      <p class="tagline">Claim the whole map</p>
    </div>
    <section class="auth-card">
      <h2>Sign in<span class="dot">.</span></h2>
      <p>Google sign-in is being set up. Solo battle is available without an account.</p>
      <button type="button" class="auth-submit" disabled>${icon("user", 18)} Continue with Google (coming soon)</button>
    </section>
  </div>`;
}