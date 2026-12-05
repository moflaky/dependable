/** The single source of URLs for in-app links, so routes can change in one place. */

export const packagePath = (name: string) => `/package/${name}`;

export const comparePath = (names: string[]) => {
  const params = new URLSearchParams();
  for (const name of names) params.append("p", name);
  return `/compare?${params}`;
};

export const repoPath = (owner: string, repo: string) => `/repo/${owner}/${repo}`;
