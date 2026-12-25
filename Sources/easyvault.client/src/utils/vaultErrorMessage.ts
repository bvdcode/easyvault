import axios from "axios";
import type { TFunction } from "i18next";

export function vaultErrorMessage(error: Error, t: TFunction): string {
  if (axios.isAxiosError<{ type?: string }>(error)) {
    switch (error.response?.data?.type) {
      case "urn:easyvault:version-required":
        return t("vaultList.missingVersion");
      case "urn:easyvault:key-id-conflict":
        return t("vaultList.keyIdConflict");
      case "urn:easyvault:key-registration-pending":
        return t("vaultList.keyRegistrationPending");
    }
  }
  return error.message;
}
