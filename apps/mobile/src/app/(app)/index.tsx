import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { ActivityIndicator } from "react-native";
import { Button, EmptyState, Screen, Text } from "@/design-system/components";
import { useActiveMembership } from "@/features/communities/useActiveMembership";

export default function ExploreScreen() {
  const { t } = useTranslation();
  const { membership, isLoading } = useActiveMembership();

  if (isLoading) return <Screen><ActivityIndicator /></Screen>;

  if (!membership?.community) {
    return (
      <Screen>
        <EmptyState title={t("communities.empty")} body={t("join.subtitle")}>
          <Button label={t("communities.emptyCta")} onPress={() => router.push("/join")} />
        </EmptyState>
      </Screen>
    );
  }
  return (
    <Screen>
      <Text variant="caption" secondary>{t("communities.active")}</Text>
      <Text variant="title">{membership.community.name}</Text>
      <EmptyState title={t("placeholders.soon")} body={t("placeholders.explore")} />
    </Screen>
  );
}
