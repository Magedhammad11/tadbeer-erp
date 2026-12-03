import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Mail, Lock, Eye, EyeOff, Store, ChartColumn, ShieldCheck, Languages, Sun, Moon, CircleExclamationPoint } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { usePreferences } from '@/contexts/PreferencesContext';
import { Button, FormField, Input } from '@/components/ui';
import { Logo, LogoMark } from '@/components/layout/Logo';
import { getErrorMessage } from '@/lib/errors';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { localizedName } from '@/lib/utils';

/** Demo accounts from src/mocks/data/users.json (mock API only). */
const DEMO_ACCOUNTS = [
  { role: 'admin', email: 'admin@tadbeer.test', password: 'admin123' },
  { role: 'manager', email: 'manager@tadbeer.test', password: 'manager123' },
  { role: 'accountant', email: 'accountant@tadbeer.test', password: 'account123' },
  { role: 'cashier', email: 'cashier@tadbeer.test', password: 'cashier123' },
  { role: 'storekeeper', email: 'store@tadbeer.test', password: 'store123' },
  { role: 'hr', email: 'hr@tadbeer.test', password: 'hr123' },
];

export default function LoginPage() {
  const { t, i18n } = useTranslation('auth');
  useDocumentTitle(t('login.title'));
  const { login } = useAuth();
  const { toggleLanguage, toggleTheme, isDark, language } = usePreferences();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');

  const schema = z.object({
    email: z.string().trim().min(1, t('common:validation.required')).email(t('common:validation.email')),
    password: z.string().min(1, t('common:validation.required')),
  });

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } });

  const onSubmit = async (values) => {
    setServerError('');
    try {
      const user = await login(values);
      toast.success(t('login.welcome', { name: localizedName(user, i18n.language) }));
      navigate(location.state?.from?.pathname ?? '/', { replace: true });
    } catch (error) {
      setServerError(getErrorMessage(error));
    }
  };

  const fillDemo = (account) => {
    setValue('email', account.email, { shouldValidate: true });
    setValue('password', account.password, { shouldValidate: true });
    setServerError('');
  };

  const features = [
    { icon: Store, text: t('hero.feature1') },
    { icon: ChartColumn, text: t('hero.feature2') },
    { icon: ShieldCheck, text: t('hero.feature3') },
  ];

  return (
    <div className="flex min-h-screen bg-surface">
      {/* Brand panel */}
      <div className="relative hidden w-[46%] overflow-hidden bg-navy-900 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="pointer-events-none absolute -top-32 -end-32 h-96 w-96 rounded-full bg-brand-600/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -start-20 h-[28rem] w-[28rem] rounded-full bg-sky-500/20 blur-3xl" />
        <Logo light />
        <div className="relative max-w-lg">
          <h1 className="text-4xl font-bold leading-tight text-white">{t('hero.title')}</h1>
          <p className="mt-4 text-lg leading-relaxed text-slate-300">{t('hero.subtitle')}</p>
          <ul className="mt-8 space-y-4">
            {features.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-slate-200">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-sky-300">
                  <Icon size={20} />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        {/* Mini dashboard preview */}
        <div className="relative grid grid-cols-3 gap-3">
          {[68, 92, 54].map((h, i) => (
            <div key={i} className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur">
              <div className="mb-3 h-2 w-16 rounded bg-white/20" />
              <div className="flex h-16 items-end gap-1.5">
                {[0.5, 0.8, 0.6, 1, 0.7, 0.9].map((f, j) => (
                  <div key={j} className="flex-1 rounded-t bg-gradient-to-t from-brand-600 to-sky-400" style={{ height: `${f * h}%` }} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Form panel */}
      <div className="flex flex-1 flex-col">
        <div className="flex items-center justify-between p-5">
          <div className="lg:hidden">
            <LogoMark />
          </div>
          <div className="ms-auto flex items-center gap-1">
            <button type="button" onClick={toggleLanguage} className="flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-muted hover:bg-surface-3 hover:text-fg">
              <Languages size={18} />
              {language === 'ar' ? 'English' : 'العربية'}
            </button>
            <button type="button" onClick={toggleTheme} className="flex h-10 w-10 items-center justify-center rounded-xl text-muted hover:bg-surface-3 hover:text-fg" aria-label={t('common:theme.toggle')}>
              {isDark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center px-5 pb-10">
          <div className="w-full max-w-md">
            <h2 className="text-3xl font-bold text-fg">{t('login.title')}</h2>
            <p className="mt-2 text-muted">{t('login.subtitle')}</p>

            <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-5" noValidate>
              {serverError && (
                <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300" role="alert">
                  <CircleExclamationPoint size={18} />
                  {serverError}
                </div>
              )}
              <FormField label={t('login.email')} error={errors.email?.message}>
                {(id) => <Input id={id} type="email" size="lg" autoComplete="username" startIcon={Mail} dir="ltr" placeholder="name@company.com" invalid={!!errors.email} {...register('email')} />}
              </FormField>
              <FormField label={t('login.password')} error={errors.password?.message}>
                {(id) => (
                  <div className="relative">
                    <Input id={id} type={showPassword ? 'text' : 'password'} size="lg" autoComplete="current-password" startIcon={Lock} dir="ltr" invalid={!!errors.password} {...register('password')} />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      className="absolute end-3 top-1/2 -translate-y-1/2 rounded p-1 text-subtle hover:text-fg"
                      aria-label={showPassword ? t('login.hidePassword') : t('login.showPassword')}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                )}
              </FormField>
              <Button type="submit" size="lg" block loading={isSubmitting}>
                {isSubmitting ? t('login.submitting') : t('login.submit')}
              </Button>
            </form>

            <div className="mt-8 rounded-2xl border border-dashed border-line-strong bg-surface-2 p-4">
              <div className="text-sm font-semibold text-fg">{t('login.demoTitle')}</div>
              <p className="mt-0.5 text-xs text-muted">{t('login.demoHint')}</p>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {DEMO_ACCOUNTS.map((a) => (
                  <button
                    key={a.role}
                    type="button"
                    onClick={() => fillDemo(a)}
                    className="rounded-xl border border-line bg-surface px-3 py-2 text-start transition-colors hover:border-brand-400 hover:bg-brand-50 dark:hover:bg-brand-500/10"
                  >
                    <div className="text-sm font-medium text-fg">{t(`roles.${a.role}`)}</div>
                    <div className="truncate text-[11px] text-muted" dir="ltr">
                      {a.email.split('@')[0]}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
