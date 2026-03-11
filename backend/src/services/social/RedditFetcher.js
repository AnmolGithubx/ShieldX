/**
 * RedditFetcher
 *
 * Fetches top comments from a subreddit's recent posts using Reddit's public API.
 * Requires: Reddit App Client ID + Client Secret + Subreddit name
 *
 * Setup: https://www.reddit.com/prefs/apps → Create app (script type)
 */

class RedditFetcher {
  constructor(credentials) {
    this.clientId = credentials.clientId;
    this.clientSecret = credentials.clientSecret;
    this.subreddit = credentials.subreddit?.replace(/^r\//, '');
    this.accessToken = null;
    this.tokenExpiry = null;
  }

  // OAuth2 client credentials flow (no user auth needed for public subreddits)
  async getAccessToken() {
    if (this.accessToken && this.tokenExpiry > Date.now()) return this.accessToken;

    const credentials = Buffer.from(`${this.clientId}:${this.clientSecret}`).toString('base64');
    const res = await fetch('https://www.reddit.com/api/v1/access_token', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${credentials}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'ShieldX/1.0',
      },
      body: 'grant_type=client_credentials',
    });

    const data = await res.json();
    if (!res.ok || data.error) throw new Error(`Reddit auth failed: ${data.error || res.status}`);

    this.accessToken = data.access_token;
    this.tokenExpiry = Date.now() + (data.expires_in - 60) * 1000;
    return this.accessToken;
  }

  async fetch(maxResults = 100) {
    if (!this.clientId || !this.clientSecret || !this.subreddit) {
      throw new Error('Reddit requires clientId, clientSecret, and subreddit');
    }

    const token = await this.getAccessToken();

    // Get hot posts from the subreddit
    const postsRes = await fetch(
      `https://oauth.reddit.com/r/${this.subreddit}/hot?limit=10`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          'User-Agent': 'ShieldX/1.0',
        },
      }
    );
    const postsData = await postsRes.json();
    if (!postsRes.ok) throw new Error(`Reddit posts fetch failed: ${postsData.message || postsRes.status}`);

    const posts = postsData.data?.children || [];
    const comments = [];

    // Fetch comments for each post
    for (const post of posts.slice(0, 5)) {
      const postId = post.data.id;
      const commentsRes = await fetch(
        `https://oauth.reddit.com/r/${this.subreddit}/comments/${postId}?limit=${Math.ceil(maxResults / 5)}&depth=1`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'User-Agent': 'ShieldX/1.0',
          },
        }
      );
      const commentsData = await commentsRes.json();
      if (!commentsRes.ok || !Array.isArray(commentsData)) continue;

      const commentListing = commentsData[1]?.data?.children || [];
      for (const item of commentListing) {
        if (item.kind !== 't1' || !item.data.body || item.data.body === '[deleted]') continue;
        comments.push({
          externalId: item.data.id,
          content: item.data.body,
          authorExternalId: item.data.author,
          authorUsername: item.data.author,
          source: {
            platform: 'reddit',
            url: `https://reddit.com${item.data.permalink}`,
            contentId: postId,
          },
        });
      }
      if (comments.length >= maxResults) break;
    }

    return comments.slice(0, maxResults);
  }
}

module.exports = RedditFetcher;
