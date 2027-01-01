// Development only. Puts Supabase Auth and PostgREST behind one address, the way
// a hosted Supabase project does: /auth/v1 and /rest/v1.
import http from 'node:http';
const routes = { '/auth/v1': 9999, '/rest/v1': 3001 };
const cors = {
  'access-control-allow-origin': '*', 'access-control-allow-headers': '*',
  'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS', 'access-control-expose-headers': '*',
};
http.createServer((req, res) => {
  // List the requested headers: "*" does not cover Authorization.
  if (req.method === 'OPTIONS') {
    return res.writeHead(204, { ...cors, 'access-control-allow-headers': req.headers['access-control-request-headers'] ?? '*' }).end();
  }
  const prefix = Object.keys(routes).find((p) => req.url.startsWith(p));
  if (req.url.startsWith('/templates/')) {
    return import('node:fs').then((fs) => res.end(fs.readFileSync(new URL('../supabase' + req.url, import.meta.url))));
  }
  if (!prefix) return res.writeHead(404).end();
  const headers = { ...req.headers };
  if (!headers.authorization && headers.apikey) headers.authorization = `Bearer ${headers.apikey}`;
  const up = http.request({ host: '127.0.0.1', port: routes[prefix], path: req.url.slice(prefix.length) || '/', method: req.method, headers }, (r) => {
    res.writeHead(r.statusCode, { ...r.headers, ...cors });
    r.pipe(res);
  });
  up.on('error', () => res.writeHead(502).end('{"message":"upstream unavailable"}'));
  req.pipe(up);
}).listen(54321, '0.0.0.0', () => console.log('Supabase gateway on http://127.0.0.1:54321'));
