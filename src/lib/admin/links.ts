import { isStaticDemo } from "../base-path";
import type { ResourceKey } from "./resources";

/**
 * Link to a record's edit page (id "new" for a new record). The server build has a page per
 * id; the static GitHub Pages demo cannot know the ids at build time, so it has one edit page
 * per section that reads the id from the query string.
 */
export function adminEditHref(resource: ResourceKey, id: string): string {
  return isStaticDemo ? `/admin/${resource}/edit/?id=${encodeURIComponent(id)}` : `/admin/${resource}/${id}`;
}
