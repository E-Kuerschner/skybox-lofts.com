import type { Route } from "./+types/guestDownload";
import { isGuest } from "~/guest/guestAccess.server";
import { isDocumentCategory } from "./Documents/documents";
import { documentDownloadResponse } from "./Documents/documents.server";

/** Document downloads for one-time guests. Residents have their own route. */
export async function loader({ request, context }: Route.LoaderArgs) {
  await isGuest(request, context);

  const key = new URL(request.url).searchParams.get("key");

  // Only the sections shown to guests, whatever else is kept in the bucket
  if (key && !isDocumentCategory(key.split("/")[0])) {
    throw new Response("File not found", { status: 404 });
  }

  return documentDownloadResponse(key, context);
}
