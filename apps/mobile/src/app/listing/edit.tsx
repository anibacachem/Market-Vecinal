import { zodResolver } from "@hookform/resolvers/zod";
import { ALLERGEN_CODES, allowedTypesForKind, formatAllergens, isAllergenCode, LISTING_CONDITIONS, LISTING_PRICINGS, MAX_PHOTOS, type ListingType } from "@nuva/domain";
import { listingFormSchema, toListingColumns, type ListingFormInput, type ListingFormValues } from "@nuva/validation";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, ScrollView, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { Button, Card, GlassBackground, PressableScale, Screen, SwitchRow, Text, TextField } from "@/design-system/components";
import { SelectField } from "@/design-system/select";
import { useTheme } from "@/design-system/theme";
import { useSession } from "@/features/auth/SessionProvider";
import { useCategories, useInvalidateAfterSave, useListing, useSignedUrls } from "@/features/catalog/hooks";
import { pickPhotos, preparePhoto, type LocalPhoto } from "@/features/catalog/photos";
import * as repo from "@/features/catalog/repository";
import { useActiveMembership } from "@/features/communities/useActiveMembership";

const EMPTY: ListingFormInput = {
  allergenCodes: [], allergensOther: "",
  title: "", description: "", type: "used", pricing: "fixed", price: "", stock: "", condition: null, tags: "",
  ingredients: "", allergens: "", allergensDeclared: false, madeToOrder: false, modality: "", schedule: "",
  durationMinutes: "", pickup: "", exchangeFor: "",
};

