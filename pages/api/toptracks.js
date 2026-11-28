import { rejectUncacheable } from "../../lib/api-guard";
import { describeError } from "../../lib/redact";
import { getTopTracks } from "../../lib/spotify";

export default async function handler(req, res) {
  if (rejectUncacheable(req, res)) return;

  let response;

  try {
    response = await getTopTracks();
  } catch {
    return res.status(200).json({ is_working: false });
  }

  if (response.status === 204 || !response.ok) {
    return res.status(200).json({ is_working: false });
  }

  let list;

  try {
    list = await response.json();
  } catch {
    return res.status(200).json({ is_working: false });
  }

  // loop through the list and get the data we need
  let tracks;

  try {
    tracks = (list?.items ?? []).map((item) => {
      return {
        name: item.name,
        artist: item.artists[0].name,
        album: item.album.name,
        albumImageUrl: item.album.images?.[0]?.url ?? null,
        songUrl: item.external_urls.spotify,
        albumUrl: item.album.external_urls.spotify,
        artistUrl: item.artists[0].external_urls.spotify,
      };
    });
  } catch (error) {
    // A malformed item (no artists, no album) throws a TypeError here.
    console.error("[api/toptracks]", describeError(error));
    return res.status(200).json({ is_working: false });
  }

  res.setHeader("Cache-Control", "public, s-maxage=86400, stale-while-revalidate=86400");
  return res.status(200).json({
    tracks,
  });
}
