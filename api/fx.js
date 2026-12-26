// Vercel Serverless Function: /api/fx — 원/달러 환율 (Yahoo Finance 비공식 API)
module.exports = async (req, res) => {
  try {
    const r = await fetch("https://query1.finance.yahoo.com/v8/finance/chart/KRW=X?interval=1d&range=5d", {
      headers: { "User-Agent": "Mozilla/5.0" },
    });
    const m = (await r.json()).chart.result[0].meta;
    if (!(m.regularMarketPrice > 0)) throw new Error("no rate");
    res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");
    res.status(200).json({ rate: m.regularMarketPrice, time: m.regularMarketTime });
  } catch (e) {
    res.status(502).json({ error: "fx_unavailable" });
  }
};
