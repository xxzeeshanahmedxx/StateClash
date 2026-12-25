import { icon, brandMark } from "../icons.js";

export function renderAuth(app) {
  app.innerHTML = `<div class="auth-screen">
    <div class="title-block">
      <div class="logo">${brandMark(62)}<span class="logo-text">State<span>Clash</span></span></div>
      <p class="tagline">Claim the whole map</p>
    </div>
    <section class="auth-card">
      <h2>Sign in<span class="dot">.</span></h2>
      <p>Sign in with Google to play Quick match and Custom room. Solo battle is free without an account.</p>
      <a class="auth-submit" href="/api/auth/google">${icon("user", 18)} Continue with Google</a>
    </section>
  </div>`;
}