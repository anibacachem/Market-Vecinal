import { Stack, useLocalSearchParams } from "expo-router";
import { headerBlur } from "@/design-system/headerBlur";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, Platform, View } from "react-native";
import { Avatar, Button, Card, EmptyState, Row, Screen, Section, Text, haptic } from "@/design-system/components";
import { useTheme } from "@/design-system/theme";
import { useCommunityMembers, useCreateInvite, useDecideMembership, useMemberships, useRevokeMembership } from "@/features/communities/hooks";
import { shareInvite } from "@/features/share/links";

export default function ManageCommunityScreen() {
  const { communityId } = useLocalSearchParams<{ communityId: string }>();
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const { data: mine = [] } = useMemberships();
  const community = mine.find((m) => m.community?.id === communityId)?.community;
  const { data: members = [], isLoading, isError, refetch } = useCommunityMembers(communityId);
  const decide = useDecideMembership(communityId);
  const revoke = useRevokeMembership(communityId);
  const invite = useCreateInvite();
  const [code, setCode] = useState<string | null>(null);
  const headerOptions = useMemo(() => ({ headerShown: true, title: t("manage.title"), headerBackButtonDisplayMode: "minimal" as const, headerTransparent: Platform.OS === "ios", ...headerBlur, headerShadowVisible: false, headerLargeTitle: Platform.OS === "ios", headerLargeTitleShadowVisible: false, headerLargeStyle: { backgroundColor: "transparent" } }), [t]);
  const pending = members.filter((m) => m.status === "pending");
  const active = members.filter((m) => m.status === "active");
  const onError = () => Alert.alert(t("manage.error"));

  const confirmRevoke = (id: string, name: string) =>
    Alert.alert(t("manage.revokeTitle", { name: name || t("catalog.neighbor") }), t("manage.revokeBody"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("manage.revoke"), style: "destructive", onPress: () => revoke.mutate(id, { onError }) },
    ]);
  const makeInvite = () => invite.mutate(communityId, { onSuccess: (r) => { haptic("success"); setCode(r.code); }, onError });

  return (
    <Screen>
      <Stack.Screen options={headerOptions} />
      <Text secondary>{community?.name}</Text>

      <Card>
        <Text variant="headline">{t("manage.inviteTitle")}</Text>
        <Text variant="subhead" secondary>{t("manage.inviteHelp")}</Text>
        {code ? (
          <>
            <Text variant="title" accessibilityLabel={code.split("").join(" ")} selectable>{code}</Text>
            <Button label={t("share.action")} onPress={() => void shareInvite(t, community?.name ?? "", code)} />
          </>
        ) : null}
        <Button label={code ? t("manage.inviteAnother") : t("manage.inviteCreate")} variant={code ? "tinted" : "primary"} onPress={makeInvite} loading={invite.isPending} />
      </Card>

      {isLoading ? <ActivityIndicator /> : null}
      {isError ? <Button label={t("common.retry")} variant="ghost" onPress={() => void refetch()} /> : null}

      <Section title={t("manage.pending", { count: pending.length })}>
        {pending.length === 0 ? <Row label={t("manage.noPending")} last /> : null}
        {pending.map((m, i) => (
          <View key={m.membership_id} style={{ padding: spacing.md, gap: spacing.sm, flexDirection: "row", alignItems: "center", borderBottomWidth: i === pending.length - 1 ? 0 : 0.5 }}>
            <Avatar name={m.display_name || "?"} size={40} />
            <Text style={{ flex: 1 }} numberOfLines={1}>{m.display_name || t("catalog.neighbor")}</Text>
            <Button label={t("manage.approve")} variant="tinted" onPress={() => decide.mutate({ id: m.membership_id, approve: true }, { onError })} />
            <Button label={t("manage.reject")} variant="ghost" onPress={() => decide.mutate({ id: m.membership_id, approve: false }, { onError })} />
          </View>
        ))}
      </Section>

      <Section title={t("manage.members", { count: active.length })}>
        {active.length === 0 ? <EmptyState title={t("manage.noMembers")} body="" /> : null}
        {active.map((m, i) => (
          <Row key={m.membership_id} label={m.display_name || t("catalog.neighbor")} detail={t(`manage.role.${m.role}`)} last={i === active.length - 1}
            right={m.role === "member" ? <Text variant="subhead" style={{ color: "#B3261E" }}>{t("manage.revoke")}</Text> : undefined}
            onPress={m.role === "member" ? () => confirmRevoke(m.membership_id, m.display_name) : undefined} />
        ))}
      </Section>
    </Screen>
  );
}
