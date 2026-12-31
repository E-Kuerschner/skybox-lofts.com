import { useMemo, useState } from "react";
import { Trash2Icon } from "lucide-react";
import { IconButton } from "~/components/IconButton";
import { ListHeading } from "~/components/ListHeading";
import { NoContent } from "~/components/NoContent";
import { SearchInput } from "~/components/SearchInput";
import {
  SectionAccordion,
  SectionAccordionItem,
  SectionAccordionMoreButton,
} from "~/components/SectionAccordion";
import { fuzzyMatch } from "~/util/fuzzySearch";
import type { DocumentFile, DocumentGroupData } from "./documents";
import { FileTypeIcon } from "./FileTypeIcon";

// Longer groups show this many until "Show all" is pressed
const PREVIEW_COUNT = 5;

const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

function DocumentRow({
  file,
  downloadPath,
  onRemove,
}: {
  file: DocumentFile;
  downloadPath: string;
  onRemove?: (file: DocumentFile) => void;
}) {
  return (
    <li className="flex items-center gap-3.5 border-t py-3 pr-3 pl-5 first:border-t-0">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-emerald-50 text-emerald-700">
        <FileTypeIcon kind={file.kind} className="size-4.5" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <a
          href={`${downloadPath}?key=${encodeURIComponent(file.key)}`}
          className="w-fit max-w-full truncate text-[0.9375rem] font-medium hover:text-emerald-700 hover:underline"
        >
          {file.name}
        </a>
        <span className="text-[0.8125rem] text-muted-foreground">
          {file.typeLabel} · Added {dateFormat.format(new Date(file.uploaded))}
        </span>
      </div>
      {onRemove && (
        <IconButton
          type="button"
          icon={Trash2Icon}
          label={`Remove ${file.name}`}
          tone="destructive"
          onClick={() => onRemove(file)}
        />
      )}
    </li>
  );
}

function DocumentGroup({
  group,
  files,
  showEverything,
  downloadPath,
  onRemove,
}: {
  group: DocumentGroupData;
  files: DocumentFile[];
  /** Skip the "Show all" cut-off, e.g. while searching. */
  showEverything: boolean;
  downloadPath: string;
  onRemove?: (file: DocumentFile) => void;
}) {
  const [isExpanded, setIsExpanded] = useState(false);

  // Don't hide just one or two behind a button; it's quicker to show them
  const canTruncate = !showEverything && files.length > PREVIEW_COUNT + 1;
  const visibleFiles =
    canTruncate && !isExpanded ? files.slice(0, PREVIEW_COUNT) : files;

  return (
    <SectionAccordionItem
      value={group.category}
      title={group.label}
      count={files.length}
    >
      {files.length === 0 ? (
        <p className="px-5 py-4 text-sm text-muted-foreground">
          Nothing here yet.
        </p>
      ) : (
        <ul>
          {visibleFiles.map((file) => (
            <DocumentRow
              key={file.key}
              file={file}
              downloadPath={downloadPath}
              onRemove={onRemove}
            />
          ))}
        </ul>
      )}
      {canTruncate && (
        <SectionAccordionMoreButton
          onClick={() => setIsExpanded((value) => !value)}
        >
          {isExpanded
            ? "Show fewer"
            : `Show all ${files.length} ${group.label.toLowerCase()}`}
        </SectionAccordionMoreButton>
      )}
    </SectionAccordionItem>
  );
}

/**
 * The building's documents by section, with a search box: the Documents page
 * for residents, and part of the Guest Access page.
 */
export function DocumentBrowser({
  groups,
  downloadPath,
  description,
  headerAction,
  onRemove,
}: {
  groups: DocumentGroupData[];
  /** The route files are downloaded from, which checks who may have them. */
  downloadPath: string;
  description: string;
  /** Beside the heading, e.g. an upload button. */
  headerAction?: React.ReactNode;
  /** Adds a remove button to every document. */
  onRemove?: (file: DocumentFile) => void;
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [openGroups, setOpenGroups] = useState<string[]>(() =>
    groups.map((group) => group.category),
  );

  const totalCount = groups.reduce((sum, group) => sum + group.files.length, 0);
  const query = searchQuery.trim();

  const visibleGroups = useMemo(() => {
    if (!query) return groups;
    // While searching, only the sections with a match are shown
    return groups
      .map((group) => ({
        ...group,
        files: group.files.filter((file) => fuzzyMatch(query, file.name)),
      }))
      .filter((group) => group.files.length > 0);
  }, [groups, query]);

  const handleSearchChange = (next: string) => {
    // Starting a search opens every section, so no match is hidden in a
    // folded one
    if (!query && next.trim()) {
      setOpenGroups(groups.map((group) => group.category));
    }
    setSearchQuery(next);
  };

  return (
    <div className="flex flex-col gap-5">
      <ListHeading
        title="Documents"
        count={totalCount}
        description={description}
        action={headerAction}
      />

      <SearchInput
        value={searchQuery}
        onChange={handleSearchChange}
        placeholder="Search by name..."
        className="h-10 md:max-w-sm"
      />

      {visibleGroups.length === 0 ? (
        <NoContent message={`No documents match “${query}”`} />
      ) : (
        <SectionAccordion value={openGroups} onValueChange={setOpenGroups}>
          {visibleGroups.map((group) => (
            <DocumentGroup
              key={group.category}
              group={group}
              files={group.files}
              showEverything={!!query}
              downloadPath={downloadPath}
              onRemove={onRemove}
            />
          ))}
        </SectionAccordion>
      )}
    </div>
  );
}
