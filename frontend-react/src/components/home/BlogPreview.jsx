import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Clock } from 'lucide-react';
import { blogPosts } from '../../data/blog-posts';
import { versionedImg } from '../../utils/assetUrl';

const FEATURED_SLUGS = [
  'a2-milk-vs-regular-milk',
  'curd-vs-yogurt-difference',
  'health-benefits-desi-cow-ghee',
];

const getPostCategory = (slug = '') => {
  if (/(ghee|curd|yogurt|fresh-dairy|paneer|dahi)/.test(slug)) return 'Dairy By-Products';
  if (/(delivery|subscription)/.test(slug)) return 'Delivery & Plans';
  return 'Milk Information';
};

const BlogPreview = () => {
  const featured = FEATURED_SLUGS
    .map((slug) => blogPosts.find((p) => p.slug === slug))
    .filter(Boolean);

  if (!featured.length) return null;

  return (
    <section
      aria-labelledby="dairy-blog-heading"
      className="py-20 sm:py-24 px-6 lg:px-12 bg-gradient-to-b from-white to-milquu-cream relative overflow-hidden"
    >
      <div className="max-w-7xl mx-auto relative z-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div>
            <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-milquu-gold mb-3">
              <BookOpen size={14} /> Dairy Knowledge Hub
            </span>
            <h2
              id="dairy-blog-heading"
              className="text-3xl sm:text-4xl lg:text-5xl font-serif font-bold text-milquu-blue tracking-tight"
            >
              Milk &amp; Dairy Guides
            </h2>
            <p className="mt-3 text-gray-600 text-base max-w-2xl">
              Learn about A2 cow milk, full-cream{' '}
              <Link to="/product/pure-buffalo-milk" className="text-milquu-blue font-semibold hover:underline">buffalo milk</Link>,{' '}
              Vedic Bilona ghee, fresh dahi, cow milk paneer,{' '}
              <Link to="/blog/benefits-of-farm-fresh-milk" className="text-milquu-blue font-semibold hover:underline">farm fresh milk benefits</Link>, and our{' '}
              <Link to="/blog/is-low-fat-milk-right-for-you" className="text-milquu-blue font-semibold hover:underline">fresh milk dairy</Link> guide.
            </p>
          </div>

          <Link
            to="/blog"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-milquu-blue hover:bg-[#081c36] text-white text-sm font-bold shadow-md transition-all hover:-translate-y-0.5 self-start md:self-auto whitespace-nowrap"
          >
            View All {blogPosts.length} Articles
            <ArrowRight size={16} className="text-[#8CD651]" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
          {featured.map((post) => (
            <Link
              key={post.id}
              to={`/blog/${post.slug}`}
              className="group bg-white rounded-3xl overflow-hidden border border-gray-100 shadow-[0_6px_28px_rgba(11,37,69,0.05)] hover:shadow-[0_14px_36px_rgba(11,37,69,0.11)] hover:-translate-y-1 transition-all duration-300 flex flex-col"
            >
              <div className="h-52 bg-gradient-to-b from-[#F4F8F1] to-white flex items-center justify-center p-5 relative overflow-hidden">
                <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-[#EDF7E5] text-[#2E5E0E] text-[11px] font-bold border border-[#5FA829]/20">
                  {getPostCategory(post.slug)}
                </span>
                <img
                  src={versionedImg(post.image)}
                  alt={post.title}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-contain group-hover:scale-105 transition-transform duration-500 drop-shadow-md"
                />
              </div>

              <div className="p-6 flex flex-col flex-grow">
                <div className="flex items-center gap-3 text-xs text-gray-500 mb-2.5">
                  <span>{new Date(post.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock size={12} /> {post.readTime}
                  </span>
                </div>
                <h3 className="text-xl font-serif font-bold text-milquu-blue mb-2.5 line-clamp-2 group-hover:text-milquu-gold transition-colors">
                  {post.title}
                </h3>
                <p className="text-sm text-gray-600 leading-relaxed line-clamp-3 flex-grow mb-4">
                  {post.excerpt}
                </p>
                <span className="inline-flex items-center gap-1.5 text-sm font-bold text-milquu-blue group-hover:text-milquu-gold transition-colors">
                  Read Guide <ArrowRight size={15} className="group-hover:translate-x-1 transition-transform" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
};

export default BlogPreview;
