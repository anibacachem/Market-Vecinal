import { zodResolver } from "@hookform/resolvers/zod";
import { formatInviteCode, inviteCodeSchema } from "@nuva/validation";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { Button, Screen, Text, TextField } from "@/design-system/components";
import { joinErrorMessage } from "@/features/communities/errors";
import { useRedeemInvite } from "@/features/communities/hooks";
import { useActiveCommunity } from "@/stores/activeCommunity";

const schema = z.object({ code: inviteCodeSchema });
type Form = z.input<typeof schema>;

export default function JoinCommunityScreen() {
  const { t } = useTranslation();
  const { code: codeParam } = useLocalSearchParams<{ code?: string }>();
  const redeem = useRedeemInvite();
  const setActive = useActiveCommunity((s) => s.setActive);
  const [outcome, setOutcome] = useState<"pending" | "active" | null>(null);
  const { control, handleSubmit, formState: { errors } } = useForm<Form>({ resolver: zodResolver(schema), defaultValues: { code: codeParam ? formatInviteCode(codeParam) : "" } });

  const onSubmit = handleSubmit(({ code }) => {
    redeem.mutate(code, {
      onSuccess: (result) => {
        if (result.status === "active") setActive(result.community_id);
        setOutcome(result.status);
      },
    });
  });

  if (outcome) {
    return (
      <Screen>
        <Text variant="title">{outcome === "pending" ? t("join.pendingTitle") : t("join.activeTitle")}</Text>
        {outcome === "pending" ? <Text secondary>{t("join.pendingBody")}</Text> : null}
        <Button label={t("common.continue")} onPress={() => router.dismissAll()} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Text variant="title">{t("join.title")}</Text>
      <Text secondary>{t("join.subtitle")}</Text>
      <Controller
        control={control}
        name="code"
        render={({ field }) => (
          <TextField
            label={t("join.code")}
            placeholder={t("join.placeholder")}
            value={field.value}
            onChangeText={(v) => field.onChange(formatInviteCode(v))}
            onBlur={field.onBlur}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={14}
            error={errors.code?.message ?? (redeem.isError ? joinErrorMessage(redeem.error, t) : undefined)}
          />
        )}
      />
      <Button label={t("join.submit")} onPress={onSubmit} loading={redeem.isPending} />
      <Button label={t("qr.scan")} variant="tinted" onPress={() => router.push("/scan")} />
      <Button label={t("common.cancel")} variant="ghost" onPress={() => router.back()} />
    </Screen>
  );
}
