import {
  Box,
  IconButton,
  LinearProgress,
  TextField,
  InputAdornment,
  useMediaQuery,
} from "@mui/material";
import { useTranslation } from "react-i18next";
import { VaultData } from "../types";
import { toast } from "react-toastify";
import { VaultEntryEditForm } from ".";
import { confirm } from "material-ui-confirm";
import { useMemo, useState } from "react";
import { newApplication } from "../utils/vaultEditor";
import { Clear, Delete, Edit, Search } from "@mui/icons-material";
import { DataGrid, GridColDef, GridActionsCellItem } from "@mui/x-data-grid";
import { useVault } from "../contexts/VaultContext";
import { useTheme } from "@mui/material/styles";
import { filterVaultData } from "../utils/filterVaultData";
import VaultGridFooter from "./VaultGridFooter";

const VaultList: React.FC = () => {
  const { t } = useTranslation();
  const [editor, setEditor] = useState<VaultData | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const theme = useTheme();
  const isCompactLayout = useMediaQuery(theme.breakpoints.down("sm"));
  const { vaultData, isLoading, hasChanges, updateVaultData, saveVaultData } =
    useVault();
  const filteredVaultData = useMemo(
    () => filterVaultData(vaultData, searchQuery),
    [searchQuery, vaultData],
  );
  const openEditor = (entry: VaultData) => {
    toast.dismiss();
    setEditor(entry);
  };
  const columns: GridColDef<VaultData>[] = [
    {
      field: "appName",
      headerName: t("vaultList.columns.appName"),
      flex: 1,
      minWidth: 100,
    },
    {
      field: "secretsCount",
      headerName: t("vaultList.columns.secretsCount"),
      width: 150,
      type: "number",
      valueGetter: (_, row) => Object.keys(row.values).length,
    },
    {
      field: "actions",
      type: "actions",
      headerName: t("vaultList.columns.actions"),
      width: 100,
      getActions: (params) => [
        <GridActionsCellItem
          key="edit"
          icon={<Edit />}
          label={t("vaultList.editEntry")}
          onClick={() => openEditor(params.row)}
          color="primary"
        />,
        <GridActionsCellItem
          key="delete"
          icon={
            <Delete
              color="error"
              sx={theme.applyStyles("dark", {
                "button:not(:hover, :focus-visible) &": { color: "action.active" },
              })}
            />
          }
          label={t("vaultList.deleteEntry")}
          onClick={() => handleDelete(params.row)}
        />,
      ],
    },
  ];

  const applyEntry = (entry: VaultData) => {
    updateVaultData((apps) => {
      if (apps.some((app) => app.keyId === entry.keyId)) {
        return apps.map((app) => app.keyId === entry.keyId ? entry : app);
      }
      return [entry, ...apps];
    });
    if (!filterVaultData([entry], searchQuery).length) {
      setSearchQuery("");
    }
  };

  const handleDelete = (item: VaultData) => {
    confirm({
      title: t("vaultList.confirmDeleteTitle"),
      description: t("vaultList.confirmDeleteDescription", {
        appName: item.appName,
      }),
      confirmationText: t("vaultList.confirmDeleteConfirm"),
      cancellationText: t("common.cancel"),
      confirmationButtonProps: { color: "error" },
    }).then((result) => {
      if (result.confirmed) {
        updateVaultData((prevData: VaultData[]) =>
          prevData.filter((i: VaultData) => i.keyId !== item.keyId),
        );
        toast.success(t("vaultList.deleteSuccess"));
      }
    });
  };

  return (
    <Box
      sx={{
        width: "100%",
        maxWidth: 1120,
        mx: "auto",
        p: 1,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        height: "100%",
        overflow: "hidden",
      }}
    >
      {editor && (
        <VaultEntryEditForm
          item={editor}
          apps={vaultData}
          onApply={applyEntry}
          onClose={() => setEditor(null)}
        />
      )}
      {isLoading && <LinearProgress sx={{ width: "100%", mb: 2 }} />}
      {!isLoading && (
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            flexGrow: 1,
            gap: 1.5,
            width: "100%",
            minHeight: 0,
          }}
        >
          {vaultData.length > 0 && (
            <TextField
              fullWidth
              size="small"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              label={t("vaultList.searchLabel")}
              placeholder={isCompactLayout ? undefined : t("vaultList.searchPlaceholder")}
              sx={{ "& input::placeholder": { color: "text.secondary", opacity: 1 } }}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search fontSize="small" />
                    </InputAdornment>
                  ),
                  endAdornment: searchQuery ? (
                    <InputAdornment position="end">
                      <IconButton
                        size="small"
                        aria-label={t("vaultList.clearSearch")}
                        onClick={() => setSearchQuery("")}
                      >
                        <Clear fontSize="small" />
                      </IconButton>
                    </InputAdornment>
                  ) : null,
                },
              }}
            />
          )}
          <DataGrid
            rows={filteredVaultData}
            columns={columns}
            getRowId={(row) => row.keyId}
            autoPageSize
            columnVisibilityModel={{
              secretsCount: !isCompactLayout,
            }}
            localeText={{
              paginationDisplayedRows: ({ from, to, count }) =>
                t("vaultEdit.range", { from, to, count }),
              paginationItemAriaLabel: (action) => t(`vaultEdit.pages.${action}`),
              noRowsLabel:
                vaultData.length === 0
                  ? t("vaultList.emptyMessage")
                  : t("vaultList.noSearchResults"),
            }}
            slots={{
              footer: VaultGridFooter,
            }}
            slotProps={{
              footer: {
                hasChanges,
                hasEntries: vaultData.length > 0,
                onAdd: () => openEditor(newApplication()),
                onSave: saveVaultData,
              },
            }}
            checkboxSelection={false}
            disableRowSelectionOnClick
          />
        </Box>
      )}
    </Box>
  );
};

export default VaultList;
