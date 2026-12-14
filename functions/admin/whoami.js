// A cheap "is this Dan?" check for the desktop. _middleware.js already answered it:
// reaching this file means yes. Anyone else gets a 403, or Access's redirect to its login.
export const onRequest = () => Response.json({ dan: true });
