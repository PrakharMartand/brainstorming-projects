import site from '../../site.config.json';

export const SITE = {
  ...site,
  repoUrl: `https://github.com/${site.repoOwner}/${site.repoName}`,
  apiBase: `https://api.github.com/repos/${site.repoOwner}/${site.repoName}`,
  /** Latest feed on the default branch; CORS-enabled, so the home page can be fresher than the deploy. */
  liveFeedUrl: `https://raw.githubusercontent.com/${site.repoOwner}/${site.repoName}/HEAD/${site.appDir}/content/daily/feed.json`,
  /** Optional serverless endpoint (see worker/) that files issues without the visitor leaving the page. */
  submitEndpoint: (import.meta.env.VITE_SUBMIT_ENDPOINT as string | undefined) || undefined,
};
