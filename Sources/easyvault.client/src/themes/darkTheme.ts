import { alpha, createTheme } from "@mui/material";

const outline = "#868d94";

export const darkTheme = createTheme({
  palette: {
    mode: "dark",
    primary: {
      main: "#b4ce94",
      dark: "#9fba7d",
      contrastText: "#293327",
    },
    secondary: {
      main: "#fe6c00",
    },
    error: {
      main: "#ffa6a1",
    },
    info: {
      main: "#93c6ed",
    },
    background: {
      default: "#30353c",
      paper: "#3a4047",
    },
    text: {
      primary: "#cdd4db",
      secondary: "#b7c0cc",
    },
    action: {
      active: "#b1bcc8",
      hover: alpha(outline, 0.08),
      focus: alpha(outline, 0.12),
      selected: alpha(outline, 0.16),
    },
  },
  typography: {
    fontFamily: '"Ubuntu", serif',
  },
  components: {
    MuiAlert: {
      styleOverrides: {
        standard: ({ theme }) => ({
          backgroundColor: theme.palette.background.default,
          color: theme.palette.text.primary,
        }),
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        notchedOutline: { borderColor: outline },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: { backgroundImage: "none" },
      },
    },
    MuiCssBaseline: {
      styleOverrides: `
        input:-webkit-autofill,
        input:-webkit-autofill:hover,
        input:-webkit-autofill:focus,
        input:-webkit-autofill:active {
          -webkit-box-shadow: 0 0 0 30px rgba(64, 64, 64, 0.9) inset !important;
        }

        .storageItemText {
          background-color: rgba(75, 75, 75, 0.73);
        }
      `,
    },
  },
});
