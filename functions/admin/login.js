// "Log in as Dan" on the boot screen sends the browser here. Cloudflare Access asks Dan to
// log in first (Google or an emailed code), then _middleware.js checks its token, and this
// sends him back to the desktop, which finishes the login (js/os.js, '#dan').
export const onRequest = () => new Response(null, { status: 302, headers: { location: '/#dan' } });
