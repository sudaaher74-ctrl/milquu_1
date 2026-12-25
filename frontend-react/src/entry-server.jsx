// Build-time renderer: scripts/prerender-seo.js uses it to put each public
// page's full text into its static HTML, so search engines and AI assistants
// that don't run JavaScript can read it.
import { prerender } from 'react-dom/static';
import { renderToStaticMarkup } from 'react-dom/server';
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { routes } from './router.jsx';
import { CartProvider } from './context/CartProvider.jsx';
import { AuthProvider } from './context/AuthProvider.jsx';
import BatchSoldOut from './pages/BatchSoldOut';
import './i18n';

export async function render(path) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const errors = [];
  const { prelude } = await prerender(
    <HelmetProvider>
      <AuthProvider>
        <CartProvider>
          <RouterProvider router={router} />
        </CartProvider>
      </AuthProvider>
    </HelmetProvider>,
    // Keep the content in place; by default React moves large parts to the end
    // of the document in hidden blocks that only scripts put back.
    { onError: (e) => { errors.push(e); }, progressiveChunkSize: Number.MAX_SAFE_INTEGER }
  );
  const html = await new Response(prelude).text();
  router.dispose();
  if (errors.length) throw errors[0];
  return html;
}

/** The sold-out screen as plain markup, for phones to show before the code arrives. */
export const renderSoldOut = () =>
  renderToStaticMarkup(<MemoryRouter><div className="font-sans"><BatchSoldOut onExploreSite={() => {}} /></div></MemoryRouter>);
