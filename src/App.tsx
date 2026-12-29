import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { IAMAssistant } from './components/IAMAssistant';
import Home from './pages/Home';
import ExperiencePage from './pages/Experience';
import SkillsPage from './pages/Skills';
import BlogPage from './pages/Blog';
import ContactPage from './pages/Contact';
import BlogPostDetail from './pages/BlogPostDetail';
import CookiePolicyPage from './pages/CookiePolicy';
import FrenchPage from './pages/French';
import { Linkedin, Mail } from 'lucide-react';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function Footer() {
  return (
    <footer className="py-20 border-t border-slate-900 bg-slate-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row justify-between items-center gap-12">
          <div>
            <div className="flex items-center gap-6 mb-6">
              <span className="font-display font-black text-xl tracking-tighter text-white uppercase italic">Chris Bicknell</span>
              <div className="h-px w-12 bg-slate-900"></div>
              <span className="font-display font-black text-xl tracking-tighter text-white uppercase italic">Identity<span className="text-cyan-500">First</span></span>
            </div>
            <p className="text-slate-600 text-xs uppercase font-black tracking-widest max-w-sm">
              Securing the enterprise frontier through three decades of infrastructure legacy.
            </p>
          </div>
          
          <div className="flex gap-4">
            <a href="https://www.linkedin.com/in/chris-bicknell-69a9a136/" className="p-4 bg-slate-950 border border-slate-900 text-slate-500 hover:text-cyan-500 hover:border-cyan-500 transition-all">
              <Linkedin className="w-5 h-5" />
            </a>
            <a href="mailto:chris@bickrs.com" className="p-4 bg-slate-950 border border-slate-900 text-slate-500 hover:text-cyan-500 hover:border-cyan-500 transition-all">
              <Mail className="w-5 h-5" />
            </a>
          </div>
        </div>
        
        <div className="mt-5 flex flex-col md:flex-row justify-between items-center gap-8 text-[10px] font-mono text-slate-600 uppercase tracking-[0.5em]">
          <div>Protocol // IAM-CONSULTANT-V1</div>
          <div>
            <div className="text-center pb-5">
              <a href="/CookiePolicy" className="text-gray-400 hover:text-white underline">
                Cookie Policy
              </a>
              <p className="text-slate-600 text-[8px] tracking-widest mt-1">
                Click the link to view our cookie policy and manage your consent preferences.
              </p>
            </div>
            <div>© 2026 IDENTITY FIRST. ALL RIGHTS RESERVED.</div>
          </div>
        </div>
      </div>
    </footer>
  );
}

function AppContent() {
  const location = useLocation();
  const isFrench = location.pathname.toLowerCase().startsWith('/french');
  const hideAssistant = isFrench;
  const hideChrome = isFrench;

  return (
    <div className="min-h-screen bg-slate-950 selection:bg-cyan-500/30 font-sans flex flex-col">
      {!hideChrome && <Navbar />}

      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/experience" element={<ExperiencePage />} />
          <Route path="/skills" element={<SkillsPage />} />
          <Route path="/blog" element={<BlogPage />} />
          <Route path="/blog/:slug" element={<BlogPostDetail />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/CookiePolicy" element={<CookiePolicyPage />} />
          <Route path="/French" element={<FrenchPage />} />
        </Routes>
      </main>

      {!hideChrome && <Footer />}
      {!hideAssistant && <IAMAssistant />}
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <AppContent />
    </BrowserRouter>
  );
}

