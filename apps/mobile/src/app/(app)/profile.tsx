import { displayNameSchema } from "@nuva/validation";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert } from "react-native";
import { Badge, Button, Card, EmptyState, Screen, Text, TextField } from "@/design-system/components";
import { signOut } from "@/features/auth/api";
import { useSession } from "@/features/auth/SessionProvider";
import { useMyProfile, useUpdateName } from "@/features/catalog/hooks";
import { deleteMyAccount } from "@/features/catalog/repository";
import { useLeaveCommunity, useMemberships } from "@/features/communities/hooks";

export default function ProfileScreen() {
  const { t } = useTranslation();
  const { session } = useSession();
  const { data, isLoading, isError, refetch } = useMemberships();
  const { data: profile } = useMyProfile();
  const updateName = useUpdateName();
  const leave = useLeaveCommunity();
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const visible = (data ?? []).filter((m) => (m.status === "active" || m.status === "pending") && m.community);

  useEffect(() => { if (profile) setName(profile.display_name ?? ""); }, [profile]);

  const saveName = () => {
    const parsed = displayNameSchema.safeParse(name);
    if (!parsed.success) { setNameError(t("account.deleteError")); return; }
    setNameError(null);
    updateName.mutate(parsed.data);
  };
  const confirmLeave = (communityId: string) =>
    Alert.alert(t("account.leaveConfirm"), undefined, [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("account.leave"), style: "destructive", onPress: () => leave.mutate(communityId) },
    ]);
  const confirmDelete = () =>
    Alert.alert(t("account.deleteTitle"), t("account.deleteWarning"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("account.deleteConfirm"), style: "destructive",
        onPress: async () => {
          setDeleting(true);
          try { await deleteMyAccount(); } catch { Alert.alert(t("account.deleteFailed")); } finally { setDeleting(false); }
        },
      },
    ]);

  return (
    <Screen>
      <Text variant="title">{t("tabs.profile")}</Text>
      <Text secondary>{session?.user.email}</Text>

      <TextField label={t("account.name")} value={name} onChangeText={setName} placeholder={t("account.namePlaceholder")} error={nameError ?? undefined} maxLength={60} />
      <Button label={t("account.save")} variant="ghost" onPress={saveName} loading={updateName.isPending} />

      <Text variant="subtitle">{t("communities.mine")}</Text>
      {isLoading ? <ActivityIndicator /> : null}
      {isError ? <Button label={t("common.retry")} variant="ghost" onPress={() => void refetch()} /> : null}
      {!isLoading && !isError && visible.length === 0 ? <EmptyState title={t("communities.empty")} body={t("join.subtitle")} /> : null}
      {visible.map((m) => (
        <Card key={m.id}>
          <Text variant="subtitle">{m.community?.name}</Text>
          <Badge label={m.status === "active" ? t("communities.statusActive") : t("communities.statusPending")} tone={m.status === "active" ? "success" : "warning"} />
          <Button label={t("account.leave")} variant="ghost" onPress={() => confirmLeave(m.community!.id)} />
        </Card>
      ))}
      <Button label={t("communities.emptyCta")} onPress={() => router.push("/join")} />
      <Button label={t("account.myListings")} variant="ghost" onPress={() => router.push("/publish")} />
      <Button label={t("auth.signOut")} variant="ghost" onPress={() => void signOut()} />
      <Button label={t("account.deleteTitle")} variant="ghost" onPress={confirmDelete} loading={deleting} />
    </Screen>
  );
}
