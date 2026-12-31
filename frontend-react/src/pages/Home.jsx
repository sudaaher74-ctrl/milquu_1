import HeroCategoryScroll from '../components/home/HeroCategoryScroll';
import About from '../components/home/About';
import Process from '../components/home/Process';
import TrustShowcase from '../components/home/TrustShowcase';
import BlogPreview from '../components/home/BlogPreview';
import LaunchWelcomeModal from '../components/home/LaunchWelcomeModal';
import SEOHead from '../components/seo/SEOHead';
import { isCrawler } from '../utils/seo';

const Home = () => {
  const crawler = isCrawler();

  return (
    <>
      <SEOHead path="/" />
      <LaunchWelcomeModal />
      <div className={crawler ? 'block' : 'block'}>
        <HeroCategoryScroll />
        <TrustShowcase />
        <About />
        <Process />
        <BlogPreview />
      </div>
    </>
  );
};

export default Home;
