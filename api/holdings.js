// Vercel Serverless Function: 내 종목 저장 (GET 조회 / PUT 저장)
// 필요한 환경변수: SYNC_KEY(직접 정한 비밀번호), Upstash Redis의 KV_REST_API_URL / KV_REST_API_TOKEN
const crypto = require("crypto");
const sha = (s) => crypto.createHash("sha256").update(s).digest();

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  const secret = process.env.SYNC_KEY;
  if (!url || !token || !secret) return res.status(503).json({ error: "not_configured" });

  let key = "";
  try { key = decodeURIComponent(req.headers["x-sync-key"] || ""); } catch (e) {}
  if (!crypto.timingSafeEqual(sha(key), sha(secret))) return res.status(401).json({ error: "bad_key" });

  const redis = async (cmd) => {
    const r = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(cmd),
    });
    if (!r.ok) throw new Error("redis " + r.status);
    return (await r.json()).result;
  };

  try {
    if (req.method === "GET") {
      const v = await redis(["GET", "holdings"]);
      return res.status(200).json({ holdings: v ? JSON.parse(v) : null });
    }
    if (req.method === "PUT") {
      const h = req.body && req.body.holdings;
      const ok = Array.isArray(h) && h.length <= 200 && h.every(
        (x) => x && /^[A-Z.\-]{1,6}$/.test(x.t) && x.avg > 0 && x.q > 0 && isFinite(x.avg) && isFinite(x.q)
      );
      if (!ok) return res.status(400).json({ error: "bad_data" });
      await redis(["SET", "holdings", JSON.stringify(h.map(({ t, avg, q }) => ({ t, avg, q })))]);
      return res.status(200).json({ ok: true });
    }
    return res.status(405).json({ error: "method" });
  } catch (e) {
    return res.status(500).json({ error: "storage" });
  }
};
