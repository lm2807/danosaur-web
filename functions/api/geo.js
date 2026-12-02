// Cloudflare Pages Function: the visitor's rough location from Cloudflare's
// own IP geolocation, so the weather widget doesn't need a third-party lookup.
// The browser falls back to public IP-lookup services when this isn't deployed.
export function onRequest({ request }) {
  const cf = request.cf || {};
  return Response.json(
    { city: cf.city, region: cf.region, country_code: cf.country, latitude: cf.latitude, longitude: cf.longitude },
    { headers: { 'cache-control': 'private, max-age=3600' } },
  );
}
