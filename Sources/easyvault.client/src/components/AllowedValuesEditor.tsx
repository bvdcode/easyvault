import { Add } from "@mui/icons-material";
import {
  Autocomplete,
  Box,
  Chip,
  IconButton,
  Stack,
  TextField,
  Tooltip,
  Typography,
  createFilterOptions,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { VaultData } from "../types";
import { ruleSuggestions, validAddress, type RuleList } from "../utils/vaultEditor";

interface AllowedValuesEditorProps {
  list: RuleList;
  apps: VaultData[];
  values: string[];
  input: string;
  onInput: (input: string) => void;
  onChange: (values: string[]) => void;
}

type Suggestion = ReturnType<typeof ruleSuggestions>[number];

const filterOptions = createFilterOptions<Suggestion>({
  stringify: ({ value, detail }) => `${value} ${detail}`,
});

const AllowedValuesEditor = ({
  list,
  apps,
  values,
  input,
  onInput,
  onChange,
}: AllowedValuesEditorProps) => {
  const { t } = useTranslation();
  const [showError, setShowError] = useState(false);
  const suggestions = useMemo(
    () => ruleSuggestions(apps, list, t).filter(({ value }) => !values.includes(value)),
    [apps, list, values, t],
  );
  const text = input.trim();
  const invalid = list === "allowedAddresses" && !!text && !validAddress(text);
  const label = t(`vaultEdit.${list}Label`);

  const add = (value: string) => {
    const rule = value.trim();
    if (list === "allowedAddresses" && !validAddress(rule)) {
      setShowError(true);
      return;
    }
    if (rule && !values.includes(rule)) {
      onChange([...values, rule]);
    }
    onInput("");
  };

  return (
    <Stack spacing={1.25}>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1 }}>
        <Typography variant="subtitle2">{label}</Typography>
        {!values.length && (
          <Typography variant="caption" color="text.secondary">
            {t("vaultEdit.unrestricted")}
          </Typography>
        )}
      </Box>
      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 0.5 }}>
        <Autocomplete
          fullWidth
          freeSolo
          openOnFocus
          forcePopupIcon
          slotProps={{
            paper: {
              elevation: 6,
              sx: (theme) => ({
                bgcolor: alpha(theme.palette.background.paper, 1),
                "& .MuiListSubheader-root": { color: "primary.main" },
              }),
            },
          }}
          value={null}
          size="small"
          options={suggestions}
          filterOptions={filterOptions}
          groupBy={(option) => option.group}
          getOptionLabel={(option) => (typeof option === "string" ? option : option.value)}
          inputValue={input}
          onInputChange={(_, next, reason) => {
            if (reason === "input" || reason === "clear") {
              onInput(next);
              setShowError(false);
            }
          }}
          onChange={(_, option) => {
            if (option) {
              add(typeof option === "string" ? option : option.value);
            }
          }}
          openText={t("vaultEdit.suggestions")}
          closeText={t("vaultEdit.close")}
          clearText={t("vaultEdit.clear")}
          renderOption={({ key, ...props }, option) => (
            <li key={key} {...props}>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
                  {option.value}
                </Typography>
                <Typography variant="caption" color="text.secondary" component="div" noWrap>
                  {option.detail}
                </Typography>
              </Box>
            </li>
          )}
          renderInput={(params) => (
            <TextField
              {...params}
              placeholder={t(`vaultEdit.${list}Placeholder`)}
              error={invalid && showError}
              helperText={invalid && showError && t("vaultEdit.invalidAddress")}
              onBlur={() => setShowError(true)}
              slotProps={{
                ...params.slotProps,
                htmlInput: { ...params.slotProps.htmlInput, "aria-label": label },
              }}
            />
          )}
        />
        <Tooltip title={t("common.add")}>
          <span>
            <IconButton
              aria-label={`${t("common.add")} · ${label}`}
              disabled={!text}
              onClick={() => add(text)}
            >
              <Add />
            </IconButton>
          </span>
        </Tooltip>
      </Box>
      {values.length > 0 && (
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
          {values.map((value) => (
            <Chip
              key={value}
              label={value}
              title={value}
              onDelete={() => onChange(values.filter((entry) => entry !== value))}
              sx={{
                maxWidth: "100%",
                height: "auto",
                minHeight: 30,
                "& .MuiChip-deleteIcon": { color: "text.secondary" },
                "& .MuiChip-label": { whiteSpace: "normal", overflowWrap: "anywhere", py: 0.5 },
              }}
            />
          ))}
        </Box>
      )}
    </Stack>
  );
};

export default AllowedValuesEditor;
