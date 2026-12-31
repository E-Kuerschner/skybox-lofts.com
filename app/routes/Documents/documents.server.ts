import type { AppLoadContext } from "react-router";
import {
  DOCUMENT_CATEGORIES,
  fileType,
  splitExtension,
  type DocumentCategory,
  type DocumentFile,
  type DocumentGroupData,
} from "./documents";

async function fetchDocuments(
  category: DocumentCategory,
  context: AppLoadContext,
): Promise<DocumentFile[]> {
  const prefix = `${category}/`;
  const files = await context.cloudflare.env.DOCUMENTS.list({ prefix });

  const documents = files.objects
    .filter((file) => file.key !== prefix) // the object that represents the folder
    .map((file) => {
      const filename = decodeURIComponent(file.key.slice(prefix.length));
      const type = fileType(filename);
      return {
        key: file.key,
        name: splitExtension(filename).base,
        typeLabel: type.label,
        kind: type.kind,
        uploaded: file.uploaded.toISOString(),
      };
    });

  // Rules and forms are looked up by name; notes and budgets by how recent
  return category === "building-info"
    ? documents.sort((a, b) => a.name.localeCompare(b.name))
    : documents.sort((a, b) => b.uploaded.localeCompare(a.uploaded));
}

/** Every section with the documents filed under it. */
export async function fetchDocumentGroups(
  context: AppLoadContext,
): Promise<DocumentGroupData[]> {
  return Promise.all(
    DOCUMENT_CATEGORIES.map(async (category) => ({
      category: category.value,
      label: category.label,
      files: await fetchDocuments(category.value, context),
    })),
  );
}

/**
 * Sends a document as a download. Doesn't check who is asking: every route
 * using this has to do that first.
 */
export async function documentDownloadResponse(
  key: string | null,
  context: AppLoadContext,
): Promise<Response> {
  if (!key) {
    throw new Response("Missing file key", { status: 400 });
  }

  const object = await context.cloudflare.env.DOCUMENTS.get(key);
  if (!object) {
    throw new Response("File not found", { status: 404 });
  }

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);

  const filename = key.split("/").pop() || "download";
  headers.set(
    "Content-Disposition",
    `attachment; filename="${decodeURIComponent(filename)}"`,
  );

  return new Response(object.body, { headers });
}
