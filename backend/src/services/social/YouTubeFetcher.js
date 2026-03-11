/**
 * YouTubeFetcher
 *
 * Fetches comments from a YouTube channel's recent videos using the YouTube Data API v3.
 * Requires: Google API Key + Channel ID
 *
 * Setup: https://console.cloud.google.com → Enable "YouTube Data API v3" → Create API Key
 */

const BASE = 'https://www.googleapis.com/youtube/v3';

class YouTubeFetcher {
  constructor(credentials) {
    this.apiKey = credentials.apiKey;
    this.channelId = credentials.channelId;
  }

  async fetch(maxResults = 100) {
    if (!this.apiKey || !this.channelId) {
      throw new Error('YouTube requires apiKey and channelId');
    }

    // 1. Get the channel's upload playlist ID
    const channelRes = await fetch(
      `${BASE}/channels?part=contentDetails&id=${this.channelId}&key=${this.apiKey}`
    );
    const channelData = await channelRes.json();
    if (!channelRes.ok || !channelData.items?.length) {
      throw new Error(`YouTube channel not found: ${channelData.error?.message || 'unknown'}`);
    }
    const uploadsPlaylistId = channelData.items[0].contentDetails.relatedPlaylists.uploads;

    // 2. Get recent video IDs from uploads playlist
    const videosRes = await fetch(
      `${BASE}/playlistItems?part=contentDetails&playlistId=${uploadsPlaylistId}&maxResults=10&key=${this.apiKey}`
    );
    const videosData = await videosRes.json();
    if (!videosRes.ok) throw new Error(`YouTube playlist fetch failed: ${videosData.error?.message}`);

    const videoIds = (videosData.items || []).map(i => i.contentDetails.videoId);
    if (!videoIds.length) return [];

    // 3. Fetch comments for each video
    const comments = [];
    for (const videoId of videoIds.slice(0, 5)) { // cap at 5 videos per run
      const commentsRes = await fetch(
        `${BASE}/commentThreads?part=snippet&videoId=${videoId}&maxResults=${Math.ceil(maxResults / 5)}&key=${this.apiKey}`
      );
      const commentsData = await commentsRes.json();
      if (!commentsRes.ok) continue;

      for (const item of commentsData.items || []) {
        const top = item.snippet.topLevelComment.snippet;
        comments.push({
          externalId: item.id,
          content: top.textDisplay,
          authorExternalId: top.authorChannelId?.value || top.authorDisplayName,
          authorUsername: top.authorDisplayName,
          source: {
            platform: 'youtube',
            url: `https://youtube.com/watch?v=${videoId}`,
            contentId: videoId,
          },
        });
      }
    }

    return comments;
  }
}

module.exports = YouTubeFetcher;
