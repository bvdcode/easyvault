import { ArrowBack, Check, Link, ShieldOutlined } from "@mui/icons-material";
import {
  Box,
  Button,
  Dialog,
  Divider,
  IconButton,
  Paper,
  Slide,
  Stack,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import type { VaultData } from "../types";
import { uniqueName } from "../utils/vaultEditor";
import AllowedValuesEditor from "./AllowedValuesEditor";
import { SecretField } from "./SecretField";
import SecretValuesEditor from "./SecretValuesEditor";

interface VaultEntryEditFormProps {
  item: VaultData;
  apps: VaultData[];
  onApply: (entry: VaultData) => void;
  onClose: () => void;
}

const VaultEntryEditForm = ({ item, apps, onApply, onClose }: VaultEntryEditFormProps) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(true);
  const [accessVisible, setAccessVisible] = useState(true);
  const [tab, setTab] = useState(0);
  const [appName, setAppName] = useState(item.appName);
  const [values, setValues] = useState(item.values);
  const [addresses, setAddresses] = useState(item.allowedAddresses);
  const [agents, setAgents] = useState(item.allowedUserAgents);
  const [address, setAddress] = useState("");
  const [agent, setAgent] = useState("");
  const [newKey, setNewKey] = useState("");
  const [newValue, setNewValue] = useState("");
  const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const others = useMemo(() => apps.filter((app) => app.keyId !== item.keyId), [apps, item.keyId]);
  const key = newKey.trim();
  const value = newValue.trim();
  const duplicate = Object.prototype.hasOwnProperty.call(values, key);
  const canAdd = !!key && !!value && !duplicate;
  const count = Object.keys(values).length;
  const pendingRule = !!(address.trim() || agent.trim());
  const pendingPair = !!(key || value);
  const canApply = appName.trim() && !pendingRule && (pendingPair ? canAdd : count > 0);

  const add = () => {
    setValues({ [key]: value, ...values });
    setNewKey("");
    setNewValue("");
  };

  const apply = () => {
    if (!canApply) {
      return;
    }

    const name = uniqueName(appName.trim(), others);
    if (name !== appName.trim()) {
      toast.info(t("vaultList.nameAdjusted", { newName: name }));
    }

    const entries = Object.entries(values).map(([name, secret]) => [
      name,
      item.values[name] === secret ? secret : secret.trim(),
    ]);
    if (canAdd) {
      entries.push([key, value]);
    }
    entries.sort(([left], [right]) => left.localeCompare(right));
    onApply({
      ...item,
      appName: name,
      values: Object.fromEntries(entries),
      allowedAddresses: addresses,
      allowedUserAgents: agents,
    });
    setOpen(false);
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/api/v1/vault/secrets/${item.keyId}`,
      );
      toast.success(t("vaultEdit.linkCopied"));
    } catch {
      toast.error(t("vaultEdit.copyError"));
    }
  };

  return (
    <Dialog
      fullScreen
      open={open}
      onClose={() => setOpen(false)}
      aria-label={t("vaultList.confirmEditTitle")}
      slots={{ transition: Slide }}
      transitionDuration={reduceMotion ? 0 : { enter: 240, exit: 180 }}
      slotProps={{
        transition: { onExited: onClose },
        paper: {
          sx: (theme) => ({
            backgroundColor: alpha(theme.palette.background.paper, 1),
            backgroundImage: "none",
            "& input::placeholder": { color: "text.secondary", opacity: 1 },
            ...theme.applyStyles("light", {
              "& .MuiOutlinedInput-notchedOutline": {
                borderColor: alpha(theme.palette.text.primary, 0.55),
              },
            }),
          }),
        },
      }}
    >
      <Box sx={{ borderBottom: 1, borderColor: "divider" }}>
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: { xs: 0.75, sm: 2 },
            mx: "auto",
            maxWidth: (theme) => theme.breakpoints.values.xl,
            px: { xs: 1, sm: 3 },
            py: { xs: 1.5, sm: 2 },
          }}
        >
          <Tooltip title={t("common.cancel")}>
            <IconButton aria-label={t("common.cancel")} onClick={() => setOpen(false)}>
              <ArrowBack />
            </IconButton>
          </Tooltip>
          <TextField
            label={t("vaultEdit.appNameLabel")}
            autoFocus={!item.appName}
            autoComplete="off"
            size="small"
            value={appName}
            onChange={(event) => setAppName(event.target.value)}
            sx={{ flex: 1, minWidth: 0, maxWidth: 460 }}
          />
          <Button
            startIcon={<ShieldOutlined />}
            color="inherit"
            aria-pressed={accessVisible}
            onClick={() => setAccessVisible(!accessVisible)}
            sx={{ display: { xs: "none", md: "flex" }, ml: "auto", textTransform: "none" }}
          >
            {accessVisible ? t("vaultEdit.hideAccess") : t("vaultEdit.showAccess")}
          </Button>
          <Tooltip title={pendingRule ? t("vaultEdit.pendingRule") : ""}>
            <Box sx={{ ml: { xs: "auto", md: 0 } }}>
              <Button
                variant="contained"
                disableElevation
                disabled={!canApply}
                onClick={apply}
                aria-label={t("vaultEdit.apply")}
                sx={{
                  textTransform: "none",
                  minWidth: 40,
                  height: 40,
                  px: { xs: 1, sm: 2.5 },
                  gap: 1,
                }}
              >
                <Check fontSize="small" />
                <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
                  {t("vaultEdit.apply")}
                </Box>
              </Button>
            </Box>
          </Tooltip>
        </Box>
        <Tabs
          variant="fullWidth"
          value={tab}
          onChange={(_, next: number) => setTab(next)}
          sx={{ display: { md: "none" } }}
        >
          <Tab label={`${t("vaultEdit.secretValuesLabel")} (${count})`} />
          <Tab label={t("vaultEdit.access")} />
        </Tabs>
      </Box>
      <Box
        sx={[
          { flex: 1, minHeight: 0, bgcolor: "background.default" },
          (theme) => theme.applyStyles("light", { bgcolor: "action.hover" }),
        ]}
      >
        <Box
          sx={{
            display: "flex",
            gap: 2.5,
            mx: "auto",
            maxWidth: (theme) => theme.breakpoints.values.xl,
            p: { xs: 0, sm: 2, md: 3 },
            height: "100%",
            overflow: "auto",
          }}
        >
          <Paper
            variant="outlined"
            sx={{
              display: { xs: tab === 0 ? "flex" : "none", md: "flex" },
              flex: 1,
              flexDirection: "column",
              minWidth: 0,
              px: { xs: 1.5, sm: 2.5 },
              pt: { xs: 1.5, sm: 2.5 },
              overflow: "auto",
              borderRadius: { xs: 0, sm: 2 },
            }}
          >
            <SecretValuesEditor
              values={values}
              onValuesChange={setValues}
              newKey={newKey}
              newValue={newValue}
              onKeyChange={setNewKey}
              onValueChange={setNewValue}
              duplicate={duplicate}
              canAdd={canAdd}
              onAdd={add}
            />
          </Paper>
          <Paper
            variant="outlined"
            sx={{
              display: { xs: tab === 1 ? "block" : "none", md: accessVisible ? "block" : "none" },
              width: { xs: "100%", md: "35%", lg: 400 },
              alignSelf: "flex-start",
              maxHeight: "100%",
              overflow: "auto",
              p: { xs: 1.5, sm: 2.5 },
              borderRadius: { xs: 0, sm: 2 },
            }}
          >
            <Stack spacing={2.5} useFlexGap>
              <Box
                sx={{
                  display: { xs: "none", md: "flex" },
                  gap: 1,
                  alignItems: "center",
                  minHeight: 40,
                }}
              >
                <ShieldOutlined color="primary" />
                <Typography variant="h6">{t("vaultEdit.access")}</Typography>
              </Box>
              <Stack spacing={1.25}>
                <Typography variant="subtitle2">{t("vaultEdit.apiKeyLabel")}</Typography>
                <Box sx={{ display: "flex", gap: 0.5 }}>
                  <SecretField label={t("vaultEdit.apiKeyLabel")} value={item.keyId} />
                  <Tooltip title={t("vaultEdit.copyLink")}>
                    <IconButton aria-label={t("vaultEdit.copyLink")} onClick={copyLink}>
                      <Link />
                    </IconButton>
                  </Tooltip>
                </Box>
              </Stack>
              <Divider />
              <AllowedValuesEditor
                list="allowedAddresses"
                apps={others}
                values={addresses}
                input={address}
                onInput={setAddress}
                onChange={setAddresses}
              />
              <Divider />
              <AllowedValuesEditor
                list="allowedUserAgents"
                apps={others}
                values={agents}
                input={agent}
                onInput={setAgent}
                onChange={setAgents}
              />
            </Stack>
          </Paper>
        </Box>
      </Box>
    </Dialog>
  );
};

export default VaultEntryEditForm;
