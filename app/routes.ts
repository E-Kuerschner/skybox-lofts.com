import {
  type RouteConfig,
  index,
  route,
  layout,
  prefix,
} from "@react-router/dev/routes";

export default [
  index("routes/Home.tsx"),
  route("contact", "routes/contactForm.ts"),
  route("api/auth/*", "routes/auth.ts"),
  route("documentUpload", "routes/documentUpload.ts"),
  route("documentDelete", "routes/documentDelete.ts"),
  // One-time guests get these pages and nothing else
  ...prefix("guest", [
    index("routes/Guest/index.tsx"),
    route("accept", "routes/Guest/Accept.tsx"),
    route("download", "routes/guestDownload.ts"),
  ]),
  ...prefix("resident", [
    route("login", "routes/ResidentLogin.tsx"),
    layout("routes/ResidentLayout.tsx", [
      index("routes/ResidentHome.tsx"),
      route("board", "routes/BoardMembers/index.tsx"),
      ...prefix("documents", [
        index("routes/Documents/index.tsx"),
        route("download", "routes/documentDownload.ts"),
      ]),
      ...prefix("contractors", [
        index("routes/Contractors/index.tsx"),
        route("photo", "routes/contractorPhoto.ts"),
      ]),
      ...prefix("management", [
        index("routes/ResidentManagement/index.tsx"),
        route("guests", "routes/ResidentManagement/guestActions.ts"),
      ]),
      route("activity", "routes/Activity/index.tsx"),
      route("preferences", "routes/Preferences/index.tsx"),
    ]),
  ]),
] satisfies RouteConfig;
