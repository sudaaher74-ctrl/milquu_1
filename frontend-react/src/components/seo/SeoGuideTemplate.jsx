import { Link } from 'react-router-dom';
import SEOHead from '../components/seo/SEOHead';
import { ArrowRight, CheckCircle2, Building2, Sparkles, Clock } from 'lucide-react';

/**
 * Reusable structured editorial & comparison SEO page designed for both Google Search
 * and AI answer engines (ChatGPT, Gemini, Perplexity, Google AI Overviews).
 */
const SeoGuideTemplate = ({
  path,
  badge,
  title,
  subtitle,
  quickAnswer,
  comparisonTable,
  sections = [],
  faqs = [],
  ctaTitle = 'Join the MilQuuFresh Priority Waitlist',
  ctaLink = '/'
}) => {
  return (
    <>
      <SEOHead path={path} />
      <div className="min-h-screen bg-[#F4F3EC] text-[#181818] font-sans pt-28 pb-16 px-6 sm:px-10">
        <article className="max-w-4xl mx-auto space-y-8">
          {/* Header */}
          <header className="space-y-4">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F1CE6A] text-[#181818] text-xs font-bold">
              <Sparkles size={13} />
              {badge}
            </span>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-[#181818] leading-[1.08]">
              {title}
            </h1>
            <p className="text-base sm:text-lg text-stone-600 leading-relaxed">{subtitle}</p>
          </header>

          {/* AI-Ready Direct Answer Box */}
          {quickAnswer && (
            <section className="bg-white rounded-3xl border border-black/5 p-6 sm:p-7 shadow-sm space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1.5">
                <CheckCircle2 size={14} /> Quick Answer &amp; Key Facts
              </div>
              <p className="text-sm sm:text-base text-slate-900 leading-relaxed font-medium">
                {quickAnswer}
              </p>
            </section>
          )}

          {/* Structured Comparison Table */}
          {comparisonTable && (
            <section className="bg-white rounded-3xl border border-black/5 p-6 sm:p-7 shadow-sm overflow-x-auto">
              <h2 className="text-lg font-bold text-[#181818] mb-4">{comparisonTable.heading}</h2>
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-black/10 text-stone-500">
                    {comparisonTable.headers.map((h) => (
                      <th key={h} className="pb-3 pr-4 font-semibold">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5">
                  {comparisonTable.rows.map((row, idx) => (
                    <tr key={idx}>
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className={`py-3 pr-4 ${cIdx === 0 ? 'font-semibold text-[#181818]' : 'text-stone-600'}`}
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {/* Editorial Sections */}
          <div className="space-y-6">
            {sections.map((sec, idx) => (
              <section key={idx} className="bg-white rounded-3xl border border-black/5 p-6 sm:p-7 shadow-sm space-y-3">
                <h2 className="text-xl font-bold text-[#181818]">{sec.heading}</h2>
                <p className="text-sm sm:text-base text-stone-600 leading-relaxed">{sec.body}</p>
                {sec.bullets && (
                  <ul className="space-y-2 pt-1 text-sm text-stone-700">
                    {sec.bullets.map((b, bIdx) => (
                      <li key={bIdx} className="flex items-start gap-2">
                        <CheckCircle2 size={15} className="text-emerald-700 shrink-0 mt-0.5" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>

          {/* FAQ Section */}
          {faqs.length > 0 && (
            <section className="bg-white rounded-3xl border border-black/5 p-6 sm:p-7 shadow-sm space-y-4">
              <h2 className="text-xl font-bold text-[#181818]">Frequently Asked Questions</h2>
              <div className="divide-y divide-black/5">
                {faqs.map((f, idx) => (
                  <div key={idx} className="py-3.5 first:pt-0 last:pb-0">
                    <h3 className="text-sm sm:text-base font-bold text-[#181818]">{f.question}</h3>
                    <p className="text-xs sm:text-sm text-stone-600 mt-1 leading-relaxed">{f.answer}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* CTA Banner */}
          <section className="bg-[#181818] text-white rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-[#F1CE6A] flex items-center gap-1.5">
                <Clock size={13} /> Navi Mumbai &amp; Mumbai &middot; High Demand
              </div>
              <h2 className="text-xl font-bold">{ctaTitle}</h2>
              <p className="text-xs sm:text-sm text-stone-300">
                Fresh batches sell out in 10–15 minutes. Leave your number for priority notification.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                to={ctaLink}
                className="px-5 py-3 rounded-full bg-[#F1CE6A] text-[#181818] text-xs sm:text-sm font-bold hover:bg-[#eab93c] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
              >
                <span>Join Waitlist</span>
                <ArrowRight size={15} />
              </Link>
              <Link
                to="/corporate-milk-delivery-navi-mumbai"
                className="px-5 py-3 rounded-full bg-white/10 text-white text-xs sm:text-sm font-semibold hover:bg-white/20 transition-colors inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Building2 size={14} /> Corporate Supply
              </Link>
            </div>
          </section>
        </article>
      </div>
    </>
  );
};

export default SeoGuideTemplate;
