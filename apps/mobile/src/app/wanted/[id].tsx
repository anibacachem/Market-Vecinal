import { router, Stack, useLocalSearchParams } from "expo-router";
import { headerBlur } from "@/design-system/headerBlur";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, Platform, View } from "react-native";
import { Avatar, Badge, Button, Card, EmptyState, PressableScale, Screen, Text, TextField, haptic } from "@/design-system/components";
import { SelectField } from "@/design-system/select";
import { useTheme } from "@/design-system/theme";
import { useSession } from "@/features/auth/SessionProvider";
import { useMyListings } from "@/features/catalog/hooks";
import { useRespondWanted, useSetWantedStatus, useWanted, useWantedResponses } from "@/features/wanted/hooks";
import { WantedError } from "@/features/wanted/repository";

export default function WantedDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const { session } = useSession();
  const me = session?.user.id;
  const { data: post, isLoading } = useWanted(id);
  const isAuthor = !!post && post.author_id === me;
  const { data: responses = [] } = useWantedResponses(id, !!post);
  const respond = useRespondWanted(id);
  const setStatus = useSetWantedStatus(id);
  const { data: mine = [] } = useMyListings();
  const [message, setMessage] = useState("");
  const [listingId, setListingId] = useState<string | null>(null);
  const headerOptions = useMemo(() => ({ headerShown: true, title: t("wanted.title"), headerBackButtonDisplayMode: "minimal" as const, headerTransparent: Platform.OS === "ios", ...headerBlur, headerShadowVisible: false }), [t]);
  const myResponse = responses.find((r) => r.responder_id === me);
  const offerable = mine.filter((l) => l.status === "active").map((l) => ({ value: l.id, label: l.title }));
  const onError = (e: unknown) => Alert.alert(t(`wanted.errors.${e instanceof WantedError ? e.code : "default"}`, { defaultValue: t("wanted.errors.default") }));

  if (isLoading) return <Screen><Stack.Screen options={headerOptions} /><ActivityIndicator /></Screen>;
  if (!post) return <Screen><Stack.Screen options={headerOptions} /><EmptyState title={t("wanted.notFound")} body="" /></Screen>;

  const send = () => respond.mutate({ postId: id, message: message.trim(), listingId }, { onSuccess: () => { haptic("success"); setMessage(""); setListingId(null); }, onError });
  const close = (s: "resolved" | "cancelled") =>
    Alert.alert(t(s === "resolved" ? "wanted.confirmResolve" : "wanted.confirmCancel"), undefined, [
      { text: t("common.cancel"), style: "cancel" },
      { text: t(s === "resolved" ? "wanted.resolve" : "wanted.cancel"), style: s === "cancelled" ? "destructive" : "default", onPress: () => setStatus.mutate(s, { onSuccess: () => router.back(), onError }) },
    ]);

  return (
    <Screen>
      <Stack.Screen options={headerOptions} />
      <Card>
        <Text variant="title2">{post.title}</Text>
        {post.description ? <Text variant="body">{post.description}</Text> : null}
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
          <Avatar name={post.authorName || "?"} size={28} />
          <Text variant="footnote" secondary>{isAuthor ? t("wanted.mine") : post.authorName || t("catalog.neighbor")}</Text>
          {post.status !== "open" ? <Badge label={t(`wanted.status.${post.status}`)} tone="info" /> : null}
        </View>
      </Card>

      {isAuthor ? (
        <>
          <Text variant="headline">{t("wanted.responses", { count: responses.length })}</Text>
          {responses.length === 0 ? <Text secondary>{t("wanted.noResponses")}</Text> : null}
          {responses.map((r) => (
            <Card key={r.id}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                <Avatar name={r.responderName || "?"} size={32} />
                <Text variant="headline">{r.responderName || t("catalog.neighbor")}</Text>
              </View>
              <Text variant="body">{r.message}</Text>
              {r.listing_id ? (
                <PressableScale accessibilityRole="button" accessibilityLabel={r.listingTitle ?? ""} onPress={() => router.push({ pathname: "/listing/[id]", params: { id: r.listing_id! } })}
                  style={{ padding: spacing.md, borderRadius: 14, backgroundColor: colors.primarySoft }}>
                  <Text variant="subhead" style={{ color: colors.primary, fontWeight: "700" }}>{t("wanted.offered", { title: r.listingTitle ?? "" })}</Text>
                </PressableScale>
              ) : null}
            </Card>
          ))}
          {post.status === "open" ? (
            <>
              <Button label={t("wanted.resolve")} onPress={() => close("resolved")} loading={setStatus.isPending} />
              <Button label={t("wanted.cancel")} variant="destructive" onPress={() => close("cancelled")} />
            </>
          ) : null}
        </>
      ) : post.status !== "open" ? (
        <Text secondary>{t("wanted.closed")}</Text>
      ) : myResponse ? (
        <Card>
          <Text variant="headline">{t("wanted.alreadyResponded")}</Text>
          <Text variant="body">{myResponse.message}</Text>
          {myResponse.listingTitle ? <Text variant="footnote" secondary>{t("wanted.offered", { title: myResponse.listingTitle })}</Text> : null}
        </Card>
      ) : (
        <>
          <Text variant="headline">{t("wanted.respondTitle")}</Text>
          <TextField label={t("wanted.respondMessage")} value={message} onChangeText={setMessage} placeholder={t("wanted.respondPlaceholder")} multiline maxLength={500} />
          {offerable.length > 0 ? (
            <SelectField label={t("wanted.offerListing")} options={offerable} value={listingId} onChange={setListingId} placeholder={t("wanted.offerNone")} doneLabel={t("common.done")} />
          ) : null}
          <Button label={t("wanted.send")} onPress={send} loading={respond.isPending} disabled={message.trim().length === 0} />
          <Button label={t("report.title")} variant="ghost" onPress={() => router.push({ pathname: "/report", params: { type: "user", targetId: post.author_id, communityId: post.community_id } })} />
        </>
      )}
    </Screen>
  );
}
