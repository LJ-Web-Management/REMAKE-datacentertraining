// Static-site Worker: serves this repository the way GitHub Pages did.
//
// Every canonical, sitemap entry, and internal link on the site uses .html
// URLs (/about.html, /courses/x.html) and directory URLs (/blog/). Cloudflare's
// "auto-trailing-slash" html_handling 307-redirected every .html URL to an
// extensionless one, which Ahrefs (and Google) flag as redirects, canonicals
// pointing at redirects, and sitemap URLs that redirect. So html_handling is
// "none": files are served at their exact paths with 200, and this Worker only
// runs for paths that match no file:
//   /dir/   -> serves /dir/index.html (200)
//   /about  -> 301 to /about.html     (or /about/ when that is a directory)
//   /about/ -> 301 to /about.html     when there is no /about/index.html
//   other   -> /404.html with status 404
async function asset(env, request, pathname) {
  const url = new URL(request.url);
  url.pathname = pathname;
  url.search = '';
  const res = await env.ASSETS.fetch(new Request(url, { method: request.method === 'HEAD' ? 'HEAD' : 'GET', headers: request.headers }));
  return res.status === 200 || res.status === 304 ? res : null;
}

function redirect(request, pathname) {
  const url = new URL(request.url);
  url.pathname = pathname;
  return new Response(null, { status: 301, headers: { Location: url.toString(), 'Cache-Control': 'public, max-age=3600' } });
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    const last = pathname.slice(pathname.lastIndexOf('/') + 1);

    if (pathname.endsWith('/')) {
      const index = await asset(env, request, pathname + 'index.html');
      if (index) return index;
      if (pathname !== '/' && (await asset(env, request, pathname.slice(0, -1) + '.html'))) {
        return redirect(request, pathname.slice(0, -1) + '.html');
      }
    } else if (!last.includes('.')) {
      if (await asset(env, request, pathname + '.html')) return redirect(request, pathname + '.html');
      if (await asset(env, request, pathname + '/index.html')) return redirect(request, pathname + '/');
    }

    const page = await asset(env, request, '/404.html');
    return new Response(page ? page.body : 'Not found', {
      status: 404,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  },
};
