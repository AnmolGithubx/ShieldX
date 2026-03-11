/**
 * TwitterFetcher
 *
 * Fetches recent replies/mentions for a Twitter/X username using v2 API.
 * Requires: Bearer Token + Twitter Username
 *
 * Setup: https://developer.twitter.com → Create Project → Get Bearer Token
 * Note: Free tier allows ~500k tweets/month read access (Basic tier recommended)
 */

const BASE = 'https://api.twitter.com/2';

class TwitterFetcher {
  constructor(credentials) {
    this.bearerToken = credentials.bearerToken;
    this.username = credentials.twitterUsername?.replace(/^@/, '');
  }

  async fetch(maxResults = 100) {
    if (!this.bearerToken || !this.username) {
      throw new Error('Twitter requires bearerToken and twitterUsername');
    }

    const headers = { Authorization: `Bearer ${this.bearerToken}` };

    // 1. Look up user ID from username
    const userRes = await fetch(
      `${BASE}/users/by/username/${this.username}`,
      { headers }
    );
    const userData = await userRes.json();
    if (!userRes.ok || userData.errors) {
      throw new Error(`Twitter user lookup failed: ${userData.errors?.[0]?.detail || userRes.status}`);
    }
    const userId = userData.data.id;

    // 2. Fetch recent mentions (replies to this user)
    const cap = Math.min(maxResults, 100); // v2 max per request is 100
    const mentionsRes = await fetch(
      `${BASE}/users/${userId}/mentions?max_results=${cap}&tweet.fields=author_id,text,created_at,conversation_id&expansions=author_id&user.fields=username`,
      { headers }
    );
    const mentionsData = await mentionsRes.json();

    if (!mentionsRes.ok) {
      throw new Error(`Twitter mentions fetch failed: ${mentionsData.title || mentionsRes.status}`);
    }

    // Build a userId → username map from includes
    const userMap = {};
    for (const u of mentionsData.includes?.users || []) {
      userMap[u.id] = u.username;
    }

    const comments = [];
    for (const tweet of mentionsData.data || []) {
      comments.push({
        externalId: tweet.id,
        content: tweet.text,
        authorExternalId: tweet.author_id,
        authorUsername: userMap[tweet.author_id] || tweet.author_id,
        source: {
          platform: 'twitter',
          url: `https://twitter.com/i/web/status/${tweet.id}`,
          contentId: tweet.conversation_id,
        },
      });
    }

    return comments;
  }
}

module.exports = TwitterFetcher;
