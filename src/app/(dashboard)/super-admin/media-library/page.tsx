import { MediaLibraryPanel } from "@/components/media-library/media-library";

export default function MediaLibraryPage() {
  return <div className="min-w-0 space-y-6 p-4 md:p-6">
    <div><h1 className="text-2xl font-semibold tracking-tight">Media Library</h1><p className="text-sm text-muted-foreground">Manage and reuse public marketing images across content.</p></div>
    <MediaLibraryPanel />
  </div>;
}
