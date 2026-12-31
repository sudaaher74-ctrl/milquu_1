import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Clock, ArrowRight, Search, BookOpen } from 'lucide-react';
import SEOHead from '../../components/seo/SEOHead';
import { blogPosts } from '../../data/blog-posts';
import { buildBreadcrumbSchema } from '../../data/schemas';
import { versionedImg } from '../../utils/assetUrl';

const CATEGORIES = [
  { id: 'all', label: 'All Guides' },
  { id: 'milk', label: 'Milk Information' },
  { id: 'by-products', label: 'Ghee, Dahi & Paneer' },
  { id: 'delivery', label: 'Delivery & Subscriptions' },
];

const classifyPost = (post) => {
  const s = `${post.slug} ${post.keywords || ''}`.toLowerCase();
  if (/(ghee|curd|yogurt|why-fresh-dairy|paneer|dahi)/.test(post.slug)) return 'by-products';
  if (/(delivery|subscription)/.test(post.slug)) return 'delivery';
  if (/(milk|cow|buffalo|a2|low-fat|full-cream)/.test(s)) return 'milk';
  return 'milk';
};

const categoryLabel = (id) => CATEGORIES.find((c) => c.id === id)?.label || 'Milk Information';

const BlogIndex = () => {
  const [activeCategory, setActiveCategory] = useState('all');
  const [query, setQuery] = useState('');

  const schema = [
    buildBreadcrumbSchema([
      { name: 'Home', url: '/' },
      { name: 'Dairy Blog', url: '/blog' },
    ]),
  ];

  const filteredPosts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return blogPosts.filter((post) => {
      const cat = classifyPost(post);
      if (activeCategory !== 'all' && cat !== activeCategory) return false;
      if (!q) return true;
      return (
        post.title.toLowerCase().includes(q) ||
        post.excerpt.toLowerCase().includes(q) ||
        (post.keywords || '').toLowerCase().includes(q)
      );
    });
  }, [activeCategory, query]);

  return (
    <div className="bg-gradient-to-br from-milquu-cream to-white min-h-screen pb-16 md:pb-0 relative overflow-hidden">
      {/* Background Orbs */}
      <div className="absolute top-0 left-0 w-full h-full pointer-events-none overflow-hidden z-0">
        <div className="absolute top-40 -left-20 w-[400px] h-[400px] rounded-full blur-[100px] bg-milquu-blue/5 opacity-60"></div>
        <div className="absolute bottom-20 -right-20 w-[500px] h-[500px] rounded-full blur-[120px] bg-milquu-gold/10 opacity-50"></div>
      </div>
      <SEOHead path="/blog" schema={schema} />

      {/* Header */}
      <section className="bg-gradient-to-br from-[#0B2545] via-[#0F2F57] to-[#153D6E] text-white pt-32 pb-20 px-4 text-center relative z-10">
        <div className="max-w-3xl mx-auto">
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-[#9EE267] text-xs font-bold uppercase tracking-widest mb-4">
            <BookOpen size={14} /> MilQuuFresh Knowledge Hub
          </span>
          <h1 className="text-4xl md:text-5xl font-bold font-serif mb-4">The Dairy Knowledge Hub</h1>
          <p className="text-lg md:text-xl font-light text-slate-200 max-w-2xl mx-auto">
            Guides on A2 cow milk, buffalo milk, Bilona desi ghee, fresh dahi, paneer, purity tests, and daily morning delivery in Navi Mumbai.
          </p>
        </div>
      </section>

      {/* Filter & Search Bar */}
      <section className="px-4 -mt-7 relative z-20">
        <div className="max-w-6xl mx-auto bg-white rounded-3xl shadow-[0_8px_30px_rgba(11,37,69,0.08)] border border-gray-100 p-4 sm:p-5 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {CATEGORIES.map((cat) => {
              const active = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={`px-4 py-2 rounded-full text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                    active
                      ? 'bg-milquu-blue text-white shadow-sm'
                      : 'bg-[#F3F7F2] text-milquu-dark hover:bg-[#EDF7E5] hover:text-[#2E5E0E]'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-72">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search milk, ghee, dahi, paneer..."
              aria-label="Search dairy articles"
              className="w-full pl-10 pr-4 py-2.5 rounded-full bg-[#F8FBF6] border border-gray-200 text-sm text-milquu-dark placeholder-gray-400 outline-none focus:bg-white focus:border-milquu-gold focus:ring-2 focus:ring-milquu-gold/20 transition-all"
            />
          </div>
        </div>
      </section>

      {/* Articles Grid */}
      <section className="py-12 px-4 relative z-10">
        <div className="max-w-6xl mx-auto">
          {filteredPosts.length === 0 ? (
            <div className="text-center py-16 bg-white rounded-3xl border border-gray-100">
              <p className="text-gray-600 font-medium mb-3">No articles matched &ldquo;{query}&rdquo;.</p>
              <button
                type="button"
                onClick={() => { setQuery(''); setActiveCategory('all'); }}
                className="px-5 py-2 rounded-full bg-milquu-blue text-white text-sm font-bold cursor-pointer"
              >
                Show All Articles
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {filteredPosts.map((post) => {
                const catId = classifyPost(post);
                return (
                  <Link
                    key={post.id}
                    to={`/blog/${post.slug}`}
                    className="bg-white rounded-[24px] overflow-hidden shadow-[0_8px_30px_rgba(11,37,69,0.05)] hover:shadow-[0_14px_36px_rgba(11,37,69,0.12)] hover:-translate-y-1 transition-all duration-300 border border-gray-100 flex flex-col group"
                  >
                    <div className="h-52 overflow-hidden bg-gradient-to-b from-[#F4F8F1] to-white relative flex items-center justify-center p-5">
                      <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-[#EDF7E5] text-[#2E5E0E] text-[11px] font-bold border border-[#5FA829]/20 z-10">
                        {categoryLabel(catId)}
                      </span>
                      <img
                        src={versionedImg(post.image)}
                        alt={post.title}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-500 drop-shadow-md"
                        onError={(e) => {
                          e.target.src = '/brand-logo.jpg';
                          e.target.className = 'w-1/2 h-1/2 object-contain opacity-20';
                        }}
                      />
                    </div>
                    <div className="p-7 flex flex-col flex-grow">
                      <div className="flex items-center text-xs text-gray-500 mb-3 gap-4">
                        <span>{new Date(post.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                        <span className="flex items-center gap-1"><Clock size={12} /> {post.readTime}</span>
                      </div>
                      <h2 className="text-xl font-serif font-bold text-milquu-blue mb-3 line-clamp-2 group-hover:text-milquu-gold transition-colors">
                        {post.title}
                      </h2>
                      <p className="text-gray-600 text-sm mb-4 line-clamp-3 flex-grow leading-relaxed">{post.excerpt}</p>
                      <div className="flex items-center text-milquu-blue group-hover:text-milquu-gold font-bold text-sm transition-colors">
                        Read Article <ArrowRight size={16} className="ml-1 group-hover:translate-x-1 transition-transform" />
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

export default BlogIndex;
