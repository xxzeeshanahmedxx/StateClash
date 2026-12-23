# StateClash — Multiplayer Gaps To Fix

Priority order for making multiplayer "complete":

- [ ] **Reconnect / resume** — after refresh or disconnect, rejoin the same live room and get the current game back.
- [ ] **End-to-end match test** — play a full online game to victory and confirm history is saved for every human player.
- [ ] **Host migration** — if the host leaves a custom lobby, promote another player so the match can still start.
- [ ] **AFK / leaver handling** — mark a disconnected player as inactive/eliminated (or let others remove them) so abandoned states don't drag the game out.
- [ ] **Team balancing** — enforce full/even teams before start (e.g. 2v2 / 3v3), don't start uneven Team Up games with 3 players.
- [ ] **Quick Match polish** — keep queue order fair, handle multiple tabs from the same account.
- [ ] **Room cleanup** — expire old lobby codes and delete started/finished room rows reliably.
- [ ] **Message rate limiting** — reject spammy attack/start messages cheaply.
- [ ] **Mobile subdomain** — when ready, serve mobile UI on `m.catdevelopers.com` instead of `/m`.
