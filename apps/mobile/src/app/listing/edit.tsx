import { zodResolver } from "@hookform/resolvers/zod";
import { allowedTypesForKind, LISTING_CONDITIONS, LISTING_PRICINGS, MAX_PHOTOS, type ListingType } from "@nuva/domain";
import { listingFormSchema, toListingColumns, type ListingFormInput, type ListingFormValues } from "@nuva/validation";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, Pressable, View } from "react-native";
import { Image } from "expo-image";
import { Button, Chip, ChipRow, Screen, SwitchRow, Text, TextField } from "@/design-system/components";
import { useTheme } from "@/design-system/theme";
import { useSession } from "@/features/auth/SessionProvider";
import { useCategories, useInvalidateAfterSave, useListing, useSignedUrls } from "@/features/catalog/hooks";
import { pickPhotos, preparePhoto, type LocalPhoto } from "@/features/catalog/photos";
import * as repo from "@/features/catalog/repository";
import { useActiveMembership } from "@/features/communities/useActiveMembership";

const EMPTY: ListingFormInput = {
  title: "", description: "", type: "used", pricing: "fixed", price: "", stock: "", condition: null, tags: "",
  ingredients: "", allergens: "", allergensDeclared: false, madeToOrder: false, modality: "", schedule: "",
  durationMinutes: "", pickup: "", exchangeFor: "",
};

