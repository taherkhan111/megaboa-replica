import i18n from "i18next";
import { initReactI18next } from "react-i18next";

const en = {
  nav: {
    home: "Home",
    reputation: "Reputation",
    performance: "Performance",
    reviews: "Reviews",
    link: "Link",
    requests: "Requests",
    send: "Send",
    contacts: "Contacts",
    templates: "Templates",
    optin: "Opt-In",
    employees: "Employees",
    leaderboard: "Leaderboard",
    visibility: "Visibility",
    mapsRanking: "Maps Ranking",
    aiRanking: "AI Ranking",
    profile: "Profile",
    website: "Website",
    widgets: "Widgets",
    content: "Content",
    social: "Social",
    ai: "AI",
    aiAgent: "AI Agent",
    seoAgent: "SEO Agent",
    socialAgent: "Social Agent",
    geoAgent: "GEO Agent",
    chat: "Chat",
    settings: "Settings",
  },
  login: {
    title: "Log In",
    email: "Email",
    password: "Password",
    submit: "Log In",
    forgot: "Forgot your password?",
    magic: "Send me a magic link instead",
    magicTitle: "Check your email",
    magicBody: "We sent a login link to {{email}}. The link signs you in instantly.",
    magicOpen: "Open login link (demo)",
    back: "Back to Log In",
    resetSent: "Password reset email sent (demo).",
  },
  common: {
    save: "Save",
    cancel: "Cancel",
    loading: "Loading…",
  },
};

i18n.use(initReactI18next).init({
  resources: { en: { translation: en } },
  lng: "en",
  fallbackLng: "en",
  interpolation: { escapeValue: false },
});

export default i18n;
