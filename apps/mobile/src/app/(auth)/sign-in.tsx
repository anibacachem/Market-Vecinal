import { zodResolver } from "@hookform/resolvers/zod";
import { emailSchema } from "@nuva/validation";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { z } from "zod";
import { useTheme } from "@/design-system/theme";
import { Button, Screen, Text, TextField } from "@/design-system/components";
import { sendEmailOtp } from "@/features/auth/api";
import { DevPasswordLogin } from "@/features/auth/DevPasswordLogin";
import { usePendingEmail } from "@/stores/pendingEmail";

const schema = z.object({ email: emailSchema });
type Form = z.input<typeof schema>;

export default function SignInScreen() {
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const [submitting, setSubmitting] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const { control, handleSubmit, formState: { errors } } = useForm<Form>({ resolver: zodResolver(schema), defaultValues: { email: "" } });

  const onSubmit = handleSubmit(async ({ email }) => {
    setSubmitting(true);
    setFailed(null);
    try {
      const normalized = emailSchema.parse(email);
      await sendEmailOtp(normalized);
      usePendingEmail.getState().set(normalized);
      router.push({ pathname: "/verify", params: { email: normalized } });
    } catch (e) {
      const err = e as { message?: string; status?: number; code?: string };
      if (__DEV__) console.warn("[auth] sendEmailOtp falló:", err.status, err.code, err.message);
      setFailed(err.code === "over_email_send_rate_limit" || err.status === 429 ? t("auth.rateLimited") : t("common.genericError"));
    } finally {
      setSubmitting(false);
    }
  });

  return (
    <Screen>
      <View style={{ alignItems: "center", gap: spacing.md, paddingTop: spacing.xxl, paddingBottom: spacing.lg }}>
        <View style={{ width: 96, height: 96, borderRadius: 28, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" }}>
          <Ionicons name="storefront" size={46} color={colors.onPrimary} />
        </View>
        <Text variant="largeTitle" accessibilityRole="header" style={{ color: colors.primary }}>Nuva</Text>
        <Text secondary style={{ textAlign: "center" }}>{t("auth.tagline")}</Text>
      </View>
      <Text variant="title2">{t("auth.title")}</Text>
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
            error={errors.email?.message ?? (failed ?? undefined)}
          />
        )}
      />
      <Button label={t("auth.sendCode")} onPress={onSubmit} loading={submitting} />
      <DevPasswordLogin />
    </Screen>
  );
}
