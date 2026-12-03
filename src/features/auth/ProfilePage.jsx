import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { KeyRound, ShieldCheck, UserRound } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { authService } from '@/api/services';
import { PERMISSION_GROUPS, ALL_PERMISSIONS, hasPermission } from '@/config/permissions';
import { Avatar, Badge, Button, Card, CardBody, CardHeader, DetailItem, FormField, Input, PageHeader } from '@/components/ui';
import { applyServerErrors } from '@/lib/errors';
import { formatDate } from '@/lib/format';
import { localizedName } from '@/lib/utils';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

export default function ProfilePage() {
  const { t, i18n } = useTranslation(['auth', 'hr']);
  useDocumentTitle(t('profile.title'));
  const { user, permissions } = useAuth();
  const name = localizedName(user, i18n.language);

  const schema = z
    .object({
      currentPassword: z.string().min(1, t('common:validation.required')),
      newPassword: z.string().min(6, t('common:validation.minLength', { min: 6 })),
      confirmPassword: z.string().min(1, t('common:validation.required')),
    })
    .refine((v) => v.newPassword === v.confirmPassword, { path: ['confirmPassword'], message: t('common:validation.passwordMismatch') });

  const form = useForm({ resolver: zodResolver(schema), defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' } });
  const mutation = useMutation({
    mutationFn: ({ currentPassword, newPassword }) => authService.changePassword({ currentPassword, newPassword }),
    meta: { silentError: true },
    onSuccess: () => {
      toast.success(t('profile.passwordChanged'));
      form.reset();
    },
    onError: (error) => applyServerErrors(error, form.setError),
  });

  const isAll = permissions.includes(ALL_PERMISSIONS);

  return (
    <div>
      <PageHeader title={t('profile.title')} subtitle={t('profile.subtitle')} />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardBody className="flex flex-col items-center gap-3 pt-6 text-center">
            <Avatar name={name} size="lg" />
            <div>
              <div className="text-lg font-semibold text-fg">{name}</div>
              <div className="text-sm text-muted" dir="ltr">
                {user?.email}
              </div>
            </div>
            <Badge tone="brand">{localizedName(user?.role, i18n.language)}</Badge>
            <dl className="mt-3 grid w-full grid-cols-2 gap-4 border-t border-line pt-4 text-start">
              <DetailItem label={t('profile.lastLogin')}>{formatDate(user?.lastLoginAt, { withTime: true })}</DetailItem>
              <DetailItem label={t('common:labels.createdAt')}>{formatDate(user?.createdAt)}</DetailItem>
            </dl>
          </CardBody>
        </Card>

        <div className="flex flex-col gap-6 lg:col-span-2">
          <Card>
            <CardHeader title={t('profile.permissions')} icon={ShieldCheck} />
            <CardBody>
              {isAll ? (
                <Badge tone="success" dot>
                  {t('profile.allPermissions')}
                </Badge>
              ) : (
                <div className="flex flex-col gap-3">
                  {PERMISSION_GROUPS.map((g) => {
                    const granted = g.permissions.filter((p) => hasPermission(permissions, p));
                    if (granted.length === 0) return null;
                    return (
                      <div key={g.key} className="flex flex-wrap items-center gap-2">
                        <span className="w-32 text-sm font-medium text-fg">{t(`hr:permissionGroups.${g.key}`, { defaultValue: g.key })}</span>
                        {granted.map((p) => (
                          <Badge key={p} tone="brand">
                            {t(`hr:permissions.${p.replace('.', '_')}`, { defaultValue: p })}
                          </Badge>
                        ))}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title={t('profile.changePassword')} icon={KeyRound} />
            <CardBody>
              <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} className="grid gap-4 sm:grid-cols-3" noValidate>
                {['currentPassword', 'newPassword', 'confirmPassword'].map((field) => (
                  <FormField key={field} label={t(`profile.${field}`)} required error={form.formState.errors[field]?.message}>
                    {(id) => <Input id={id} type="password" dir="ltr" autoComplete={field === 'currentPassword' ? 'current-password' : 'new-password'} invalid={!!form.formState.errors[field]} {...form.register(field)} />}
                  </FormField>
                ))}
                <div className="sm:col-span-3">
                  <Button type="submit" icon={UserRound} loading={mutation.isPending}>
                    {t('common:actions.saveChanges')}
                  </Button>
                </div>
              </form>
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}