export default function ListingEditScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { t } = useTranslation();
  const { colors, radii, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const { session } = useSession();
  const { membership } = useActiveMembership();
  const communityId = membership?.community?.id ?? "";
  const currency = (membership?.community?.currency ?? "CLP").trim();
  const { data: categories = [] } = useCategories();
  const { data: existing, isLoading: loadingExisting } = useListing(id ?? "");
  const invalidate = useInvalidateAfterSave();

  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const categoryId = categoryIds[0] ?? null;
  const extraCategoryIds = categoryIds.slice(1);
  const [local, setLocal] = useState<LocalPhoto[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [categoryError, setCategoryError] = useState(false);

  const category = categories.find((c) => c.id === categoryId) ?? null;
  const kind = category?.kind ?? "product";
  const schema = useMemo(() => listingFormSchema(kind, currency), [kind, currency]);
  const { control, handleSubmit, reset, watch, setValue, formState: { errors } } = useForm<ListingFormInput, unknown, ListingFormValues>({
    resolver: zodResolver(schema), defaultValues: EMPTY,
  });
  const type = watch("type");
  const pricing = watch("pricing");

  // Cargar datos al editar.
  useEffect(() => {
    if (!existing) return;
    setCategoryIds([existing.category_id, ...(existing.extra_category_ids ?? [])]);
    const a = existing.attributes as Record<string, any>;
    reset({
      ...EMPTY, title: existing.title, description: existing.description ?? "", type: existing.type, pricing: existing.pricing,
      price: existing.price_amount !== null ? String(existing.price_amount) : "", stock: existing.stock !== null ? String(existing.stock) : "",
      condition: existing.condition, tags: existing.tags.join(", "), ingredients: a.ingredients ?? "", allergens: a.allergens ?? "",
      allergenCodes: Array.isArray(a.allergen_codes) ? a.allergen_codes.filter((c: string) => isAllergenCode(c)) : (a.allergens ? ["other"] : []),
      allergensOther: typeof a.allergens_other === "string" && a.allergens_other ? a.allergens_other : (!Array.isArray(a.allergen_codes) ? (a.allergens ?? "") : ""),
      allergensDeclared: !!a.allergens_declared, madeToOrder: !!a.made_to_order, modality: a.modality ?? "", schedule: a.schedule ?? "",
      durationMinutes: a.duration_minutes ? String(a.duration_minutes) : "", pickup: a.pickup ?? "", exchangeFor: a.exchange_for ?? "",
    });
  }, [existing, reset]);

  // Si el tipo elegido no corresponde a la categoría, usar el primero permitido.
  // Con la categoría aún sin cargar no se toca el tipo (evita pisar el de una publicación existente).
  useEffect(() => {
    const kindKnown = categoryIds.length === 0 ? categories.length > 0 || !id : !!category;
    if (kindKnown && !allowedTypesForKind(kind).includes(type as ListingType)) setValue("type", allowedTypesForKind(kind)[0]!);
  }, [kind, category, categoryIds.length, categories.length, id, type, setValue]);
  useEffect(() => { if (type === "donation") setValue("pricing", "free"); }, [type, setValue]);

  const keptPaths = (existing?.photos ?? []).filter((p) => !removed.includes(p));
  const { data: urls } = useSignedUrls(keptPaths);
  const total = keptPaths.length + local.length;

  const addPhotos = async () => {
    const picked = await pickPhotos(MAX_PHOTOS - total);
    const prepared = await Promise.all(picked.map((a) => preparePhoto({ uri: a.uri, width: a.width, height: a.height })));
    setLocal((cur) => [...cur, ...prepared].slice(0, MAX_PHOTOS - keptPaths.length));
  };

  const save = (publish: boolean) => async (values: ListingFormValues) => {
    if (!categoryId) { setCategoryError(true); return; }
    if (!session || !communityId) return;
    setBusy(true);
    setServerError(null);
    let listingId = id ?? null;
    try {
      values.allergens = formatAllergens(values.allergenCodes, values.allergensOther, (c) => t(`allergens.${c}`));
      const cols = toListingColumns(values, kind, currency);
      if (listingId) await repo.updateListing(listingId, categoryId, cols, extraCategoryIds);
      else listingId = await repo.createDraft({ communityId, authorId: session.user.id, categoryId, extraCategoryIds, ...cols });
      for (const p of removed) await repo.removeListingPhoto(p);
      let position = keptPaths.length;
      for (const p of local) await repo.uploadListingPhoto({ communityId, listingId, fileUri: p.uri, position: position++, width: p.width, height: p.height });
      const needsPublish = publish && (!existing || existing.status === "draft" || existing.status === "rejected");
      if (needsPublish) await repo.publishListing(listingId);
      invalidate();
      router.back();
    } catch (e) {
      const code = e instanceof repo.CatalogError ? e.code : "default";
      setServerError(t(`listingForm.errors.${code}`, { defaultValue: t("listingForm.errors.default") }));
      if (listingId && !id) router.setParams({ id: listingId }); // el borrador ya existe: seguir editándolo
      invalidate();
    } finally {
      setBusy(false);
    }
  };
  const onInvalid = () => { if (!categoryId) setCategoryError(true); };

  const headerOptions = useMemo(() => ({ headerShown: true, title: id ? t("listingForm.editTitle") : t("listingForm.newTitle") }), [id, t]);

  if (id && loadingExisting) return <Screen><ActivityIndicator /></Screen>;
  const field = (name: keyof ListingFormInput, label: string, extra: object = {}) => (
    <Controller control={control} name={name as any} render={({ field: f }) => (
      <TextField label={label} value={String(f.value ?? "")} onChangeText={f.onChange} onBlur={f.onBlur} error={(errors as any)[name]?.message} {...extra} />
    )} />
  );
  const isDraftLike = !existing || existing.status === "draft" || existing.status === "rejected";

  const label = (text: string) => <Text variant="footnote" secondary style={{ textTransform: "uppercase", letterSpacing: 0.5, marginTop: spacing.sm }}>{text}</Text>;
  const err = (msg?: string) => (msg ? <Text variant="caption" style={{ color: colors.error }} accessibilityRole="alert">{msg}</Text> : null);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen options={headerOptions} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 140, gap: spacing.md }} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" automaticallyAdjustKeyboardInsets>
        {label(t("listingForm.photos", { count: total, max: MAX_PHOTOS }))}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
          {total < MAX_PHOTOS ? (
            <PressableScale accessibilityRole="button" accessibilityLabel={t("listingForm.addPhotos")} haptic="light" scaleTo={0.95} onPress={() => void addPhotos()}
              style={{ width: 112, height: 112, borderRadius: radii.lg, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center", gap: 4, borderWidth: 1.5, borderStyle: "dashed", borderColor: colors.primary }}>
              <Ionicons name="camera" size={28} color={colors.primary} />
              <Text variant="caption" style={{ color: colors.primary, fontWeight: "700" }}>{t("listingForm.addPhotos")}</Text>
            </PressableScale>
          ) : null}
          {[...keptPaths.map((p) => ({ key: p, uri: urls?.[p], remove: () => setRemoved((r) => [...r, p]) })),
            ...local.map((p, i) => ({ key: p.uri, uri: p.uri, remove: () => setLocal((cur) => cur.filter((_, j) => j !== i)) }))].map((ph, i) => (
            <View key={ph.key} style={{ width: 112, height: 112, borderRadius: radii.lg, overflow: "hidden", backgroundColor: colors.surfaceMuted }}>
              {ph.uri ? <Image source={{ uri: ph.uri }} style={{ flex: 1 }} contentFit="cover" accessibilityIgnoresInvertColors /> : null}
              {i === 0 ? <View style={{ position: "absolute", left: 6, bottom: 6, backgroundColor: colors.primary, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 }}><Text variant="caption" style={{ color: colors.onPrimary, fontWeight: "700" }}>{t("listingForm.cover")}</Text></View> : null}
              <PressableScale accessibilityRole="button" accessibilityLabel={t("listingForm.removePhoto")} onPress={ph.remove} scaleTo={0.85} style={{ position: "absolute", top: 4, right: 4, width: 28, height: 28, borderRadius: 14, backgroundColor: "rgba(29,27,46,0.65)", alignItems: "center", justifyContent: "center" }}>
                <Ionicons name="close" size={16} color="#fff" />
              </PressableScale>
            </View>
          ))}
        </ScrollView>

        <SelectField
          multiple
          max={3}
          label={t("listingForm.category")}
          placeholder={t("listingForm.categoryPlaceholder")}
          doneLabel={t("common.done")}
          error={categoryError ? t("listingForm.chooseCategory") : undefined}
          options={categories.map((c) => ({ value: c.id, label: c.name, disabled: !!category && c.kind !== category.kind && !categoryIds.includes(c.id) }))}
          value={categoryIds}
          onChange={(ids) => { setCategoryIds(ids); setCategoryError(false); }}
          summary={(labels) => (labels.length <= 2 ? labels.join(", ") : t("listingForm.categoriesCount", { count: labels.length }))}
        />
        <Text variant="caption" secondary style={{ marginTop: -spacing.sm }}>{t("listingForm.categoryHelp")}</Text>

        <SelectField
          label={t("listingForm.type")}
          placeholder={t("listingForm.typePlaceholder")}
          doneLabel={t("common.done")}
          options={allowedTypesForKind(kind).map((ty) => ({ value: ty, label: t(`catalog.types.${ty}`) }))}
          value={type}
          onChange={(ty) => setValue("type", ty as ListingType, { shouldValidate: true })}
        />

        <Card>
          {field("title", t("listingForm.title"), { maxLength: 80 })}
          {field("description", t("listingForm.description"), { multiline: true, numberOfLines: 4, maxLength: 2000, style: { minHeight: 96, textAlignVertical: "top" } })}
        </Card>

        <SelectField
          label={t("listingForm.pricing")}
          placeholder={t("listingForm.pricingPlaceholder")}
          doneLabel={t("common.done")}
          options={LISTING_PRICINGS.filter((p) => type !== "donation" || p === "free").map((p) => ({ value: p, label: t(`catalog.pricings.${p}`) }))}
          value={pricing}
          onChange={(p) => setValue("pricing", p, { shouldValidate: true })}
          error={(errors as any).pricing?.message}
        />
        {pricing === "fixed" || pricing === "negotiable" || kind !== "service" ? (
          <Card>
            {pricing === "fixed" || pricing === "negotiable" ? field("price", t("listingForm.price"), { keyboardType: "number-pad" }) : null}
            {kind !== "service" ? field("stock", t("listingForm.stock"), { keyboardType: "number-pad" }) : null}
          </Card>
        ) : null}

        {type === "used" ? (
          <>
            <SelectField
              label={t("listingForm.condition")}
              doneLabel={t("common.done")}
              options={LISTING_CONDITIONS.map((c) => ({ value: c, label: t(`catalog.condition.${c}`) }))}
              value={watch("condition") ?? null}
              onChange={(c) => setValue("condition", c, { shouldValidate: true })}
            />
            {err((errors as any).condition?.message)}
          </>
        ) : null}

        {kind === "food" ? (
          <Card>
            {field("ingredients", t("listingForm.ingredients"), { multiline: true })}
            <Controller control={control} name="allergenCodes" render={({ field: f }) => (
              <SelectField
                multiple
                label={t("listingForm.allergensLabel")}
                placeholder={t("listingForm.allergensNone")}
                doneLabel={t("common.done")}
                options={ALLERGEN_CODES.map((c) => ({ value: c, label: t(`allergens.${c}`) }))}
                value={(f.value ?? []) as (typeof ALLERGEN_CODES)[number][]}
                onChange={f.onChange}
                summary={(labels) => t("listingForm.allergensCount", { count: labels.length })}
              />
            )} />
            {(watch("allergenCodes") ?? []).length > 0 ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                {(watch("allergenCodes") ?? []).map((c) => (
                  <View key={c} style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, backgroundColor: colors.primarySoft }}>
                    <Text variant="caption" style={{ color: colors.primary, fontWeight: "600" }}>{t(`allergens.${c}`).split(" (")[0]}</Text>
                  </View>
                ))}
              </View>
            ) : null}
            {(watch("allergenCodes") ?? []).includes("other") ? field("allergensOther", t("listingForm.allergenOther"), { maxLength: 100 }) : null}
            <Controller control={control} name="allergensDeclared" render={({ field: f }) => <SwitchRow label={t("listingForm.allergensDeclared")} value={!!f.value} onValueChange={f.onChange} />} />
            {err(errors.allergensDeclared?.message)}
            <Controller control={control} name="madeToOrder" render={({ field: f }) => <SwitchRow label={t("listingForm.madeToOrder")} value={!!f.value} onValueChange={f.onChange} />} />
            <Text variant="caption" secondary>{t("catalog.foodNotice")}</Text>
          </Card>
        ) : null}
        {kind === "service" ? (
          <Card>
            {field("modality", t("listingForm.modality"))}
            {field("schedule", t("listingForm.schedule"))}
            {field("durationMinutes", t("listingForm.duration"), { keyboardType: "number-pad" })}
          </Card>
        ) : null}
        {type === "donation" ? <Card>{field("pickup", t("listingForm.pickup"))}</Card> : null}
        {type === "exchange" ? <Card>{field("exchangeFor", t("listingForm.exchangeFor"))}</Card> : null}
        <Card>{field("tags", t("listingForm.tags"), { autoCapitalize: "none" })}</Card>
        {err(serverError ?? undefined)}
      </ScrollView>

      <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, paddingTop: spacing.md, paddingHorizontal: spacing.lg, paddingBottom: Math.max(insets.bottom, spacing.md), borderTopWidth: 0.5, borderTopColor: colors.separator }}>
        <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}><GlassBackground /></View>
        <View style={{ flexDirection: "row", gap: spacing.sm }}>
          {isDraftLike ? <View style={{ flex: 1 }}><Button label={t("listingForm.saveDraft")} variant="tinted" onPress={handleSubmit(save(false), onInvalid)} loading={busy} /></View> : null}
          <View style={{ flex: 1 }}>
            {isDraftLike
              ? <Button label={t("listingForm.publish")} haptic="success" onPress={handleSubmit(save(true), onInvalid)} loading={busy} />
              : <Button label={t("listingForm.saved")} haptic="success" onPress={handleSubmit(save(false), onInvalid)} loading={busy} />}
          </View>
        </View>
      </View>
    </View>
  );
}