export default function ListingEditScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { t } = useTranslation();
  const { colors, radii, spacing } = useTheme();
  const { session } = useSession();
  const { membership } = useActiveMembership();
  const communityId = membership?.community?.id ?? "";
  const currency = (membership?.community?.currency ?? "CLP").trim();
  const { data: categories = [] } = useCategories();
  const { data: existing, isLoading: loadingExisting } = useListing(id ?? "");
  const invalidate = useInvalidateAfterSave();

  const [categoryId, setCategoryId] = useState<string | null>(null);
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
    setCategoryId(existing.category_id);
    const a = existing.attributes as Record<string, any>;
    reset({
      ...EMPTY, title: existing.title, description: existing.description ?? "", type: existing.type, pricing: existing.pricing,
      price: existing.price_amount !== null ? String(existing.price_amount) : "", stock: existing.stock !== null ? String(existing.stock) : "",
      condition: existing.condition, tags: existing.tags.join(", "), ingredients: a.ingredients ?? "", allergens: a.allergens ?? "",
      allergensDeclared: !!a.allergens_declared, madeToOrder: !!a.made_to_order, modality: a.modality ?? "", schedule: a.schedule ?? "",
      durationMinutes: a.duration_minutes ? String(a.duration_minutes) : "", pickup: a.pickup ?? "", exchangeFor: a.exchange_for ?? "",
    });
  }, [existing, reset]);

  // Si el tipo elegido no corresponde a la categoría, usar el primero permitido.
  useEffect(() => {
    if (category && !allowedTypesForKind(category.kind).includes(type as ListingType)) setValue("type", allowedTypesForKind(category.kind)[0]!);
  }, [category, type, setValue]);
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
      const cols = toListingColumns(values, kind, currency);
      if (listingId) await repo.updateListing(listingId, categoryId, cols);
      else listingId = await repo.createDraft({ communityId, authorId: session.user.id, categoryId, ...cols });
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

  return (
    <Screen>
      <Stack.Screen options={headerOptions} />
      <Text variant="subtitle">{t("listingForm.category")}</Text>
      <ChipRow>
        {categories.map((c) => <Chip key={c.id} label={c.name} selected={categoryId === c.id} onPress={() => { setCategoryId(c.id); setCategoryError(false); }} />)}
      </ChipRow>
      {categoryError ? <Text variant="caption" style={{ color: colors.error }} accessibilityRole="alert">{t("listingForm.chooseCategory")}</Text> : null}

      <Text variant="subtitle">{t("listingForm.type")}</Text>
      <ChipRow>
        {allowedTypesForKind(kind).map((ty) => <Chip key={ty} label={t(`catalog.types.${ty}`)} selected={type === ty} onPress={() => setValue("type", ty, { shouldValidate: true })} />)}
      </ChipRow>

      {field("title", t("listingForm.title"), { maxLength: 80 })}
      {field("description", t("listingForm.description"), { multiline: true, numberOfLines: 4, maxLength: 2000, style: { minHeight: 96, textAlignVertical: "top" } })}

      <Text variant="subtitle">{t("listingForm.pricing")}</Text>
      <ChipRow>
        {LISTING_PRICINGS.filter((p) => type !== "donation" || p === "free").map((p) => (
          <Chip key={p} label={t(`catalog.pricings.${p}`)} selected={pricing === p} onPress={() => setValue("pricing", p, { shouldValidate: true })} />
        ))}
      </ChipRow>
      {pricing === "fixed" || pricing === "negotiable" ? field("price", t("listingForm.price"), { keyboardType: "number-pad" }) : null}
      {kind !== "service" ? field("stock", t("listingForm.stock"), { keyboardType: "number-pad" }) : null}

      {type === "used" ? (
        <>
          <Text variant="subtitle">{t("listingForm.condition")}</Text>
          <ChipRow>
            {LISTING_CONDITIONS.map((c) => <Chip key={c} label={t(`catalog.condition.${c}`)} selected={watch("condition") === c} onPress={() => setValue("condition", c, { shouldValidate: true })} />)}
          </ChipRow>
          {(errors as any).condition?.message ? <Text variant="caption" style={{ color: colors.error }}>{(errors as any).condition.message}</Text> : null}
        </>
      ) : null}

      {kind === "food" ? (
        <>
          {field("ingredients", t("listingForm.ingredients"), { multiline: true })}
          {field("allergens", t("listingForm.allergens"))}
          <Controller control={control} name="allergensDeclared" render={({ field: f }) => <SwitchRow label={t("listingForm.allergensDeclared")} value={!!f.value} onValueChange={f.onChange} />} />
          {errors.allergensDeclared?.message ? <Text variant="caption" style={{ color: colors.error }} accessibilityRole="alert">{errors.allergensDeclared.message}</Text> : null}
          <Controller control={control} name="madeToOrder" render={({ field: f }) => <SwitchRow label={t("listingForm.madeToOrder")} value={!!f.value} onValueChange={f.onChange} />} />
          <Text variant="caption" secondary>{t("catalog.foodNotice")}</Text>
        </>
      ) : null}
      {kind === "service" ? (
        <>
          {field("modality", t("listingForm.modality"))}
          {field("schedule", t("listingForm.schedule"))}
          {field("durationMinutes", t("listingForm.duration"), { keyboardType: "number-pad" })}
        </>
      ) : null}
      {type === "donation" ? field("pickup", t("listingForm.pickup")) : null}
      {type === "exchange" ? field("exchangeFor", t("listingForm.exchangeFor")) : null}
      {field("tags", t("listingForm.tags"), { autoCapitalize: "none" })}

      <Text variant="subtitle">{t("listingForm.photos", { count: total, max: MAX_PHOTOS })}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
        {keptPaths.map((p) => (
          <Pressable key={p} accessibilityRole="button" accessibilityLabel={t("listingForm.removePhoto")} onPress={() => setRemoved((r) => [...r, p])}
            style={{ width: 88, height: 88, borderRadius: radii.md, overflow: "hidden", backgroundColor: colors.surfaceMuted }}>
            {urls?.[p] ? <Image source={{ uri: urls[p] }} style={{ flex: 1 }} contentFit="cover" accessibilityIgnoresInvertColors /> : null}
          </Pressable>
        ))}
        {local.map((p, i) => (
          <Pressable key={p.uri} accessibilityRole="button" accessibilityLabel={t("listingForm.removePhoto")} onPress={() => setLocal((cur) => cur.filter((_, j) => j !== i))}
            style={{ width: 88, height: 88, borderRadius: radii.md, overflow: "hidden", backgroundColor: colors.surfaceMuted }}>
            <Image source={{ uri: p.uri }} style={{ flex: 1 }} contentFit="cover" accessibilityIgnoresInvertColors />
          </Pressable>
        ))}
      </View>
      {total < MAX_PHOTOS ? <Button label={t("listingForm.addPhotos")} variant="ghost" onPress={() => void addPhotos()} /> : null}

      {serverError ? <Text style={{ color: colors.error }} accessibilityRole="alert">{serverError}</Text> : null}
      {isDraftLike ? <Button label={t("listingForm.publish")} onPress={handleSubmit(save(true), onInvalid)} loading={busy} /> : null}
      <Button label={isDraftLike ? t("listingForm.saveDraft") : t("listingForm.saved")} variant={isDraftLike ? "ghost" : "primary"} onPress={handleSubmit(save(false), onInvalid)} loading={busy} />
    </Screen>
  );
}
