// ============================================================
// api.js - talks to the Express backend with fetch()
// ------------------------------------------------------------
// Every page uses apiRequest(). It sends JSON, reads JSON, and throws
// an Error with the server's message when the status is 400, 401, 409...
// ============================================================

export async function apiRequest(url, options = {}) {
  const settings = {
    method: options.method || 'GET',
    headers: {},
    credentials: 'same-origin' // send the login cookie
  };

  if (options.body) {
    settings.headers['Content-Type'] = 'application/json';
    settings.body = JSON.stringify(options.body);
  }

  let response;
  try {
    response = await fetch(url, settings);
  } catch {
    throw new Error('Cannot reach the server. Is it running? (npm run dev)');
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null; // no JSON body
  }

  if (!response.ok) {
    const error = new Error((data && data.error) || 'Something went wrong (error ' + response.status + ').');
    error.status = response.status;
    throw error;
  }
  return data;
}
