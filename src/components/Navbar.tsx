import React, { useState, useEffect } from 'react';
import { Menu, X, Globe } from 'lucide-react';
import { SiteConfig } from '../types/fitness';
import { useLanguage } from '../context/LanguageContext';

interface NavbarProps {
  config: SiteConfig;
  onOpenCheckout: (planId?: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ config, onOpenCheckout }) => {
  const { language, toggleLanguage, t, isRTL, logoUrl } = useLanguage();
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 30);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navLinks = [
    { label: t.nav.about, href: '#about-coach' },
    { label: t.nav.howTo, href: '#calorie-calculator' },
    { label: t.nav.memberships, href: '#membership-plans' },
    { label: t.nav.transformations || t.nav.whyUs, href: '#transformations' },
    { label: t.nav.contact, href: '#get-in-touch' },
  ];

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    const target = document.querySelector(href);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-40 transition-all duration-300 ${
        isScrolled
          ? 'bg-[#090909]/95 backdrop-blur-md border-b border-[#222222] py-3 shadow-2xl'
          : 'bg-gradient-to-b from-[#000000]/90 via-[#000000]/60 to-transparent py-4 sm:py-5'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between">
        {/* Brand Logo & Name */}
        <a
          href="#"
          className="flex items-center gap-2.5 sm:gap-3 group select-none"
          title={language === 'ar' ? 'كوتش إنجي' : 'Coach Engy'}
        >
          <img
            src={logoUrl}
            alt="Coach Engy Official Logo"
            className="h-10 sm:h-12 md:h-13 w-auto object-contain filter drop-shadow-[0_0_12px_rgba(190,24,93,0.45)] group-hover:scale-105 transition-transform duration-300"
            referrerPolicy="no-referrer"
          />
          <span className="font-heading font-black text-xl sm:text-2xl md:text-3xl text-white tracking-wider truncate">
            {language === 'ar' ? 'كوتش إنجي' : 'Coach Engy'}
          </span>
        </a>

        {/* Desktop Navigation Links */}
        <nav className="hidden lg:flex items-center gap-7">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={(e) => handleNavClick(e, link.href)}
              className="text-xs sm:text-sm font-bold tracking-wider text-neutral-300 hover:text-white transition-colors uppercase whitespace-nowrap"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Action Zone: Language Switcher Button + Join CTA Button */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          {/* Globe Language Switcher Button (Neutral Color Scheme) */}
          <button
            onClick={toggleLanguage}
            className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-neutral-800/95 hover:bg-neutral-700 active:scale-95 text-neutral-100 border border-neutral-600/80 transition-all duration-200 focus-visible:outline-2 focus-visible:outline-white cursor-pointer shadow-sm group"
            title={t.nav.switchLangTooltip}
            aria-label={t.nav.switchLangTooltip}
          >
            <Globe className="w-4 h-4 text-neutral-200 transition-transform duration-200 group-hover:rotate-12" />
            <span className="text-xs font-heading font-black uppercase tracking-wider text-white">
              {t.nav.currentLangDisplay}
            </span>
          </button>

          {/* Join Today Button (Dark Pink Brand CTA) */}
          <button
            onClick={() => onOpenCheckout()}
            className="hidden sm:inline-flex items-center justify-center bg-[#BE185D] hover:bg-[#9D174D] active:scale-95 text-white font-heading font-extrabold text-sm sm:text-base tracking-wider uppercase px-6 py-2.5 rounded-full transition-all duration-200 shadow-[0_0_18px_rgba(190,24,93,0.45)] hover:shadow-[0_0_26px_rgba(190,24,93,0.7)] hover:-translate-y-0.5 whitespace-nowrap cursor-pointer border border-white/15"
          >
            {t.nav.joinToday}
          </button>

          {/* Mobile Menu Toggle (Neutral Navigation Control) */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-2.5 rounded-full bg-neutral-800/95 hover:bg-neutral-700 active:scale-95 text-neutral-100 border border-neutral-600/80 transition-all duration-200 cursor-pointer shadow-sm"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-[#0e0e0e] border-b border-neutral-800 px-5 pt-4 pb-6 mt-3 space-y-3 animate-in fade-in slide-in-from-top-4 duration-200">
          <div className="flex flex-col space-y-2">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={(e) => handleNavClick(e, link.href)}
                className="text-sm font-bold tracking-wider text-neutral-200 hover:text-white hover:bg-neutral-800/90 px-4 py-2.5 rounded-full transition-colors uppercase"
              >
                {link.label}
              </a>
            ))}
          </div>

          <div className="pt-3 border-t border-neutral-800/80 flex flex-col gap-2.5">
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenCheckout();
              }}
              className="w-full bg-[#BE185D] hover:bg-[#9D174D] active:scale-95 text-white font-heading font-black text-lg py-3 px-6 rounded-full tracking-wider uppercase shadow-[0_0_18px_rgba(190,24,93,0.4)] transition-all duration-200 cursor-pointer"
            >
              {t.nav.joinToday}
            </button>

            {/* Mobile Language Switcher Quick Action (Neutral Color Scheme) */}
            <button
              onClick={() => {
                toggleLanguage();
                setMobileMenuOpen(false);
              }}
              className="w-full flex items-center justify-center gap-2 bg-neutral-800 hover:bg-neutral-700 active:scale-95 text-neutral-100 py-2.5 px-5 rounded-full text-xs font-semibold uppercase tracking-wider transition-all duration-200 cursor-pointer border border-neutral-600/80"
            >
              <Globe className="w-4 h-4 text-neutral-200" />
              <span>{language === 'ar' ? 'تغيير اللغة إلى English' : 'Switch Language to العربية'}</span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
};

