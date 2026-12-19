import { normalizeInviteCode } from "@nuva/validation";
import { CameraView, useCameraPermissions } from "expo-camera";
import { router } from "expo-router";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { Linking, View } from "react-native";
import { Button, Text, haptic } from "@/design-system/components";
import { useTheme } from "@/design-system/theme";

/** El QR contiene `nuva://join?code=XXXX-XXXX-XXXX` o el código a secas. */
export function parseInviteQr(data: string): string | null {
  const match = /[?&]code=([A-Za-z0-9-]+)/.exec(data);
  const code = normalizeInviteCode(match ? match[1]! : data);
  return /^[A-Z0-9]{12}$/.test(code) ? code : null;
}

export default function ScanScreen() {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const handled = useRef(false);

  if (!permission) return <View style={{ flex: 1 }} />;
  if (!permission.granted) {
    return (
      <View style={{ flex: 1, padding: spacing.xl, justifyContent: "center", gap: spacing.md }}>
        <Text variant="title2">{t("qr.title")}</Text>
        <Text secondary>{t("qr.denied")}</Text>
        {permission.canAskAgain
          ? <Button label={t("common.continue")} onPress={() => void requestPermission()} />
          : <Button label={t("qr.scan")} onPress={() => void Linking.openSettings()} />}
        <Button label={t("qr.close")} variant="ghost" onPress={() => router.back()} />
      </View>
    );
  }
  return (
    <View style={{ flex: 1, backgroundColor: "#000" }}>
      <CameraView
        style={{ flex: 1 }}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
        onBarcodeScanned={({ data }) => {
          if (handled.current) return;
          const code = parseInviteQr(data);
          if (!code) return;
          handled.current = true;
          haptic("success");
          router.replace({ pathname: "/join", params: { code } });
        }}
      />
      <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: spacing.xl, gap: spacing.md }}>
        <Text style={{ color: "#fff", textAlign: "center" }}>{t("qr.hint")}</Text>
        <Button label={t("qr.close")} variant="tinted" onPress={() => router.back()} />
      </View>
    </View>
  );
}
