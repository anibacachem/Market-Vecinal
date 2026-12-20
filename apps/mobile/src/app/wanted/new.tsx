import { router, Stack } from "expo-router";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert } from "react-native";
import { Button, Screen, Text, TextField, haptic } from "@/design-system/components";
import { useActiveMembership } from "@/features/communities/useActiveMembership";
import { useCreateWanted } from "@/features/wanted/hooks";
import { WantedError } from "@/features/wanted/repository";

export default function NewWantedScreen() {
  const { t } = useTranslation();
  const { membership } = useActiveMembership();
  const create = useCreateWanted();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const headerOptions = useMemo(() => ({ headerShown: false }), []);
  const titleOk = title.trim().length >= 3;

  const submit = () => {
    if (!membership?.community || !titleOk) return;
    create.mutate(
      { communityId: membership.community.id, title: title.trim(), description: description.trim() || undefined },
      {
        onSuccess: () => { haptic("success"); router.back(); },
        onError: (e) => Alert.alert(t(`wanted.errors.${e instanceof WantedError ? e.code : "default"}`, { defaultValue: t("wanted.errors.default") })),
      },
    );
  };
  return (
    <Screen title={t("wanted.createTitle")}>
      <Stack.Screen options={headerOptions} />
      <Text secondary>{t("wanted.createHelp")}</Text>
      <TextField label={t("wanted.fieldTitle")} value={title} onChangeText={setTitle} placeholder={t("wanted.titlePlaceholder")} maxLength={80} error={title && !titleOk ? t("wanted.titleShort") : undefined} />
      <TextField label={t("wanted.fieldDescription")} value={description} onChangeText={setDescription} placeholder={t("wanted.descriptionPlaceholder")} multiline maxLength={1000} />
      <Button label={t("wanted.publish")} onPress={submit} loading={create.isPending} disabled={!titleOk} />
      <Button label={t("common.cancel")} variant="ghost" onPress={() => router.back()} />
    </Screen>
  );
}
