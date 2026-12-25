import axios from "axios";
import { t } from "i18next";
import type { VaultData } from "../types";

const vaultUrl = (password: string) => `/api/v1/vault/${encodeURIComponent(password)}`;

export interface VaultSnapshot {
  data: VaultData[];
  version: string;
}

function readVersion(version?: string): string {
  if (typeof version !== "string" || !version) {
    throw new Error(t("vaultList.missingVersion"));
  }
  return version;
}

export default class VaultApiService {
  static async getVaultData(password: string, signal?: AbortSignal): Promise<VaultSnapshot> {
    const response = await axios.get<VaultData[]>(vaultUrl(password), { signal });
    if (!Array.isArray(response.data)) {
      throw new Error("Invalid response format: expected an array");
    }
    return { data: response.data, version: readVersion(response.headers.etag) };
  }

  static async saveVaultData(
    password: string,
    data: VaultData[],
    version: string,
  ): Promise<VaultSnapshot | null> {
    if (data.length === 0) {
      throw new Error("Data array cannot be empty");
    }
    const response = await axios.post(vaultUrl(password), data, {
      headers: { "If-Match": version },
      validateStatus: (status) => status === 200 || status === 412,
    });
    if (response.status === 412) {
      return null;
    }
    return { data, version: readVersion(response.headers.etag) };
  }
}
