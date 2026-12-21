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
import { toast } from "react-toastify";
import { useTranslation } from "react-i18next";

interface OpenVault {
  password: string;
  data: VaultData[];
  hasChanges: boolean;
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
        const data = await VaultApiService.getVaultData(password, signal);
        if (signal.aborted) {
          return false;
        }

        setVault({ password, data, hasChanges: false });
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
        return { ...current, data, hasChanges: true };
      });
    },
    [],
  );

  const saveVaultData = useCallback(async () => {
    if (vault === null) {
      return;
    }

    try {
      setIsLoading(true);
      await VaultApiService.saveVaultData(vault.password, vault.data);
      toast.success(t("vaultList.saveSuccess"));
      setVault((current) => {
        if (current === vault) {
          return { ...vault, hasChanges: false };
        }

        return current;
      });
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
        hasChanges: vault?.hasChanges ?? false,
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
