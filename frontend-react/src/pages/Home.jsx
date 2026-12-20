import Hero from '../components/home/Hero';
import About from '../components/home/About';
import Products from '../components/home/Products';
import Process from '../components/home/Process';
import TrustShowcase from '../components/home/TrustShowcase';
import SEOHead from '../components/seo/SEOHead';
import { isCrawler } from '../utils/seo';
import MobileHome from '../components/home/MobileHome';

const Home = () => {
  const crawler = isCrawler();

  return (
    <>
      <SEOHead path="/" />
      {/* Crawlers get the full marketing page at every viewport (the phone layout
          hides it and, in the browser, redirects to the logged-in app). */}
      {!crawler && <MobileHome />}
      <div className={crawler ? 'block' : 'hidden md:block'}>
        <Hero />
        <Products />
        <TrustShowcase />
        <About />
        <Process />
      </div>
    </>
  );
};

export default Home;
