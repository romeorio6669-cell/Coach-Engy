import React, { useState } from 'react';
import { Lock, User, Eye, EyeOff, X, ShieldAlert } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

interface AdminLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (token: string) => void;
}

export const AdminLoginModal: React.FC<AdminLoginModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { isRTL, logoUrl } = useLanguage();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setIsSubmitting(true);

    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'CoachEngyAdmin',
        },
        body: JSON.stringify({
          username: username.trim(),
          password: password.trim(),
        }),
      });

      const contentType = response.headers.get('content-type') || '';
      const isJson = contentType.includes('application/json');
      const data = isJson ? await response.json().catch(() => ({})) : {};

      if (response.ok && data?.authenticated && typeof data?.token === 'string') {
        setUsername('');
        setPassword('');
        setErrorMessage('');
        onSuccess(data.token);
      } else if (response.status === 429) {
        setErrorMessage(
          isRTL
            ? 'تم تجاوز الحد المسموح لمحاولات الدخول. يرجى المحاولة لاحقاً.'
            : 'Too many login attempts. Please try again later.'
        );
      } else if (response.status === 401 || response.status === 400) {
        setErrorMessage(
          isRTL
            ? 'اسم المستخدم أو كلمة المرور غير صحيحة. يرجى المحاولة مرة أخرى.'
            : 'Incorrect username or password. Please try again.'
        );
      } else {
        setErrorMessage(
          isRTL
            ? 'تعذر الوصول إلى خدمة التحقق من الدخول على الخادم. يرجى إعادة المحاولة.'
            : 'Authentication service is unavailable on this deployment. Please redeploy or try again.'
        );
      }
    } catch {
      setErrorMessage(
        isRTL
          ? 'تعذر الاتصال بالخادم للتحقق من بيانات الدخول.'
          : 'Unable to reach the authentication server. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-md bg-[#111111] border-2 border-[#BE185D]/60 rounded-2xl shadow-[0_0_45px_rgba(190,24,93,0.25)] overflow-hidden"
        dir={isRTL ? 'rtl' : 'ltr'}
      >
        {/* Header decoration */}
        <div className="h-1.5 w-full bg-gradient-to-r from-[#BE185D] via-[#EC4899] to-[#BE185D]" />

        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className={`absolute top-4 ${isRTL ? 'left-4' : 'right-4'} w-9 h-9 bg-[#BE185D] hover:bg-[#9D174D] active:scale-95 text-white rounded-full flex items-center justify-center transition-all duration-200 cursor-pointer shadow-sm`}
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="p-6 sm:p-8">
          {/* Logo & Title */}
          <div className="text-center space-y-3 mb-6">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-neutral-900 border border-[#BE185D]/40 shadow-[0_0_20px_rgba(190,24,93,0.25)] mx-auto p-2">
              <img
                src={logoUrl}
                alt="Coach Engy Logo"
                className="w-full h-full object-contain"
                referrerPolicy="no-referrer"
              />
            </div>

            <div>
              <h3 className="font-heading font-black text-2xl text-white tracking-wide uppercase">
                {isRTL ? 'تسجيل دخول الإدارة' : 'ADMIN LOGIN'}
              </h3>
              <p className="text-xs text-neutral-400 mt-1">
                {isRTL
                  ? 'يرجى إدخال بيانات الدخول للوصول إلى لوحة التحكم والإعدادات'
                  : 'Enter your credentials to access the website management dashboard'}
              </p>
            </div>
          </div>

          {/* Error Message */}
          {errorMessage && (
            <div className="mb-5 p-3.5 rounded-xl bg-red-950/60 border border-red-800/80 flex items-center gap-2.5 text-red-200 text-xs animate-shake">
              <ShieldAlert className="w-4 h-4 text-red-400 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[11px] font-bold text-neutral-300 uppercase tracking-wider mb-1.5">
                {isRTL ? 'اسم المستخدم (Username)' : 'Username'}
              </label>
              <div className="relative">
                <div className={`absolute inset-y-0 ${isRTL ? 'right-0 pr-3.5' : 'left-0 pl-3.5'} flex items-center pointer-events-none text-neutral-500`}>
                  <User className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  required
                  autoFocus
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={isRTL ? 'أدخل اسم المستخدم' : 'Enter username'}
                  className={`w-full bg-neutral-900/90 border border-neutral-700 rounded-lg ${
                    isRTL ? 'pr-10 pl-3.5' : 'pl-10 pr-3.5'
                  } py-3 text-sm text-white placeholder-neutral-600 focus:border-[#EC4899] focus:ring-1 focus:ring-[#EC4899] focus:outline-none transition-all`}
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-neutral-300 uppercase tracking-wider mb-1.5">
                {isRTL ? 'كلمة المرور (Password)' : 'Password'}
              </label>
              <div className="relative">
                <div className={`absolute inset-y-0 ${isRTL ? 'right-0 pr-3.5' : 'left-0 pl-3.5'} flex items-center pointer-events-none text-neutral-500`}>
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className={`w-full bg-neutral-900/90 border border-neutral-700 rounded-lg ${
                    isRTL ? 'pr-10 pl-12' : 'pl-10 pr-12'
                  } py-3 text-sm text-white placeholder-neutral-600 focus:border-[#EC4899] focus:ring-1 focus:ring-[#EC4899] focus:outline-none transition-all`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className={`absolute top-1/2 -translate-y-1/2 ${isRTL ? 'left-2' : 'right-2'} w-7 h-7 rounded-full bg-[#BE185D] hover:bg-[#9D174D] active:scale-95 text-white flex items-center justify-center transition-all cursor-pointer`}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full mt-2 bg-[#BE185D] hover:bg-[#9D174D] active:scale-95 hover:-translate-y-0.5 text-white font-heading font-black text-lg py-3.5 px-8 rounded-full uppercase tracking-wider transition-all duration-200 shadow-[0_0_22px_rgba(190,24,93,0.45)] border border-white/15 disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
            >
              {isSubmitting ? (
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  <span>{isRTL ? 'دخول لوحة التحكم' : 'LOGIN TO DASHBOARD'}</span>
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-neutral-800/80 text-center">
            <p className="text-[11px] text-neutral-500">
              {isRTL
                ? 'لوحة إدارة المحتوى والاشتراكات خاصة بكوتش إنجي فقط'
                : 'CMS & Subscription dashboard restricted to Coach Engy'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
