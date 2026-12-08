import type { CollectionEntry } from "astro:content";
import { getCollection } from "astro:content";

export type Post = CollectionEntry<"posts">;

export async function getPosts() {
  const posts = await getCollection("posts");
  return posts.sort((a, b) => b.data.published.valueOf() - a.data.published.valueOf());
}
