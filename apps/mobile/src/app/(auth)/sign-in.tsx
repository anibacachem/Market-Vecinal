import { zodResolver } from "@hookform/resolvers/zod";
import { emailSchema } from "@nuva/validation";
import { router } from "expo-router";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { Button, Screen, Text, TextField } from "@/design-system/components";
import { sendEmailOtp } from "@/features/auth/api";

const schema = z.object({ email: emailSchema });
type Form = z.input<typeof schema>;

export default function SignInScreen() {
  const { t } = useTranslation();
  const [submitting, setSubmitting] = useState(false);
  const [failed, setFailed] = useState(false);
  const { control, handleSubmit, formState: { errors } } = useForm<Form>({ resolver: zodResolver(schema), defaultValues: { email: "" } });

  const onSubmit = handleSubmit(async ({ email }) => {
    setSubmitting(true);
    setFailed(false);
    try {
      const normalized = emailSchema.parse(email);
      await sendEmailOtp(normalized);
      router.push({ pathname: "/verify", params: { email: normalized } });
    } catch {
      setFailed(true);
    } finally {
      setSubmitting(false);
    }
  });

  return (
    <Screen>
      <Text variant="display">Nuva</Text>
      <Text variant="title">{t("auth.title")}</Text>
      <Text secondary>{t("auth.subtitle")}</Text>
      <Controller
        control={control}
        name="email"
        render={({ field }) => (
          <TextField
            label={t("auth.email")}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            error={errors.email?.message ?? (failed ? t("common.genericError") : undefined)}
          />
        )}
      />
      <Button label={t("auth.sendCode")} onPress={onSubmit} loading={submitting} />
    </Screen>
  );
}
