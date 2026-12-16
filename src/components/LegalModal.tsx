import React from 'react';
import { X, ShieldCheck, FileText, HelpCircle } from 'lucide-react';
import { FooterData } from '../types/fitness';
import { useLanguage } from '../context/LanguageContext';

interface LegalModalProps {
  isOpen: boolean;
  type: 'terms' | 'privacy' | 'support' | null;
  onClose: () => void;
  data: FooterData;
}

export const LegalModal: React.FC<LegalModalProps> = ({ isOpen, type, onClose, data }) => {
  const { t, language } = useLanguage();
  if (!isOpen || !type) return null;

  let title = t.footer.terms;
  let content = data.termsContent;
  let Icon = FileText;

  if (type === 'privacy') {
    title = t.footer.privacy;
    content = data.privacyContent;
    Icon = ShieldCheck;
  } else if (type === 'support') {
    title = t.footer.support;
    content = data.supportContent;
    Icon = HelpCircle;
  }

  if (language === 'ar') {
    if (type === 'terms') {
      content = 'شروط وأحكام التدريب والمتابعة مع كوتش إنجي:\n1. جميع البرامج مصممة خصيصاً لكل متدرب بناءً على بيانات الاستبيان الصحي والبدني.\n2. يتم إرسال خطة التغذية والتمارين فور إتمام التسجيل وتأكيد البيانات.\n3. المتابعة أسبوعية من خلال الواتساب لتقييم التطور وتعديل السعرات والأوزان.\n4. نلتزم بأعلى معايير الخصوصية والأمان لكافة البيانات والصور الشخصية.';
    } else if (type === 'privacy') {
      content = 'سياسة الخصوصية وأمان البيانات:\nنحن في كوتش إنجي نلتزم بحماية خصوصيتك ومعلوماتك الشخصية. لا يتم مشاركة أرقام الهواتف أو الصور أو التفاصيل الصحية مع أي جهة خارجية، وتستخدم فقط لغرض المتابعة الرياضية والغذائية الشخصية.';
    } else if (type === 'support') {
      content = 'خدمة العملاء والدعم الفني:\nلأي استفسار بخصوص الاشتراكات أو تعديل البيانات، يمكنك التواصل المباشر عبر الواتساب على مدار الساعة وسيقوم فريق الدعم أو الكوتش بالرد عليك في أقرب وقت.';
    }
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl bg-[#141414] border-2 border-[#BE185D]/60 rounded-2xl shadow-[0_0_40px_rgba(190,24,93,0.25)] overflow-hidden text-neutral-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-800 bg-[#0e0e0e]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-[#BE185D] text-white flex items-center justify-center font-bold shadow-[0_0_12px_rgba(190,24,93,0.4)]">
              <Icon className="w-4 h-4" />
            </div>
            <h3 className="font-heading font-black text-xl text-white uppercase tracking-wider">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-[#BE185D] hover:bg-[#9D174D] active:scale-95 text-white flex items-center justify-center transition-all duration-200 cursor-pointer"
            aria-label={t.checkout.closeBtn}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 max-h-[70vh] overflow-y-auto whitespace-pre-wrap text-sm text-neutral-300 leading-relaxed font-sans">
          {content}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-[#0e0e0e] border-t border-neutral-800 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="bg-[#BE185D] hover:bg-[#9D174D] active:scale-95 text-white font-heading font-black text-sm px-7 py-2.5 rounded-full uppercase tracking-wider transition-all duration-200 shadow-[0_0_15px_rgba(190,24,93,0.4)] cursor-pointer"
          >
            {t.checkout.closeBtn}
          </button>
        </div>
      </div>
    </div>
  );
};

