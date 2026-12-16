import React from 'react';
import { ChevronDown, ShieldCheck, Award } from 'lucide-react';
import { HeroData } from '../types/fitness';
import { useLanguage } from '../context/LanguageContext';

interface HeroSectionProps {
  data: HeroData;
  onJoinClick: () => void;
}

const DEFAULT_HERO_VIDEO_URL =
  'https://www.image2url.com/r2/default/videos/1797437325073-df121024-3877-4a3f-b08c-b770cc2baa2e.mov';

export const HeroSection: React.FC<HeroSectionProps> = ({ data, onJoinClick }) => {
  const { t, isRTL, language } = useLanguage();

  const scrollToNext = () => {
    const target = document.querySelector('#about-coach') || document.querySelector('#membership-plans');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const rawBadge = (data.badge || '').trim();
  const strippedBadge = rawBadge.replace(/elite\s+online\s*(&|and)?\s*in-person\s+coaching/gi, '').trim();
  const heroBadgeText = strippedBadge || (language === 'ar' ? t.hero.badge : '');

  const rawMainTitle = (data.mainTitle || '')
    .replace(/coach\s*engy/gi, '')
    .replace(/coach\s*matboly|matboly/gi, '')
    .trim();
  const heroCoachName = language === 'ar'
    ? (rawMainTitle ? rawMainTitle.replace(/كوتش\s*(مدبولي|المتبولي)|مدبولي|المتبولي/gi, 'كوتش إنجي') : t.hero.mainTitle)
    : rawMainTitle;

  const currentOverlayDarkness = data.overlayDarkness ?? 40;
  const mediaSrc = data.mediaUrl || DEFAULT_HERO_VIDEO_URL;
  const isVideo = data.mediaType !== 'image' || mediaSrc === DEFAULT_HERO_VIDEO_URL;

  return (
    <section className="relative min-h-[92vh] sm:min-h-screen w-full flex items-center justify-center overflow-hidden bg-black pt-20 pb-16">
      {/* Background Video / Media with Subtle Dark Contrast Overlay */}
      <div className="absolute inset-0 z-0">
        {isVideo ? (
          <video
            autoPlay
            muted
            loop
            playsInline
            controls={false}
            preload="auto"
            disablePictureInPicture
            className="w-full h-full object-cover object-center pointer-events-none"
            src={mediaSrc}
          />
        ) : (
          <img
            src={mediaSrc}
            alt="Coach Engy Fitness"
            className="w-full h-full object-cover object-center sm:object-top transform scale-105 transition-transform duration-1000 ease-out"
            referrerPolicy="no-referrer"
          />
        )}

        {/* Base Subtle Contrast Overlay to keep text & buttons readable */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/65 via-black/45 to-[#0b0b0b]/95 pointer-events-none" />

        {/* Dynamic Dark Overlay Controlled via Admin */}
        <div
          className="absolute inset-0 bg-black transition-opacity duration-200 pointer-events-none"
          style={{ opacity: currentOverlayDarkness / 100 }}
        />

        {/* Subtle Dark Pink Atmospheric Vignette */}
        <div className="absolute inset-0 bg-radial from-[#BE185D]/15 via-transparent to-black/75 pointer-events-none" />

        {/* Subtle dynamic grid pattern */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff05_1px,transparent_1px),linear-gradient(to_bottom,#ffffff05_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)] pointer-events-none" />
      </div>

      {/* Main Content Box */}
      <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center flex flex-col items-center justify-center">
        {/* Badge (hidden when empty) */}
        {heroBadgeText && (
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-black/75 backdrop-blur-md border border-[#EC4899]/50 text-white text-xs sm:text-sm font-bold tracking-widest uppercase mb-6 sm:mb-8 shadow-[0_0_20px_rgba(190,24,93,0.3)] animate-in fade-in duration-700">
            <span className="w-2 h-2 rounded-full bg-[#EC4899] animate-ping" />
            <span>{heroBadgeText}</span>
          </div>
        )}

        {/* Coach Name Subheading (hidden when empty) */}
        {heroCoachName && (
          <p className="font-heading font-bold text-xl sm:text-2xl md:text-3xl text-white/90 tracking-widest mb-2 drop-shadow-md">
            {heroCoachName}
          </p>
        )}

        {/* Core Main Highlight Text */}
        <h1 className="font-heading font-black text-5xl sm:text-7xl md:text-8xl lg:text-9xl text-white tracking-tight uppercase leading-[0.9] sm:leading-[0.88] my-3 select-none drop-shadow-2xl">
          <span className="text-[#EC4899] drop-shadow-[0_0_30px_rgba(190,24,93,0.65)]">
            {data.highlightText || t.hero.highlightText}
          </span>
        </h1>

        {/* Subtitle / Ethos Statement */}
        <p className="max-w-2xl mx-auto text-xs sm:text-sm md:text-base font-semibold text-neutral-100 tracking-wider uppercase mt-4 mb-8 sm:mb-10 px-2 leading-relaxed drop-shadow-md">
          {data.subheadline || t.hero.subheadline}
        </p>

        {/* Large Prominent Dark Pink Oval Pill CTA Button */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 w-full max-w-md sm:max-w-none">
          <button
            onClick={onJoinClick}
            className="w-full sm:w-auto min-w-[240px] sm:min-w-[280px] bg-[#BE185D] hover:bg-[#9D174D] active:scale-95 hover:-translate-y-0.5 text-white font-heading font-black text-2xl sm:text-3xl py-4 sm:py-5 px-10 sm:px-14 rounded-full uppercase tracking-widest transition-all duration-200 shadow-[0_0_28px_rgba(190,24,93,0.6)] hover:shadow-[0_0_44px_rgba(190,24,93,0.85)] border border-white/20 cursor-pointer group flex items-center justify-center gap-3"
          >
            <span>{data.buttonText || t.hero.buttonText}</span>
            <span className={`text-xl sm:text-2xl transform transition-transform duration-200 ${isRTL ? 'group-hover:-translate-x-1.5' : 'group-hover:translate-x-1.5'}`}>
              {isRTL ? '←' : '→'}
            </span>
          </button>
        </div>

        {/* Trust Badges */}
        <div className="mt-10 sm:mt-14 flex items-center justify-center gap-6 sm:gap-10 text-neutral-200 text-xs sm:text-sm font-medium tracking-wide drop-shadow">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-[#F472B6]" />
            <span className="uppercase tracking-wider font-semibold">{t.hero.tailoredBadge}</span>
          </div>
          <div className="hidden sm:inline-block w-1.5 h-1.5 rounded-full bg-[#EC4899]/60" />
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#F472B6]" />
            <span className="uppercase tracking-wider font-semibold">{t.hero.guaranteedBadge}</span>
          </div>
        </div>
      </div>

      {/* Subtle Scroll Down Indicator */}
      <button
        onClick={scrollToNext}
        className="absolute bottom-4 sm:bottom-6 left-1/2 -translate-x-1/2 z-10 w-11 h-11 rounded-full bg-[#BE185D] hover:bg-[#9D174D] active:scale-95 text-white border border-white/20 shadow-[0_0_18px_rgba(190,24,93,0.5)] transition-all duration-200 flex items-center justify-center cursor-pointer animate-bounce"
        aria-label="Scroll to next section"
      >
        <ChevronDown className="w-5 h-5" />
      </button>
    </section>
  );
};
