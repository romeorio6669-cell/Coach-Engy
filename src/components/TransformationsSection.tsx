import React, { useState, useRef, useEffect } from 'react';
import { Trophy, Clock, CheckCircle2, ChevronLeft, ChevronRight, ArrowLeft, ArrowRight } from 'lucide-react';
import { TransformationsData, TransformationItem } from '../types/fitness';
import { useLanguage } from '../context/LanguageContext';

interface TransformationsSectionProps {
  data: TransformationsData;
  onJoinClick: () => void;
}

export const TransformationsSection: React.FC<TransformationsSectionProps> = ({
  data,
  onJoinClick,
}) => {
  const { t, isRTL, language } = useLanguage();
  const [currentIndex, setCurrentIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);

  const rawItems: TransformationItem[] = Array.isArray(data?.items) ? data.items : [];

  const rawSectionTitle = data?.sectionTitle || t.transformations?.sectionTitle || 'قصص ونتائج التحول الحقيقية';
  const rawSubtitle = data?.subtitle || t.transformations?.subtitle || 'شاهد التغييرات المذهلة للأبطال الذين التزموا بخطط وبرامج كوتش إنجي المخصصة';

  const sectionTitle = language === 'ar'
    ? rawSectionTitle.replace(/كوتش\s*(مدبولي|المتبولي)|مدبولي|المتبولي/gi, 'كوتش إنجي')
    : rawSectionTitle.replace(/coach\s*matboly|matboly/gi, 'Coach Engy').replace(/COACH ENGY/g, 'Coach Engy');
  const subtitle = language === 'ar'
    ? rawSubtitle.replace(/كوتش\s*(مدبولي|المتبولي)|مدبولي|المتبولي/gi, 'كوتش إنجي')
    : rawSubtitle.replace(/TO\s+COACH\s+(MATBOLY|ENGY)/gi, 'TO OUR').replace(/coach\s*matboly|matboly/gi, 'Coach Engy').replace(/COACH ENGY/g, 'Coach Engy');
  const badgeText = data?.badge || t.transformations?.badge || 'TRANSFORMATION STORIES • قبل وبعد';

  // Scroll smoothly to a specific card index
  const scrollToIndex = (index: number) => {
    if (rawItems.length === 0) return;
    const targetIndex = (index + rawItems.length) % rawItems.length;
    setCurrentIndex(targetIndex);
    const targetElement = cardRefs.current[targetIndex];
    if (targetElement) {
      targetElement.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  };

  const handleNavigateLeft = () => {
    if (rawItems.length === 0) return;
    const nextIdx = isRTL
      ? (currentIndex + 1) % rawItems.length
      : (currentIndex - 1 + rawItems.length) % rawItems.length;
    scrollToIndex(nextIdx);
  };

  const handleNavigateRight = () => {
    if (rawItems.length === 0) return;
    const nextIdx = isRTL
      ? (currentIndex - 1 + rawItems.length) % rawItems.length
      : (currentIndex + 1) % rawItems.length;
    scrollToIndex(nextIdx);
  };

  // Sync currentIndex via IntersectionObserver when user swipes on mobile
  useEffect(() => {
    const container = containerRef.current;
    if (!container || rawItems.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const idxAttr = entry.target.getAttribute('data-index');
            if (idxAttr !== null) {
              setCurrentIndex(Number(idxAttr));
            }
          }
        });
      },
      {
        root: container,
        threshold: 0.55,
      }
    );

    cardRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [rawItems]);

  return (
    <section
      id="transformations"
      className="relative py-20 sm:py-24 md:py-28 bg-[#090909] overflow-hidden border-t border-neutral-900 select-none"
    >
      {/* Background Ambience / Glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-3/4 max-w-4xl h-72 bg-[#BE185D]/10 blur-[120px] pointer-events-none rounded-full" />
      <div className="absolute bottom-0 right-0 w-80 h-80 bg-[#BE185D]/10 blur-[100px] pointer-events-none rounded-full" />

      {/* Decorative Grid Pattern Overlay */}
      <div 
        className="absolute inset-0 opacity-[0.04] pointer-events-none"
        style={{
          backgroundImage: `radial-gradient(#EC4899 1px, transparent 1px)`,
          backgroundSize: '32px 32px'
        }}
      />

      <div className="relative z-10">
        {/* Section Header */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center mb-8 sm:mb-12">
          <div className="inline-flex items-center gap-2 bg-[#BE185D]/15 border border-[#EC4899]/40 px-3.5 py-1.5 rounded-full mb-4">
            <Trophy className="w-4 h-4 text-[#EC4899]" />
            <span className="font-heading font-black text-xs text-[#F472B6] tracking-widest uppercase">
              {badgeText}
            </span>
          </div>

          <h2 className="font-heading font-black text-3xl sm:text-5xl md:text-6xl text-white tracking-tight uppercase leading-tight">
            {sectionTitle}
          </h2>

          <p className="text-xs sm:text-sm md:text-base text-neutral-400 font-semibold tracking-wider uppercase mt-3 max-w-3xl mx-auto">
            {subtitle}
          </p>

          <div className="w-20 h-1 bg-[#BE185D] mx-auto mt-4 rounded-full" />

          {rawItems.length > 0 && (
            <p className="text-[11px] sm:text-xs text-neutral-500 mt-3 font-medium">
              {t.transformations?.hoverHint || 'استخدم أسهم التنقل (← →) لاستعراض قصص التحول بالتفصيل'}
            </p>
          )}
        </div>

        {/* If no items exist */}
        {rawItems.length === 0 ? (
          <div className="max-w-md mx-auto text-center py-16 px-4 bg-neutral-900/30 border border-dashed border-neutral-800 rounded-xl">
            <Trophy className="w-12 h-12 text-neutral-600 mx-auto mb-3" />
            <p className="text-sm text-neutral-400 font-bold">لا توجد قصص تحول مسجلة حالياً</p>
            <p className="text-xs text-neutral-500 mt-1">يمكن إضافة وتعديل قصص التحول في أي وقت من لوحة التحكم</p>
          </div>
        ) : (
          /* Manual Carousel Slider with Floating Arrow Controls */
          <div className="relative w-full max-w-7xl mx-auto px-2 sm:px-4 md:px-8">
            
            {/* Left Floating Arrow Button (←) */}
            <button
              type="button"
              onClick={handleNavigateLeft}
              aria-label={isRTL ? 'التالي' : 'Previous'}
              className="absolute left-1 sm:left-3 md:left-5 top-1/2 -translate-y-1/2 z-30 w-11 h-11 sm:w-13 sm:h-13 rounded-full bg-[#BE185D] hover:bg-[#9D174D] border border-white/25 text-white flex items-center justify-center transition-all duration-200 shadow-[0_4px_25px_rgba(0,0,0,0.85),0_0_18px_rgba(190,24,93,0.45)] hover:shadow-[0_0_30px_rgba(190,24,93,0.75)] active:scale-95 cursor-pointer group"
            >
              <ArrowLeft className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.5] transition-transform group-hover:-translate-x-0.5" />
            </button>

            {/* Right Floating Arrow Button (→) */}
            <button
              type="button"
              onClick={handleNavigateRight}
              aria-label={isRTL ? 'السابق' : 'Next'}
              className="absolute right-1 sm:right-3 md:right-5 top-1/2 -translate-y-1/2 z-30 w-11 h-11 sm:w-13 sm:h-13 rounded-full bg-[#BE185D] hover:bg-[#9D174D] border border-white/25 text-white flex items-center justify-center transition-all duration-200 shadow-[0_4px_25px_rgba(0,0,0,0.85),0_0_18px_rgba(190,24,93,0.45)] hover:shadow-[0_0_30px_rgba(190,24,93,0.75)] active:scale-95 cursor-pointer group"
            >
              <ArrowRight className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.5] transition-transform group-hover:translate-x-0.5" />
            </button>

            {/* Slider Container with Snap Scroll */}
            <div
              ref={containerRef}
              className="w-full overflow-x-auto scroll-smooth snap-x snap-mandatory flex items-stretch gap-4 sm:gap-6 md:gap-8 px-6 sm:px-14 md:px-16 py-6 scrollbar-none"
              style={{
                scrollbarWidth: 'none',
                msOverflowStyle: 'none',
              }}
            >
              {rawItems.map((item, idx) => {
                const key = item.id || `trans-${idx}`;
                const isSelected = idx === currentIndex;

                // Determine Before & After URLs
                const beforeImg = item.beforeImageUrl || item.imageUrl || 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?q=80&w=800&auto=format&fit=crop';
                const afterImg = item.afterImageUrl || item.imageUrl || 'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?q=80&w=800&auto=format&fit=crop';
                const isSeparateSplit = Boolean(item.beforeImageUrl && item.afterImageUrl);
                const sanitizedDesc = language === 'ar'
                  ? item.description.replace(/كوتش\s*(مدبولي|المتبولي)|مدبولي|المتبولي/gi, 'كوتش إنجي')
                  : item.description.replace(/coach\s*matboly|matboly/gi, 'Coach Engy');

                return (
                  <div
                    key={key}
                    data-index={idx}
                    ref={(el) => {
                      cardRefs.current[idx] = el;
                    }}
                    onClick={() => scrollToIndex(idx)}
                    className={`w-[85vw] sm:w-[410px] md:w-[470px] bg-[#111111] border rounded-xl overflow-hidden shadow-2xl transition-all duration-300 flex flex-col shrink-0 snap-center group/card cursor-pointer ${
                      isSelected
                        ? 'border-[#BE185D] shadow-[0_0_30px_rgba(190,24,93,0.28)] ring-1 ring-[#EC4899]/50 -translate-y-1'
                        : 'border-neutral-800 hover:border-[#BE185D]/50 opacity-90 hover:opacity-100'
                    }`}
                  >
                    {/* 1200 x 675 px (16:9) Before & After Comparison Frame */}
                    <div dir="ltr" className="relative w-full aspect-[16/9] bg-black overflow-hidden select-none">
                      {isSeparateSplit ? (
                        /* Side-by-Side Split: Left BEFORE, Right AFTER */
                        <div className="w-full h-full flex items-stretch relative">
                          {/* Left Half: BEFORE */}
                          <div className="w-1/2 h-full relative overflow-hidden bg-neutral-950 border-r border-neutral-800">
                            <img
                              src={beforeImg}
                              alt={`${item.name} - قبل (BEFORE)`}
                              className="w-full h-full object-cover object-center transition-transform duration-700 group-hover/card:scale-105"
                              referrerPolicy="no-referrer"
                              loading="lazy"
                              onError={(e) => {
                                (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?q=80&w=800&auto=format&fit=crop';
                              }}
                            />
                            {/* Dark gradient for legibility */}
                            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/30 pointer-events-none" />

                            {/* Small Clear BEFORE Label (Left) */}
                            <span className="absolute top-2.5 left-2.5 bg-black/85 backdrop-blur-md border border-neutral-700 text-neutral-300 text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full shadow">
                              BEFORE • قبل
                            </span>
                          </div>

                          {/* Right Half: AFTER */}
                          <div className="w-1/2 h-full relative overflow-hidden bg-neutral-950">
                            <img
                              src={afterImg}
                              alt={`${item.name} - بعد (AFTER)`}
                              className="w-full h-full object-cover object-center transition-transform duration-700 group-hover/card:scale-105"
                              referrerPolicy="no-referrer"
                              loading="lazy"
                              onError={(e) => {
                                (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?q=80&w=800&auto=format&fit=crop';
                              }}
                            />
                            {/* Dark gradient for legibility */}
                            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/30 pointer-events-none" />

                            {/* Small Clear AFTER Label (Right) */}
                            <span className="absolute top-2.5 right-2.5 bg-[#BE185D] text-white text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full shadow font-heading">
                              AFTER • بعد
                            </span>
                          </div>

                          {/* Clean Vertical Center Divider */}
                          <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-[2px] bg-gradient-to-b from-neutral-700 via-[#BE185D] to-neutral-700 z-10 pointer-events-none shadow-[0_0_8px_rgba(190,24,93,0.6)]" />

                          {/* Center VS Badge */}
                          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10 w-6 h-6 rounded-full bg-black/90 border border-[#EC4899]/80 text-[#F472B6] text-[9px] font-black flex items-center justify-center shadow-lg font-heading pointer-events-none">
                            VS
                          </div>
                        </div>
                      ) : (
                        /* Single Composite / Direct 16:9 Image with Split Labels */
                        <div className="w-full h-full relative">
                          <img
                            src={item.imageUrl || beforeImg}
                            alt={item.name}
                            className="w-full h-full object-cover object-center transition-transform duration-700 group-hover/card:scale-105"
                            referrerPolicy="no-referrer"
                            loading="lazy"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?q=80&w=800&auto=format&fit=crop';
                            }}
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-[#111111] via-transparent to-black/30 pointer-events-none" />
                          
                          {/* Top Labels */}
                          <span className="absolute top-2.5 left-2.5 bg-black/85 backdrop-blur-md border border-neutral-700 text-neutral-300 text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full shadow">
                            BEFORE • قبل
                          </span>
                          <span className="absolute top-2.5 right-2.5 bg-[#BE185D] text-white text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full shadow font-heading">
                            AFTER • بعد
                          </span>

                          {/* Clean vertical divider */}
                          <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-[2px] bg-[#BE185D]/85 z-10 pointer-events-none" />
                          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10 w-6 h-6 rounded-full bg-black/90 border border-[#EC4899]/80 text-[#F472B6] text-[9px] font-black flex items-center justify-center shadow-lg font-heading pointer-events-none">
                            VS
                          </div>
                        </div>
                      )}

                      {/* Result / Weight Change Overlay Badge at Bottom of Image */}
                      <div className="absolute bottom-2.5 inset-x-2.5 flex items-center justify-between gap-2 z-10 pointer-events-none">
                        {item.tag ? (
                          <span className="bg-black/85 backdrop-blur-md border border-[#EC4899]/50 text-[#F472B6] text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full shadow-md">
                            {item.tag}
                          </span>
                        ) : <span />}

                        {item.weightChange && (
                          <span className="bg-[#BE185D] text-white font-heading font-black text-[11px] px-2.5 py-0.5 rounded-full shadow-md">
                            {item.weightChange}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Transformation Body / Details */}
                    <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between bg-[#111111]">
                      <div>
                        {/* Name & Duration */}
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <h3 className="font-heading font-black text-base sm:text-lg text-white tracking-wide uppercase group-hover/card:text-[#F472B6] transition-colors truncate">
                            {item.name}
                          </h3>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {item.duration && (
                              <span className="inline-flex items-center gap-1 bg-neutral-900 border border-neutral-700 text-[#F472B6] text-[10px] font-bold px-2 py-0.5 rounded-full">
                                <Clock className="w-3 h-3 text-[#EC4899]" />
                                <span>{item.duration}</span>
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400 bg-emerald-950/60 border border-emerald-800/40 px-2 py-0.5 rounded-full">
                              <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                              <span>{t.transformations?.verified || 'موثق'}</span>
                            </span>
                          </div>
                        </div>

                        {/* Description Text */}
                        <p className="text-xs sm:text-[13px] text-neutral-300 leading-relaxed line-clamp-3 mb-4">
                          {sanitizedDesc}
                        </p>
                      </div>

                      {/* Card Footer / Transformation Guarantee Stamp */}
                      <div className="pt-3 border-t border-neutral-800/80 flex items-center justify-between text-[11px] text-neutral-400">
                        <span className="text-neutral-500 font-semibold uppercase tracking-wider text-[10px]">
                          TRANSFORMATION PROTOCOL
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onJoinClick();
                          }}
                          className="bg-[#BE185D] hover:bg-[#9D174D] active:scale-95 text-white font-bold inline-flex items-center gap-1 text-xs px-3.5 py-1.5 rounded-full transition-all duration-200 cursor-pointer shadow-sm"
                        >
                          <span>{t.hero?.buttonText || 'اشترك الآن'}</span>
                          {isRTL ? <ChevronLeft className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Bottom Slider Navigation Dock: Left Arrow (←), Dots, Counter, Right Arrow (→) */}
            <div className="mt-6 flex items-center justify-center gap-4 sm:gap-6">
              {/* Left Arrow Button (←) */}
              <button
                type="button"
                onClick={handleNavigateLeft}
                aria-label="Previous Transformation"
                className="w-10 h-10 rounded-full bg-[#BE185D] hover:bg-[#9D174D] border border-white/20 text-white flex items-center justify-center transition-all duration-200 active:scale-95 cursor-pointer shadow-[0_0_14px_rgba(190,24,93,0.4)]"
              >
                <ArrowLeft className="w-4 h-4 stroke-[2.5]" />
              </button>

              {/* Dots Pagination */}
              <div className="flex items-center gap-1.5 sm:gap-2">
                {rawItems.map((_, dotIdx) => (
                  <button
                    key={dotIdx}
                    type="button"
                    onClick={() => scrollToIndex(dotIdx)}
                    aria-label={`Go to slide ${dotIdx + 1}`}
                    className={`h-2.5 rounded-full transition-all duration-300 cursor-pointer ${
                      dotIdx === currentIndex
                        ? 'w-7 sm:w-8 bg-[#BE185D] ring-1 ring-white/50 shadow-[0_0_10px_rgba(190,24,93,0.7)]'
                        : 'w-2.5 bg-[#831843]/70 hover:bg-[#BE185D]'
                    }`}
                  />
                ))}
              </div>

              {/* Slide Counter Badge */}
              <div className="px-3 py-1 rounded-full bg-neutral-900 border border-neutral-800 text-[11px] font-mono font-bold text-neutral-400">
                <span className="text-[#EC4899]">{String(currentIndex + 1).padStart(2, '0')}</span>
                <span className="mx-1 text-neutral-600">/</span>
                <span>{String(rawItems.length).padStart(2, '0')}</span>
              </div>

              {/* Right Arrow Button (→) */}
              <button
                type="button"
                onClick={handleNavigateRight}
                aria-label="Next Transformation"
                className="w-10 h-10 rounded-full bg-[#BE185D] hover:bg-[#9D174D] border border-white/20 text-white flex items-center justify-center transition-all duration-200 active:scale-95 cursor-pointer shadow-[0_0_14px_rgba(190,24,93,0.4)]"
              >
                <ArrowRight className="w-4 h-4 stroke-[2.5]" />
              </button>
            </div>
          </div>
        )}

        {/* Bottom Call to Action */}
        <div className="mt-10 sm:mt-14 text-center max-w-2xl mx-auto px-4">
          <button
            type="button"
            onClick={onJoinClick}
            className="inline-flex items-center justify-center gap-3 bg-[#BE185D] hover:bg-[#9D174D] active:scale-95 hover:-translate-y-0.5 text-white font-heading font-black text-sm sm:text-base tracking-wider uppercase px-9 py-4 rounded-full transition-all duration-200 shadow-[0_0_25px_rgba(190,24,93,0.4)] hover:shadow-[0_0_35px_rgba(190,24,93,0.65)] border border-white/15 cursor-pointer"
          >
            <Trophy className="w-5 h-5 text-white" />
            <span>{t.transformations?.ctaBtn || 'ابدأ قصة تحولك الآن مع كوتش إنجي'}</span>
          </button>
        </div>
      </div>
    </section>
  );
};
