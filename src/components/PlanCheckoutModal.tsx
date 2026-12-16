import React, { useState, useEffect, useRef } from 'react';
import { X, MessageCircle, ChevronDown, CheckCircle2, ExternalLink, Award } from 'lucide-react';
import { SiteConfig } from '../types/fitness';
import { COUNTRIES, DEFAULT_COUNTRY, CountryItem } from '../data/countries';
import { CustomerRegistration } from '../types/customer';
import { useLanguage } from '../context/LanguageContext';
import { getPlanCalculatedDurations } from '../lib/planPricing';

interface PlanCheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedPlanId?: string;
  config: SiteConfig;
  onSaveCustomer: (customerData: Omit<CustomerRegistration, 'id' | 'createdAt' | 'createdAtTimestamp' | 'status'>) => Promise<{ success: boolean; id?: string; error?: string }>;
}

const OFFICIAL_WA_PHONE = '201028816945';

export const PlanCheckoutModal: React.FC<PlanCheckoutModalProps> = ({
  isOpen,
  onClose,
  selectedPlanId,
  config,
  onSaveCustomer,
}) => {
  const { t, isRTL, language, logoUrl } = useLanguage();
  const plans = config.plans.plans;
  const [activePlanId, setActivePlanId] = useState<string>(selectedPlanId || plans[1]?.id || plans[0]?.id);
  const [selectedDurationIndex, setSelectedDurationIndex] = useState(0);

  const [name, setName] = useState('');
  const [selectedCountry, setSelectedCountry] = useState<CountryItem>(DEFAULT_COUNTRY);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [experience, setExperience] = useState('Intermediate (1-3 years)');
  const [fitnessGoal, setFitnessGoal] = useState('Muscle Building & Hypertrophy');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);
  const [submittedWaUrl, setSubmittedWaUrl] = useState(`https://wa.me/${OFFICIAL_WA_PHONE}`);
  const [isCountryDropdownOpen, setIsCountryDropdownOpen] = useState(false);
  const [searchCountry, setSearchCountry] = useState('');
  const waAnchorRef = useRef<HTMLAnchorElement | null>(null);

  useEffect(() => {
    if (selectedPlanId) {
      setActivePlanId(selectedPlanId);
    }
  }, [selectedPlanId]);

  useEffect(() => {
    if (isOpen) {
      setSubmittedSuccess(false);
    }
  }, [isOpen]);

  const currentPlanIndex = plans.findIndex((p) => p.id === activePlanId);
  const currentPlan = plans[currentPlanIndex >= 0 ? currentPlanIndex : 0] || plans[0];
  const realPlan = {
    name: currentPlan?.name || 'Selected Plan',
    duration: currentPlan?.duration || '',
    badgeText: currentPlan?.badgeText || '',
    periodText: currentPlan?.periodText || '',
    imageUrl: currentPlan?.imageUrl || currentPlan?.image || '',
  };

  const calculatedDurations = currentPlan ? getPlanCalculatedDurations(currentPlan, isRTL) : [];

  // Reset duration index when switching plan
  useEffect(() => {
    if (calculatedDurations.length > 0) {
      const defaultIdx = calculatedDurations.findIndex((d) => d.isDefault);
      setSelectedDurationIndex(defaultIdx >= 0 ? defaultIdx : Math.min(2, calculatedDurations.length - 1));
    }
  }, [activePlanId]);

  if (!isOpen || !currentPlan) return null;

  const activeDuration = calculatedDurations[selectedDurationIndex] || calculatedDurations[0];

  const filteredCountries = COUNTRIES.filter(
    (c) =>
      c.name.toLowerCase().includes(searchCountry.toLowerCase()) ||
      c.nameAr.includes(searchCountry) ||
      c.dialCode.includes(searchCountry)
  );

  const formatCleanInternationalNumber = () => {
    const cleanPhone = phoneNumber.replace(/[^0-9]/g, '').replace(/^0+/, '');
    return `${selectedCountry.dialCode}${cleanPhone}`;
  };

  const handleProceed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phoneNumber.trim()) return;

    setIsSubmitting(true);

    const trimmedName = name.trim();
    const fullPhone = formatCleanInternationalNumber();
    const durationLabel = activeDuration?.displayLabel || currentPlan.duration;
    const priceDisplay = activeDuration?.formattedSellingPrice || currentPlan.price;
    const discountInfo = activeDuration?.hasDiscount ? ` (${activeDuration.discountBadge})` : '';

    // 1. Prepare Coach Engy's WhatsApp link (+201028816945) with customer name & selected package
    const rawConfiguredPhone = (config.contact.whatsappNumber || '').replace(/[^0-9]/g, '');
    const coachPhone =
      rawConfiguredPhone && rawConfiguredPhone !== '201000000000'
        ? rawConfiguredPhone
        : OFFICIAL_WA_PHONE;

    const waMessage = encodeURIComponent(
      `Hello Coach Engy!\nI would like to subscribe to [${realPlan.name} - ${durationLabel}] (${priceDisplay}${discountInfo}).\n\nRegistration Details:\n- Name: ${trimmedName}\n- Package: ${realPlan.name} (${durationLabel})\n- Phone: ${fullPhone}\n- Country: ${selectedCountry.flag} ${language === 'ar' ? selectedCountry.nameAr : selectedCountry.name}\n- Experience: ${experience}\n- Goal: ${fitnessGoal}\n\nReady to start!`
    );
    const waUrl = `https://wa.me/${coachPhone}?text=${waMessage}`;
    setSubmittedWaUrl(waUrl);

    // 2. Save customer to persistent Firestore Database
    await onSaveCustomer({
      name: trimmedName,
      countryCode: selectedCountry.code,
      countryDialCode: selectedCountry.dialCode,
      countryName: selectedCountry.name,
      rawPhoneNumber: phoneNumber.trim(),
      fullInternationalPhone: fullPhone,
      email: email.trim() ? email.trim() : '',
      selectedPlanId: currentPlan.id,
      selectedPlanName: currentPlan.name,
      selectedPlanDuration: durationLabel,
      selectedPlanPrice: `${priceDisplay}${discountInfo}`,
      trainingExperience: experience,
      fitnessGoal,
      notes: '',
    });

    setIsSubmitting(false);
    setSubmittedSuccess(true);

    // 3. Trigger WhatsApp redirect reliably via anchor click
    if (waAnchorRef.current) {
      waAnchorRef.current.href = waUrl;
      waAnchorRef.current.click();
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200">
      {/* Hidden anchor for direct WhatsApp redirect */}
      <a
        ref={waAnchorRef}
        href={submittedWaUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="hidden"
        aria-hidden="true"
      />

      <div className="relative w-full max-w-2xl bg-[#121212] border-2 border-[#BE185D] rounded-2xl shadow-[0_0_45px_rgba(190,24,93,0.3)] overflow-hidden text-neutral-200 my-4">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-800 bg-[#0c0c0c]">
          <div className="flex items-center gap-3">
            <img
              src={logoUrl}
              alt="Coach Engy Logo"
              className="w-9 h-9 object-contain shrink-0"
              referrerPolicy="no-referrer"
            />
            <div>
              <h3 className="font-heading font-black text-lg text-white uppercase tracking-wider">
                {t.checkout.modalTitle || t.checkout.title || (isRTL ? 'الانضمام لبرنامج التدريب' : 'JOIN COACHING PROGRAM')}
              </h3>
              <p className="text-xs text-neutral-400">
                {t.checkout.modalSubtitle || t.checkout.subtitle || (isRTL ? 'إشراف ومتابعة مباشرة مع كوتش إنجي' : 'Direct Mentorship with Coach Engy')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-[#BE185D] hover:bg-[#9D174D] active:scale-95 text-white flex items-center justify-center transition-all duration-200 cursor-pointer shadow-sm"
            aria-label={t.checkout.closeBtn}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {submittedSuccess ? (
            <div className="text-center py-8 space-y-4">
              <div className="w-16 h-16 bg-[#BE185D] text-white rounded-full flex items-center justify-center mx-auto shadow-[0_0_25px_rgba(190,24,93,0.55)] border border-white/20">
                <CheckCircle2 className="w-10 h-10 stroke-[2.5]" />
              </div>
              <h4 className="font-heading font-black text-2xl text-white uppercase">
                {t.checkout.submittedTitle}
              </h4>
              <p className="text-sm text-neutral-300 max-w-md mx-auto">
                {t.checkout.submittedDesc}{' '}
                <strong className="text-[#F472B6]">{name}</strong>! [{realPlan.name} - {activeDuration?.displayLabel}]
              </p>
              <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-3">
                <a
                  href={submittedWaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 bg-[#BE185D] hover:bg-[#9D174D] active:scale-95 text-white font-heading font-black text-sm px-7 py-3.5 rounded-full uppercase tracking-wider shadow-[0_0_20px_rgba(190,24,93,0.45)] border border-white/15 transition-all duration-200"
                >
                  <MessageCircle className="w-4 h-4 fill-current" />
                  <span>{isRTL ? 'تأكيد عبر واتساب الآن' : 'Continue to WhatsApp'}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <button
                  type="button"
                  onClick={onClose}
                  className="bg-[#831843] hover:bg-[#BE185D] active:scale-95 text-white font-heading font-black text-sm px-7 py-3.5 rounded-full uppercase tracking-wider transition-all duration-200 cursor-pointer"
                >
                  {t.checkout.closeBtn}
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Package Selector (Tabs) */}
              <div>
                <label className="block text-xs font-bold text-[#F472B6] uppercase tracking-wider mb-2">
                  {isRTL ? 'اختر الباقة:' : 'Select Package:'}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {plans.map((p) => {
                    const isSelected = p.id === activePlanId;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setActivePlanId(p.id)}
                        className={`px-3 py-2.5 rounded-full text-center transition-all duration-200 active:scale-95 cursor-pointer text-white ${
                          isSelected
                            ? 'bg-[#BE185D] ring-2 ring-white shadow-[0_0_16px_rgba(190,24,93,0.5)] font-bold'
                            : 'bg-[#831843]/70 hover:bg-[#BE185D] border border-[#EC4899]/30'
                        }`}
                      >
                        <p className="font-heading font-black text-xs sm:text-sm uppercase truncate">
                          {p.name}
                        </p>
                        <p className={`text-xs font-extrabold ${isSelected ? 'text-white' : 'text-[#F472B6]'}`}>
                          {p.price}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Duration Selector for the Active Plan */}
              {calculatedDurations.length > 1 && (
                <div>
                  <label className="block text-xs font-bold text-neutral-300 uppercase tracking-wider mb-2">
                    {isRTL ? 'اختر مدة الاشتراك للباقة:' : 'Select Duration:'}
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {calculatedDurations.map((dur, dIdx) => {
                      const isSelectedDur = selectedDurationIndex === dIdx;
                      return (
                        <button
                          key={dur.id || dIdx}
                          type="button"
                          onClick={() => setSelectedDurationIndex(dIdx)}
                          className={`px-4 py-2 rounded-full text-xs font-bold transition-all duration-200 active:scale-95 cursor-pointer flex items-center gap-1.5 text-white ${
                            isSelectedDur
                              ? 'bg-[#BE185D] ring-2 ring-white font-extrabold shadow-[0_0_14px_rgba(190,24,93,0.5)]'
                              : 'bg-[#831843]/70 hover:bg-[#BE185D] border border-[#EC4899]/30'
                          }`}
                        >
                          <span>{dur.displayLabel}</span>
                          {dur.hasDiscount && (
                            <span
                              className={`text-[10px] font-black px-1.5 rounded-full ${
                                isSelectedDur
                                  ? 'bg-white text-[#BE185D]'
                                  : 'bg-white/20 text-white'
                              }`}
                            >
                              {isRTL ? dur.discountBadgeAr : dur.discountBadge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Active Plan & Duration Presentation */}
              <div className="bg-black/90 border border-[#BE185D]/40 p-4 rounded-xl">
                <div className="flex items-center justify-between gap-3 border-b border-neutral-800/80 pb-3">
                  <div className="flex items-center gap-3">
                    {realPlan.imageUrl && (
                      <img
                        src={realPlan.imageUrl}
                        alt={realPlan.name}
                        className="w-12 h-12 rounded-lg object-cover border border-neutral-700 shrink-0"
                        referrerPolicy="no-referrer"
                      />
                    )}
                    <div>
                      <span className="text-[10px] font-bold text-[#F472B6] uppercase tracking-wider block">
                        {realPlan.name}
                      </span>
                      <h4 className="font-heading font-black text-xl sm:text-2xl text-white uppercase">
                        {activeDuration?.displayLabel || realPlan.duration}
                      </h4>
                    </div>
                  </div>
                  {realPlan.badgeText && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#BE185D] text-white text-[10px] font-black uppercase">
                      <Award className="w-3 h-3" />
                      {realPlan.badgeText}
                    </span>
                  )}
                </div>

                <div className="pt-3 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2">
                  <div>
                    {activeDuration?.hasDiscount && (
                      <span className="text-sm sm:text-base text-neutral-400 font-bold line-through">
                        {activeDuration.strikethroughDisplay}
                      </span>
                    )}
                    <div className="flex items-baseline gap-2.5">
                      <span className="font-heading font-black text-3xl sm:text-4xl text-[#EC4899]">
                        {activeDuration?.formattedSellingPrice || currentPlan.price}
                      </span>
                      {activeDuration?.hasDiscount && (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-black bg-[#BE185D] text-white shadow-sm uppercase">
                          {isRTL ? activeDuration.discountBadgeAr : activeDuration.discountBadge}
                        </span>
                      )}
                    </div>
                  </div>

                  {activeDuration?.hasDiscount && (
                    <p className="text-xs font-bold text-neutral-400">
                      {isRTL
                        ? `وفر ${activeDuration.formattedDiscountAmount}`
                        : `Save ${activeDuration.formattedDiscountAmount}`}
                    </p>
                  )}
                </div>
              </div>

              {/* User Information Form */}
              <form onSubmit={handleProceed} className="space-y-4">
                {/* Full Name */}
                <div>
                  <label className="block text-[11px] font-bold text-neutral-300 uppercase tracking-wider mb-1">
                    {t.checkout.fullNameLabel}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={t.checkout.fullNamePlaceholder}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-black border border-neutral-700 rounded-lg px-3.5 py-2.5 text-sm text-white focus:border-[#EC4899] focus:outline-none"
                  />
                </div>

                {/* Country Code & Phone Field */}
                <div>
                  <label className="block text-[11px] font-bold text-neutral-300 uppercase tracking-wider mb-1">
                    {t.checkout.countryPhoneLabel}
                  </label>
                  <div className="flex items-stretch gap-2">
                    {/* Country Selector with Flag */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setIsCountryDropdownOpen(!isCountryDropdownOpen)}
                        className="h-full bg-[#BE185D] hover:bg-[#9D174D] active:scale-95 border border-white/20 px-4 py-2 rounded-full flex items-center gap-1.5 text-sm text-white font-medium cursor-pointer min-w-[115px] justify-between transition-all duration-200"
                      >
                        <span className="text-lg leading-none">{selectedCountry.flag}</span>
                        <span className="font-bold text-xs">{selectedCountry.dialCode}</span>
                        <ChevronDown className="w-3.5 h-3.5 text-white" />
                      </button>

                      {/* Country Dropdown Popover */}
                      {isCountryDropdownOpen && (
                        <div className={`absolute top-full ${isRTL ? 'right-0' : 'left-0'} mt-1.5 w-72 bg-[#161616] border border-[#BE185D]/50 rounded-xl shadow-2xl z-50 max-h-60 overflow-y-auto`}>
                          <div className="p-2 border-b border-neutral-800 sticky top-0 bg-[#161616]">
                            <input
                              type="text"
                              placeholder={t.checkout.searchCountry}
                              value={searchCountry}
                              onChange={(e) => setSearchCountry(e.target.value)}
                              className="w-full bg-black border border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:border-[#EC4899] focus:outline-none"
                              autoFocus
                            />
                          </div>
                          <div className="p-1.5 space-y-1">
                            {filteredCountries.map((country) => (
                              <button
                                key={country.code}
                                type="button"
                                onClick={() => {
                                  setSelectedCountry(country);
                                  setIsCountryDropdownOpen(false);
                                  setSearchCountry('');
                                }}
                                className={`w-full px-3 py-1.5 rounded-full text-left flex items-center justify-between text-xs transition-colors cursor-pointer text-white ${
                                  selectedCountry.code === country.code
                                    ? 'bg-[#BE185D] ring-1 ring-white font-bold'
                                    : 'bg-[#831843]/40 hover:bg-[#BE185D]'
                                }`}
                              >
                                <span className="flex items-center gap-2">
                                  <span className="text-base">{country.flag}</span>
                                  <span>{language === 'ar' ? country.nameAr : country.name}</span>
                                </span>
                                <span className="font-mono text-white/80 font-bold">{country.dialCode}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Phone Number Input */}
                    <div className="flex-1 relative">
                      <input
                        type="tel"
                        required
                        placeholder="102 881 6945"
                        value={phoneNumber}
                        onChange={(e) => setPhoneNumber(e.target.value)}
                        className="w-full bg-black border border-neutral-700 rounded-lg px-3.5 py-2.5 text-sm text-white focus:border-[#EC4899] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Email (Optional) */}
                <div>
                  <label className="block text-[11px] font-bold text-neutral-300 uppercase tracking-wider mb-1">
                    {t.checkout.emailLabel}
                  </label>
                  <input
                    type="email"
                    placeholder="name@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-black border border-neutral-700 rounded-lg px-3.5 py-2.5 text-sm text-white focus:border-[#EC4899] focus:outline-none"
                  />
                </div>

                {/* Fitness Goal */}
                <div>
                  <label className="block text-[11px] font-bold text-neutral-300 uppercase tracking-wider mb-1">
                    {t.checkout.fitnessGoalLabel || t.checkout.goalLabel || (isRTL ? 'الهدف الرياضي الأساسي' : 'Primary Fitness Goal')}
                  </label>
                  <select
                    value={fitnessGoal}
                    onChange={(e) => setFitnessGoal(e.target.value)}
                    className="w-full bg-black border border-neutral-700 rounded-lg px-3.5 py-2.5 text-sm text-white focus:border-[#EC4899] focus:outline-none"
                  >
                    <option value="Fat Loss & Shredding">
                      {t.checkout.goals?.fatLoss || t.checkout.goalFatLoss || (isRTL ? 'حرق الدهون ونحت القوام' : 'Fat Loss & Shredding')}
                    </option>
                    <option value="Muscle Building & Hypertrophy">
                      {t.checkout.goals?.muscle || t.checkout.goalMuscleBuilding || (isRTL ? 'بناء وزيادة الكتلة العضلية' : 'Muscle Building & Hypertrophy')}
                    </option>
                    <option value="Strength & Athletic Conditioning">
                      {t.checkout.goals?.strength || t.checkout.goalStrength || (isRTL ? 'زيادة القوة والأداء الرياضي' : 'Strength & Athletic Performance')}
                    </option>
                    <option value="Complete Body Recomposition">
                      {t.checkout.goals?.recomp || t.checkout.goalBodyRecomposition || (isRTL ? 'إعادة تشكيل الجسم (خسارة دهون وبناء عضل معاً)' : 'Complete Body Recomposition')}
                    </option>
                  </select>
                </div>

                {/* Training Experience */}
                <div>
                  <label className="block text-[11px] font-bold text-neutral-300 uppercase tracking-wider mb-1">
                    {t.checkout.experienceLabel || (isRTL ? 'الخبرة التدريبية السابقة' : 'Training Experience')}
                  </label>
                  <select
                    value={experience}
                    onChange={(e) => setExperience(e.target.value)}
                    className="w-full bg-black border border-neutral-700 rounded-lg px-3.5 py-2.5 text-sm text-white focus:border-[#EC4899] focus:outline-none"
                  >
                    <option value="Beginner (< 1 year)">
                      {t.checkout.exp?.beginner || t.checkout.expBeginner || (isRTL ? 'مبتدئ (أقل من سنة)' : 'Beginner (< 1 year)')}
                    </option>
                    <option value="Intermediate (1-3 years)">
                      {t.checkout.exp?.intermediate || t.checkout.expIntermediate || (isRTL ? 'متوسط (1 إلى 3 سنوات)' : 'Intermediate (1-3 years)')}
                    </option>
                    <option value="Advanced (3+ years)">
                      {t.checkout.exp?.advanced || t.checkout.expAdvanced || (isRTL ? 'متقدم (أكثر من 3 سنوات)' : 'Advanced (3+ years)')}
                    </option>
                  </select>
                </div>

                {/* Submit / WhatsApp CTA Button */}
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-4 px-8 bg-[#BE185D] hover:bg-[#9D174D] active:scale-95 hover:-translate-y-0.5 text-white font-heading font-black text-base sm:text-lg rounded-full tracking-wider uppercase flex items-center justify-center gap-2 transition-all duration-200 cursor-pointer shadow-[0_0_24px_rgba(190,24,93,0.5)] hover:shadow-[0_0_32px_rgba(190,24,93,0.7)] border border-white/15 disabled:opacity-50"
                >
                  <MessageCircle className="w-5 h-5 fill-current" />
                  <span>
                    {isSubmitting
                      ? (t.checkout.savingOrder || t.checkout.submittingBtn || (isRTL ? 'جاري حفظ بياناتك...' : 'SAVING REGISTRATION...'))
                      : `${t.checkout.proceedBtn || t.checkout.confirmBtn || (isRTL ? 'تأكيد التسجيل والمتابعة عبر واتساب' : 'CONFIRM & START ON WHATSAPP')} (${activeDuration?.formattedSellingPrice || currentPlan.price})`}
                  </span>
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
