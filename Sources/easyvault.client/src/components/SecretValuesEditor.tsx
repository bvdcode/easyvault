import { Add, Clear, DeleteOutlined, KeyOutlined, Search } from "@mui/icons-material";
import {
  Box,
  Button,
  Chip,
  Divider,
  IconButton,
  InputAdornment,
  Stack,
  TablePagination,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { SecretField } from "./SecretField";

interface SecretValuesEditorProps {
  values: Record<string, string>;
  onValuesChange: (values: Record<string, string>) => void;
  newKey: string;
  newValue: string;
  onKeyChange: (key: string) => void;
  onValueChange: (value: string) => void;
  duplicate: boolean;
  canAdd: boolean;
  onAdd: () => void;
}

const pageSize = 25;

const SecretValuesEditor = ({
  values,
  onValuesChange,
  newKey,
  newValue,
  onKeyChange,
  onValueChange,
  duplicate,
  canAdd,
  onAdd,
}: SecretValuesEditorProps) => {
  const { t } = useTranslation();
  const keyInput = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const search = query.trim().toLowerCase();
  const keys = Object.keys(values);
  const matches = keys.filter((key) => key.toLowerCase().includes(search));
  const current = Math.min(page, Math.max(0, Math.ceil(matches.length / pageSize) - 1));
  const first = current * pageSize;
  const title = t("vaultEdit.secretValuesLabel");

  const filter = (value: string) => {
    setQuery(value);
    setPage(0);
  };

  const add = () => {
    if (canAdd) {
      onAdd();
      filter("");
      keyInput.current?.focus();
    }
  };

  const remove = (key: string) => {
    const remaining = { ...values };
    delete remaining[key];
    onValuesChange(remaining);
  };

  return (
    <>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        useFlexGap
        spacing={1.5}
        sx={{ alignItems: { sm: "center" }, justifyContent: "space-between" }}
      >
        <Box sx={{ display: { xs: "none", md: "flex" }, gap: 1, alignItems: "center" }}>
          <KeyOutlined color="primary" />
          <Typography variant="h6">{title}</Typography>
          <Chip label={keys.length} size="small" variant="outlined" color="primary" />
        </Box>
        <TextField
          size="small"
          value={query}
          placeholder={t("vaultEdit.search")}
          onChange={(event) => filter(event.target.value)}
          sx={{ width: { xs: "100%", md: "48%" } }}
          slotProps={{
            htmlInput: { "aria-label": t("vaultEdit.search") },
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <Search fontSize="small" />
                </InputAdornment>
              ),
              endAdornment: query && (
                <IconButton
                  size="small"
                  aria-label={t("vaultList.clearSearch")}
                  onClick={() => filter("")}
                >
                  <Clear fontSize="small" />
                </IconButton>
              ),
            },
          }}
        />
      </Stack>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: 1, py: 2 }}>
        <TextField
          size="small"
          inputRef={keyInput}
          value={newKey}
          label={t("vaultEdit.keyPlaceholder")}
          autoComplete="off"
          error={duplicate}
          helperText={duplicate && t("vaultEdit.duplicateKey")}
          onChange={(event) => onKeyChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing) {
              add();
            }
          }}
          sx={{ flex: { xs: "1 0 100%", sm: "0 1 36%" } }}
        />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <SecretField
            key={keys.length}
            label={t("vaultEdit.valuePlaceholder")}
            placeholder={t("vaultEdit.valuePlaceholder")}
            value={newValue}
            onChange={onValueChange}
            onEnter={add}
          />
        </Box>
        <Button
          variant="outlined"
          aria-label={t("common.add")}
          onClick={add}
          disabled={!canAdd}
          sx={{ minWidth: 40, height: 40, gap: 0.5, px: { xs: 1, sm: 1.5 }, textTransform: "none" }}
        >
          <Add fontSize="small" />
          <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
            {t("common.add")}
          </Box>
        </Button>
      </Box>
      <Divider />
      <Box
        role="region"
        aria-label={title}
        key={`${current}:${query}`}
        sx={{ flex: 1, minHeight: 110, overflowY: "auto", overscrollBehavior: "contain" }}
      >
        {matches.slice(first, first + pageSize).map((key) => (
          <Box
            key={key}
            sx={{
              display: "flex",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 1,
              py: 1,
              borderBottom: 1,
              borderColor: "divider",
            }}
          >
            <Typography
              variant="body2"
              component="div"
              sx={{
                flex: { xs: "1 0 100%", sm: "0 1 36%" },
                fontFamily: "monospace",
                fontWeight: 600,
                overflowWrap: "anywhere",
              }}
            >
              {key}
            </Typography>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <SecretField
                label={key}
                value={values[key]}
                onChange={(value) => onValuesChange({ ...values, [key]: value })}
              />
            </Box>
            <Tooltip title={t("vaultList.deleteEntry")}>
              <IconButton
                aria-label={`${t("vaultList.deleteEntry")} · ${key}`}
                onClick={() => remove(key)}
                sx={{ "&:hover": { color: "error.main" } }}
              >
                <DeleteOutlined fontSize="small" />
              </IconButton>
            </Tooltip>
          </Box>
        ))}
        {!matches.length && (
          <Typography align="center" variant="body2" color="text.secondary" sx={{ py: 4 }}>
            {search ? t("vaultList.noSearchResults") : t("vaultEdit.empty")}
          </Typography>
        )}
      </Box>
      {matches.length > pageSize && (
        <TablePagination
          component="div"
          count={matches.length}
          rowsPerPageOptions={[]}
          rowsPerPage={pageSize}
          page={current}
          onPageChange={(_, next) => setPage(next)}
          showFirstButton
          showLastButton
          labelDisplayedRows={({ from, to, count }) => t("vaultEdit.range", { from, to, count })}
          getItemAriaLabel={(action) => t(`vaultEdit.pages.${action}`)}
          sx={{
            flexShrink: 0,
            borderTop: 1,
            borderColor: "divider",
            "& .MuiTablePagination-toolbar": { minHeight: 48, px: 0 },
            "& .MuiTablePagination-actions": { ml: 1 },
          }}
        />
      )}
    </>
  );
};

export default SecretValuesEditor;
