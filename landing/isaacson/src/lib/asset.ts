/** Adds the address the page is served under to a file in /public. */
export const asset = (path: string) => (process.env.NEXT_PUBLIC_BASE ?? "") + path;
