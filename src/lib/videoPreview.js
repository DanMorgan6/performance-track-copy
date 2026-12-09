// Derives a displayable preview for an exercise video.
// Returns { type: 'image', src } when a still frame can be fetched from the provider,
// { type: 'video', src } for direct/uploaded video files, or null when no preview is possible.
export function getVideoPreview(videoUrl) {
  if (!videoUrl) return null;

  const youtube = videoUrl.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
  );
  if (youtube) {
    return { type: 'image', src: `https://img.youtube.com/vi/${youtube[1]}/hqdefault.jpg` };
  }

  // Vimeo previews require an oEmbed call; fall back to the placeholder.
  if (/vimeo\.com\//.test(videoUrl)) return null;

  return { type: 'video', src: videoUrl };
}