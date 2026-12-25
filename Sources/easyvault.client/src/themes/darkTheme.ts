import { alpha, createTheme } from "@mui/material";
import { blueGrey, grey } from "@mui/material/colors";

const background = "#1a1a1a";
const outline = grey[600];
const focusOpacity = 0.08;

export const darkTheme = createTheme({
  palette: {
    mode: "dark",
    primary: {
      main: blueGrey[300],
      dark: blueGrey[400],
      contrastText: background,
    },
    secondary: {
      main: grey[500],
    },
    error: {
      main: "#ffa6a1",
    },
    info: {
      main: blueGrey[300],
    },
    background: {
      default: background,
      paper: grey[900],
    },
    text: {
      primary: grey[500],
      secondary: "#959595",
    },
    action: {
      active: "#949494",
      hover: alpha(outline, 0.08),
      focus: alpha(outline, focusOpacity),
      focusOpacity,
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
          -webkit-box-shadow: 0 0 0 30px ${grey[900]} inset !important;
          -webkit-text-fill-color: ${grey[500]};
        }
      `,
    },
  },
});
