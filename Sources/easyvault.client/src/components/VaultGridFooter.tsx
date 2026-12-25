import { Add, Save } from "@mui/icons-material";
import { Box, IconButton } from "@mui/material";
import { keyframes } from "@mui/material/styles";
import { GridFooterContainer, GridPagination } from "@mui/x-data-grid";
import { t } from "i18next";

const savePulse = keyframes({
  "0%": { transform: "scale(0.85)", opacity: 0.8 },
  "80%, 100%": { transform: "scale(1.15)", opacity: 0 },
});

declare module "@mui/x-data-grid" {
  interface FooterPropsOverrides {
    hasChanges: boolean;
    hasEntries: boolean;
    onAdd: () => void;
    onSave: () => void;
  }
}

interface VaultGridFooterProps {
  hasChanges: boolean;
  hasEntries: boolean;
  onAdd: () => void;
  onSave: () => void;
}

const VaultGridFooter = ({
  hasChanges,
  hasEntries,
  onAdd,
  onSave,
}: VaultGridFooterProps) => (
  <GridFooterContainer>
    <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, px: 1 }}>
      {hasEntries && (
        <IconButton
          aria-label={
            hasChanges ? t("vaultList.saveEntries") : t("vaultList.noChanges")
          }
          title={
            hasChanges ? t("vaultList.saveEntries") : t("vaultList.noChanges")
          }
          onClick={onSave}
          disabled={!hasChanges}
          color="primary"
          sx={{
            "&:enabled::after": {
              content: '""',
              position: "absolute",
              inset: 0,
              border: "2px solid currentColor",
              borderRadius: "inherit",
              pointerEvents: "none",
              opacity: 0.6,
              "@media (prefers-reduced-motion: no-preference)": {
                animation: `${savePulse} 2s ease-out infinite`,
              },
            },
          }}
        >
          <Save />
        </IconButton>
      )}
      <IconButton
        aria-label={t("vaultList.addNewEntry")}
        title={t("vaultList.addNewEntry")}
        onClick={onAdd}
      >
        <Add color="primary" />
      </IconButton>
    </Box>
    <GridPagination />
  </GridFooterContainer>
);

export default VaultGridFooter;
