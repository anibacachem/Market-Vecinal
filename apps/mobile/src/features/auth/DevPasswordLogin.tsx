import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, Text, TextField } from "@/design-system/components";
import { supabase } from "@/services/supabase";

/**
 * Acceso SOLO PARA DESARROLLO con un usuario de prueba creado a mano en el panel de Supabase.
 * `__DEV__` es false en las versiones de producción, así que este componente no se muestra ahí.
 */
export function DevPasswordLogin() {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!__DEV__) return null;

  const submit = async () => {
    setBusy(true);
    setError(null);
    const { error: e } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (e) setError(e.message);
    setBusy(false);
  };

  return (
    <>
      <Text variant="subtitle">{t("auth.devTitle")}</Text>
      <Text variant="caption" secondary>{t("auth.devHint")}</Text>
      <TextField label={t("auth.email")} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
      <TextField label={t("auth.devPassword")} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" error={error ?? undefined} />
      <Button label={t("auth.devSignIn")} variant="ghost" onPress={() => void submit()} loading={busy} disabled={!email || !password} />
    </>
  );
}
