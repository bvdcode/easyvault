import { Check, ContentCopy, Visibility, VisibilityOff } from "@mui/icons-material";
import { IconButton, InputAdornment, TextField, Tooltip } from "@mui/material";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";

interface SecretFieldProps {
  label: string;
  value: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  onEnter?: () => void;
}

export const SecretField = ({ label, value, onChange, placeholder, onEnter }: SecretFieldProps) => {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  const [copied, setCopied] = useState(false);
  const toggleLabel = visible ? t("vaultEdit.hide") : t("vaultEdit.show");
  const copyLabel = copied ? t("vaultEdit.copied") : t("vaultEdit.copy");

  useEffect(() => {
    if (!copied) {
      return;
    }
    const timer = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      toast.error(t("vaultEdit.copyError"));
    }
  };

  return (
    <TextField
      fullWidth
      size="small"
      type={visible ? "text" : "password"}
      autoComplete="new-password"
      placeholder={placeholder}
      value={value}
      onChange={(event) => onChange?.(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === "Enter" && !event.nativeEvent.isComposing) {
          onEnter?.();
        }
      }}
      slotProps={{
        htmlInput: { "aria-label": label, spellCheck: false },
        input: {
          readOnly: !onChange,
          sx: { pr: 0.5, fontFamily: "monospace" },
          endAdornment: (
            <InputAdornment position="end">
              <Tooltip title={toggleLabel}>
                <IconButton
                  size="small"
                  aria-label={`${toggleLabel} · ${label}`}
                  onClick={() => setVisible(!visible)}
                >
                  {visible ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
                </IconButton>
              </Tooltip>
              {value && (
                <Tooltip title={copyLabel}>
                  <IconButton size="small" aria-label={`${copyLabel} · ${label}`} onClick={copy}>
                    {copied ? (
                      <Check color="success" fontSize="small" />
                    ) : (
                      <ContentCopy fontSize="small" />
                    )}
                  </IconButton>
                </Tooltip>
              )}
            </InputAdornment>
          ),
        },
      }}
    />
  );
};
