// Curated list of public platforms for username enumeration.
// Modeled after the Sherlock / Maigret approach: probe each platform's public
// profile URL and infer presence from HTTP status or known absence markers.
// All entries are real public platforms; no fabricated targets.

export type DetectionMode =
  | "status"          // 2xx => found, 404 => not_found, else unavailable
  | "content-not"     // 200 + body contains marker => not_found
  | "content-found";  // 200 + body contains marker => found

export interface Platform {
  name: string;
  category: "social" | "code" | "media" | "tech" | "forum" | "creative" | "gaming" | "writing";
  urlTemplate: string;          // contains {u} which is replaced with the username
  detection: DetectionMode;
  marker?: string;               // for content-* modes
}

export const PLATFORMS: Platform[] = [
  // Code & developer
  { name: "GitHub",          category: "code",     urlTemplate: "https://github.com/{u}",                       detection: "status" },
  { name: "GitLab",          category: "code",     urlTemplate: "https://gitlab.com/{u}",                       detection: "status" },
  { name: "Bitbucket",       category: "code",     urlTemplate: "https://bitbucket.org/{u}/",                   detection: "status" },
  { name: "Codeberg",        category: "code",     urlTemplate: "https://codeberg.org/{u}",                     detection: "status" },
  { name: "SourceForge",     category: "code",     urlTemplate: "https://sourceforge.net/u/{u}/",               detection: "status" },
  { name: "Codepen",         category: "code",     urlTemplate: "https://codepen.io/{u}",                       detection: "status" },
  { name: "Replit",          category: "code",     urlTemplate: "https://replit.com/@{u}",                      detection: "status" },
  { name: "NPM",             category: "code",     urlTemplate: "https://www.npmjs.com/~{u}",                   detection: "status" },
  { name: "PyPI",            category: "code",     urlTemplate: "https://pypi.org/user/{u}/",                   detection: "status" },
  { name: "RubyGems",        category: "code",     urlTemplate: "https://rubygems.org/profiles/{u}",            detection: "status" },
  { name: "Docker Hub",      category: "code",     urlTemplate: "https://hub.docker.com/u/{u}",                 detection: "status" },

  // Social
  { name: "Reddit",          category: "social",   urlTemplate: "https://www.reddit.com/user/{u}/about.json",   detection: "status" },
  { name: "Mastodon (social)",category: "social",  urlTemplate: "https://mastodon.social/@{u}",                 detection: "status" },
  { name: "Mastodon (mstdn)",category: "social",   urlTemplate: "https://mstdn.social/@{u}",                    detection: "status" },
  { name: "Pinterest",       category: "social",   urlTemplate: "https://www.pinterest.com/{u}/",               detection: "status" },
  { name: "About.me",        category: "social",   urlTemplate: "https://about.me/{u}",                         detection: "status" },
  { name: "Linktree",        category: "social",   urlTemplate: "https://linktr.ee/{u}",                        detection: "status" },
  { name: "Telegram",        category: "social",   urlTemplate: "https://t.me/{u}",                             detection: "status" },
  { name: "BlueSky",         category: "social",   urlTemplate: "https://bsky.app/profile/{u}.bsky.social",     detection: "status" },

  // Media
  { name: "Twitch",          category: "media",    urlTemplate: "https://www.twitch.tv/{u}",                    detection: "status" },
  { name: "Vimeo",           category: "media",    urlTemplate: "https://vimeo.com/{u}",                        detection: "status" },
  { name: "SoundCloud",      category: "media",    urlTemplate: "https://soundcloud.com/{u}",                   detection: "status" },
  { name: "Last.fm",         category: "media",    urlTemplate: "https://www.last.fm/user/{u}",                 detection: "status" },
  { name: "Spotify (open)",  category: "media",    urlTemplate: "https://open.spotify.com/user/{u}",            detection: "status" },
  { name: "Bandcamp",        category: "media",    urlTemplate: "https://{u}.bandcamp.com/",                    detection: "status" },
  { name: "DailyMotion",     category: "media",    urlTemplate: "https://www.dailymotion.com/{u}",              detection: "status" },

  // Creative
  { name: "Medium",          category: "writing",  urlTemplate: "https://medium.com/@{u}",                      detection: "status" },
  { name: "Dev.to",          category: "writing",  urlTemplate: "https://dev.to/{u}",                           detection: "status" },
  { name: "Hashnode",        category: "writing",  urlTemplate: "https://hashnode.com/@{u}",                    detection: "status" },
  { name: "Substack",        category: "writing",  urlTemplate: "https://{u}.substack.com/",                    detection: "status" },
  { name: "Wattpad",         category: "writing",  urlTemplate: "https://www.wattpad.com/user/{u}",             detection: "status" },
  { name: "Behance",         category: "creative", urlTemplate: "https://www.behance.net/{u}",                  detection: "status" },
  { name: "Dribbble",        category: "creative", urlTemplate: "https://dribbble.com/{u}",                     detection: "status" },
  { name: "DeviantArt",      category: "creative", urlTemplate: "https://www.deviantart.com/{u}",               detection: "status" },
  { name: "Flickr",          category: "creative", urlTemplate: "https://www.flickr.com/people/{u}",            detection: "status" },
  { name: "500px",           category: "creative", urlTemplate: "https://500px.com/p/{u}",                      detection: "status" },

  // Tech / security
  { name: "Keybase",         category: "tech",     urlTemplate: "https://keybase.io/{u}",                       detection: "status" },
  { name: "TryHackMe",       category: "tech",     urlTemplate: "https://tryhackme.com/p/{u}",                  detection: "status" },
  { name: "HackerRank",      category: "tech",     urlTemplate: "https://www.hackerrank.com/profile/{u}",       detection: "status" },
  { name: "HackTheBox",      category: "tech",     urlTemplate: "https://app.hackthebox.com/profile/{u}",       detection: "status" },
  { name: "Product Hunt",    category: "tech",     urlTemplate: "https://www.producthunt.com/@{u}",             detection: "status" },
  { name: "AngelList / Wellfound", category: "tech", urlTemplate: "https://wellfound.com/u/{u}",                detection: "status" },
  { name: "Hacker News",     category: "tech",     urlTemplate: "https://news.ycombinator.com/user?id={u}",     detection: "content-not", marker: "No such user." },

  // Gaming
  { name: "Steam",           category: "gaming",   urlTemplate: "https://steamcommunity.com/id/{u}",            detection: "content-not", marker: "The specified profile could not be found" },
  { name: "Roblox",          category: "gaming",   urlTemplate: "https://www.roblox.com/user.aspx?username={u}",detection: "status" },
  { name: "Chess.com",       category: "gaming",   urlTemplate: "https://www.chess.com/member/{u}",             detection: "status" },
  { name: "Lichess",         category: "gaming",   urlTemplate: "https://lichess.org/@/{u}",                    detection: "status" },

  // Forums
  { name: "Stack Overflow (search)", category: "forum", urlTemplate: "https://stackoverflow.com/users?tab=Reputation&filter=all&search={u}", detection: "status" },
];
