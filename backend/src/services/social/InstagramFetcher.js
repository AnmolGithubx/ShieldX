/**
 * InstagramFetcher
 *
 * Fetches comments from an Instagram Business/Creator account using the Instagram Graph API.
 * Uses the same Facebook access token infrastructure.
 *
 * Requires: Instagram Account ID + Facebook Page Access Token (linked to the IG account)
 *
 * Setup:
 * 1. Connect your Instagram account to a Facebook Page
 * 2. Create a Meta App at https://developers.facebook.com
 * 3. Add "Instagram Graph API" product
 * 4. Get a Page Access Token with instagram_basic, instagram_manage_comments permissions
 * 5. Find your Instagram Account ID:
 *    GET https://graph.facebook.com/v18.0/me/accounts?access_token=YOUR_TOKEN
 *    Then GET /{page-id}?fields=instagram_business_account&access_token=YOUR_TOKEN
 */

const BASE = 'https://graph.facebook.com/v18.0';

class InstagramFetcher {
  constructor(credentials) {
    this.instagramAccountId = credentials.instagramAccountId;
    this.pageAccessToken = credentials.pageAccessToken; // shared with Facebook
  }

  async fetch(maxResults = 100) {
    if (!this.pageAccessToken || !this.instagramAccountId) {
      throw new Error('Instagram requires instagramAccountId and pageAccessToken');
    }

    const token = this.pageAccessToken;
    const igId = this.instagramAccountId;

    // 1. Get recent media (posts)
    const mediaRes = await fetch(
      `${BASE}/${igId}/media?fields=id,caption,media_type&limit=10&access_token=${token}`
    );
    const mediaData = await mediaRes.json();
    if (!mediaRes.ok || mediaData.error) {
      throw new Error(`Instagram media fetch failed: ${mediaData.error?.message || mediaRes.status}`);
    }

    const posts = mediaData.data || [];
    const comments = [];
    const perPost = Math.ceil(maxResults / Math.max(posts.length, 1));

    // 2. Fetch comments for each post
    for (const post of posts.slice(0, 10)) {
      const commentsRes = await fetch(
        `${BASE}/${post.id}/comments?fields=id,text,username,timestamp&limit=${perPost}&access_token=${token}`
      );
      const commentsData = await commentsRes.json();
      if (!commentsRes.ok || commentsData.error) continue;

      for (const c of commentsData.data || []) {
        if (!c.text) continue;
        comments.push({
          externalId: c.id,
          content: c.text,
          authorExternalId: c.username || 'unknown',
          authorUsername: c.username || 'Instagram User',
          source: {
            platform: 'instagram',
            url: `https://instagram.com/p/${post.id}`,
            contentId: post.id,
          },
        });
      }
      if (comments.length >= maxResults) break;
    }

    return comments.slice(0, maxResults);
  }
}

module.exports = InstagramFetcher;
