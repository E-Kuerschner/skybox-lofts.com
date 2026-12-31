import type { Route } from "./+types/documentDownload";
import { isAuthenticated } from "~/util/authHelpers.server";
import { documentDownloadResponse } from "./Documents/documents.server";

export async function loader({ request, context }: Route.LoaderArgs) {
  await isAuthenticated(request, context);

  return documentDownloadResponse(
    new URL(request.url).searchParams.get("key"),
    context,
  );
}
