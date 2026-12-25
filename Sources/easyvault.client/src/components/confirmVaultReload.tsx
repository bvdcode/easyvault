import { Stack, Typography } from "@mui/material";
import type { TFunction } from "i18next";
import { confirm } from "material-ui-confirm";
import type { VaultData } from "../types";
import { vaultChanges } from "../utils/vaultChanges";

export async function confirmVaultReload(before: VaultData[], after: VaultData[], t: TFunction) {
  const apps = vaultChanges(before, after);
  const { confirmed } = await confirm({
    title: t("vaultConflict.title"),
    content: (
      <Stack spacing={2} sx={{ overflowWrap: "anywhere" }}>
        <Typography>{t("vaultConflict.description")}</Typography>
        {apps.map(({ name, changes }, index) => (
          <Stack key={index} spacing={0.5}>
            <Typography variant="subtitle2">{name}</Typography>
            {changes.map((change) => (
              <Typography key={change.kind} variant="body2" color="text.secondary">
                {t(`vaultConflict.${change.kind}`)}
                {"from" in change && ` · ${change.from}`}
                {"keys" in change && ` · ${change.keys.join(", ")}`}
              </Typography>
            ))}
          </Stack>
        ))}
        {!apps.length && <Typography>{t("vaultConflict.identical")}</Typography>}
      </Stack>
    ),
    dialogActionsProps: {
      disableSpacing: true,
      sx: { flexDirection: { xs: "column", sm: "row" }, gap: 1 },
    },
    cancellationText: t("vaultConflict.keep"),
    cancellationButtonProps: { autoFocus: true },
    confirmationText: t("vaultConflict.discard"),
    confirmationButtonProps: { color: "error" },
  });
  return confirmed;
}
