import { displayNameSchema } from "@nuva/validation";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, View } from "react-native";
import { Avatar, Button, Chip, ChipRow, Row, Screen, Section, Text, TextField } from "@/design-system/components";
import { useTheme } from "@/design-system/theme";
import { useAppearance } from "@/stores/appearance";
import { useRatingSummary } from "@/features/chat/hooks";
import { useUnreadCount } from "@/features/notifications/hooks";
import { signOut } from "@/features/auth/api";
import { useSession } from "@/features/auth/SessionProvider";
import { useMyProfile, useUpdateName } from "@/features/catalog/hooks";
import { deleteMyAccount } from "@/features/catalog/repository";
import { useLeaveCommunity, useMemberships } from "@/features/communities/hooks";

export default function ProfileScreen() {
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const { session } = useSession();
  const appearance = useAppearance();
  const { data: rating } = useRatingSummary(session?.user.id ?? "");
  const unread = useUnreadCount();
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
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
        <Avatar name={profile?.display_name ?? session?.user.email ?? "?"} size={56} />
        <View style={{ flex: 1 }}>
          <Text variant="headline">{profile?.display_name || t("catalog.neighbor")}</Text>
          <Text variant="subhead" secondary numberOfLines={1}>{session?.user.email}</Text>
          {rating && rating.total > 0 ? <Text variant="footnote" secondary>{t("rating.summary", { avg: Number(rating.average).toFixed(1), count: rating.total })}</Text> : null}
        </View>
      </View>

      <TextField label={t("account.name")} value={name} onChangeText={setName} placeholder={t("account.namePlaceholder")} error={nameError ?? undefined} maxLength={60} />
      <Button label={t("account.save")} variant="tinted" onPress={saveName} loading={updateName.isPending} />

      <Section title={t("communities.mine")}>
        {isLoading ? <View style={{ padding: spacing.lg }}><ActivityIndicator /></View> : null}
        {isError ? <Row label={t("common.retry")} onPress={() => void refetch()} /> : null}
        {!isLoading && !isError && visible.length === 0 ? <Row label={t("communities.empty")} detail={t("join.subtitle")} /> : null}
        {visible.map((m) => (
          <Row
            key={m.id}
            label={m.community?.name ?? ""}
            detail={m.status === "active" ? t("communities.statusActive") : t("communities.statusPending")}
            right={<Text variant="subhead" style={{ color: colors.error }}>{t("account.leave")}</Text>}
            onPress={() => confirmLeave(m.community!.id)}
          />
        ))}
        {visible.filter((m) => m.status === "active" && m.role !== "member").map((m) => (
          <Row key={`manage-${m.id}`} label={t("profileMenu.manage")} detail={m.community?.name} onPress={() => router.push({ pathname: "/community/manage", params: { communityId: m.community!.id } })} />
        ))}
        <Row label={t("communities.emptyCta")} last onPress={() => router.push("/join")} />
      </Section>

      <Section>
        <Row label={t("profileMenu.notifications")} detail={unread > 0 ? t("notifications.unreadCount", { count: unread }) : undefined} onPress={() => router.push("/notifications")} />
        <Row label={t("profileMenu.wanted")} onPress={() => router.push("/wanted")} />
        <Row label={t("profileMenu.orders")} onPress={() => router.push("/orders")} />
        <Row label={t("profileMenu.listings")} onPress={() => router.push("/publish")} />
        <Row label={t("profileMenu.terms")} last onPress={() => router.push("/terms")} />
      </Section>

      <Section title={t("appearance.title")}>
        <View style={{ padding: spacing.md }}>
          <ChipRow>
            {(["light", "dark", "system"] as const).map((m) => (
              <Chip key={m} label={t(`appearance.${m}`)} selected={appearance.mode === m} onPress={() => void appearance.set(m)} />
            ))}
          </ChipRow>
        </View>
      </Section>

      <Section title={t("profileMenu.account")}>
        <Row label={t("auth.signOut")} onPress={() => void signOut()} />
        <Row label={t("account.deleteTitle")} destructive last onPress={confirmDelete} />
      </Section>
      {deleting ? <ActivityIndicator /> : null}
    </Screen>
  );
}
