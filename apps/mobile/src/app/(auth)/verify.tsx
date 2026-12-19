import { zodResolver } from "@hookform/resolvers/zod";
import { otpSchema } from "@nuva/validation";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { Button, Screen, Text, TextField } from "@/design-system/components";
import { verifyEmailOtp } from "@/features/auth/api";
import { usePendingEmail } from "@/stores/pendingEmail";

const schema = z.object({ code: otpSchema });
type Form = z.input<typeof schema>;

export default function VerifyScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ email?: string | string[] }>();
  const fromParams = Array.isArray(params.email) ? params.email[0] : params.email;
  const stored = usePendingEmail((s) => s.email);
  const email = fromParams || stored;
  const [submitting, setSubmitting] = useState(false);
  const [failed, setFailed] = useState(false);
  const { control, handleSubmit, formState: { errors } } = useForm<Form>({ resolver: zodResolver(schema), defaultValues: { code: "" } });

  const onSubmit = handleSubmit(async ({ code }) => {
    setSubmitting(true);
    setFailed(false);
    try {
      await verifyEmailOtp(email, code.trim());
      // La sesión cambia → el layout raíz redirige solo a (app).
    } catch {
      setFailed(true);
    } finally {
      setSubmitting(false);
    }
  });

  // Sin correo no hay nada que verificar: volver al inicio de sesión.
  if (!email) return <Redirect href="/sign-in" />;

  return (
    <Screen>
      <Text variant="title">{t("auth.verifyTitle")}</Text>
      <Text secondary>{t("auth.verifySubtitle", { email })}</Text>
      <Controller
        control={control}
        name="code"
        render={({ field }) => (
          <TextField
            label={t("auth.code")}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={8}
            error={errors.code?.message ?? (failed ? t("auth.invalidCode") : undefined)}
          />
        )}
      />
      <Button label={t("auth.verify")} onPress={onSubmit} loading={submitting} />
      <Button label={t("auth.changeEmail")} variant="ghost" onPress={() => router.back()} />
    </Screen>
  );
}
