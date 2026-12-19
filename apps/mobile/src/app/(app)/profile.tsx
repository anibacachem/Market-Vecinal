import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { ActivityIndicator } from "react-native";
import { Badge, Button, Card, EmptyState, Screen, Text } from "@/design-system/components";
import { signOut } from "@/features/auth/api";
import { useSession } from "@/features/auth/SessionProvider";
import { useMemberships } from "@/features/communities/hooks";

export default function ProfileScreen() {
  const { t } = useTranslation();
  const { session } = useSession();
  const { data, isLoading, isError, refetch } = useMemberships();
  const visible = (data ?? []).filter((m) => (m.status === "active" || m.status === "pending") && m.community);

  return (
    <Screen>
      <Text variant="title">{t("tabs.profile")}</Text>
      <Text secondary>{session?.user.email}</Text>

      <Text variant="subtitle">{t("communities.mine")}</Text>
      {isLoading ? <ActivityIndicator /> : null}
      {isError ? <Button label={t("common.retry")} variant="ghost" onPress={() => void refetch()} /> : null}
      {!isLoading && !isError && visible.length === 0 ? (
        <EmptyState title={t("communities.empty")} body={t("join.subtitle")} />
      ) : null}
      {visible.map((m) => (
        <Card key={m.id}>
          <Text variant="subtitle">{m.community?.name}</Text>
          <Badge
            label={m.status === "active" ? t("communities.statusActive") : t("communities.statusPending")}
            tone={m.status === "active" ? "success" : "warning"}
          />
        </Card>
      ))}
      <Button label={t("communities.emptyCta")} onPress={() => router.push("/join")} />
      <Button label={t("auth.signOut")} variant="ghost" onPress={() => void signOut()} />
    </Screen>
  );
}
