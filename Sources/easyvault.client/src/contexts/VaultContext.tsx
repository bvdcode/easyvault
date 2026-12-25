import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  ReactNode,
} from "react";
import { vaultErrorMessage } from "../utils/vaultErrorMessage";
import { VaultData } from "../types";
import { VaultApiService } from "../services";
import type { VaultSnapshot } from "../services/vaultApi";
import { confirmVaultReload } from "../components/confirmVaultReload";
import { toast } from "react-toastify";
import { useTranslation } from "react-i18next";

interface OpenVault {
  password: string;
  data: VaultData[];
  base: VaultSnapshot;
}

interface VaultContextType {
  vaultData: VaultData[];
  isLoading: boolean;
  hasChanges: boolean;
  password: string | null;
  loadVaultData: (password: string, signal: AbortSignal) => Promise<boolean>;
  updateVaultData: (
    updater: VaultData[] | ((prev: VaultData[]) => VaultData[]),
  ) => void;
  saveVaultData: () => Promise<void>;
  importVaultData: (data: VaultData[]) => void;
}

const VaultContext = createContext<VaultContextType | undefined>(undefined);

export const VaultProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const { t, i18n } = useTranslation();
  const [vault, setVault] = useState<OpenVault | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const loadVaultData = useCallback(
    async (password: string, signal: AbortSignal) => {
      try {
        setIsLoading(true);
        const base = await VaultApiService.getVaultData(password, signal);
        if (signal.aborted) {
          return false;
        }

        setVault({ password, base, data: base.data });
        return true;
      } catch (err) {
        if (!signal.aborted) {
          toast.error(
            i18n.t("vaultList.fetchError", {
              error:
                err instanceof Error ? vaultErrorMessage(err, i18n.t) : String(err),
            }),
          );
        }

        return false;
      } finally {
        setIsLoading(false);
      }
    },
    [i18n],
  );

  const updateVaultData = useCallback(
    (updater: VaultData[] | ((prev: VaultData[]) => VaultData[])) => {
      setVault((current) => {
        if (current === null) {
          return current;
        }

        const data = typeof updater === "function" ? updater(current.data) : updater;
        return { ...current, data };
      });
    },
    [],
  );

  const saveVaultData = useCallback(async () => {
    if (!vault || vault.data === vault.base.data) {
      return;
    }

    const { password, data, base } = vault;
    try {
      setIsLoading(true);
      let snapshot = await VaultApiService.saveVaultData(password, data, base.version);
      if (snapshot) {
        toast.success(t("vaultList.saveSuccess"));
      } else {
        try {
          snapshot = await VaultApiService.getVaultData(password);
        } catch {
          toast.error(t("vaultConflict.unavailable"));
          return;
        }
        setIsLoading(false);
        if (!(await confirmVaultReload(base.data, snapshot.data, t))) {
          return;
        }
      }
      const next = { password, base: snapshot, data: snapshot.data };
      setVault((current) => current === vault ? next : current);
    } catch (err) {
      toast.error(
        t("vaultList.saveError", {
          error: err instanceof Error ? vaultErrorMessage(err, t) : String(err),
        }),
      );
    } finally {
      setIsLoading(false);
    }
  }, [vault, t]);

  return (
    <VaultContext.Provider
      value={{
        vaultData: vault?.data ?? [],
        isLoading,
        hasChanges: vault?.data !== vault?.base.data,
        password: vault?.password ?? null,
        loadVaultData,
        updateVaultData,
        saveVaultData,
        importVaultData: updateVaultData,
      }}
    >
      {children}
    </VaultContext.Provider>
  );
};

export const useVault = () => {
  const context = useContext(VaultContext);
  if (!context) {
    throw new Error("useVault must be used within VaultProvider");
  }
  return context;
};
