export default {
  async fetch(request) {
    return Response.json({ ok: true, worker: "stateclash", timestamp: Date.now() });
  },
};
