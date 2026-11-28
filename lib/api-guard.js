// For the CDN-cached public routes: only GET/HEAD with known query keys reach the upstream call.
export function rejectUncacheable(req, res, { allowedQuery = [] } = {}) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    res.status(405).json({ error: "Method not allowed" });
    return true;
  }
  if (Object.keys(req.query ?? {}).some((key) => !allowedQuery.includes(key))) {
    res.status(400).json({ error: "Unknown query parameter" });
    return true;
  }
  return false;
}
