import * as Linking from "expo-linking";
import type { TFunction } from "i18next";
import { Share } from "react-native";

/** Enlaces profundos: nuva://… en la app instalada (exp://… en Expo Go). */
export const listingLink = (id: string) => Linking.createURL(`listing/${id}`);
export const inviteLink = (code: string) => Linking.createURL("join", { queryParams: { code } });

export async function shareListing(t: TFunction, title: string, id: string): Promise<void> {
  await Share.share({ message: t("share.listing", { title, url: listingLink(id) }) });
}

export async function shareInvite(t: TFunction, community: string, code: string): Promise<void> {
  await Share.share({ message: t("share.invite", { community, code, url: inviteLink(code) }) });
}
