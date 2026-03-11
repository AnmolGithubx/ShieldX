/**
 * FacebookFetcher
 *
 * Fetches comments from a Facebook Page using the Graph API.
 * Requires: Page Access Token + Page ID
 *
 * Setup:
 * 1. https://developers.facebook.com → Create App
 * 2. Add "Facebook Login" and "Pages" products
 * 3. Get a long-lived Page Access Token with pages_read_engagement permission
 * 4. Find your Page ID from your Facebook Page settings
 */

const BASE = 'https://graph.facebook.com/v18.0';

class FacebookFetcher {
  constructor(credentials) {
    this.pageAccessToken = credentials.pageAccessToken;
    this.pageId = credentials.pageId;
  }

  async fetch(maxResults = 100) {
    if (!this.pageAccessToken || !this.pageId) {
      throw new Error('Facebook requires pageAccessToken and pageId');
    }

    const token = this.pageAccessToken;

    // 1. Get recent posts from the page
    const postsRes = await fetch(
      `${BASE}/${this.pageId}/posts?fields=id,message&limit=10&access_token=${token}`
    );
    const postsData = await postsRes.json();
    if (!postsRes.ok || postsData.error) {
      throw new Error(`Facebook posts fetch failed: ${postsData.error?.message || postsRes.status}`);
    }

    const posts = postsData.data || [];
    const comments = [];
    const perPost = Math.ceil(maxResults / Math.max(posts.length, 1));

    // 2. Fetch comments for each post
    for (const post of posts.slice(0, 10)) {
      const commentsRes = await fetch(
        `${BASE}/${post.id}/comments?fields=id,message,from&limit=${perPost}&access_token=${token}`
      );
      const commentsData = await commentsRes.json();
      if (!commentsRes.ok || commentsData.error) continue;

      for (const c of commentsData.data || []) {
        if (!c.message) continue;
        comments.push({
          externalId: c.id,
          content: c.message,
          authorExternalId: c.from?.id || 'unknown',
          authorUsername: c.from?.name || 'Facebook User',
          source: {
            platform: 'facebook',
            url: `https://facebook.com/${post.id}`,
            contentId: post.id,
          },
        });
      }
      if (comments.length >= maxResults) break;
    }

    return comments.slice(0, maxResults);
  }
}

module.exports = FacebookFetcher;
