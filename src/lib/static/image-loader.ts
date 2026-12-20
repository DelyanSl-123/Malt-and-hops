// next/image loader for the static GitHub Pages demo: there is no image optimizer,
// so images are served as they are, with the base path added to local ones.
import { withBasePath } from "../base-path";

export default function staticImageLoader({ src }: { src: string; width: number; quality?: number }): string {
  return withBasePath(src);
}
