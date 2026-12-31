import type { Route } from "./+types/index";
import { useState } from "react";
import { UploadIcon } from "lucide-react";
import { isAuthenticated } from "~/util/authHelpers.server";
import { Button } from "~/components/ui/button";
import { ConfirmActionDialog } from "~/components/crud/ConfirmActionDialog";
import { useStatusBanner } from "~/components/crud/ActionStatusBanner";
import { DocumentBrowser } from "./DocumentBrowser";
import { DocumentUploadDialog } from "./DocumentUploadDialog";
import type { DocumentFile } from "./documents";
import { fetchDocumentGroups } from "./documents.server";

export async function loader({ request, context }: Route.LoaderArgs) {
  const session = await isAuthenticated(request, context);

  return {
    groups: await fetchDocumentGroups(context),
    isAdmin: session.user.role === "admin",
  };
}

export default function Documents({ loaderData }: Route.ComponentProps) {
  const { groups, isAdmin } = loaderData;
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [fileToRemove, setFileToRemove] = useState<DocumentFile | null>(null);
  const { banner, showSuccess } = useStatusBanner();

  return (
    <div className="flex flex-col gap-5">
      {banner}

      <DocumentBrowser
        groups={groups}
        downloadPath="/resident/documents/download"
        description="Building documents, meeting notes and financials are available to all residents for download. Expand the sections below to see more. Tap a document's name to download it."
        onRemove={isAdmin ? setFileToRemove : undefined}
        headerAction={
          isAdmin && (
            <Button
              variant="secondary"
              onClick={() => setIsUploadOpen(true)}
              // Uploading is left to bigger screens, where the files usually are
              className="hidden md:row-span-2 md:flex md:h-10 md:self-end"
            >
              <UploadIcon />
              Upload document
            </Button>
          )
        }
      />

      {isAdmin && (
        <DocumentUploadDialog
          open={isUploadOpen}
          onOpenChange={setIsUploadOpen}
          onUploadSuccess={showSuccess}
        />
      )}

      {fileToRemove && (
        <ConfirmActionDialog
          open
          onOpenChange={(open) => !open && setFileToRemove(null)}
          title="Remove this document?"
          intent="delete"
          recordId={fileToRemove.key}
          action="/documentDelete"
          confirmLabel="Remove document"
          pendingLabel="Removing..."
          cancelLabel="Keep it"
          destructive
          onSuccess={showSuccess}
        >
          <span className="font-medium text-foreground">
            {fileToRemove.name}
          </span>{" "}
          will no longer show up for residents, and the file will be deleted.
          This can't be undone.
        </ConfirmActionDialog>
      )}
    </div>
  );
}
